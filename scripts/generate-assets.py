import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = "public"

CREAM = (255, 248, 236, 255)
SAFFRON = (245, 158, 11, 255)
SAFFRON_DARK = (217, 119, 6, 255)
INDIGO = (55, 48, 163, 255)
INDIGO_DARK = (30, 27, 75, 255)
WHITE = (255, 255, 255, 255)


def draw_sun_seed(size, maskable=False):
    img = Image.new("RGBA", (size, size), CREAM)
    draw = ImageDraw.Draw(img)

    if not maskable:
        # Rounded cream card feel
        draw.rectangle([0, 0, size, size], fill=CREAM)

    pad = size * (0.22 if maskable else 0.14)
    cx = cy = size / 2
    r = (size - pad * 2) / 2

    # Outer saffron sun circle
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=SAFFRON)

    # Top spark dots
    dot_r = size * 0.04
    draw.ellipse([cx - dot_r, pad * 0.45 - dot_r, cx + dot_r, pad * 0.45 + dot_r], fill=SAFFRON)

    # Cream seed droplet
    seed_w = r * 0.44
    seed_top = cy - r * 0.68
    seed_bot = cy + r * 0.56
    draw.polygon(
        [(cx, seed_top), (cx + seed_w, cy + r * 0.05), (cx, seed_bot), (cx - seed_w, cy + r * 0.05)],
        fill=CREAM,
    )
    draw.ellipse([cx - seed_w, cy - r * 0.18, cx + seed_w, seed_bot], fill=CREAM)

    # Inner indigo flame/seed core
    in_w = seed_w * 0.55
    in_top = cy - r * 0.36
    in_bot = cy + r * 0.44
    draw.polygon(
        [(cx, in_top), (cx + in_w, cy + r * 0.10), (cx, in_bot), (cx - in_w, cy + r * 0.10)],
        fill=INDIGO,
    )
    draw.ellipse([cx - in_w, cy - r * 0.04, cx + in_w, in_bot], fill=INDIGO)
    return img


def load_font(size, bold=False):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/Library/Fonts/Arial.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_og_image():
    W, H = 1200, 630
    img = Image.new("RGBA", (W, H), CREAM)
    draw = ImageDraw.Draw(img)

    # Saffron left accent bar & top pill band
    draw.rectangle([0, 0, W, 24], fill=SAFFRON)
    draw.rectangle([0, H - 24, W, H], fill=INDIGO)
    draw.ellipse([860, -140, 1340, 340], fill=(254, 243, 199, 255))
    draw.ellipse([930, 320, 1290, 680], fill=(238, 242, 255, 255))

    # Emblem
    mark = draw_sun_seed(220, maskable=False)
    img.paste(mark, (84, 195), mark)

    f_title = load_font(84, bold=True)
    f_sub = load_font(38, bold=True)
    f_body = load_font(28, bold=False)

    draw.text((346, 175), "Sapne Sach", font=f_title, fill=INDIGO_DARK)
    draw.text((346, 285), "Your skill. Your dream. Your business.", font=f_sub, fill=INDIGO)
    draw.text((346, 360), "Voice-first shop builder & local marketplace", font=f_body, fill=(55, 65, 81, 255))

    # Pill badge
    draw.rounded_rectangle([346, 425, 860, 488], radius=32, fill=SAFFRON)
    draw.text((378, 441), "English  |  Hindi  |  Tamil  |  Bengali", font=load_font(26, bold=True), fill=INDIGO_DARK)

    rgb = img.convert("RGB")
    rgb.save(os.path.join(OUT_DIR, "og-default.png"), format="PNG", optimize=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    icon_512 = draw_sun_seed(512, maskable=False)
    icon_512.save(os.path.join(OUT_DIR, "icon-512.png"), format="PNG", optimize=True)

    icon_192 = icon_512.resize((192, 192), Image.Resampling.LANCZOS)
    icon_192.save(os.path.join(OUT_DIR, "icon-192.png"), format="PNG", optimize=True)

    apple = icon_512.resize((180, 180), Image.Resampling.LANCZOS)
    apple.save(os.path.join(OUT_DIR, "apple-touch-icon.png"), format="PNG", optimize=True)

    maskable = draw_sun_seed(512, maskable=True)
    maskable.save(os.path.join(OUT_DIR, "icon-maskable.png"), format="PNG", optimize=True)

    fav32 = icon_512.resize((32, 32), Image.Resampling.LANCZOS)
    fav32.save(os.path.join(OUT_DIR, "favicon.ico"), format="ICO", sizes=[(32, 32)])

    draw_og_image()
    print("Generated favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable.png, og-default.png")


if __name__ == "__main__":
    main()
