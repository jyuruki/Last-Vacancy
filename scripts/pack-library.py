"""Package the Last Vacancy ArtSource/Library catalog and its original GLBs for range requests."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import struct
import tempfile


def blob_id(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def package(source, output, provenance_file=None):
    provenance_file = provenance_file or Path(__file__).with_name("library-source-provenance.json")
    provenance = json.loads(provenance_file.read_text(encoding="utf-8"))
    source_catalog = (source / "catalog.json").read_bytes()
    if blob_id(source_catalog) != provenance["catalogBlob"]:
        raise ValueError("The library catalog does not match the pinned PC source. Preserve its original bytes.")
    entries = json.loads(source_catalog.decode("utf-8-sig"))
    groups = {}
    for row in entries:
        groups.setdefault(row["category"], []).append(row)
    paths = [f"{row['category']}/{row['name']}.glb" for row in entries]
    if len(set(paths)) != len(paths) or set(paths) != set(provenance["models"]):
        raise ValueError("The catalog and pinned model inventory disagree.")

    # Stage the complete collection before replacing any published package. An
    # interrupted conversion or missing/corrupt source must not yield a partial catalog.
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="library-", dir=output.parent) as temporary:
        staging = Path(temporary)
        catalog = {}
        for group, members in sorted(groups.items()):
            rows = catalog[group] = []
            package_number = 0
            packet = bytearray()
            for model in members:
                path = f"{group}/{model['name']}.glb"
                raw = (source / "GLB" / path).read_bytes()
                if blob_id(raw) != provenance["models"][path]:
                    raise ValueError(f"Source GLB does not match its pinned Git blob: {path}")
                if len(raw) < 20 or struct.unpack_from("<4sII", raw) != (b"glTF", 2, len(raw)):
                    raise ValueError(f"Invalid GLB in {group}: {model['name']}")
                member = gzip.compress(raw, compresslevel=6, mtime=0)
                if packet and len(packet) + len(member) > 768 * 1024:
                    (staging / f"{group}-{package_number}.pack").write_bytes(packet)
                    packet.clear()
                    package_number += 1
                rows.append([model["name"], model["label"], package_number, len(packet),
                             len(member), model["metres"], int(model["rigged"])])
                packet.extend(member)
            (staging / f"{group}-{package_number}.pack").write_bytes(packet)
        catalog_bytes = (json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
        catalog_digest = hashlib.sha256(catalog_bytes).hexdigest()
        if provenance.get("runtimeCatalogSHA256", catalog_digest) != catalog_digest:
            raise ValueError("Generated catalog differs from the validated runtime catalog.")
        (staging / "catalog.json").write_bytes(catalog_bytes)
        # The index becomes visible only after every member package is present.
        files = sorted(staging.glob("*.pack")) + [staging / "catalog.json"]
        stale = {path.name for path in output.glob("*.pack")} - {path.name for path in files}
        for path in files:
            path.replace(output / path.name)
        for name in stale:
            (output / name).unlink()
        print(json.dumps({"models": len(entries), "categories": len(groups), "packages": len(files) - 1,
                          "runtimeCatalogSHA256": catalog_digest}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="PC ArtSource/Library directory")
    parser.add_argument("output", type=Path, nargs="?", default=Path("public/assets/library"))
    parser.add_argument("--provenance", type=Path, help="Pinned source inventory (defaults beside this script)")
    args = parser.parse_args()
    package(args.source, args.output, args.provenance)
