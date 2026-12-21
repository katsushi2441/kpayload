"""生産管理表（月の生産計画と日々の実績）。日ごとに品番・計画数・良品数・不良数・作業時間を入れると、
品目ごとの月の達成率・不良率・残り・残りの稼働日で割った1日あたりの必要数・1時間あたりの数が出る。法令の決まりは無い業務。
"""
import datetime as dt
import math

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill

from .common import (CALC, CENTER, GRAY, IN, NUM, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

P0, P1 = 5, 10        # 品目の行（6行）
D0, D1 = 14, 33       # 日々の記録（20行）
REMAIN = 10
TARGET = 0.03
ITEMS = [("BR-100", "ブラケット", 2000), ("CV-200", "カバー", 1200), ("SH-300", "シャフト", 800)]
D = dt.date
# 日付, 品番, ライン, 計画数, 良品数, 不良数, 作業時間, 止まった理由・メモ
DAYS = [
    (D(2027, 1, 6), "BR-100", "1号機", 200, 198, 2, 7.5, None),
    (D(2027, 1, 6), "CV-200", "2号機", 120, 110, 4, 7.5, "金型の交換で30分停止"),
    (D(2027, 1, 7), "BR-100", "1号機", 200, 205, 1, 7.5, None),
    (D(2027, 1, 7), "SH-300", "2号機", 80, 72, 3, 6.0, "材料の入荷待ち"),
    (D(2027, 1, 8), "BR-100", "1号機", 200, 190, 6, 7.5, "刃物の摩耗で寸法不良"),
    (D(2027, 1, 8), "CV-200", "2号機", 120, 121, 0, 7.5, None),
    (D(2027, 1, 12), "SH-300", "2号機", 80, 80, 2, 7.0, None),
    (D(2027, 1, 12), "BR-100", "1号機", 200, 200, 0, 7.5, None),
]


def _checks():
    sh = "生産管理表"
    out = []
    tot_plan = tot_good = tot_bad = 0
    for i, (code, name, plan) in enumerate(ITEMS):
        r = P0 + i
        rows = [d for d in DAYS if d[1] == code]
        good, bad, hrs = sum(d[4] for d in rows), sum(d[5] for d in rows), sum(d[6] for d in rows)
        rest = max(0, plan - good)
        out += [(sh, f"D{r}", good), (sh, f"E{r}", bad), (sh, f"F{r}", good / plan), (sh, f"G{r}", bad / (good + bad)),
                (sh, f"H{r}", rest), (sh, f"I{r}", math.ceil(rest / REMAIN)), (sh, f"J{r}", hrs), (sh, f"K{r}", (good + bad) / hrs)]
        tot_plan, tot_good, tot_bad = tot_plan + plan, tot_good + good, tot_bad + bad
    out += [(sh, f"D{P0 + 3}", ""), (sh, f"F{P0 + 3}", "")]
    out += [(sh, f"C{P1 + 1}", tot_plan), (sh, f"D{P1 + 1}", tot_good), (sh, f"E{P1 + 1}", tot_bad),
            (sh, f"F{P1 + 1}", tot_good / tot_plan), (sh, f"G{P1 + 1}", tot_bad / (tot_good + tot_bad))]
    for i, (_d, code, _l, plan, good, bad, hrs, _m) in enumerate(DAYS):
        r = D0 + i
        out += [(sh, f"C{r}", dict((c, n) for c, n, _p in ITEMS)[code]), (sh, f"H{r}", good / plan),
                (sh, f"I{r}", bad / (good + bad)), (sh, f"K{r}", (good + bad) / hrs)]
    r = D0 + len(DAYS)
    out += [(sh, f"C{r}", ""), (sh, f"H{r}", ""), (sh, f"I{r}", ""), (sh, f"K{r}", "")]
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "生産管理表"
    for col, w in zip("ABCDEFGHIJKL", (11, 14, 12, 10, 9, 9, 9, 9, 10, 9, 10, 24)):
        ws.column_dimensions[col].width = w
    for r in range(1, 37):
        ws.row_dimensions[r].height = 18
    merge(ws, "A1:L1", "生 産 管 理 表（月の計画と日々の実績）", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 28
    cell(ws, "A2", "年月", fill=GRAY, align=CENTER)
    cell(ws, "B2", D(2027, 1, 1), fill=IN, fmt='yyyy"年"m"月"', align=CENTER)
    merge(ws, "C2:D2", "残りの稼働日", fill=GRAY, align=CENTER)
    cell(ws, "E2", REMAIN, fill=IN, align=CENTER)
    merge(ws, "F2:G2", "不良率の目標", fill=GRAY, align=CENTER)
    cell(ws, "H2", TARGET, fill=IN, fmt="0.0%", align=CENTER)
    merge(ws, "I2:L2", "不良率がこれを超えた日は赤くなります", border=False, size=9)

    merge(ws, "A3:L3", "■ 品目ごとの月の計画と実績（下の日々の記録から自動で集計）", bold=True, border=False)
    for col, t in zip("ABCDEFGHIJK", ("品番", "品名", "月の計画数", "良品の実績", "不良数", "達成率", "不良率", "残り",
                                       "1日の必要数", "作業時間計", "1時間あたり")):
        head(ws, f"{col}4", t)
    head(ws, "L4", "備考")
    days = lambda c: f"${c}${D0}:${c}${D1}"  # noqa: E731
    for r in range(P0, P1 + 1):
        i = r - P0
        s = ITEMS[i] if i < len(ITEMS) else (None,) * 3
        cell(ws, f"A{r}", s[0], fill=IN, align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN)
        cell(ws, f"C{r}", s[2], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"D{r}", f'=IF(A{r}="","",SUMIFS({days("F")},{days("B")},A{r}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"E{r}", f'=IF(A{r}="","",SUMIFS({days("G")},{days("B")},A{r}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"F{r}", f'=IF(OR(A{r}="",N(C{r})=0),"",D{r}/C{r})', fill=CALC, fmt="0.0%", align=RIGHT)
        cell(ws, f"G{r}", f'=IF(A{r}="","",IF(D{r}+E{r}=0,"",E{r}/(D{r}+E{r})))', fill=CALC, fmt="0.0%", align=RIGHT)
        cell(ws, f"H{r}", f'=IF(A{r}="","",MAX(0,C{r}-D{r}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"I{r}", f'=IF(OR(A{r}="",N($E$2)=0),"",ROUNDUP(H{r}/$E$2,0))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"J{r}", f'=IF(A{r}="","",SUMIFS({days("J")},{days("B")},A{r}))', fill=CALC, fmt="0.0", align=RIGHT)
        cell(ws, f"K{r}", f'=IF(OR(A{r}="",N(J{r})=0),"",(D{r}+E{r})/J{r})', fill=CALC, fmt="0.0", align=RIGHT)
        cell(ws, f"L{r}", None, fill=IN)
    t = P1 + 1
    merge(ws, f"A{t}:B{t}", "合計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"C{t}", f"=SUM(C{P0}:C{P1})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"D{t}", f"=SUM(D{P0}:D{P1})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"E{t}", f"=SUM(E{P0}:E{P1})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"F{t}", f'=IF(C{t}=0,"",D{t}/C{t})', fill=CALC, fmt="0.0%", align=RIGHT, bold=True)
    cell(ws, f"G{t}", f'=IF(D{t}+E{t}=0,"",E{t}/(D{t}+E{t}))', fill=CALC, fmt="0.0%", align=RIGHT, bold=True)

    merge(ws, f"A{D0 - 1 - 1}:L{D0 - 1 - 1}", "■ 日々の記録（1日・1品目・1ラインで1行）", bold=True, border=False)
    for col, t2 in zip("ABCDEFGHIJKL", ("日付", "品番", "品名", "ライン", "計画数", "良品数", "不良数", "達成率", "不良率",
                                         "作業時間", "1時間あたり", "止まった理由・メモ")):
        head(ws, f"{col}{D0 - 1}", t2)
    for r in range(D0, D1 + 1):
        i = r - D0
        s = DAYS[i] if i < len(DAYS) else (None,) * 8
        cell(ws, f"A{r}", s[0], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN, align=CENTER)
        cell(ws, f"C{r}", f'=IF(B{r}="","",IFERROR(INDEX($B${P0}:$B${P1},MATCH(B{r},$A${P0}:$A${P1},0)),"未登録"))',
             fill=CALC, size=9)
        cell(ws, f"D{r}", s[2], fill=IN, align=CENTER, size=9)
        for col, v in zip("EFG", s[3:6]):
            cell(ws, f"{col}{r}", v, fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", f'=IF(OR(N(E{r})=0,F{r}=""),"",F{r}/E{r})', fill=CALC, fmt="0.0%", align=RIGHT)
        cell(ws, f"I{r}", f'=IF(OR(F{r}="",G{r}=""),"",IF(F{r}+G{r}=0,"",G{r}/(F{r}+G{r})))', fill=CALC, fmt="0.0%", align=RIGHT)
        cell(ws, f"J{r}", s[6], fill=IN, fmt="0.0", align=RIGHT)
        cell(ws, f"K{r}", f'=IF(OR(J{r}="",N(J{r})=0),"",(N(F{r})+N(G{r}))/J{r})', fill=CALC, fmt="0.0", align=RIGHT)
        cell(ws, f"L{r}", s[7], fill=IN, size=9)
    list_validation(ws, f"B{D0}:B{D1}", f"=$A${P0}:$A${P1}", "上の表の品番から選んでください")
    custom_validation(ws, f"E{D0}:G{D1}", f"=AND(ISNUMBER(E{D0}),E{D0}>=0)", "0以上の数を入れてください。")
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add(f"I{D0}:I{D1}", FormulaRule(formula=[f'AND(ISNUMBER(I{D0}),I{D0}>$H$2)'], fill=red))
    ws.conditional_formatting.add(f"G{P0}:G{P1 + 1}", FormulaRule(formula=[f'AND(ISNUMBER(G{P0}),G{P0}>$H$2)'], fill=red))
    ws.conditional_formatting.add(f"C{D0}:C{D1}", FormulaRule(formula=[f'C{D0}="未登録"'], fill=red))
    merge(ws, f"A{D1 + 2}:L{D1 + 3}", "達成率＝良品÷計画、不良率＝不良÷（良品＋不良）、1時間あたり＝（良品＋不良）÷作業時間。"
          "1日の必要数＝残り÷残りの稼働日（切り上げ）。残りの稼働日は、会社の稼働カレンダーを見て毎日直します。", border=False, size=9)
    ws[f"A{D1 + 2}"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.print_title_rows = f"{D0 - 1}:{D0 - 1}"
    a4(ws, f"A1:L{D1 + 3}", landscape=True)

    howto_sheet(wb, "生産管理表テンプレートの使い方", [
        "■ 月の初めにすること",
        "上の表に、その月に作る品目の品番・品名・月の計画数を入れます。年月と残りの稼働日（その日を含めず、月末までに生産する日の数）を入れます。",
        "■ 毎日すること",
        "下の日々の記録に、日付・品番（上の表から選ぶ）・ライン・その日の計画数・良品数・不良数・作業時間を1行ずつ足し、止まったことがあれば理由を書きます。",
        "残りの稼働日を1つ減らすと、1日の必要数が出し直されます。",
        "■ 計算されるところ",
        "品名＝INDEX/MATCH で上の表から引きます。上の表に無い品番を入れると「未登録」と赤く出ます。",
        "上の表の良品の実績・不良数・作業時間計は SUMIFS（日々の記録のうち品番が同じ行の合計）。",
        "達成率＝良品÷計画、不良率＝不良÷（良品＋不良）、残り＝MAX(0, 計画−良品)、1日の必要数＝ROUNDUP(残り÷残りの稼働日, 0)、1時間あたり＝（良品＋不良）÷作業時間。",
        "■ 行が足りなくなったら",
        "日々の記録の途中で行を挿入し、上の行をコピーしてください。SUMIFS の範囲が一緒に広がります。最後の行の下に足すと集計に入りません。",
        "月が変わったら、シートをコピーして日々の記録を消し、上の表の計画数を入れ直します。",
        "■ 止まった理由を残す",
        "不良や停止の理由を「止まった理由・メモ」に短く書いておくと、月末に同じ理由がどれだけあったかを、フィルターで数えられます。",
    ])
    return finish(wb)
