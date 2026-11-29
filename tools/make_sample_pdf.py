"""Regenerate samples/sample-resume.pdf from samples/sample-resume.txt (requires reportlab)."""
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

root = Path(__file__).resolve().parent.parent
lines = (root / "samples" / "sample-resume.txt").read_text(encoding="utf-8").splitlines()
c = canvas.Canvas(str(root / "samples" / "sample-resume.pdf"), pagesize=A4)
c.setTitle("Synthetic sample resume")
w, h = A4
y = h - 56
for line in lines:
    heading = line.isupper() and len(line) < 40
    c.setFont("Helvetica-Bold" if heading or y == h - 56 else "Helvetica", 11 if heading else 10)
    if heading:
        y -= 6
    c.drawString(56, y, line.replace("•", "-"))
    y -= 15
    if y < 56:
        c.showPage(); y = h - 56
c.save()
print("wrote samples/sample-resume.pdf")
