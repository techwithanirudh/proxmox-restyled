"""sheet.py out.png cols shot…: several shots on one sheet, with their names"""
import sys, os; from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); out, cols, shots = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; W = 1900 // cols; h = int(W * 900 / 1440)
im = Image.new("RGB", (W * cols, (h + 18) * -(-len(shots) // cols)), "#888"); d = ImageDraw.Draw(im)
for i, s in enumerate(shots):
    x, y = i % cols * W, i // cols * (h + 18); im.paste(Image.open(f"{H}/out/{s}.jpg").convert("RGB").resize((W, h), Image.LANCZOS), (x, y + 18)); d.text((x + 4, y + 3), s, fill="white")
im.save(out)
