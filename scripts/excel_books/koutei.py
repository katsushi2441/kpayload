"""工程表（ガントチャート）。作業ごとに開始日・日数・進捗を入れると、終了日と状態（完了・予定どおり・遅れ・未着手）が出て、
右の日付の欄に予定の帯と進んだ分の帯が条件付き書式で塗られる。法令の決まりは無い業務。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     merge)

FIRST, LAST = 6, 20        # 作業の行（15行）
DAY0, NDAYS = 9, 31        # I 列から31日
START = dt.date(2027, 2, 1)
BASE = dt.date(2027, 2, 12)
# 作業, 担当, 開始日, 日数, 進捗
SAMPLE = [
    ("現地調査・採寸", "田中", dt.date(2027, 2, 1), 2, 1),
    ("図面・見積の確定", "田中", dt.date(2027, 2, 3), 3, 1),
    ("資材の発注・納品待ち", "佐藤", dt.date(2027, 2, 5), 7, 1),
    ("既存の床・壁の撤去", "協力会社A", dt.date(2027, 2, 8), 3, 1),
    ("電気・LAN の配線", "協力会社B", dt.date(2027, 2, 11), 4, 0.25),
    ("照明器具の交換", "協力会社B", dt.date(2027, 2, 12), 2, 0.5),
    ("床・壁の仕上げ", "協力会社A", dt.date(2027, 2, 15), 6, 0),
    ("什器・家具の搬入", "佐藤", dt.date(2027, 2, 22), 2, 0),
    ("完了検査・引渡し", "田中", dt.date(2027, 2, 24), 1, 0),
]


def serial(d):
    return float((d - dt.date(1899, 12, 30)).days)


def _checks():
    out = []
    for i, (_t, _p, d, n, g) in enumerate(SAMPLE):
        r = FIRST + i
        end = d + dt.timedelta(days=n - 1)
        if g >= 1:
            st = "完了"
        elif BASE < d:
            st = "未着手"
        elif g < min(1, ((BASE - d).days + 1) / n):
            st = "遅れ"
        else:
            st = "予定どおり"
        out += [("工程表", f"F{r}", serial(end)), ("工程表", f"H{r}", st)]
    out += [("工程表", f"F{FIRST + len(SAMPLE)}", ""), ("工程表", f"H{FIRST + len(SAMPLE)}", "")]
    tot = sum(n for *_x, n, _g in SAMPLE)
    out += [("工程表", "C3", sum(n * g for *_x, n, g in SAMPLE) / tot), ("工程表", "E3", 1), ("工程表", "G3", 4)]
    out += [("工程表", "I4", serial(START)), ("工程表", f"{L(DAY0 + 30)}4", serial(START + dt.timedelta(days=30))),
            ("工程表", "I5", "月"), ("工程表", "O5", "日")]
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "工程表"
    for col, w in zip("ABCDEFGH", (4, 19, 10, 8, 5, 8, 6, 9)):
        ws.column_dimensions[col].width = w
    for d in range(NDAYS):
        ws.column_dimensions[L(DAY0 + d)].width = 3.2
    last = L(DAY0 + NDAYS - 1)
    for r in range(1, 24):
        ws.row_dimensions[r].height = 20
    merge(ws, f"A1:{last}1", "工　程　表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30

    cell(ws, "B2", "件名", fill=GRAY, align=CENTER)
    merge(ws, "C2:H2", "事務所の内装改修工事", fill=IN, bold=True)
    merge(ws, "I2:N2", "表の開始日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "O2:T2", START, fill=IN, fmt=DATE_JA, align=CENTER, size=9)
    merge(ws, "U2:X2", "基準日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "Y2:AD2", BASE, fill=IN, fmt=DATE_JA, align=CENTER, size=9)
    merge(ws, f"AE2:{last}2", "←今日にするなら =TODAY()", border=False, size=8)
    cell(ws, "B3", "全体の進捗（日数で重み付け）", fill=GRAY, align=CENTER, size=8)
    cell(ws, "C3", f'=IF(SUM(E{FIRST}:E{LAST})=0,"",SUMPRODUCT(E{FIRST}:E{LAST},G{FIRST}:G{LAST})/SUM(E{FIRST}:E{LAST}))',
         fill=CALC, fmt="0%", align=CENTER, bold=True)
    cell(ws, "D3", "遅れ", fill=GRAY, align=CENTER)
    cell(ws, "E3", f'=COUNTIF(H{FIRST}:H{LAST},"遅れ")', fill=CALC, align=CENTER, bold=True)
    cell(ws, "F3", "完了", fill=GRAY, align=CENTER)
    cell(ws, "G3", f'=COUNTIF(H{FIRST}:H{LAST},"完了")', fill=CALC, align=CENTER, bold=True)

    for col, t in zip("ABCDEFGH", ("No", "作業（工程）", "担当", "開始日", "日数", "終了日", "進捗", "状態")):
        merge(ws, f"{col}4:{col}5", t, fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF", bold=True, align=CENTER)
    for d in range(NDAYS):
        col = L(DAY0 + d)
        cell(ws, f"{col}4", f"=$O$2+{d}", fill=CALC, fmt="d", align=CENTER, size=8)
        cell(ws, f"{col}5", f'=CHOOSE(WEEKDAY({col}4),"日","月","火","水","木","金","土")', fill=CALC, align=CENTER, size=8)

    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 5
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN)
        cell(ws, f"C{r}", s[1], fill=IN, size=9)
        cell(ws, f"D{r}", s[2], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, align=CENTER)
        cell(ws, f"F{r}", f'=IF(OR(D{r}="",E{r}=""),"",D{r}+E{r}-1)', fill=CALC, fmt="m/d", align=CENTER)
        cell(ws, f"G{r}", s[4], fill=IN, fmt="0%", align=CENTER)
        cell(ws, f"H{r}", f'=IF(OR(D{r}="",E{r}=""),"",IF(N(G{r})>=1,"完了",IF($Y$2<D{r},"未着手",'
                          f'IF(N(G{r})<MIN(1,($Y$2-D{r}+1)/E{r}),"遅れ","予定どおり"))))', fill=CALC, align=CENTER, size=9)
        for d in range(NDAYS):
            cell(ws, f"{L(DAY0 + d)}{r}", None, align=CENTER)
    custom_validation(ws, f"E{FIRST}:E{LAST}", f"=AND(ISNUMBER(E{FIRST}),E{FIRST}>=1)", "日数は1以上の数を入れてください。")
    custom_validation(ws, f"G{FIRST}:G{LAST}", f"=AND(G{FIRST}>=0,G{FIRST}<=1)", "進捗は 0%〜100% で入れてください。")

    grid = f"I{FIRST}:{last}{LAST}"
    rules = [  # 先に足したものが優先
        (f'AND($D{FIRST}<>"",ISNUMBER($F{FIRST}),I$4>=$D{FIRST},I$4<$D{FIRST}+ROUND($E{FIRST}*N($G{FIRST}),0))', "0A726B"),
        (f'AND($D{FIRST}<>"",ISNUMBER($F{FIRST}),I$4>=$D{FIRST},I$4<=$F{FIRST},$H{FIRST}="遅れ")', "F2A7A7"),
        (f'AND($D{FIRST}<>"",ISNUMBER($F{FIRST}),I$4>=$D{FIRST},I$4<=$F{FIRST})', "9ED9D2"),
        ("I$4=$Y$2", "FBE3E3"),
        ('OR(I$5="土",I$5="日")', "E6EAEC"),
    ]
    for f, color in rules:
        ws.conditional_formatting.add(grid, FormulaRule(formula=[f], fill=PatternFill("solid", fgColor=color)))
    ws.conditional_formatting.add(f"I4:{last}5", FormulaRule(formula=["I$4=$Y$2"], fill=PatternFill("solid", fgColor="F6C1C1")))
    status = f"H{FIRST}:H{LAST}"
    ws.conditional_formatting.add(status, FormulaRule(formula=[f'H{FIRST}="遅れ"'], fill=PatternFill("solid", fgColor="F6C1C1")))
    ws.conditional_formatting.add(status, FormulaRule(formula=[f'H{FIRST}="完了"'], fill=PatternFill("solid", fgColor="DDE3E5")))

    merge(ws, f"A22:{last}23", "帯の色: 濃い緑＝進んだ分（日数×進捗）／薄い緑＝予定の期間／赤い帯＝遅れている作業の期間／薄い赤の列＝基準日／灰色＝土日。"
          "状態は、基準日までに進んでいるはずの割合（経過日数÷日数）より進捗が少ないと「遅れ」になります。", border=False, size=9)
    ws["A22"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = f"I{FIRST}"
    a4(ws, f"A1:{last}23", landscape=True)

    howto_sheet(wb, "工程表テンプレートの使い方", [
        "■ 入力するところ",
        "件名・表の開始日・基準日、作業ごとの作業名・担当・開始日・日数・進捗（0%〜100%）。",
        "表の開始日を変えると、右の31日分の日付と曜日がずれて並び直します。1か月より長い工事は、シートをコピーして開始日を1か月ずつずらしてください。",
        "基準日は進み具合を見る日です。いつも今日で見たいときは、基準日の欄に =TODAY() と入れてください（記入例では日付を固定しています）。",
        "■ 計算されるところ",
        "終了日＝開始日＋日数−1（土日も1日と数えます）。土日を除いて数えたいときは、終了日の式を =WORKDAY(D6,E6-1) に替えてください。",
        "状態: 進捗が100%なら「完了」、基準日が開始日より前なら「未着手」、進捗が（基準日−開始日＋1）÷日数 より少なければ「遅れ」、それ以外は「予定どおり」。",
        "全体の進捗＝SUMPRODUCT(日数, 進捗)÷日数の合計。長い作業ほど重く数えます。",
        "■ ガントの帯（条件付き書式）",
        "右の日付の欄には何も入力しません。条件付き書式が、開始日から終了日までを薄い緑、進んだ分（日数×進捗の日数）を濃い緑で塗ります。遅れている作業の残りは赤い帯になります。",
        "帯の色を変えたいときは「ホーム」→「条件付き書式」→「ルールの管理」で変えられます。",
        "■ 行を足すとき",
        "作業の行の途中で行を挿入し、上の行をコピーして貼り付けてください。数式と帯の書式も一緒に入ります。",
        "■ 前の作業が終わらないと始められない作業",
        "開始日に =F6+1 のように前の作業の終了日を参照する式を入れると、前の作業の日数を変えたときに後ろの作業も一緒にずれます。",
    ])
    return finish(wb)
