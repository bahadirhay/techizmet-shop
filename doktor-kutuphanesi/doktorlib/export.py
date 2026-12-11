from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

def write_sheet(path, title, cols, rows, filter_col=False, link_col=None):
    wb = Workbook(write_only=False); ws = wb.active; ws.title = title
    ws.append([c[0] for c in cols])
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
        c.alignment = Alignment(vertical="center", wrap_text=True)
    for r in rows:
        ws.append([r.get(c[1], "") for c in cols])
    for i, c in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(i)].width = c[2]
        if link_col and c[1] == link_col:
            for row in range(2, ws.max_row + 1):
                cell = ws.cell(row, i)
                if str(cell.value or "").startswith("http"):
                    cell.hyperlink = cell.value; cell.font = Font(color="0563C1", underline="single")
    ws.freeze_panes = "A2"
    if filter_col:
        ws.auto_filter.ref = ws.dimensions
    wb.save(path)
