#!/usr/bin/env python3
"""119근무수당 앱 아이콘 생성기 (Pillow).
   python3 icons/make_icons.py  → icons/icon-192.png, icons/icon-512.png
   달력 + "119" 배지 디자인을 4배 크기로 그린 뒤 LANCZOS로 축소해 가장자리를 매끄럽게 만듭니다."""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]


def font(size):
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def rounded(draw, box, r, fill):
    draw.rounded_rectangle(box, radius=r, fill=fill)


def make_icon(size):
    S = size * 4  # 슈퍼샘플링
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 1) 배경: 둥근 사각형 + 위→아래 그라데이션(진한 네이비 → 남색)
    grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    top, bottom = (30, 64, 175), (11, 18, 32)
    for y in range(S):
        t = y / (S - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
        gd.line([(0, y), (S, y)], fill=c)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)

    # 2) 달력 카드(흰색)
    card_l, card_t, card_r, card_b = int(S * 0.145), int(S * 0.215), int(S * 0.855), int(S * 0.845)
    d.rounded_rectangle([card_l, card_t, card_r, card_b], radius=int(S * 0.075), fill=(248, 250, 252, 255))

    # 3) 달력 머리띠(빨강) — 위쪽 두 모서리만 둥글게
    head_b = int(S * 0.405)
    d.rounded_rectangle([card_l, card_t, card_r, card_b], radius=int(S * 0.075), fill=(248, 250, 252, 255))
    d.rounded_rectangle([card_l, card_t, card_r, head_b + int(S * 0.05)], radius=int(S * 0.075), fill=(220, 38, 38, 255))
    d.rectangle([card_l, head_b, card_r, head_b + int(S * 0.05)], fill=(248, 250, 252, 255))

    # 4) 바인더 고리 두 개
    ring_w, ring_top, ring_b = int(S * 0.055), int(S * 0.135), int(S * 0.295)
    for cx in (int(S * 0.335), int(S * 0.665)):
        d.rounded_rectangle([cx - ring_w // 2, ring_top, cx + ring_w // 2, ring_b], radius=ring_w // 2, fill=(248, 250, 252, 255))
        d.rounded_rectangle([cx - ring_w // 2, ring_top, cx + ring_w // 2, ring_b - int(S * 0.03)],
                            radius=ring_w // 2, outline=(226, 232, 240, 255), width=int(S * 0.012))
        d.rounded_rectangle([cx - ring_w // 2, ring_top, cx + ring_w // 2, ring_b - int(S * 0.03)],
                            radius=ring_w // 2, fill=(241, 245, 249, 255))
        d.rounded_rectangle([cx - ring_w // 2, ring_top, cx + ring_w // 2, ring_b - int(S * 0.03)],
                            radius=ring_w // 2, outline=(220, 38, 38, 255), width=int(S * 0.014))

    # 5) "119" 굵은 글씨
    f = font(int(S * 0.315))
    text = "119"
    tb = d.textbbox((0, 0), text, font=f)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    tx = (S - tw) / 2 - tb[0]
    ty = int(S * 0.565) - th / 2 - tb[1]
    d.text((tx, ty), text, font=f, fill=(15, 23, 42, 255))

    # 6) 아래쪽 근무 배지 색 막대(주간 파랑 · 야간 보라 · 당직 주황)
    bar_w, bar_h, gap = int(S * 0.115), int(S * 0.062), int(S * 0.032)
    total = bar_w * 3 + gap * 2
    bx = (S - total) // 2
    by = int(S * 0.755)
    colors = [(37, 99, 235, 255), (124, 58, 237, 255), (234, 88, 12, 255)]
    for i, c in enumerate(colors):
        x0 = bx + i * (bar_w + gap)
        d.rounded_rectangle([x0, by, x0 + bar_w, by + bar_h], radius=bar_h // 2, fill=c)

    out = img.resize((size, size), Image.LANCZOS)
    return out


def main():
    for size in (192, 512):
        icon = make_icon(size)
        path = os.path.join(HERE, "icon-%d.png" % size)
        icon.save(path, "PNG", optimize=True)
        print("saved", path, icon.size, os.path.getsize(path), "bytes")


if __name__ == "__main__":
    main()
