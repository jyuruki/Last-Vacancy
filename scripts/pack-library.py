"""Package the Last Vacancy ArtSource/Library catalog and its original GLBs for range requests."""
import argparse
import gzip
import json
from pathlib import Path
import struct


def package(source, output):
    entries = json.loads((source / "catalog.json").read_text(encoding="utf-8-sig"))
    groups = {}
    for row in entries:
        groups.setdefault(row["category"], []).append(row)
    output.mkdir(parents=True, exist_ok=True)
    catalog = {}
    for group, members in sorted(groups.items()):
        rows = catalog[group] = []
        package_number = 0
        packet = bytearray()
        for model in members:
            raw = (source / "GLB" / group / (model["name"] + ".glb")).read_bytes()
            if struct.unpack_from("<4sII", raw) != (b"glTF", 2, len(raw)):
                raise ValueError(f"Invalid GLB in {group}: {model['name']}")
            member = gzip.compress(raw, compresslevel=6, mtime=0)
            if packet and len(packet) + len(member) > 768 * 1024:
                (output / f"{group}-{package_number}.pack").write_bytes(packet)
                packet.clear()
                package_number += 1
            rows.append([model["name"], model["label"], package_number, len(packet),
                         len(member), model["metres"], int(model["rigged"])])
            packet.extend(member)
        (output / f"{group}-{package_number}.pack").write_bytes(packet)
    (output / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="PC ArtSource/Library directory")
    parser.add_argument("output", type=Path, nargs="?", default=Path("public/assets/library"))
    args = parser.parse_args()
    package(args.source, args.output)
