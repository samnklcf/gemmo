"""Transforme le PDF en images legeres. Usage (depuis la racine du projet) :
   pip install pymupdf pillow
   python outils/preparer_pages.py
"""
from pathlib import Path
import pymupdf
from PIL import Image

racine = Path(__file__).resolve().parent.parent
doc = pymupdf.open(racine / "catalogue.pdf")
for dossier in ("pages", "miniatures"):
    (racine / dossier).mkdir(exist_ok=True)
    for ancien in (racine / dossier).glob("*.webp"):
        ancien.unlink()

for n, page in enumerate(doc, 1):
    zoom = 1400 / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    img.save(racine / "pages" / f"{n:02}.webp", quality=78, method=6)
    img.thumbnail((240, 240))
    img.save(racine / "miniatures" / f"{n:02}.webp", quality=70)

r = doc[0].rect
(racine / "js" / "config.js").write_text(
    f"window.CATALOGUE = {{ pages: {len(doc)}, largeur: 1000, hauteur: {round(1000 * r.height / r.width)} }};\n")
print(len(doc), "pages preparees")
