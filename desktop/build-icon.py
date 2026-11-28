# สร้างไอคอนแอปทุกขนาดจากภาพต้นฉบับ desktop/icon-src/icon-1024.png (วาดโดย Codex แล้วตัดขอบให้เรียบ)
# รัน: npm run icons   (ต้องมี Python + Pillow)
# ได้: desktop/icon.png (256) · desktop/icon.ico (16–256) · desktop/tray.png (32) · public/favicon.png (64)
from pathlib import Path
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
src = Image.open(HERE / 'icon-src' / 'icon-1024.png').convert('RGBA')

def size(n):
    im = src.resize((n, n), Image.LANCZOS)
    # ขนาดเล็กให้คมขึ้นนิด จะได้ไม่เบลอบนทาสก์บาร์
    return im.filter(ImageFilter.UnsharpMask(radius=0.6, percent=60, threshold=2)) if n <= 64 else im

size(256).save(HERE / 'icon.png')
size(32).save(HERE / 'tray.png')
size(64).save(HERE.parent / 'public' / 'favicon.png')
sizes = [16, 24, 32, 48, 64, 128, 256]
size(256).save(HERE / 'icon.ico', sizes=[(n, n) for n in sizes], append_images=[size(n) for n in sizes[:-1]])
print('icons ok')
