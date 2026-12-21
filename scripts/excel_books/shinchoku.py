"""進捗管理表（ガントチャートつき）。作業ごとの開始予定・終了予定・進捗率（実績）を入れると、基準日の時点で予定ならどこまで進んでいるはずか、
遅れているかどうか、全体の進捗（日数で重みづけ）が出て、右に6週間分の線表（ガントチャート）が条件付き書式で塗られる。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Border, PatternFill, Side
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, GRAY, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 7, 21     # 作業の行（15行）
G0, GN = 11, 42         # K 列から42日分
D = dt.date
SAMPLE = [
    ("要件の聞き取り", "山田", D(2027, 1, 4), D(2027, 1, 8), 1.0),
    ("画面の設計", "佐藤", D(2027, 1, 11), D(2027, 1, 15), 1.0),
    ("データベースの設計", "佐藤", D(2027, 1, 13), D(2027, 1, 22), 0.5),
    ("プログラムの作成", "鈴木", D(2027, 1, 18), D(2027, 2, 5), 0.2),
    ("テスト", "山田", D(2027, 2, 1), D(2027, 2, 10), 0),
    ("操作の説明・引き渡し", "山田", D(2027, 2, 8), D(2027, 2, 12), 0),
]

CHECKS = [
    ("進捗管理", "F7", 5), ("進捗管理", "H7", 1), ("進捗管理", "I7", "完了"),
    ("進捗管理", "F9", 10), ("進捗管理", "H9", 0.8), ("進捗管理", "I9", "遅れ"),
    ("進捗管理", "F10", 19), ("進捗管理", "H10", 3 / 19), ("進捗管理", "I10", "予定どおり"),
    ("進捗管理", "H11", 0), ("進捗管理", "I11", "開始前"), ("進捗管理", "I13", ""),
    ("進捗管理", "F22", 54), ("進捗管理", "C4", 18.8 / 54), ("進捗管理", "E4", 21 / 54), ("進捗管理", "G4", 1),
    ("進捗管理", "K5", 46391.0), ("進捗管理", "K6", "月"), ("進捗管理", "AZ5", 46391.0 + 41),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "進捗管理"
    for col, w in zip("ABCDEFGHIJ", (4, 20, 7, 8, 8, 5, 7, 7, 9, 1)):
        ws.column_dimensions[col].width = w
    for k in range(GN):
        ws.column_dimensions[L(G0 + k)].width = 2.7
    last_col = L(G0 + GN - 1)
    merge(ws, f"A1:{last_col}1", "進捗管理表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A2", "件名", fill=GRAY, align=CENTER)
    merge(ws, "B2:E2", "〇〇システムの入れ替え", fill=IN, bold=True)
    cell(ws, "F2", "基準日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "G2:H2", D(2027, 1, 20), fill=IN, fmt="yyyy/m/d", align=CENTER, bold=True)
    merge(ws, "K2:T2", "線表の表示開始日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "U2:Z2", D(2027, 1, 4), fill=IN, fmt="yyyy/m/d", align=CENTER)
    merge(ws, f"AA2:{last_col}2", "← 月曜の日付にすると週の区切りが見やすくなります", border=False, size=9, color="5A6A72")

    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    merge(ws, "A4:B4", "全体の進捗（実績）", fill=GRAY, align=CENTER)
    cell(ws, "C4", f'=IF(SUM({rng("F")})=0,"",SUMPRODUCT({rng("F")},{rng("G")})/SUM({rng("F")}))', fill=CALC, fmt="0%", align=CENTER, bold=True)
    cell(ws, "D4", "予定", fill=GRAY, align=CENTER)
    cell(ws, "E4", f'=IF(SUM({rng("F")})=0,"",SUMPRODUCT({rng("F")},{rng("H")})/SUM({rng("F")}))', fill=CALC, fmt="0%", align=CENTER, bold=True)
    cell(ws, "F4", "遅れ", fill=GRAY, align=CENTER, size=9)
    cell(ws, "G4", f'=COUNTIF({rng("I")},"遅れ")', fill=CALC, fmt='0"件"', align=CENTER, bold=True, color="B42318")

    for col, t in zip("ABCDEFGHI", ("No", "作業", "担当", "開始予定", "終了予定", "日数", "進捗\n(実績)", "予定の\n進捗", "状態")):
        head(ws, f"{col}6", t)
    merge(ws, "A5:I5", None, border=False)
    ws.row_dimensions[6].height = 30
    for k in range(GN):
        c = L(G0 + k)
        prev = "$U$2" if k == 0 else f"{L(G0 + k - 1)}5"
        cell(ws, f"{c}5", f"={prev}" if k == 0 else f"={prev}+1", fill=CALC, fmt="d", align=CENTER, size=7)
        cell(ws, f"{c}6", f'=CHOOSE(WEEKDAY({c}5),"日","月","火","水","木","金","土")', fill=CALC, align=CENTER, size=7)

    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 5
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN, size=9.5)
        cell(ws, f"C{r}", s[1], fill=IN, align=CENTER, size=9.5)
        cell(ws, f"D{r}", s[2], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"F{r}", f'=IF(OR(D{r}="",E{r}=""),"",E{r}-D{r}+1)', fill=CALC, align=CENTER)
        cell(ws, f"G{r}", s[4], fill=IN, fmt="0%", align=CENTER)
        cell(ws, f"H{r}", f'=IF(F{r}="","",MIN(1,MAX(0,($G$2-D{r}+1)/F{r})))', fill=CALC, fmt="0%", align=CENTER)
        cell(ws, f"I{r}", f'=IF(F{r}="","",IF(N(G{r})>=1,"完了",IF(N(G{r})<H{r},"遅れ",IF($G$2<D{r},"開始前","予定どおり"))))',
             fill=CALC, align=CENTER, size=9)
        for k in range(GN):
            cell(ws, f"{L(G0 + k)}{r}", None)
    custom_validation(ws, f"G{FIRST}:G{LAST}", f"=AND(G{FIRST}>=0,G{FIRST}<=1)", "進捗は 0%〜100% で入れてください。")
    custom_validation(ws, f"E{FIRST}:E{LAST}", f"=E{FIRST}>=D{FIRST}", "終了予定が開始予定より前になっています。")
    t = LAST + 1
    merge(ws, f"A{t}:E{t}", "合計の日数", fill=GRAY, align=CENTER)
    cell(ws, f"F{t}", f"=SUM(F{FIRST}:F{LAST})", fill=CALC, align=CENTER, bold=True)

    area = f"{L(G0)}{FIRST}:{last_col}{LAST}"
    k0 = L(G0)
    done = PatternFill("solid", fgColor="0A726B")
    plan = PatternFill("solid", fgColor="9ED3CC")
    late = PatternFill("solid", fgColor="F4B4AE")
    today_line = Border(left=Side(style="medium", color="B42318"), right=Side(style="medium", color="B42318"))
    # 終わった分（開始予定から 日数×進捗 の日まで）を濃く、予定の残りを薄く。遅れの行の残りは赤み。
    ws.conditional_formatting.add(area, FormulaRule(
        formula=[f'AND($F{FIRST}<>"",{k0}$5>=$D{FIRST},{k0}$5<$D{FIRST}+ROUND($F{FIRST}*N($G{FIRST}),0))'], fill=done, stopIfTrue=True))
    ws.conditional_formatting.add(area, FormulaRule(
        formula=[f'AND($F{FIRST}<>"",$I{FIRST}="遅れ",{k0}$5>=$D{FIRST},{k0}$5<=$E{FIRST})'], fill=late, stopIfTrue=True))
    ws.conditional_formatting.add(area, FormulaRule(
        formula=[f'AND($F{FIRST}<>"",{k0}$5>=$D{FIRST},{k0}$5<=$E{FIRST})'], fill=plan, stopIfTrue=True))
    ws.conditional_formatting.add(f"{L(G0)}5:{last_col}{LAST}", FormulaRule(formula=[f"{k0}$5=$G$2"], border=today_line))
    ws.conditional_formatting.add(f"{L(G0)}5:{last_col}6", FormulaRule(formula=[f'OR({k0}$6="土",{k0}$6="日")'], fill=PatternFill("solid", fgColor="DDE3E6")))

    merge(ws, f"A{t + 2}:{last_col}{t + 3}",
          "線表: 濃い緑＝終わった分（開始予定から 日数×進捗 の日まで）、薄い緑＝予定の残り、赤み＝遅れている作業の残り、赤い縦線＝基準日。"
          "予定の進捗＝（基準日−開始予定＋1）÷日数（0%〜100%）。全体の進捗は、作業ごとの進捗を日数で重みづけした平均です。日数は土日も数えています。",
          border=False, size=9)
    ws.freeze_panes = f"{L(G0)}{FIRST}"
    a4(ws, f"A1:{last_col}{t + 3}", landscape=True)

    howto_sheet(wb, "進捗管理表（ガントチャート）テンプレートの使い方", [
        "■ 入力するところ",
        "件名・基準日（今日の日付）・線表の表示開始日と、作業ごとの作業名・担当・開始予定・終了予定・進捗（実績・0%〜100%）。",
        "■ 計算されるところ",
        "日数＝終了予定−開始予定＋1。予定の進捗＝MIN(1, MAX(0, (基準日−開始予定＋1)÷日数))。",
        "状態: 進捗が100%なら「完了」、進捗が予定の進捗より小さければ「遅れ」、基準日が開始予定より前なら「開始前」、それ以外は「予定どおり」。",
        "全体の進捗＝SUMPRODUCT(日数, 進捗)÷SUM(日数)。長い作業ほど重く数えます。",
        "■ 線表（ガントチャート）",
        "右の42日分のマスは、条件付き書式で塗っています（マスに式や文字は入っていません）。表示開始日を変えると、線表が左右に動きます。",
        "基準日を =TODAY() にすると、開いた日で予定の進捗・遅れ・赤い縦線が変わります。",
        "■ 進捗率の決め方",
        "進捗率は担当者の感覚になりやすいので、「設計書の画面10枚のうち5枚」のように、数えられるもので決めておくと、遅れの判定がぶれにくくなります。",
        "作業が増えたら、最後の作業の行より上で行を挿入してください。合計と全体の進捗の範囲が自動で広がります。",
    ])
    return finish(wb)
