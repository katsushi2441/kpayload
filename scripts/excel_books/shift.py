"""シフト表（1か月・人×日）。勤務の記号（早・中・遅…）を選ぶと、人ごとの出勤日数・労働時間、日ごとの人数と過不足を出す。
根拠は data/excel/materials（労働基準法第32条・第32条の2・第34条・第35条）。
"""
import datetime as dt
from calendar import monthrange

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, GRAY, IN, RIGHT, a4, cell, finish, head, howto_sheet, list_validation, merge)

YEAR, MONTH = 2027, 1
STAFF0, STAFF_N = 6, 15            # 人の行 6〜20
DAY0 = 2                           # B 列が1日
SUM_COL = DAY0 + 31                # AG: 出勤日数
KINDS = [  # 記号, 名前, 始業(時), 終業(時), 休憩(時)
    ("早", "早番", 7, 16, 1), ("中", "中番", 10, 19, 1), ("遅", "遅番", 13, 22, 1), ("短", "短時間", 9, 14, 0),
    ("休", "公休", None, None, None), ("有", "有給休暇", None, None, None),
]
KROW0, KROWS = 3, 8                # 勤務の種類の行 3〜10（空き2行）
NAMES = ["山田", "佐藤", "鈴木", "田中", "伊藤"]
NEED = 3                           # 記入例の必要人数（毎日）


def sample_code(i, day):
    wd = dt.date(YEAR, MONTH, day).weekday()   # 月=0
    if i == 4:
        return "休" if wd >= 5 else "短"
    if i == 1 and day == 15:
        return "有"
    return ["早", "中", "遅", "休", "早", "中", "休"][(day + i * 2) % 7]


def hours(code):
    for k, _n, s, e, b in KINDS:
        if k == code and s is not None:
            return (e - s) % 24 - b
    return 0


