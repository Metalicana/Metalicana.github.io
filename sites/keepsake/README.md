# KEEPSAKE Research Website

A self-contained, buildless project page. Open `dist/index.html` directly in a
browser; no package installation or development server is required.

## Contents

- 90 real video previews: 15 MemCam and 15 WorldMem trajectories, each with
  Unbounded, FIFO B32, and KEEPSAKE B32.
- Synchronized comparisons, shared scrubbing and playback speed, searchable
  scene gallery, and mobile layouts.
- MemCam and WorldMem quality tables, labeled Surprise rows, and component
  ablations on both hosts. Paper links and BibTeX.

## Source Material

The supplied `memcam_editing.zip` and `worldmem_editing.zip` archives were read
from Downloads. Originals were not modified. Only MP4 files were extracted;
duplicate inner archives and macOS metadata were excluded. Public media
provenance, including source hashes, is in `dist/assets/media-provenance.json`.

MemCam source clips contain 1,825 frames at 30 fps (about 60.8 seconds).
WorldMem source clips are 40 seconds. Previews retain source duration and
are encoded at 640-pixel width, 15 fps, H.264 CRF 28, without audio. Gallery
posters are at 10 seconds. A compact text-only paper header replaces the
full-width video banner; clips remain in the comparison players and gallery.
`prepare_media.py` rebuilds the previews from extracted files in
`/tmp/keepsake-source`; it requires FFmpeg and leaves existing previews intact
unless `--force` is specified. Rebuilt previews replace old files atomically.

The method figure is copied from
`paper/figures/ICLR27_Method_real_frames.png`. Paper metadata comes from
<https://arxiv.org/abs/2610.06588>. ICLR 2027 acceptance was confirmed by the
researcher on December 17, 2026. The page and downloadable BibTeX cite the
ICLR 2027 conference paper and link to its arXiv version.

## Results

Quantitative values are transcribed from the completed CSV supplied by the
researcher, originating at
`outputs/quality_vbench_cecsl/main50/summary.csv` on CECSL. Downloadable values
are in `dist/assets/memcam-results.csv`. FVD values are pooled cohort scores,
not averages of cohort FVDs. The original 15 controls retain incomplete
historical seed/source provenance. The website omits VBench at the researcher's
request and does not restore the removed evaluation-details section.

Surprise-inspired retention appears as a table row with its own video count:
38 in the full view, 26 in the additional-35 view. The counts differ from the
other policies and are not a matched full-cohort comparison. Values come from
the supplied `surprise38/summary.csv`; no new evaluation was performed.

WorldMem's five main quality rows are from the locked N=50 headline table in
`../WorldMem/WORLDMEM_FINAL_METRICS.md` (relative to the MemCam repository),
not the older N=15 table. The researcher supplied WorldMem Surprise FVD 699.0
and LPIPS 0.5426 on December 17, 2026; its video count was not supplied and is
left blank in the CSV. Downloadable values are in `worldmem-results.csv`.

The supplied 30-trajectory component-ablation table is reproduced in
`ablation-results.csv`. MemCam is the exploratory, outcome-selected best-found
30-of-36 subset from `component_sparse_subset_n78hgnfj`, not the unselected
36-trajectory aggregate. This is identified beneath the table. WorldMem's
30-trajectory values are transcribed from the researcher's table; its subset
selection procedure was not supplied.

Missing retrieval timings are not fabricated. Qualitative archives are not
represented as the expanded 50-trajectory set.

## Verification

`check_site.py` uses Playwright to verify gallery filtering, search, dialog
controls, synchronized playback and seeking, cohort switching, console errors,
and desktop/mobile overflow. Install Playwright in an isolated environment and
run `python check_site.py`. Screenshots are written under `/tmp`.

## Dependencies

Runtime assets are local: Lucide icons (ISC), DM Sans and Manrope fonts
(SIL Open Font License). License notices are in `dist/assets/licenses/`.
No analytics, external scripts, or remote media requests are included.

`.openai/hosting.json` identifies the private Sites preview. Static deployment
uses the contents of `dist`; no build step is needed.
