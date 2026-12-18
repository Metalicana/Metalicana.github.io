"""Build web previews from the supplied result archives; never modify originals."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

POLICIES = {'Unbounded': 'unbounded', 'FIFO_B32': 'fifo', 'KEEPSAKE_B32': 'keepsake'}


def run(*args):
    return subprocess.check_output(args, text=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, default=Path('/tmp/keepsake-source'))
    parser.add_argument('--force', action='store_true', help='Rebuild web MP4 previews only')
    args = parser.parse_args()
    output = Path(__file__).parent / 'dist' / 'assets'
    output.mkdir(parents=True, exist_ok=True)
    scenes = []
    for host, root in [('memcam', args.source/'memcam'), ('worldmem', args.source/'worldmem/worldmem_editing')]:
        for index, original in enumerate(sorted((root/'KEEPSAKE_B32').glob('*.mp4'))):
            key = f'{host}-{index:02d}'
            if host == 'memcam':
                name = re.match(r'seed0_(.*)_\d+_60s_custom', original.stem)[1]
                title = ' '.join(re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', name).replace('Env', '').replace('_', ' ').split())
            else:
                name = original.stem
                title = f'World {index + 1:02d}'
            item = dict(id=key, host=host, title=title, sourceId=name, videos={}, posters={})
            for folder, policy in POLICIES.items():
                source = root/folder/original.name
                metadata = json.loads(run('ffprobe', '-v', 'quiet', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', str(source)))
                item['duration'] = float(metadata['format']['duration'])
                target = output/f'{key}-{policy}.mp4'
                poster = output/f'{key}-{policy}.jpg'
                if args.force or not target.exists():
                    temporary = target.with_suffix('.encoding.mp4')
                    subprocess.run(['ffmpeg','-y','-v','error','-i',str(source),'-vf','scale=640:-2,fps=15','-an','-c:v','libx264','-preset','veryfast','-crf','28','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',str(temporary)],check=True)
                    temporary.replace(target)
                if not poster.exists():
                    subprocess.run(['ffmpeg','-y','-v','error','-ss','10','-i',str(source),'-frames:v','1','-q:v','3',str(poster)],check=True)
                item['videos'][policy] = f'assets/{target.name}'
                item['posters'][policy] = f'assets/{poster.name}'
                item.setdefault('sources',{})[policy] = dict(file=source.name, archiveFolder=folder, sha256=hashlib.sha256(source.read_bytes()).hexdigest())
            scenes.append(item)
            print(f'PREPARED {key} {title}', flush=True)
    (output/'scenes.js').write_text('window.SCENES = '+json.dumps(scenes, indent=2)+';\n')
    (output/'media-provenance.json').write_text(json.dumps(dict(scope='Qualitative original-15 archives. Browser previews at 640px/15fps, H.264 CRF28, no audio. Original camera windows retained; not ground truth. Historical seed/source parity unverified. WorldMem source exports are 40s.',scenes=scenes),indent=2))


if __name__ == '__main__':
    main()
