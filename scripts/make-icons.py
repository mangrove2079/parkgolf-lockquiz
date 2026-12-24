#!/usr/bin/env python3
"""「파크골프 자격증 잠금퀴즈」 앱 아이콘 생성 (3D 에메랄드·골드 자물쇠 + 골프공)

산출물 (프로젝트 루트 기준):
  resources/icon.png            1024x1024  (@capacitor/assets / Android Studio Image Asset 원본)
  resources/icon-foreground.png 1024x1024  적응형 아이콘 전경(투명 배경, 자물쇠+골프공)
  resources/icon-background.png 1024x1024  적응형 아이콘 배경(딥 에메랄드 그라데이션)
  www/icon-512.png              512x512
  www/icon-192.png              192x192
  www/icon-maskable-512.png     512x512  (안전 영역 80% 안에 축소 배치)
  downloads/parkgolf-lockquiz-icon-1024.png  (스토어 등록용 1024)

실행: python3 scripts/make-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
DL = ROOT.parent.parent / "downloads"
S = 3
BASE = 1024
W = BASE * S


def lerp(c1, c2, t):
    return tuple(int(round(a + (b - a) * t)) for a, b in zip(c1, c2))


def vgrad(w, h, top, bottom):
    img = Image.new("RGB", (1, h))
    px = img.load()
    for y in range(h):
        px[0, y] = lerp(top, bottom, y / max(1, h - 1))
    return img.resize((w, h))


def draw_emblem(img, scale=1.0, center=(512, 512)):
    """1024 기준 좌표의 자물쇠+골프공 엠블럼을 img 위에 합성."""
    layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))

    def P(x, y):
        return (int(((x - center[0]) * scale + center[0]) * S),
                int(((y - center[1]) * scale + center[1]) * S))

    def R(r):
        return int(r * scale * S)

    def box(x0, y0, x1, y1):
        a, b = P(x0, y0), P(x1, y1)
        return [a[0], a[1], b[0], b[1]]

    gold_grad = vgrad(W, W, (255, 230, 140), (206, 156, 44)).convert("RGBA")
    emerald_grad = vgrad(W, W, (34, 156, 114), (6, 56, 42)).convert("RGBA")
    body_grad = vgrad(W, W, (22, 128, 96), (7, 62, 46)).convert("RGBA")

    # ---------- 1) 그림자 ----------
    sh = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse(box(250, 742, 800, 840), fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(R(16)))
    layer = Image.alpha_composite(layer, sh)

    # ---------- 2) 고리(섀클) — 골드 ----------
    sm = Image.new("L", (W, W), 0)
    sd = ImageDraw.Draw(sm)
    sd.ellipse(box(352, 196, 672, 540), fill=255)          # 바깥 원
    sd.ellipse(box(414, 258, 610, 478), fill=0)            # 안쪽 구멍
    sd.rectangle(box(320, 384, 704, 560), fill=0)          # 아래 반 잘라내기
    sd.rounded_rectangle(box(382, 360, 446, 520), radius=R(14), fill=255)   # 왼쪽 다리
    sd.rounded_rectangle(box(578, 360, 642, 520), radius=R(14), fill=255)   # 오른쪽 다리
    layer.paste(gold_grad, (0, 0), sm.filter(ImageFilter.GaussianBlur(R(0.6))))
    d = ImageDraw.Draw(layer)
    # 섀클 하이라이트
    hl = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.arc(box(368, 212, 656, 520), start=196, end=262, fill=(255, 250, 220, 185), width=R(13))
    hd.rounded_rectangle(box(392, 380, 406, 508), radius=R(7), fill=(255, 250, 225, 130))
    layer = Image.alpha_composite(layer, hl)
    d = ImageDraw.Draw(layer)

    # ---------- 3) 자물쇠 몸체 (골드 테두리 + 에메랄드) ----------
    frame = Image.new("L", (W, W), 0)
    ImageDraw.Draw(frame).rounded_rectangle(box(282, 452, 742, 786), radius=R(62), fill=255)
    layer.paste(gold_grad, (0, 0), frame)

    body = Image.new("L", (W, W), 0)
    ImageDraw.Draw(body).rounded_rectangle(box(306, 476, 718, 762), radius=R(42), fill=255)
    layer.paste(body_grad, (0, 0), body)

    # 몸체 상단 하이라이트 띠 + 좌측 광택
    hl2 = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    h2 = ImageDraw.Draw(hl2)
    h2.rounded_rectangle(box(326, 492, 698, 524), radius=R(16), fill=(255, 255, 255, 30))
    h2.rounded_rectangle(box(330, 540, 352, 730), radius=R(11), fill=(255, 255, 255, 22))
    layer = Image.alpha_composite(layer, hl2.filter(ImageFilter.GaussianBlur(R(2))))
    d = ImageDraw.Draw(layer)

    # ---------- 4) 열쇠 구멍 (골드) — 골프 깃대/홀 모티프 ----------
    km = Image.new("L", (W, W), 0)
    kd = ImageDraw.Draw(km)
    kd.ellipse(box(465, 556, 559, 650), fill=255)                      # 둥근 머리
    kd.polygon([P(487, 622), P(537, 622), P(552, 716), P(472, 716)], fill=255)  # 아래로 벌어지는 홀
    layer.paste(gold_grad, (0, 0), km)
    d = ImageDraw.Draw(layer)
    # 열쇠 구멍 안쪽 그림자 느낌
    d.ellipse(box(482, 572, 542, 632), fill=(26, 90, 68, 255))
    d.polygon([P(496, 624), P(528, 624), P(538, 700), P(486, 700)], fill=(26, 90, 68, 255))
    d.ellipse(box(488, 578, 536, 626), fill=(8, 58, 44, 255))
    d.polygon([P(498, 628), P(526, 628), P(534, 696), P(490, 696)], fill=(8, 58, 44, 255))

    # ---------- 5) 골프공 (오른쪽 아래) ----------
    bx, by = P(722, 706)
    br = R(126)
    # 공 그림자
    sh2 = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(sh2).ellipse([bx - br + R(6), by + br - R(30), bx + br + R(26), by + br + R(46)], fill=(0, 0, 0, 150))
    layer = Image.alpha_composite(layer, sh2.filter(ImageFilter.GaussianBlur(R(14))))
    d = ImageDraw.Draw(layer)
    # 공 몸체 + 그라데이션 느낌(밝은 위-왼쪽, 어두운 아래-오른쪽)
    d.ellipse([bx - br, by - br, bx + br, by + br], fill=(232, 240, 234, 255))
    # 아래 오른쪽 음영
    shade = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(shade).ellipse([bx - br + R(34), by - br + R(42), bx + br + R(8), by + br + R(10)], fill=(150, 178, 168, 210))
    sh_mask = Image.new("L", (W, W), 0)
    ImageDraw.Draw(sh_mask).ellipse([bx - br, by - br, bx + br, by + br], fill=255)
    shade.putalpha(Image.composite(shade.split()[3], Image.new("L", (W, W), 0), sh_mask))
    layer = Image.alpha_composite(layer, shade.filter(ImageFilter.GaussianBlur(R(14))))
    d = ImageDraw.Draw(layer)
    # 밝은 하이라이트
    d.ellipse([bx - br + R(18), by - br + R(12), bx + br - R(38), by + br - R(56)], fill=(255, 255, 255, 235))
    # 딤플(육각 격자)
    dimple_r = R(11.2)
    step_x = R(38.5)
    step_y = R(33.5)
    grid = []
    row = 0
    y = by - br + R(6)
    while y <= by + br - R(6):
        x = bx - br + R(6) + (step_x / 2 if row % 2 else 0)
        while x <= bx + br - R(6):
            dx, dy = x - bx, y - by
            if dx * dx + dy * dy <= (br - R(20)) ** 2:
                grid.append((x, y))
            x += step_x
        y += step_y
        row += 1
    for (x, y) in grid:
        d.ellipse([x - dimple_r, y - dimple_r, x + dimple_r, y + dimple_r], fill=(196, 214, 206, 255))
        hr = int(dimple_r * 0.58)
        d.ellipse([x - hr, y - hr + int(dimple_r * 0.22), x + hr, y + hr + int(dimple_r * 0.22)], fill=(224, 236, 230, 255))
    # 공 테두리 살짝
    d.arc([bx - br, by - br, bx + br, by + br], start=20, end=150, fill=(150, 176, 166, 255), width=R(5))

    # ---------- 6) 반짝임(골드 스파클) ----------
    def sparkle(cx, cy, r, alpha=230):
        cx, cy, r = P(cx, cy)[0], P(cx, cy)[1], R(r)
        pts = []
        for i in range(8):
            ang = i * 3.14159265 / 4
            rr = r if i % 2 == 0 else r * 0.32
            pts.append((cx + rr * __import__("math").cos(ang), cy + rr * __import__("math").sin(ang)))
        d.polygon(pts, fill=(255, 241, 186, alpha))

    sparkle(246, 248, 34)
    sparkle(806, 300, 22, 200)
    sparkle(196, 610, 16, 170)

    return Image.alpha_composite(img, layer)


def make_background() -> Image.Image:
    bg = vgrad(W, W, (26, 112, 84), (4, 34, 26)).convert("RGBA")
    glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([int(W * 0.06), int(-W * 0.28), int(W * 0.94), int(W * 0.58)], fill=(90, 200, 150, 70))
    gd.ellipse([int(W * 0.55), int(W * 0.62), int(W * 1.08), int(W * 1.1)], fill=(226, 184, 84, 50))
    glow = glow.filter(ImageFilter.GaussianBlur(int(W * 0.07)))
    bg = Image.alpha_composite(bg, glow)
    # 은은한 비네트
    vig = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(vig).rectangle([0, 0, W, W], outline=(0, 0, 0, 70), width=int(W * 0.07))
    vig = vig.filter(ImageFilter.GaussianBlur(int(W * 0.06)))
    return Image.alpha_composite(bg, vig)


def make_foreground() -> Image.Image:
    return draw_emblem(Image.new("RGBA", (W, W), (0, 0, 0, 0)), scale=0.80)


def main():
    bg = make_background()
    icon_full = draw_emblem(bg.copy(), scale=0.96).convert("RGB")
    icon_maskable = draw_emblem(make_background(), scale=0.72).convert("RGB")

    icon1024 = icon_full.resize((1024, 1024), Image.LANCZOS)
    icon512 = icon1024.resize((512, 512), Image.LANCZOS)
    icon192 = icon1024.resize((192, 192), Image.LANCZOS)
    maskable512 = icon_maskable.resize((512, 512), Image.LANCZOS)
    foreground = make_foreground().resize((1024, 1024), Image.LANCZOS)
    background = bg.convert("RGB").resize((1024, 1024), Image.LANCZOS)

    (ROOT / "resources").mkdir(exist_ok=True)
    (ROOT / "www").mkdir(exist_ok=True)
    DL.mkdir(parents=True, exist_ok=True)
    icon1024.save(ROOT / "resources" / "icon.png", optimize=True)
    foreground.save(ROOT / "resources" / "icon-foreground.png", optimize=True)
    background.save(ROOT / "resources" / "icon-background.png", optimize=True)
    icon512.save(ROOT / "www" / "icon-512.png", optimize=True)
    icon192.save(ROOT / "www" / "icon-192.png", optimize=True)
    maskable512.save(ROOT / "www" / "icon-maskable-512.png", optimize=True)
    icon1024.save(DL / "parkgolf-lockquiz-icon-1024.png", optimize=True)

    for rel in ["resources/icon.png", "resources/icon-foreground.png", "resources/icon-background.png",
                "www/icon-512.png", "www/icon-192.png", "www/icon-maskable-512.png"]:
        p = ROOT / rel
        with Image.open(p) as im:
            print(f"{rel}: {im.size[0]}x{im.size[1]} {im.mode} {p.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
