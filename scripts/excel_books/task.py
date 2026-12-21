"""タスク管理表。タスクごとに担当・優先度・状態・期限・完了日を入れると、基準日（今日）からの残り日数と、期限切れ・今日が期限の印、
状態ごとの件数・担当ごとの未完了の件数が出る。担当者の一覧は2枚目のシートで決める。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Font, PatternFill

from .common import (CALC, CENTER, FONT, GRAY, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 7, 36    # タスクの行（30行）
D = dt.date
MEMBERS = ["山田", "佐藤", "鈴木"]
STATES = ["未着手", "進行中", "完了", "保留"]
SAMPLE = [
    ("見積書の作成（A社）", "山田", "高", "完了", D(2027, 1, 5), D(2027, 1, 8), D(2027, 1, 8)),
    ("ホームページのお知らせの更新", "佐藤", "中", "進行中", D(2027, 1, 10), D(2027, 1, 14), None),
    ("請求書の発行（12月分）", "鈴木", "高", "完了", D(2027, 1, 4), D(2027, 1, 10), D(2027, 1, 12)),
    ("新人研修の資料づくり", "山田", "中", "進行中", D(2027, 1, 12), D(2027, 1, 15), None),
    ("コピー用紙・トナーの発注", "鈴木", "低", "未着手", None, D(2027, 1, 22), None),
    ("B社との打ち合わせの日程調整", "佐藤", "高", "未着手", None, D(2027, 1, 13), None),
    ("年末調整の書類の確認", "山田", "中", "保留", D(2027, 1, 6), D(2027, 1, 31), None),
    ("社内のパソコンの入れ替えの検討", "山田", "低", "未着手", None, None, None),
]

CHECKS = [
    ("タスク管理", "I7", ""), ("タスク管理", "J7", "完了"),
    ("タスク管理", "I8", -1), ("タスク管理", "J8", "期限切れ"),
    ("タスク管理", "J9", "完了（期限後）"),
    ("タスク管理", "I10", 0), ("タスク管理", "J10", "今日が期限"),
    ("タスク管理", "I11", 7), ("タスク管理", "J11", ""),
    ("タスク管理", "I12", -2), ("タスク管理", "J12", "期限切れ"),
    ("タスク管理", "I13", 16), ("タスク管理", "I14", ""), ("タスク管理", "J14", ""), ("タスク管理", "J15", ""),
    ("タスク管理", "A4", 8), ("タスク管理", "C4", 3), ("タスク管理", "E4", 2), ("タスク管理", "G4", 2), ("タスク管理", "I4", 1),
    ("タスク管理", "K4", 2), ("タスク管理", "K3", 0.25),
    ("担当者", "B3", 3), ("担当者", "B4", 2), ("担当者", "B5", 1), ("担当者", "C3", 0), ("担当者", "C4", 2),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "タスク管理"
    mem = wb.create_sheet("担当者")
    for col, w in zip("ABCDEFGHIJK", (5, 34, 9, 7, 9, 10, 10, 10, 9, 15, 22)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:K1", "タスク管理表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    merge(ws, "A2:B2", "基準日（今日の日付を入れる）", fill=GRAY, align=CENTER)
    cell(ws, "C2", D(2027, 1, 15), fill=IN, fmt="yyyy/m/d", align=CENTER, bold=True)
    merge(ws, "D2:K2", "← =TODAY() に替えると、開いた日が基準日になります", border=False, size=9, color="5A6A72")
    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    stats = [("A3", "B3", "B4", "全件", f'=COUNTA({rng("B")})'),
             ("C3", "D3", "D4", "未着手", f'=COUNTIF({rng("E")},"未着手")'),
             ("E3", "F3", "F4", "進行中", f'=COUNTIF({rng("E")},"進行中")'),
             ("G3", "H3", "H4", "完了", f'=COUNTIF({rng("E")},"完了")'),
             ("I3", "J3", "J4", "保留", f'=COUNTIF({rng("E")},"保留")')]
    for lab_ref, _x, val_ref, lab, f in stats:
        col_l, col_v = lab_ref[0], val_ref[0]
        merge(ws, f"{col_l}3:{col_v}3", lab, fill=GRAY, align=CENTER)
        merge(ws, f"{col_l}4:{col_v}4", f, fill=CALC, align=CENTER, bold=True)
        ws[f"{col_l}4"].number_format = '0"件"'
    cell(ws, "K3", f'=IF(A4=0,"",G4/A4)', fill=CALC, fmt='"完了の割合 "0%', align=CENTER)
    cell(ws, "K4", f'=COUNTIF({rng("J")},"期限切れ")', fill=CALC, fmt='"期限切れ "0"件"', align=CENTER, bold=True, color="B42318")

    for col, t in zip("ABCDEFGHIJK", ("No", "タスク", "担当", "優先度", "状態", "開始日", "期限", "完了日", "残り日数", "期限の印", "メモ")):
        head(ws, f"{col}6", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 7
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN, size=9.5)
        cell(ws, f"C{r}", s[1], fill=IN, align=CENTER)
        cell(ws, f"D{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, align=CENTER)
        for col, v in zip("FGH", s[4:7]):
            cell(ws, f"{col}{r}", v, fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"I{r}", f'=IF(OR(B{r}="",G{r}="",E{r}="完了"),"",G{r}-$C$2)', fill=CALC, fmt='0;[Red]-0', align=RIGHT)
        cell(ws, f"J{r}", f'=IF(B{r}="","",IF(E{r}="完了",IF(AND(H{r}<>"",G{r}<>"",H{r}>G{r}),"完了（期限後）","完了"),'
                          f'IF(G{r}="","",IF(G{r}<$C$2,"期限切れ",IF(G{r}=$C$2,"今日が期限","")))))', fill=CALC, align=CENTER, size=9.5)
        cell(ws, f"K{r}", None, fill=IN, size=9)
    list_validation(ws, f"C{FIRST}:C{LAST}", "=担当者!$A$3:$A$12", "担当者のシートの名前から選びます")
    list_validation(ws, f"D{FIRST}:D{LAST}", "高,中,低")
    list_validation(ws, f"E{FIRST}:E{LAST}", ",".join(STATES))
    custom_validation(ws, f"H{FIRST}:H{LAST}", f"=H{FIRST}>=F{FIRST}", "完了日が開始日より前になっています。")
    red = PatternFill("solid", fgColor="FBE3E3")
    done = Font(name=FONT, color="8A979C")
    ws.conditional_formatting.add(f"A{FIRST}:K{LAST}", FormulaRule(formula=[f'$J{FIRST}="期限切れ"'], fill=red))
    ws.conditional_formatting.add(f"A{FIRST}:K{LAST}", FormulaRule(formula=[f'$J{FIRST}="今日が期限"'], fill=PatternFill("solid", fgColor="FFF0C2")))
    ws.conditional_formatting.add(f"B{FIRST}:B{LAST}", FormulaRule(formula=[f'LEFT($E{FIRST},2)="完了"'], font=done))
    ws.freeze_panes = f"C{FIRST}"
    a4(ws, f"A1:K{LAST}", landscape=True)

    # ---- 担当者
    for col, w in zip("ABC", (14, 14, 14)):
        mem.column_dimensions[col].width = w
    merge(mem, "A1:C1", "担当者（ここに名前を足すとタスク管理の一覧に出ます）", bold=True, size=12, border=False)
    for col, t in zip("ABC", ("名前", "まだ完了していない", "うち期限切れ")):
        head(mem, f"{col}2", t)
    for j in range(10):
        r = 3 + j
        cell(mem, f"A{r}", MEMBERS[j] if j < len(MEMBERS) else None, fill=IN, align=CENTER)
        cell(mem, f"B{r}", f"=IF(A{r}=\"\",\"\",COUNTIFS('タスク管理'!{rng('C')},A{r},'タスク管理'!{rng('E')},\"<>完了\"))",
             fill=CALC, align=CENTER)
        cell(mem, f"C{r}", f"=IF(A{r}=\"\",\"\",COUNTIFS('タスク管理'!{rng('C')},A{r},'タスク管理'!{rng('J')},\"期限切れ\"))",
             fill=CALC, align=CENTER)

    howto_sheet(wb, "タスク管理表テンプレートの使い方", [
        "■ 入力するところ",
        "基準日（今日の日付）と、タスクごとのタスク名・担当・優先度（高・中・低）・状態（未着手・進行中・完了・保留）・開始日・期限・完了日・メモ。",
        "担当は「担当者」のシートの名前から選びます。人が増えたら担当者のシートに名前を足してください。",
        "■ 計算されるところ",
        "残り日数＝期限−基準日（完了したタスクと、期限の無いタスクは空欄）。マイナスは期限を過ぎた日数で、赤い字になります。",
        "期限の印: 期限を過ぎて完了していない＝「期限切れ」（行が赤）、期限が基準日と同じ＝「今日が期限」（行が黄色）、完了日が期限より後＝「完了（期限後）」。",
        "上の段: 状態ごとの件数（COUNTIF）・完了の割合・期限切れの件数。担当者のシート: 人ごとのまだ完了していない件数と期限切れの件数（COUNTIFS）。",
        "■ 基準日について",
        "基準日を =TODAY() にすると、ファイルを開いた日で残り日数と期限切れが変わります。記入例は決まった日で計算を見せるため、日付を入れてあります。",
        "■ 並べ替え・絞り込み",
        "見出しの行を選んで「データ」→「フィルター」を付けると、担当・状態・期限の印で絞り込めます。並べ替えても式は行ごとに付いているので崩れません。",
    ])
    return finish(wb)
