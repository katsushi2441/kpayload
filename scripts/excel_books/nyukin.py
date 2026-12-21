"""入金管理表（請求ごとの入金・残高・期限超過）。2026-12-22。
根拠は data/excel/materials/11_group_b.md（民法第166条の債権の消滅時効）。

「基準日」を1か所に置き、期限超過と超過日数はそこから数える（TODAY() を使うと開くたびに結果が変わり、
いつ時点の表か分からなくなるため。今日で見たいときは基準日に =TODAY() を入れる）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, finish, head, howto_sheet, merge)

FIRST, LAST = 6, 305
D = dt.date
BASE = D(2027, 2, 15)
SAMPLE = [  # 請求番号, 取引先, 請求日, 請求額, 支払期限, 入金日, 入金額, 差引き, 備考
    ("INV-0101", "〇〇商事", D(2027, 1, 31), 110000, D(2027, 2, 28), D(2027, 2, 10), 110000, None, None),
    ("INV-0102", "△△工業", D(2027, 1, 31), 55000, D(2027, 2, 10), None, None, None, "2/16 電話で確認する"),
    ("INV-0103", "□□食品", D(2027, 1, 31), 64800, D(2027, 2, 28), D(2027, 2, 14), 64140, 660, "振込手数料を差し引いて入金"),
    ("INV-0104", "◇◇設計", D(2027, 1, 31), 215600, D(2027, 2, 28), D(2027, 2, 12), 100000, None, "残りは2月末と連絡あり"),
    ("INV-0105", "〇〇商事", D(2027, 2, 10), 33000, D(2027, 3, 31), None, None, None, None),
    ("INV-0012", "☆☆不動産", D(2026, 12, 31), 66000, D(2027, 1, 31), None, None, None, "催促のメール 2/3 送信済み"),
]
CLIENTS = ["〇〇商事", "△△工業", "□□食品", "◇◇設計", "☆☆不動産"]

CHECKS = [
    ("入金管理表", "I6", 0), ("入金管理表", "J6", "入金済"), ("入金管理表", "K6", ""),
    ("入金管理表", "I7", 55000), ("入金管理表", "J7", "期限超過"), ("入金管理表", "K7", 5),
    ("入金管理表", "I8", 0), ("入金管理表", "J8", "入金済"),
    ("入金管理表", "I9", 115600), ("入金管理表", "J9", "一部入金"),
    ("入金管理表", "I10", 33000), ("入金管理表", "J10", "未入金"), ("入金管理表", "K10", ""),
    ("入金管理表", "I11", 66000), ("入金管理表", "J11", "期限超過"), ("入金管理表", "K11", 15),
    ("入金管理表", "I12", ""), ("入金管理表", "J12", ""),
    ("入金管理表", "E2", 544400), ("入金管理表", "G2", 274140), ("入金管理表", "I2", 269600),
    ("入金管理表", "E3", 4), ("入金管理表", "G3", 121000), ("入金管理表", "I3", 2),
    ("取引先別", "B4", 143000), ("取引先別", "C4", 33000), ("取引先別", "D4", 0), ("取引先別", "E4", 0),
    ("取引先別", "B5", 55000), ("取引先別", "C5", 55000), ("取引先別", "D5", 55000), ("取引先別", "E5", 1),
    ("取引先別", "C7", 115600), ("取引先別", "D8", 66000), ("取引先別", "C14", 269600),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "入金管理表"
    for i, w in enumerate((11, 14, 11, 12, 11, 11, 12, 12, 12, 10, 7, 22)):
        ws.column_dimensions[L(i + 1)].width = w
    merge(ws, "A1:L1", "入 金 管 理 表", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A2", "基準日", fill=GRAY, align=CENTER)
    merge(ws, "B2:C2", BASE, fill=IN, fmt=DATE_JA, align=CENTER)
    merge(ws, "A3:C3", "期限超過はこの日で判定します", border=False, size=9)
    I = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    cell(ws, "D2", "請求の合計", fill=GRAY, align=CENTER, size=9)
    cell(ws, "E2", f"=SUM({I('D')})", fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "F2", "入金の合計", fill=GRAY, align=CENTER, size=9)
    cell(ws, "G2", f"=SUM({I('G')})", fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "H2", "未入金の残高", fill=GRAY, align=CENTER, size=9)
    cell(ws, "I2", f"=SUM({I('I')})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "D3", "残高のある件数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "E3", f'=COUNTIF({I("I")},">0")', fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "F3", "期限超過の残高", fill=GRAY, align=CENTER, size=9)
    cell(ws, "G3", f'=SUMIF({I("J")},"期限超過",{I("I")})', fill=CALC, fmt=NUM, align=RIGHT, bold=True, color="B42318")
    cell(ws, "H3", "期限超過の件数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "I3", f'=COUNTIF({I("J")},"期限超過")', fill=CALC, fmt=NUM, align=RIGHT)

    heads = ("請求番号", "取引先", "請求日", "請求額（税込）", "支払期限", "入金日", "入金額", "差引き\n（手数料など）", "残高", "状態", "超過日数", "備考")
    for i, t in enumerate(heads):
        head(ws, f"{L(i + 1)}5", t)
    ws.row_dimensions[5].height = 40
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 9
        cell(ws, f"A{r}", s[0], fill=IN, align=CENTER, size=9)
        cell(ws, f"B{r}", s[1], fill=IN)
        cell(ws, f"C{r}", s[2], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"D{r}", s[3], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"E{r}", s[4], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"F{r}", s[5], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"G{r}", s[6], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", s[7], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"I{r}", f'=IF(D{r}="","",D{r}-N(G{r})-N(H{r}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"J{r}", f'=IF(D{r}="","",IF(I{r}<=0,"入金済",IF(AND(E{r}<>"",$B$2>E{r}),"期限超過",IF(N(G{r})>0,"一部入金","未入金"))))',
             fill=CALC, align=CENTER)
        cell(ws, f"K{r}", f'=IF(J{r}="期限超過",$B$2-E{r},"")', fill=CALC, fmt="0", align=CENTER)
        cell(ws, f"L{r}", s[8], fill=IN, size=9)
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add(f"A{FIRST}:L{LAST}", FormulaRule(formula=[f'$J{FIRST}="期限超過"'], fill=red))
    ws.conditional_formatting.add(f"A{FIRST}:L{LAST}", FormulaRule(formula=[f'$J{FIRST}="入金済"'], font=Font(color="7A868C")))
    ws.freeze_panes = f"A{FIRST}"
    ws.auto_filter.ref = f"A5:L{LAST}"
    a4(ws, f"A1:L{LAST}", landscape=True)
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = "5:5"

    tb = wb.create_sheet("取引先別")
    for col, w in zip("ABCDE", (16, 14, 14, 14, 10)):
        tb.column_dimensions[col].width = w
    merge(tb, "A1:E1", "取引先別の残高（入金管理表から自動）", bold=True, size=14, border=False)
    for col, t in zip("ABCDE", ("取引先", "請求の合計", "残高", "うち期限超過", "超過の件数")):
        head(tb, f"{col}3", t)
    src = lambda c: f"入金管理表!$" + c + f"${FIRST}:$" + c + f"${LAST}"  # noqa: E731
    for i in range(10):
        r = 4 + i
        cell(tb, f"A{r}", CLIENTS[i] if i < len(CLIENTS) else None, fill=IN)
        cell(tb, f"B{r}", f'=IF(A{r}="","",SUMIF({src("B")},A{r},{src("D")}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(tb, f"C{r}", f'=IF(A{r}="","",SUMIF({src("B")},A{r},{src("I")}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(tb, f"D{r}", f'=IF(A{r}="","",SUMIFS({src("I")},{src("B")},A{r},{src("J")},"期限超過"))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(tb, f"E{r}", f'=IF(A{r}="","",COUNTIFS({src("B")},A{r},{src("J")},"期限超過"))', fill=CALC, fmt=NUM, align=RIGHT)
    cell(tb, "A14", "合計", fill=GRAY, align=CENTER, bold=True)
    for col in "BCD":
        cell(tb, f"{col}14", f"=SUM({col}4:{col}13)", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(tb, "E14", "=SUM(E4:E13)", fill=CALC, fmt=NUM, align=RIGHT)
    merge(tb, "A16:E17", "取引先の名前は入金管理表と同じ表記で入れてください。合計の残高が入金管理表の「未入金の残高」と合わないときは、ここに載っていない取引先があります。", border=False, size=9)
    a4(tb, "A1:E17")

    howto_sheet(wb, "入金管理表テンプレートの使い方", [
        "■ 入力するところ",
        "基準日（期限超過を判定する日）。請求ごとに1行で、請求番号・取引先・請求日・請求額（税込）・支払期限。入金があったら入金日・入金額、振込手数料などを差し引かれて入金されたときは、その額を「差引き」に入れます。",
        "基準日を開いた日にしたいときは、基準日の欄に =TODAY() と入れてください。記入例は日付を固定してあります。",
        "■ 計算されるところ",
        "残高＝請求額−入金額−差引き。状態は、残高が0以下なら「入金済」、基準日が支払期限を過ぎていれば「期限超過」、一部だけ入っていれば「一部入金」、それ以外は「未入金」。",
        "超過日数＝基準日−支払期限（期限超過の行だけ）。期限超過の行は赤くなり、入金済の行は文字が薄くなります。",
        "上の段に、請求の合計・入金の合計・未入金の残高・期限超過の残高と件数を出します。「取引先別」シートでは、取引先ごとの残高と期限超過を SUMIF / SUMIFS で出します。",
        "■ 1回の入金で複数の請求をまとめて払われたとき",
        "入金額をそれぞれの請求の行に分けて入れてください。どの請求に充てたかが分からないまま1行にまとめると、残高が合わなくなります。",
        "■ 振込手数料の差引き",
        "相手が振込手数料を差し引いて払ってきたとき、それを認めるかどうかは取引の条件次第です。認めた額だけを「差引き」に入れ、認めないなら残高に残して請求します。",
        "■ 長く入金がないとき",
        "売掛金などの債権は、権利を行使できることを知った時から5年間、または権利を行使できる時から10年間行使しないと、時効で消滅します（民法第166条）。期限超過の行は放っておかずに催促の記録を備考に残してください。",
    ])
    return finish(wb)
