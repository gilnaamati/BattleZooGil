#!/usr/bin/env python3
"""Build web assets from the legacy GameMaker project.

Usage:  python3 tools/build_assets.py
Reads   legacy/Battlezoo186.gmx/{sprites,datafiles/sounds,background}
Writes  assets/sprites/<name>.png  (frames packed in a grid)
        assets/sprites.json         (frame size, origin, count, columns)
        assets/audio/<name>.mp3     (needs ffmpeg)
"""
import json, math, os, re, shutil, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GMX = os.path.join(ROOT, "legacy", "Battlezoo186.gmx")
OUT = os.path.join(ROOT, "assets")


def tag(text, name):
    m = re.search(rf"<{name}>([^<]*)</{name}>", text)
    return m.group(1) if m else None


def build_sprites():
    meta = {}
    sdir = os.path.join(GMX, "sprites")
    os.makedirs(os.path.join(OUT, "sprites"), exist_ok=True)
    for fn in sorted(os.listdir(sdir)):
        if not fn.endswith(".sprite.gmx"):
            continue
        name = fn[: -len(".sprite.gmx")]
        if name in ("spr_gui",):  # full-screen overlay, copied separately
            pass
        text = open(os.path.join(sdir, fn)).read()
        frames = re.findall(r"<frame index=\"\d+\">([^<]+)</frame>", text)
        if not frames:
            continue
        imgs = [Image.open(os.path.join(sdir, f.replace("\\", "/"))).convert("RGBA") for f in frames]
        w, h = imgs[0].size
        cols = max(1, min(len(imgs), int(math.ceil(math.sqrt(len(imgs) * h / max(w, 1))))))
        cols = min(cols, max(1, 4096 // w))
        rows = int(math.ceil(len(imgs) / cols))
        sheet = Image.new("RGBA", (cols * w, rows * h), (0, 0, 0, 0))
        for i, im in enumerate(imgs):
            sheet.paste(im, ((i % cols) * w, (i // cols) * h))
        sheet.save(os.path.join(OUT, "sprites", name + ".png"), optimize=True)
        meta[name] = {
            "w": w, "h": h,
            "ox": int(tag(text, "xorig") or 0), "oy": int(tag(text, "yorigin") or 0),
            "frames": len(imgs), "cols": cols,
        }
    json.dump(meta, open(os.path.join(OUT, "sprites.json"), "w"), indent=1)
    print(f"sprites: {len(meta)}")


def build_audio():
    adir = os.path.join(GMX, "datafiles", "sounds")
    os.makedirs(os.path.join(OUT, "audio"), exist_ok=True)
    if not shutil.which("ffmpeg"):
        print("ffmpeg not found, skipping audio")
        return
    n = 0
    for fn in sorted(os.listdir(adir)):
        if not fn.endswith(".ogg"):
            continue
        base = fn[:-4].lower()
        base = re.sub(r"\(.*\)", "", base).replace("-", "_").strip("_")
        dst = os.path.join(OUT, "audio", base + ".mp3")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(adir, fn),
                        "-codec:a", "libmp3lame", "-q:a", "5", dst], check=True)
        n += 1
    print(f"audio: {n}")


if __name__ == "__main__":
    build_sprites()
    build_audio()
