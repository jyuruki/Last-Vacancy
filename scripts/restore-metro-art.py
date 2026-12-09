#!/usr/bin/env python3
"""Reassemble and verify the exact PC v0.39 Terminal Zero mural source PNG.

GitHub's connected file-write gateway limits single binary payloads; the
unmodified upstream 3.7-MB PNG is therefore stored as base64 slices.
No image processing, resampling, recompression or networking is involved.
"""
import base64
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PARTS = ROOT / "scripts" / "source-art"
TARGET = ROOT / "public" / "assets" / "textures" / "MetroMurals.png"
SOURCE_SHA = "1a1e9520f41748dc92a730aeb7d16518b65ac49c"

def restore():
    files = sorted(PARTS.glob("MetroMurals.part*.b64"))
    if len(files) != 9:
        raise RuntimeError("The exact nine PC metro mural source chunks are required.")
    combined = "".join(file.read_text("ascii").strip() for file in files)
    image = base64.b64decode(combined, validate=True)
    git_sha = hashlib.sha1(b"blob " + str(len(image)).encode("ascii") + b"\0" + image).hexdigest()
    if git_sha != SOURCE_SHA:
        raise RuntimeError(f"Original PC MetroMurals source integrity failed: {git_sha}")
    if not TARGET.is_file() or TARGET.read_bytes() != image:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_bytes(image)
    print(f"Restored original PC MetroMurals.png ({len(image)} bytes; Git blob {git_sha})")

if __name__ == "__main__":
    restore()
