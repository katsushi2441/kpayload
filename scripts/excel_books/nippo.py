"""日報（作業日報・1人1日1枚）。作業ごとの開始・終了から作業時間を出し、案件ごとの時間を集計する。成果・課題・明日の予定・上長のコメントの欄つき。
法令で様式が決まっている書類ではない（業種ごとの記録義務がある場合は別）。
"""
import datetime as dt

from openpyxl import Workbook

from .common import HEAD as HEAD_FILL
from .common import (CALC, CENTER, GRAY, HM, IN, RIGHT, a4, cell, finish, head, howto_sheet, list_validation, merge)

FIRST, LAST = 7, 18   # 作業の行（12行）
T = 1 / 24
SAMPLE = [
    (9 * T, 9.5 * T, "社内", "朝礼・メールの確認"),
    (9.5 * T, 12 * T, "A社", "見積書の作成（設備の入れ替え）"),
    (13 * T, 15 * T, "A社", "現地調査（寸法の確認・写真）"),
    (15 * T, 17.5 * T, "B社", "図面の修正（打ち合わせの指摘分）"),
    (17.5 * T, 18 * T, "社内", "日報・片付け"),
]
CASES = ["社内", "A社", "B社", ""]

CHECKS = [
    ("日報", "B3", "火"),
    ("日報", "E7", 0.5 * T), ("日報", "E8", 2.5 * T), ("日報", "E11", 0.5 * T), ("日報", "E12", ""),
    ("日報", "E19", 8 * T),
    ("日報", "H7", 1 * T), ("日報", "H8", 4.5 * T), ("日報", "H9", 2.5 * T), ("日報", "H10", 0), ("日報", "H11", 8 * T),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "日報"
    for col, w in zip("ABCDEFGH", (8, 8, 11, 34, 9, 2, 11, 10)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:H1", "業　務　日　報", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    cell(ws, "A2", "日付", fill=GRAY, align=CENTER)
    merge(ws, "B2:C2", dt.date(2027, 1, 12), fill=IN, fmt='yyyy"年"m"月"d"日"', align=CENTER)
    cell(ws, "A3", "曜日", fill=GRAY, align=CENTER)
    merge(ws, "B3:C3", '=IF(B2="","",CHOOSE(WEEKDAY(B2),"日","月","火","水","木","金","土"))', fill=CALC, align=CENTER)
    cell(ws, "D2", "氏名　〇〇 〇〇", fill=IN)
    cell(ws, "D3", "所属　工事部", fill=IN)
    for col, t in zip("GH", ("担当", "上長")):
        head(ws, f"{col}2", t)
    for col in "GH":
        merge(ws, f"{col}3:{col}4", None)
    ws.row_dimensions[3].height = 22
    ws.row_dimensions[4].height = 22

    for col, t in zip("ABCDE", ("開始", "終了", "案件・区分", "作業の内容", "作業時間")):
        head(ws, f"{col}6", t)
    head(ws, "G6", "案件・区分")
    head(ws, "H6", "時間")
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 4
        cell(ws, f"A{r}", s[0], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"C{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"D{r}", s[3], fill=IN, size=9.5)
        cell(ws, f"E{r}", f'=IF(OR(A{r}="",B{r}=""),"",MOD(B{r}-A{r},1))', fill=CALC, fmt=HM, align=RIGHT)
    merge(ws, f"A{LAST + 1}:D{LAST + 1}", "作業時間の合計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"E{LAST + 1}", f"=SUM(E{FIRST}:E{LAST})", fill=CALC, fmt=HM, bold=True, align=RIGHT)
    # 案件ごとの時間（右）
    for j, c in enumerate(CASES):
        r = 7 + j   # 7〜10
        cell(ws, f"G{r}", c or None, fill=IN, align=CENTER)
        cell(ws, f"H{r}", f'=IF(G{r}="",0,SUMIF($C${FIRST}:$C${LAST},G{r},$E${FIRST}:$E${LAST}))', fill=CALC, fmt=HM, align=RIGHT)
    cell(ws, "G11", "計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, "H11", "=SUM(H7:H10)", fill=CALC, fmt=HM, bold=True, align=RIGHT)
    dv = list_validation(ws, f"C{FIRST}:C{LAST}", "=$G$7:$G$10", "右の「案件・区分」の一覧から選ぶか、そのまま書いてください")
    dv.showErrorMessage = False   # 一覧に無い名前も書けるようにする

    blocks = [
        ("今日の成果・進んだこと", "A社の見積書を作り、課長に確認を依頼した。A社の現地の寸法を測り、写真を共有フォルダに入れた。"),
        ("困っていること・相談したいこと", "B社の図面で、配管の位置が前回の打ち合わせと違う。先方に確かめてよいか相談したい。"),
        ("明日の予定", "A社の見積書の修正と提出。B社へ配管の位置の確認の電話。"),
        ("上長のコメント", None),
    ]
    r = LAST + 3
    for title, text in blocks:
        merge(ws, f"A{r}:H{r}", title, fill=HEAD_FILL, bold=True, color="FFFFFF")
        merge(ws, f"A{r + 1}:H{r + 3}", text, fill=IN, size=10)
        ws.cell(row=r + 1, column=1).alignment = ws.cell(row=r + 1, column=1).alignment.copy(vertical="top", wrap_text=True)
        r += 4
    a4(ws, f"A1:H{r - 1}")

    howto_sheet(wb, "日報テンプレートの使い方", [
        "■ 入力するところ",
        "日付・氏名・所属と、作業ごとの開始・終了・案件（区分）・作業の内容。下の欄に、今日の成果、困っていること、明日の予定を書きます。上長のコメントは確認した人が書きます。",
        "右の「案件・区分」に案件名を4つまで入れておくと、左の案件の欄で一覧から選べ、案件ごとの時間が出ます。",
        "■ 計算されるところ",
        "作業時間＝MOD(終了−開始,1)。日をまたぐ作業でも正しく出ます。合計と案件ごとの時間（SUMIF）は [h]:mm の書式です。",
        "案件の欄に、右の一覧に無い名前を書いた作業は、案件ごとの時間には入りません（作業時間の合計には入ります）。",
        "■ 使い方のこつ",
        "1日1シートにして、シートを右クリックの「移動またはコピー」で日数分を作ります。月が変わったらファイルを分けると、あとで探しやすくなります。",
        "作業日報の時間は、勤怠の記録（出勤・退勤）とは別のものです。労働時間の記録はタイムカードなどの客観的な記録で残してください（厚生労働省のガイドライン）。",
    ])
    return finish(wb)

