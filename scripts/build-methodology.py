"""Build the Google Docs import file. Python is not needed by the web app."""
from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "docs" / "methodology.md"
OUTPUT = ROOT / "artifacts" / "Proofr_Outreach_Methodology.docx"
doc = Document()
section = doc.sections[0]
section.page_width, section.page_height = Inches(8.5), Inches(11)
section.top_margin = section.bottom_margin = section.left_margin = section.right_margin = Inches(1)
for name in ["Normal", "Title", "Heading 1", "Heading 2", "Header", "Footer"]:
    style = doc.styles[name]
    style.font.name = "Times New Roman"
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for attr in ["asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"]:
        fonts.attrib.pop(qn("w:" + attr), None)
    fonts.set(qn("w:ascii"), "Times New Roman")
    fonts.set(qn("w:hAnsi"), "Times New Roman")
    style.font.color.rgb = RGBColor(0, 0, 0)
normal = doc.styles["Normal"]
normal.font.size = Pt(12)
normal.paragraph_format.line_spacing = 1.1
normal.paragraph_format.space_after = Pt(6)
doc.styles["Title"].font.size = Pt(18)
doc.styles["Title"].paragraph_format.space_after = Pt(10)
for border in doc.styles["Title"].element.xpath("./w:pPr/w:pBdr/w:bottom"):
    border.set(qn("w:val"), "nil")
heading = doc.styles["Heading 1"]
heading.font.size = Pt(15)
heading.paragraph_format.space_before = Pt(13)
heading.paragraph_format.space_after = Pt(6)
heading.paragraph_format.keep_with_next = True

def inline(paragraph, text):
    cursor = 0
    for match in re.finditer(r"\[([^\]]+)\]\((https?://[^)]+)\)", text):
        paragraph.add_run(text[cursor:match.start()])
        link = OxmlElement("w:hyperlink")
        link.set(qn("r:id"), paragraph.part.relate_to(match[2], RT.HYPERLINK, is_external=True))
        run, props = OxmlElement("w:r"), OxmlElement("w:rPr")
        color = OxmlElement("w:color"); color.set(qn("w:val"), "254F3D"); props.append(color)
        underline = OxmlElement("w:u"); underline.set(qn("w:val"), "single"); props.append(underline)
        run.append(props)
        node = OxmlElement("w:t"); node.text = match[1]; run.append(node)
        link.append(run); paragraph._p.append(link)
        cursor = match.end()
    paragraph.add_run(text[cursor:])

def table(lines):
    rows = [[cell.strip() for cell in line.strip().strip("|").split("|")] for line in lines]
    rows = [row for row in rows if not all(re.fullmatch(r"[-: ]+", cell) for cell in row)]
    t = doc.add_table(rows=1, cols=len(rows[0]))
    t.style = "Table Grid"; t.autofit = False
    borders = OxmlElement("w:tblBorders")
    for edge in ["top", "left", "bottom", "right", "insideH", "insideV"]:
        rule = OxmlElement("w:" + edge)
        for key, value in [("val", "single"), ("sz", "4"), ("color", "D9D9D9")]:
            rule.set(qn("w:" + key), value)
        borders.append(rule)
    t._tbl.tblPr.append(borders)
    widths = [2.2, 0.9, 1.8, 1.6] if len(rows[0]) == 4 else [2.2, 0.8, 3.5]
    for column, width in zip(t.columns, widths): column.width = Inches(width)
    for index, values in enumerate(rows):
        cells = t.rows[0].cells if index == 0 else t.add_row().cells
        for col, (cell, text) in enumerate(zip(cells, values)):
            cell.width = Inches(widths[col]); cell.vertical_alignment = 0
            p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.space_before = Pt(4); p.paragraph_format.line_spacing = 1.0
            run = p.add_run(text); run.font.name = "Times New Roman"; run.font.size = Pt(11)
            if index == 0:
                run.bold = True
                shading = OxmlElement("w:shd"); shading.set(qn("w:fill"), "E8ECE8"); cell._tc.get_or_add_tcPr().append(shading)
            elif (col > 0 and len(rows[0]) == 4) or (col == 1 and len(rows[0]) == 3):
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        props = t.rows[index]._tr.get_or_add_trPr()
        props.append(OxmlElement("w:cantSplit"))
        if index == 0:
            repeat = OxmlElement("w:tblHeader"); repeat.set(qn("w:val"), "true"); props.append(repeat)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)

lines = SOURCE.read_text().splitlines()
index = 0
while index < len(lines):
    line = lines[index].strip()
    if not line: index += 1; continue
    if line.startswith("| "):
        group = []
        while index < len(lines) and lines[index].strip().startswith("|"):
            group.append(lines[index]); index += 1
        table(group); continue
    if line.startswith("# "): doc.add_paragraph(line[2:], style="Title")
    elif line.startswith("## "): doc.add_paragraph(line[3:], style="Heading 1")
    else:
        paragraph = doc.add_paragraph(); inline(paragraph, line)
        paragraph.paragraph_format.widow_control = True
        if line.startswith("Prepared "):
            for run in paragraph.runs: run.font.size = Pt(10)
    index += 1
footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run("Page ").font.size = Pt(10)
field = OxmlElement("w:fldSimple"); field.set(qn("w:instr"), "PAGE"); footer._p.append(field)
doc.core_properties.title = "Proofr Outreach methodology"
doc.core_properties.author = "Proofr Outreach"
doc.core_properties.last_modified_by = "Proofr Outreach"
doc.core_properties.comments = ""
OUTPUT.parent.mkdir(exist_ok=True)
doc.save(OUTPUT)
print(OUTPUT)
