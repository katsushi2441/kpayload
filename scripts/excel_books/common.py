"""業務のエクセル表（exbridge.jp/excel/）の xlsx を作る共通部品。2026-12-22。

業務ごとに scripts/excel_books/<slug>.py を1つ置き、次の2つを持たせる（make_excel_files.py が読む）:
  build() -> openpyxl.Workbook      … 配る xlsx（記入例の行つき・マクロなし）
  CHECKS: list[(シート名, セル, 期待値)] … LibreOffice で再計算したあとの値の検算（数・文字・None）
                                         時刻・時間は「日の割合」（1時間=1/24）で書く
色の決まり（全業務で同じ。ページの「作り方」にも同じ説明を書く）:
  入力欄 = 薄い黄色（IN）／数式の欄 = 薄い水色（CALC）で、数式の欄はシートの保護はしない（利用者が直せるように）
  見出し = 濃い緑に白字（HEAD）
"""
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

FONT = "游ゴシック"
IN = PatternFill("solid", fgColor="FFF6D5")
CALC = PatternFill("solid", fgColor="E7F3F6")
HEAD = PatternFill("solid", fgColor="0A726B")
GRAY = PatternFill("solid", fgColor="EEF1F2")
THIN = Side(style="thin", color="9AA9AE")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)
RIGHT = Alignment(horizontal="right", vertical="center")

YEN = '"¥"#,##0'
NUM = "#,##0"
HM = "[h]:mm"
DATE_JA = 'yyyy"年"m"月"d"日"'


def font(size=10.5, bold=False, color="12202F"):
    return Font(name=FONT, size=size, bold=bold, color=color)


def cell(ws, ref, value=None, *, fill=None, fmt=None, bold=False, size=10.5, align=None, border=True, color="12202F"):
    c = ws[ref]
    if value is not None:
        c.value = value
    c.font = font(size, bold, color)
    if fill is not None:
        c.fill = fill
    if fmt:
        c.number_format = fmt
    c.alignment = align or LEFT
    if border:
        c.border = BOX
    return c


def merge(ws, rng, value=None, **kw):
    first = rng.split(":")[0]
    ws.merge_cells(rng)
    # 結合した範囲の枠線は全部のセルに付けないと、印刷で途切れる
    if kw.get("border", True):
        for row in ws[rng]:
            for c in row:
                c.border = BOX
                if kw.get("fill") is not None:
                    c.fill = kw["fill"]
    return cell(ws, first, value, **kw)


def head(ws, ref, value):
    return cell(ws, ref, value, fill=HEAD, bold=True, color="FFFFFF", align=CENTER)


def list_validation(ws, rng, items_or_formula, prompt=None):
    f = items_or_formula if items_or_formula.startswith("=") else '"' + items_or_formula + '"'
    dv = DataValidation(type="list", formula1=f, allow_blank=True)
    if prompt:
        dv.prompt, dv.showInputMessage = prompt, True
    dv.error, dv.showErrorMessage = "一覧から選んでください。", True
    ws.add_data_validation(dv)
    dv.add(rng)
    return dv


def custom_validation(ws, rng, formula, error):
    dv = DataValidation(type="custom", formula1=formula, allow_blank=True)
    dv.error, dv.showErrorMessage = error, True
    ws.add_data_validation(dv)
    dv.add(rng)
    return dv


def a4(ws, area, landscape=False):
    ws.print_area = area
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = "landscape" if landscape else "portrait"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 1
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_options.horizontalCentered = True
    ws.page_margins.left = ws.page_margins.right = 0.5
    ws.page_margins.top = ws.page_margins.bottom = 0.6


def howto_sheet(wb, title, lines):
    """2枚目の「使い方」シート。lines は1行1項目（先頭が「■」なら見出し）。"""
    ws = wb.create_sheet("使い方")
    ws.column_dimensions["A"].width = 100
    cell(ws, "A1", title, bold=True, size=14, border=False)
    for i, t in enumerate(lines, start=3):
        c = cell(ws, f"A{i}", t, border=False, bold=t.startswith("■"))
        c.alignment = Alignment(wrap_text=True, vertical="top")
    cell(ws, f"A{len(lines) + 4}", "色の意味: 薄い黄色＝入力する欄／薄い水色＝数式で計算する欄（上書きすると計算されなくなります）", border=False)
    cell(ws, f"A{len(lines) + 5}", "作成: 株式会社エクスブリッジ（https://exbridge.jp/excel/）", border=False, color="5A6A72")
    return ws


def finish(wb):
    # Excel で開いたときに必ず計算し直させる（openpyxl は計算済みの値を書かないため）
    wb.calculation.fullCalcOnLoad = True
    wb.properties.creator = "株式会社エクスブリッジ"
    return wb
