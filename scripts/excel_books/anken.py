"""案件管理表（案件一覧＋段階と確度・担当別の集計）。2026-12-22。法令の決まりは無い業務。

段階（引合い→提案→見積提出→交渉→受注／失注）を一覧から選ぶと、別シートで決めた確度を引いて加重金額（見込金額×確度）を出す。
「基準日」から、期日切れと、最後に更新してから止まっている日数を出す（TODAY() は開くたびに変わるので基準日を1か所に置く）。
確度の数字は記入例で、会社ごとに決めるもの。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 6, 305
D = dt.date
BASE = D(2027, 2, 15)
STAGES = [("引合い", 0.1), ("提案", 0.3), ("見積提出", 0.5), ("交渉", 0.7), ("受注", 1.0), ("失注", 0.0)]
SAMPLE = [  # 番号, 案件名, 顧客, 担当, 段階, 見込金額, 受注予定日, 次にやること, 期日, 最終更新日, メモ
    ("A-001", "基幹システムの入れ替え", "〇〇商事", "佐藤", "提案", 3000000, D(2027, 4, 30), "提案書の説明", D(2027, 2, 20), D(2027, 2, 10), None),
    ("A-002", "倉庫の在庫管理", "△△工業", "鈴木", "見積提出", 1200000, D(2027, 3, 31), "見積の回答を確かめる", D(2027, 2, 12), D(2027, 1, 28), "先方の決裁待ち"),
    ("A-003", "ホームページの改修", "□□食品", "山田", "交渉", 800000, D(2027, 2, 28), "値引きの可否を返す", D(2027, 2, 18), D(2027, 2, 14), None),
    ("A-004", "予約受付の仕組み", "◇◇設計", "佐藤", "引合い", 500000, D(2027, 5, 31), "要件のヒアリング", D(2027, 2, 25), D(2027, 2, 1), None),
    ("A-005", "保守契約の更新", "☆☆不動産", "山田", "受注", 360000, D(2027, 2, 1), None, None, D(2027, 2, 1), None),
    ("A-006", "タブレットの導入", "〇〇商事", "鈴木", "失注", 450000, D(2027, 1, 31), None, None, D(2027, 1, 31), "他社に決定"),
]
STAFF = ["佐藤", "鈴木", "山田"]

CHECKS = [
    ("案件一覧", "F6", 0.3), ("案件一覧", "H6", 900000), ("案件一覧", "M6", 5), ("案件一覧", "N6", ""),
    ("案件一覧", "F7", 0.5), ("案件一覧", "H7", 600000), ("案件一覧", "M7", 18), ("案件一覧", "N7", "期日切れ"),
    ("案件一覧", "H8", 560000), ("案件一覧", "M8", 1),
    ("案件一覧", "H9", 50000), ("案件一覧", "M9", 14),
    ("案件一覧", "F10", 1), ("案件一覧", "H10", 360000), ("案件一覧", "M10", ""), ("案件一覧", "N10", "完了"),
    ("案件一覧", "F11", 0), ("案件一覧", "H11", 0), ("案件一覧", "N11", "完了"),
    ("案件一覧", "F12", ""), ("案件一覧", "H12", ""), ("案件一覧", "N12", ""),
    ("案件一覧", "E2", 4), ("案件一覧", "G2", 5500000), ("案件一覧", "I2", 2110000), ("案件一覧", "K2", 1),
    ("段階と確度", "C4", 1), ("段階と確度", "D4", 500000), ("段階と確度", "E4", 50000),
    ("段階と確度", "C5", 1), ("段階と確度", "D5", 3000000), ("段階と確度", "E5", 900000),
    ("段階と確度", "C8", 1), ("段階と確度", "D8", 360000), ("段階と確度", "E8", 360000),
    ("段階と確度", "D9", 450000), ("段階と確度", "E9", 0),
    ("段階と確度", "B12", 2), ("段階と確度", "C12", 3500000), ("段階と確度", "D12", 950000),
    ("段階と確度", "B13", 1), ("段階と確度", "D13", 600000), ("段階と確度", "D14", 560000),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "案件一覧"
    st = wb.create_sheet("段階と確度")
    widths = (8, 22, 12, 8, 10, 7, 12, 12, 11, 20, 11, 11, 9, 9, 16)
    for i, w in enumerate(widths):
        ws.column_dimensions[L(i + 1)].width = w
    merge(ws, "A1:O1", "案 件 一 覧", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A2", "基準日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "B2:C2", BASE, fill=IN, fmt=DATE_JA, align=CENTER)
    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    cell(ws, "D2", "進行中", fill=GRAY, align=CENTER, size=9)
    cell(ws, "E2", f'=COUNTA({rng("E")})-COUNTIF({rng("E")},"受注")-COUNTIF({rng("E")},"失注")', fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "F2", "見込金額", fill=GRAY, align=CENTER, size=9)
    cell(ws, "G2", f'=SUM({rng("G")})-SUMIF({rng("E")},"受注",{rng("G")})-SUMIF({rng("E")},"失注",{rng("G")})', fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "H2", "加重金額", fill=GRAY, align=CENTER, size=9)
    cell(ws, "I2", f'=SUM({rng("H")})-SUMIF({rng("E")},"受注",{rng("H")})-SUMIF({rng("E")},"失注",{rng("H")})', fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "J2", "期日切れ", fill=GRAY, align=CENTER, size=9)
    cell(ws, "K2", f'=COUNTIF({rng("N")},"期日切れ")', fill=CALC, fmt=NUM, align=RIGHT, color="B42318", bold=True)
    merge(ws, "L2:M2", "止まっている日数で色", fill=GRAY, align=CENTER, size=8)
    cell(ws, "N2", 14, fill=IN, fmt='0"日"', align=CENTER)
    merge(ws, "A3:O3", "上の段の見込金額・加重金額は、受注・失注を除いた進行中の案件だけの合計です。", border=False, size=9)

    heads = ("案件番号", "案件名", "顧客", "担当", "段階", "確度", "見込金額\n（税抜）", "加重金額", "受注予定日",
             "次にやること", "期日", "最終更新日", "止まって\nいる日数", "状態", "メモ")
    for i, t in enumerate(heads):
        head(ws, f"{L(i + 1)}5", t)
    ws.row_dimensions[5].height = 32
    stage_tbl = "段階と確度!$A$4:$B$9"
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 11
        cell(ws, f"A{r}", s[0], fill=IN, align=CENTER, size=9)
        cell(ws, f"B{r}", s[1], fill=IN)
        cell(ws, f"C{r}", s[2], fill=IN)
        cell(ws, f"D{r}", s[3], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[4], fill=IN, align=CENTER)
        cell(ws, f"F{r}", f'=IF(E{r}="","",IFERROR(VLOOKUP(E{r},{stage_tbl},2,FALSE),""))', fill=CALC, fmt="0%", align=CENTER)
        cell(ws, f"G{r}", s[5], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", f'=IF(OR(G{r}="",F{r}=""),"",G{r}*F{r})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"I{r}", s[6], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"J{r}", s[7], fill=IN, size=9)
        cell(ws, f"K{r}", s[8], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"L{r}", s[9], fill=IN, fmt="yyyy/m/d", align=CENTER)
        done = f'OR(E{r}="受注",E{r}="失注")'
        cell(ws, f"M{r}", f'=IF(OR(L{r}="",{done}),"",$B$2-L{r})', fill=CALC, fmt="0", align=CENTER)
        cell(ws, f"N{r}", f'=IF(E{r}="","",IF({done},"完了",IF(AND(K{r}<>"",K{r}<$B$2),"期日切れ","")))', fill=CALC, align=CENTER, size=9)
        cell(ws, f"O{r}", s[10], fill=IN, size=9)
    list_validation(ws, f"E{FIRST}:E{LAST}", "=段階と確度!$A$4:$A$9", "段階を選んでください")
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add(f"M{FIRST}:M{LAST}", FormulaRule(formula=[f'AND(ISNUMBER(M{FIRST}),M{FIRST}>$N$2)'], fill=red))
    ws.conditional_formatting.add(f"N{FIRST}:N{LAST}", FormulaRule(formula=[f'N{FIRST}="期日切れ"'], fill=red))
    ws.conditional_formatting.add(f"A{FIRST}:O{LAST}", FormulaRule(formula=[f'$N{FIRST}="完了"'], font=Font(color="7A868C")))
    ws.freeze_panes = f"C{FIRST}"
    ws.auto_filter.ref = f"A5:O{LAST}"
    a4(ws, f"A1:O{LAST}", landscape=True)
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = "5:5"

    # ---- 段階と確度（設定と集計）
    for col, w in zip("ABCDE", (12, 10, 10, 14, 14)):
        st.column_dimensions[col].width = w
    merge(st, "A1:E1", "段階と確度（確度は自社で決める数字です）", bold=True, size=13, border=False)
    for col, t in zip("ABCDE", ("段階", "確度", "件数", "見込金額", "加重金額")):
        head(st, f"{col}3", t)
    src = lambda c: f"案件一覧!${c}${FIRST}:${c}${LAST}"  # noqa: E731
    for i, (name, p) in enumerate(STAGES):
        r = 4 + i
        cell(st, f"A{r}", name, fill=IN, align=CENTER)
        cell(st, f"B{r}", p, fill=IN, fmt="0%", align=CENTER)
        cell(st, f"C{r}", f'=COUNTIF({src("E")},A{r})', fill=CALC, fmt=NUM, align=CENTER)
        cell(st, f"D{r}", f'=SUMIF({src("E")},A{r},{src("G")})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(st, f"E{r}", f'=SUMIF({src("E")},A{r},{src("H")})', fill=CALC, fmt=NUM, align=RIGHT)
    for col, t in zip("ABCD", ("担当", "進行中の件数", "見込金額", "加重金額")):
        head(st, f"{col}11", t)
    open_ = f'{src("E")},"<>受注",{src("E")},"<>失注",{src("E")},"<>"'
    for i in range(8):
        r = 12 + i
        cell(st, f"A{r}", STAFF[i] if i < len(STAFF) else None, fill=IN, align=CENTER)
        cell(st, f"B{r}", f'=IF(A{r}="","",COUNTIFS({src("D")},A{r},{open_}))', fill=CALC, fmt=NUM, align=CENTER)
        cell(st, f"C{r}", f'=IF(A{r}="","",SUMIFS({src("G")},{src("D")},A{r},{open_}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(st, f"D{r}", f'=IF(A{r}="","",SUMIFS({src("H")},{src("D")},A{r},{open_}))', fill=CALC, fmt=NUM, align=RIGHT)
    merge(st, "A21:E23", "段階の名前と確度は変えられます。段階を増やすときは、10行目に行を挿入せず、表の中（4〜9行目の間）に挿入してください。担当別は受注・失注を除いた進行中の案件です。", border=False, size=9)
    a4(st, "A1:E23")

    howto_sheet(wb, "案件管理表テンプレートの使い方", [
        "■ 入力するところ",
        "基準日。案件ごとに1行で、案件番号・案件名・顧客・担当・段階（一覧から）・見込金額（税抜）・受注予定日・次にやること・期日・最終更新日・メモ。",
        "案件に動きがあったら、段階・次にやること・期日を直し、最終更新日をその日にします。基準日を開いた日にしたいときは =TODAY() を入れてください。",
        "「段階と確度」シートで、段階の名前と確度を自社に合わせて決めます。記入例の確度は例で、決まった数字はありません。",
        "■ 計算されるところ",
        "確度＝VLOOKUP(段階, 段階と確度の表, 2, FALSE)。加重金額＝見込金額×確度。",
        "止まっている日数＝基準日−最終更新日（受注・失注は出しません）。上の段で決めた日数（記入例は14日）を超えると赤くなります。",
        "状態＝受注・失注なら「完了」、期日が基準日より前なら「期日切れ」。完了の行は文字が薄くなります。",
        "上の段と「段階と確度」シートで、進行中の件数・見込金額・加重金額、段階別・担当別の集計を出します（COUNTIFS / SUMIFS）。",
        "■ 使うときの注意",
        "加重金額は見通しの目安で、売上の予定ではありません。受注したら売上管理の表に移してください。",
        "顧客の担当者の名前やメールを書き込むと、その表は個人情報を扱う表になります。顧客の連絡先は顧客管理の表にまとめ、ここには顧客名だけを書くと扱いやすくなります。",
    ])
    return finish(wb)
