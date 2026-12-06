# สร้างไอคอนแอปทุกขนาดจากภาพต้นฉบับ desktop/icon-src/icon-1024.png (วาดโดย Codex แล้วตัดขอบให้เรียบ)
# รัน: npm run icons   (ต้องมี Python + Pillow)
# ได้: desktop/icon.png (256) · desktop/icon.ico (16–256) · desktop/tray.png (32) · public/favicon.png (64)
from pathlib import Path
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
src = Image.open(HERE / 'icon-src' / 'icon-1024.png').convert('RGBA')
SMALL = True  # ไอคอน MMO: ขนาด ≤32 ใช้ภาพซูมเข้า (ดู small())

def small(n):
    # ขนาดเล็ก (≤32): ซูมเข้าตัวละคร+แล็ปท็อป แล้ววาดกรอบทองบางๆ ให้ยังดูออกในแท็บเบราว์เซอร์/ถาด
    from PIL import ImageDraw
    S = n * 8
    im = src.crop((150, 130, 910, 890)).resize((S, S), Image.LANCZOS)
    m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.2), fill=255)
    im.putalpha(m)
    d = ImageDraw.Draw(im); w = max(S // 16, 6)
    d.rounded_rectangle((w // 2, w // 2, S - 1 - w // 2, S - 1 - w // 2), radius=int(S * 0.2), outline=(28, 40, 90, 255), width=w)
    d.rounded_rectangle((w, w, S - 1 - w, S - 1 - w), radius=int(S * 0.18), outline=(232, 184, 72, 255), width=max(w // 2, 3))
    return im.resize((n, n), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=2))

def size(n):
    if SMALL and n <= 32: return small(n)
    im = src.resize((n, n), Image.LANCZOS)
    # ขนาดเล็กให้คมขึ้นนิด จะได้ไม่เบลอบนทาสก์บาร์
    return im.filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=2)) if n <= 64 else im

size(256).save(HERE / 'icon.png')
size(32).save(HERE / 'tray.png')
size(64).save(HERE.parent / 'public' / 'favicon.png')
sizes = [16, 24, 32, 48, 64, 128, 256]
size(256).save(HERE / 'icon.ico', sizes=[(n, n) for n in sizes], append_images=[size(n) for n in sizes[:-1]])
print('icons ok')
