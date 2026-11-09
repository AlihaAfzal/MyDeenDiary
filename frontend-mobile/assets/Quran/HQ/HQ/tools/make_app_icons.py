"""App icons: the green mushaf (store/book-isolated.png) on an ivory background.

Writes the launcher icon, the Android adaptive icon layers and the favicon into APPCODE/assets/images, and the
store icons into store/. The book is 620 px tall on a 1024 px canvas: Android shows only the middle 72 of the
adaptive icon's 108 dp, so this fills most of a launcher's tile while its corners and ribbon stay clear of
rounded or round masks.

    python -I tools/make_app_icons.py
"""
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

HQ = Path(__file__).resolve().parent.parent
IMAGES = HQ / 'APPCODE' / 'assets' / 'images'
STORE = HQ / 'store'
SIZE = 1024
BOOK_H = 620
IVORY = (250, 244, 226)
EDGE = (228, 216, 186)  # the ivory at the corners, where the soft light fades


def background() -> Image.Image:
    """Ivory with a soft light just above the centre, darkening a little toward the corners."""
    small = 256
    im = Image.new('RGB', (small, small))
    px = im.load()
    for y in range(small):
        for x in range(small):
            d = min(1.0, ((x - small / 2) ** 2 + (y - small * 0.46) ** 2) ** 0.5 / (small * 0.7))
            px[x, y] = tuple(round(a + (b - a) * d) for a, b in zip(IVORY, EDGE))
    return im.resize((SIZE, SIZE), Image.Resampling.BICUBIC)


def book_layer() -> Image.Image:
    """The book, centred, with a soft shadow below and to the right, on a transparent canvas."""
    book = Image.open(STORE / 'book-isolated.png').convert('RGBA')
    w = round(book.width * BOOK_H / book.height)
    book = book.resize((w, BOOK_H), Image.Resampling.LANCZOS)
    x, y = (SIZE - w) // 2, (SIZE - BOOK_H) // 2
    layer = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    shadow = Image.new('RGBA', (w, BOOK_H), (40, 30, 10, 255))
    shadow.putalpha(book.split()[3].filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 90 // 255))
    layer.alpha_composite(shadow, (x + 8, y + 14))
    layer.alpha_composite(book, (x, y))
    return layer


def monochrome(layer: Image.Image) -> Image.Image:
    """Android's themed icon: the book in white, its lighter parts more opaque so the cover details show."""
    alpha = layer.split()[3].point(lambda v: 255 if v > 200 else 0)
    lum = ImageOps.grayscale(layer).point(lambda v: 255 if v > 140 else 180 + v * 75 // 140)
    out = Image.new('RGBA', (SIZE, SIZE), (255, 255, 255, 0))
    out.putalpha(Image.composite(lum, alpha, alpha))
    return out


def main() -> None:
    bg = background()
    layer = book_layer()
    icon = bg.convert('RGBA')
    icon.alpha_composite(layer)
    icon = icon.convert('RGB')

    bg.save(IMAGES / 'android-icon-background.png')
    layer.save(IMAGES / 'android-icon-foreground.png')
    monochrome(layer).save(IMAGES / 'android-icon-monochrome.png')
    icon.save(IMAGES / 'icon.png')
    icon.resize((48, 48), Image.Resampling.LANCZOS).save(IMAGES / 'favicon.png')

    bg.save(STORE / 'android-adaptive-background-1024.png')
    layer.save(STORE / 'android-adaptive-foreground-1024.png')
    icon.save(STORE / 'icon-1024.png')
    icon.resize((512, 512), Image.Resampling.LANCZOS).save(STORE / 'play-store-icon-512.png')
    print('icons written')


if __name__ == '__main__':
    main()