def _checks():
    days = monthrange(YEAR, MONTH)[1]
    out = [("シフト表", "B4", 46388.0), ("シフト表", "B5", "金"), ("シフト表", "AH2", round(days * 40 / 7, 6))]
    for i in range(len(NAMES)):
        codes = [sample_code(i, d) for d in range(1, days + 1)]
        r = STAFF0 + i
        out.append(("シフト表", f"{L(SUM_COL)}{r}", sum(1 for c in codes if hours(c) > 0)))
        out.append(("シフト表", f"{L(SUM_COL + 1)}{r}", float(sum(hours(c) for c in codes))))
        out.append(("シフト表", f"{L(SUM_COL + 2)}{r}", codes.count("休")))
    for d in (1, 2, 15):
        col = L(DAY0 + d - 1)
        codes = [sample_code(i, d) for i in range(len(NAMES))]
        work = sum(1 for c in codes if hours(c) > 0)
        out += [("シフト表", f"{col}22", codes.count("早")), ("シフト表", f"{col}26", work), ("シフト表", f"{col}28", work - NEED)]
    out.append(("勤務の種類", "F3", 8 / 24))
    out.append(("勤務の種類", "F6", 5 / 24))
    out.append(("勤務の種類", "F7", 0))
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "シフト表"
    km = wb.create_sheet("勤務の種類")
    # ---- 勤務の種類（記号の一覧）
    for col, w in zip("ABCDEF", (8, 14, 9, 9, 9, 11)):
        km.column_dimensions[col].width = w
    merge(km, "A1:F1", "勤務の種類（ここに記号を足すとシフト表の一覧に出ます）", bold=True, size=12, border=False)
    for col, t in zip("ABCDEF", ("記号", "名前", "始業", "終業", "休憩", "労働時間")):
        head(km, f"{col}2", t)
    for j in range(KROWS):
        r = KROW0 + j
        k = KINDS[j] if j < len(KINDS) else (None,) * 5
        cell(km, f"A{r}", k[0], fill=IN, align=CENTER, bold=True)
        cell(km, f"B{r}", k[1], fill=IN)
        for col, v in zip("CDE", k[2:]):
            cell(km, f"{col}{r}", None if v is None else v / 24, fill=IN, fmt="h:mm", align=CENTER)
        cell(km, f"F{r}", f'=IF(OR(C{r}="",D{r}=""),0,MOD(D{r}-C{r},1)-N(E{r}))', fill=CALC, fmt="[h]:mm", align=CENTER)
    km_codes = f"勤務の種類!$A${KROW0}:$A${KROW0 + KROWS - 1}"
    km_hours = f"勤務の種類!$F${KROW0}:$F${KROW0 + KROWS - 1}"

    # ---- シフト表
    ws.column_dimensions["A"].width = 11
    for d in range(31):
        ws.column_dimensions[L(DAY0 + d)].width = 3.6
    for j, w in enumerate((7, 8, 6)):
        ws.column_dimensions[L(SUM_COL + j)].width = w
    last_col = L(SUM_COL + 2)
    merge(ws, f"A1:{last_col}1", "シ フ ト 表", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 28
    cell(ws, "A2", "年・月", fill=GRAY, align=CENTER)
    merge(ws, "B2:C2", YEAR, fill=IN, align=CENTER)
    cell(ws, "D2", "年", border=False)
    merge(ws, "E2:F2", MONTH, fill=IN, align=CENTER)
    cell(ws, "G2", "月", border=False)
    merge(ws, f"V2:{L(SUM_COL)}2", "1か月単位の変形労働時間制の総枠（時間）", fill=GRAY, size=9, align=CENTER)
    cell(ws, f"{L(SUM_COL + 1)}2", "=DAY(EOMONTH(DATE($B$2,$E$2,1),0))*40/7", fill=CALC, fmt="0.0", align=CENTER)

    head(ws, "A4", "日")
    head(ws, "A5", "曜日")
    for d in range(1, 32):
        col = L(DAY0 + d - 1)
        cell(ws, f"{col}4", f'=IF({d}<=DAY(EOMONTH(DATE($B$2,$E$2,1),0)),DATE($B$2,$E$2,{d}),"")', fill=CALC, fmt="d", align=CENTER, size=9)
        cell(ws, f"{col}5", f'=IF({col}4="","",CHOOSE(WEEKDAY({col}4),"日","月","火","水","木","金","土"))', fill=CALC, align=CENTER, size=9)
    for j, t in enumerate(("出勤日数", "労働時間", "公休")):
        merge(ws, f"{L(SUM_COL + j)}4:{L(SUM_COL + j)}5", t, fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF", bold=True, align=CENTER, size=9)

    days = monthrange(YEAR, MONTH)[1]
    for i in range(STAFF_N):
        r = STAFF0 + i
        cell(ws, f"A{r}", NAMES[i] if i < len(NAMES) else None, fill=IN)
        for d in range(1, 32):
            v = sample_code(i, d) if i < len(NAMES) and d <= days else None
            cell(ws, f"{L(DAY0 + d - 1)}{r}", v, fill=IN, align=CENTER, size=10)
        row = f"B{r}:{L(DAY0 + 30)}{r}"
        cell(ws, f"{L(SUM_COL)}{r}", f"=SUMPRODUCT(COUNTIF({row},{km_codes})*({km_hours}>0))", fill=CALC, align=CENTER)
        cell(ws, f"{L(SUM_COL + 1)}{r}", f"=SUMPRODUCT(COUNTIF({row},{km_codes}),{km_hours})*24", fill=CALC, fmt="0.0", align=CENTER)
        cell(ws, f"{L(SUM_COL + 2)}{r}", f'=COUNTIF({row},"休")', fill=CALC, align=CENTER)
    staff_last = STAFF0 + STAFF_N - 1
    list_validation(ws, f"B{STAFF0}:{L(DAY0 + 30)}{staff_last}", "=" + km_codes, "勤務の記号を選んでください")

    # ---- 日ごとの人数（22〜25: 記号ごと、26: 出勤人数、27: 必要人数、28: 過不足）
    for j, code in enumerate(("早", "中", "遅", "短")):
        r = 22 + j
        cell(ws, f"A{r}", code, fill=GRAY, align=CENTER, bold=True)
        for d in range(31):
            col = L(DAY0 + d)
            cell(ws, f"{col}{r}", f"=COUNTIF({col}${STAFF0}:{col}${staff_last},$A{r})", fill=CALC, align=CENTER, size=9)
    cell(ws, "A26", "出勤人数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "A27", "必要人数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "A28", "過不足", fill=GRAY, align=CENTER, size=9)
    for d in range(31):
        col = L(DAY0 + d)
        cell(ws, f"{col}26", f"=SUMPRODUCT(COUNTIF({col}{STAFF0}:{col}{staff_last},{km_codes})*({km_hours}>0))", fill=CALC, align=CENTER, size=9)
        cell(ws, f"{col}27", NEED if d < days else None, fill=IN, align=CENTER, size=9)
        cell(ws, f"{col}28", f'=IF({col}27="","",{col}26-{col}27)', fill=CALC, align=CENTER, size=9)
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add(f"B28:{L(DAY0 + 30)}28", FormulaRule(formula=['AND(ISNUMBER(B28),B28<0)'], fill=red))
    ws.conditional_formatting.add(f"{L(SUM_COL + 1)}{STAFF0}:{L(SUM_COL + 1)}{staff_last}",
                                  FormulaRule(formula=[f"{L(SUM_COL + 1)}{STAFF0}>${L(SUM_COL + 1)}$2"], fill=red))
    # 土日の列に色
    grid = f"B4:{L(DAY0 + 30)}{staff_last}"
    ws.conditional_formatting.add(grid, FormulaRule(formula=['B$5="日"'], fill=PatternFill("solid", fgColor="FBE3E3")))
    ws.conditional_formatting.add(grid, FormulaRule(formula=['B$5="土"'], fill=PatternFill("solid", fgColor="E1ECFA")))
    ws.conditional_formatting.add(grid, FormulaRule(formula=['B4="休"'], fill=PatternFill("solid", fgColor="DDE3E5")))

    merge(ws, f"A30:{last_col}31", "過不足が赤い日は、必要人数に足りていません。労働時間が赤い人は、右上の総枠（暦日数×40÷7）を超えています。"
          "総枠は1か月単位の変形労働時間制を就業規則か労使協定で定めている場合の上限の目安で、制度を使っていないときは1日8時間・週40時間で見ます。", border=False, size=9)
    ws.freeze_panes = f"B{STAFF0}"
    a4(ws, f"A1:{last_col}31", landscape=True)

    howto_sheet(wb, "シフト表テンプレートの使い方", [
        "■ 入力するところ",
        "年・月、人の名前、日ごとの勤務の記号（一覧から選ぶ）、日ごとの必要人数。",
        "勤務の記号は「勤務の種類」シートで決めます。始業・終業・休憩を入れると、労働時間が MOD(終業−始業,1)−休憩 で出ます。空きの行に記号を足すと、シフト表の一覧にも出ます。",
        "■ 計算されるところ",
        "出勤日数＝SUMPRODUCT(COUNTIF(その人の行, 記号の一覧)*(労働時間>0))。労働時間が0の記号（公休・有休）は数えません。",
        "労働時間（月）＝SUMPRODUCT(COUNTIF(その人の行, 記号の一覧), 記号ごとの労働時間)×24。",
        "日ごとの人数は COUNTIF、出勤人数は労働時間のある記号の人数、過不足＝出勤人数−必要人数。足りない日は赤くなります。",
        "■ 労働時間のきまり（労働基準法）",
        "1日8時間・週40時間を超えて働かせることはできません（第32条。超えるには36協定などが要ります）。",
        "労働時間が6時間を超えるときは45分以上、8時間を超えるときは1時間以上の休憩を、勤務の途中に与えます（第34条）。",
        "休日は毎週1回以上、または4週間に4日以上（第35条）。",
        "1か月単位の変形労働時間制（第32条の2）を就業規則か労使協定で定めると、1か月を平均して週40時間以内なら、特定の日に8時間を超えるシフトが組めます。総枠の目安は 暦日数×40÷7 時間です。",
    ])
    return finish(wb)
