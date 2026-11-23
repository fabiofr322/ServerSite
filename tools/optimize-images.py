"""Generate web-friendly WebP copies of the original PNGs.

Usage: python tools/optimize-images.py
Reads the originals from source-images/ (private, never published) and writes
public/img/1600/<path>.webp and public/img/640/<path>.webp (published).
Originals are never modified. Re-run after adding new images.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE_ROOT = ROOT / "source-images"
PUBLIC_IMG = ROOT / "public" / "img"
SOURCES = ["Images", "eventos"]
SIZES = {1600: 78, 640: 72}

def main():
    count = 0
    for folder in SOURCES:
        for src in sorted((SOURCE_ROOT / folder).rglob("*")):
            if src.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
                continue
            rel = src.relative_to(SOURCE_ROOT)
            with Image.open(src) as im:
                im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
                for width, quality in SIZES.items():
                    out = PUBLIC_IMG / str(width) / rel.with_suffix(".webp")
                    if out.exists() and out.stat().st_mtime >= src.stat().st_mtime:
                        continue
                    out.parent.mkdir(parents=True, exist_ok=True)
                    copy = im.copy()
                    if copy.width > width:
                        copy = copy.resize((width, round(copy.height * width / copy.width)), Image.LANCZOS)
                    copy.save(out, "WEBP", quality=quality, method=6)
                    count += 1
    print(f"{count} arquivos gerados")

if __name__ == "__main__":
    main()
