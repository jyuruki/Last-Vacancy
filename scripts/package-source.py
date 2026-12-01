"""Create the self-contained GitHub-ready source handoff, without build caches."""
from pathlib import Path
import argparse
import hashlib
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('destination', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
destination = args.destination.resolve()
destination.parent.mkdir(parents=True, exist_ok=True)
excluded = {'.git', 'node_modules', 'dist', '.sites-local', '.openai', 'downloads', '__pycache__'}
with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(root.rglob('*')):
        relative = path.relative_to(root)
        if not path.is_file() or path.resolve() == destination or excluded.intersection(relative.parts) or path.suffix == '.log':
            continue
        archive.write(path, Path('Last_Vacancy_Web') / relative)
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
print(f'{destination}\n{destination.stat().st_size} bytes\nSHA256 {hashlib.sha256(destination.read_bytes()).hexdigest()}')
