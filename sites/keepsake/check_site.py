"""Browser QA for the buildless project page. Run with Playwright installed."""
import csv
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).parent
LABELS = {'unbounded': 'Unbounded', 'fifo': 'FIFO', 'mce': 'MCE',
          'kcenter': 'K-center', 'keepsake': 'KEEPSAKE',
          'surprise_retention': 'Surprise-inspired retention'}


def check_quality_rows(page, selector, filename, cohorts):
    with (ROOT / 'dist/assets' / filename).open() as handle:
        expected = [row for row in csv.DictReader(handle) if row['cohort'] in cohorts]
    assert page.locator(f'{selector} tr').count() == len(expected)
    for row in expected:
        displayed = page.locator(f'{selector} tr').filter(
            has=page.get_by_role('rowheader', name=LABELS[row['policy']], exact=True))
        assert displayed.locator('td').all_text_contents() == [
            row['n_videos'] or '\u2014', f"{float(row['fvd']):.1f}", f"{float(row['lpips']):.4f}"]


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1440,'height':1000}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((ROOT/'dist/index.html').as_uri())
    page.wait_for_selector('.scene-card')
    assert page.locator('.paper-header .venue').inner_text() == 'Accepted at ICLR 2027'
    assert page.locator('.facts, .closing, .result-takeaway').count() == 0
    assert page.locator('.hero-footer>span, a[href="assets/media-provenance.json"]').count() == 0
    assert page.locator('.hero, #hero-video, #hero-toggle').count() == 0
    assert page.locator('.paper-header video, .paper-header img').count() == 0
    assert page.locator('.paper-header').bounding_box()['height'] < 360
    assert page.locator('.paper-resources a').count() == 2
    assert page.locator('.code-unavailable[aria-disabled="true"]').count() == 2
    assert page.locator('.paper-resources .code-unavailable').inner_text() == 'Code (coming soon)'
    assert page.locator('a[href*="github.com/Metalicana/MemCam"]').count() == 0
    assert page.locator('#comparison-note, #modal-note').count() == 0
    assert not page.locator('#main-comparison .player-status').is_visible()
    assert page.locator('#evaluation-notes').count() == 0
    assert 'VBench' not in page.locator('body').inner_text()
    citation = page.locator('#bibtex').inner_text()
    assert ''.join(citation.split()) == ''.join((ROOT/'dist/assets/keepsake.bib').read_text().split())
    assert '@inproceedings{radi2027keepsake' in citation
    check_quality_rows(page, '#metric-rows', 'memcam-results.csv', {'combined50', 'preliminary38'})
    check_quality_rows(page, '#worldmem-metric-rows', 'worldmem-results.csv', {'headline50', 'reported_count_unspecified'})
    assert page.locator('#memcam-cohort-note').count() == 0
    assert page.locator('#worldmem-metric-rows').is_visible()
    assert 'post-hoc selected 30-of-36' in page.locator('#ablation-cohort-note').inner_text()
    with (ROOT/'dist/assets/ablation-results.csv').open() as handle:
        ablations = list(csv.DictReader(handle))
    assert page.locator('#ablation tbody tr').count() == len(ablations) == 5
    for index, row in enumerate(ablations):
        assert page.locator('#ablation tbody tr').nth(index).locator('td').all_text_contents() == [
            row['memcam_lpips'], row['memcam_fvd'], row['worldmem_lpips'], row['worldmem_fvd']]
    assert page.locator('a[href$=".csv"]').count() == 0
    page.screenshot(path='/tmp/keepsake-desktop.png', full_page=True)
    page.screenshot(path='/tmp/keepsake-header-desktop.png')
    page.locator('#evaluation').screenshot(path='/tmp/keepsake-quality-tables.png', style='.nav,.skip{visibility:hidden!important}')
    page.locator('#ablation').screenshot(path='/tmp/keepsake-ablation.png', style='.nav,.skip{visibility:hidden!important}')
    assert page.locator('.scene-card').count() == 12
    page.locator('#load-more').click()
    assert page.locator('.scene-card').count() == 30
    page.locator('#gallery-tabs [data-filter="worldmem"]').click()
    page.locator('#load-more').click()
    assert page.locator('.scene-card').count() == 15
    page.locator('#scene-search').fill('unmatched-nonsense')
    assert page.locator('#empty-gallery').is_visible()
    page.locator('#scene-search').fill('')
    page.locator('.scene-card').first.click()
    assert page.locator('#scene-dialog').is_visible()
    assert not page.locator('#modal-comparison .player-status').is_visible()
    page.locator('#modal-comparison .play').click()
    page.wait_for_timeout(1800)
    assert page.locator('#modal-comparison video').evaluate_all('(vs)=>vs.every(v=>v.currentTime>0&&!v.paused)')
    page.keyboard.press('Escape')
    assert not page.locator('#scene-dialog').is_visible()
    page.locator('#host-tabs [data-host="worldmem"]').click()
    assert not page.locator('#main-comparison .player-status').is_visible()
    page.locator('#main-comparison').scroll_into_view_if_needed()
    page.locator('#main-comparison .play').click()
    page.wait_for_timeout(2000)
    times = page.locator('#main-comparison video').evaluate_all('(vs)=>vs.map(v=>v.currentTime)')
    assert min(times)>0 and max(times)-min(times)<.35, times
    page.locator('#main-comparison .play').click()
    page.locator('#main-comparison input').evaluate('(e)=>{e.value=15;e.dispatchEvent(new Event("input"))}')
    page.wait_for_timeout(500)
    times = page.locator('#main-comparison video').evaluate_all('(vs)=>vs.map(v=>v.currentTime)')
    assert all(abs(t-15)<.3 for t in times), times
    page.locator('#cohort-tabs [data-cohort="new35"]').click()
    check_quality_rows(page, '#metric-rows', 'memcam-results.csv', {'new35', 'new35_completed'})
    assert page.locator('#cohort-tabs [data-cohort="new35"]').get_attribute('aria-pressed') == 'true'
    check_quality_rows(page, '#worldmem-metric-rows', 'worldmem-results.csv', {'headline50', 'reported_count_unspecified'})
    for width, height in ((320,640),(390,844),(768,900),(1920,1080)):
        page.set_viewport_size({'width':width,'height':height})
        page.goto((ROOT/'dist/index.html').as_uri())
        page.wait_for_selector('.scene-card')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        header = page.locator('.paper-header').bounding_box()
        links = page.locator('.paper-resources').bounding_box()
        assert links['y'] + links['height'] <= header['y'] + header['height'], width
        assert header['height'] < (460 if width < 700 else 380), (width, header)
        assert header['y'] + header['height'] < height, width
        page.screenshot(path=f'/tmp/keepsake-{width}.png',full_page=True)
        if width <= 390:
            page.screenshot(path=f'/tmp/keepsake-header-{width}.png')
        for selector in ('#evaluation .table-scroll', '#ablation .table-scroll'):
            assert page.locator(selector).evaluate_all('(tables)=>tables.every(t=>t.getBoundingClientRect().right<=innerWidth)'), width
        if width == 390:
            assert page.locator('#evaluation .table-scroll').evaluate_all('(tables)=>tables.every(t=>t.scrollWidth<=t.clientWidth)')
            page.locator('#evaluation').screenshot(path='/tmp/keepsake-quality-mobile.png', style='.nav,.skip{visibility:hidden!important}')
    assert not errors, errors
    browser.close()
    print(json.dumps({'status':'passed','scenes':30,'videos':90,'viewports':[320,390,768,1440,1920],'checks':['ICLR metadata','compact paper header','no background media','citation consistency','concise captions','gallery filters','search','dialog','synchronized playback','seek','cohort switch','quality CSV agreement','ablation CSV agreement','Surprise sample counts','no VBench','overflow','console errors']}))
