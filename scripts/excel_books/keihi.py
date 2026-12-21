"""経費精算書（1人・1か月）。立て替えた経費の明細から、科目別・税率別の合計と、仮払金との差し引きの精算額を出す。
登録番号（インボイス）の欄と、領収書の受け取り方（紙・電子）の欄を置く。
根拠は data/excel/materials（消費税法第30条第7項、国税庁 No.6498、電子帳簿保存法第7条・第2条第5号、国税庁「電子帳簿保存法の概要」）。
"""
import datetime as dt

from openpyxl import Workbook

from .common import (CALC, CENTER, DATE_JA, GRAY, HEAD, IN, NUM, RIGHT, YEN, a4, cell, custom_validation, finish, head,
                     howto_sheet, list_validation, merge)

FIRST, LAST = 8, 22    # 明細15行
KAMOKU = ["旅費交通費", "会議費", "交際費", "消耗品費", "通信費", "新聞図書費", "雑費"]
D = dt.date
SAMPLE = [
    (D(2027, 1, 6), "〇〇交通", "タクシー（駅→客先）", "旅費交通費", 1850, "10%", "T1111111111111", "紙"),
    (D(2027, 1, 12), "〇〇文具店", "プリンターのトナー", "消耗品費", 6600, "10%", "T2222222222222", "電子"),
    (D(2027, 1, 15), "〇〇弁当店", "打ち合わせ用の弁当（持ち帰り）", "会議費", 2160, "8%", None, "紙"),
    (D(2027, 1, 20), "〇〇郵便局", "切手", "通信費", 1100, "対象外", None, "紙"),
]

CHECKS = [
    ("経費精算書", "J8", ""), ("経費精算書", "J10", "番号を確認"), ("経費精算書", "J11", ""), ("経費精算書", "J12", ""),
    ("経費精算書", "F23", 11710),
    ("経費精算書", "C26", 1850), ("経費精算書", "C27", 2160), ("経費精算書", "C28", 0), ("経費精算書", "C29", 6600),
    ("経費精算書", "C30", 1100), ("経費精算書", "C33", 11710),
    ("経費精算書", "F26", 8450), ("経費精算書", "F27", 2160), ("経費精算書", "F28", 1100),
    ("経費精算書", "F30", 11710), ("経費精算書", "F31", 10000), ("経費精算書", "F32", 1710), ("経費精算書", "D32", "会社から支払う額"),
    ("経費精算書", "F4", 4),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "経費精算書"
    for col, w in zip("ABCDEFGHIJ", (5, 10, 15, 25, 11, 10, 7, 16, 9, 11)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:J1", "経　費　精　算　書", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    merge(ws, "A3:B3", "申請日", fill=GRAY, align=CENTER)
    cell(ws, "C3", D(2027, 1, 31), fill=IN, fmt=DATE_JA, align=CENTER)
    cell(ws, "D3", "申請者", fill=GRAY, align=CENTER)
    merge(ws, "E3:F3", "〇〇 〇〇", fill=IN)
    cell(ws, "G3", "所属", fill=GRAY, align=CENTER)
    merge(ws, "H3:J3", "営業部", fill=IN)
    merge(ws, "A4:B4", "精算の期間", fill=GRAY, align=CENTER)
    merge(ws, "C4:D4", "2027年1月1日〜1月31日", fill=IN)
    cell(ws, "E4", "明細の件数", fill=GRAY, align=CENTER)
    cell(ws, "F4", f'=COUNT(F{FIRST}:F{LAST})', fill=CALC, align=CENTER)

    for col, t in zip("ABCDEFGHIJ", ("No", "日付", "支払先", "内容（何に・だれと）", "勘定科目", "金額（税込）", "税率", "登録番号", "領収書", "確認")):
        head(ws, f"{col}7", t)
    ws.row_dimensions[7].height = 24
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 8
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"C{r}", s[1], fill=IN, size=9.5)
        cell(ws, f"D{r}", s[2], fill=IN, size=9.5)
        cell(ws, f"E{r}", s[3], fill=IN, align=CENTER, size=9.5)
        cell(ws, f"F{r}", s[4], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", s[5], fill=IN, align=CENTER)
        cell(ws, f"H{r}", s[6], fill=IN, align=CENTER, size=9)
        cell(ws, f"I{r}", s[7], fill=IN, align=CENTER)
        cell(ws, f"J{r}", f'=IF(F{r}="","",IF(AND(G{r}<>"対象外",H{r}=""),"番号を確認",""))', fill=CALC, align=CENTER, size=9, color="B42318")
    list_validation(ws, f"E{FIRST}:E{LAST}", ",".join(KAMOKU), "勘定科目を選んでください（一覧は会社の科目に合わせて直せます）")
    list_validation(ws, f"G{FIRST}:G{LAST}", "10%,8%,対象外", "領収書に書かれた税率を選びます")
    list_validation(ws, f"I{FIRST}:I{LAST}", "紙,電子,なし", "紙で受け取った／メールやネットで受け取った／領収書が無い")
    custom_validation(ws, f"H{FIRST}:H{LAST}", f'=AND(LEN(H{FIRST})=14,LEFT(H{FIRST},1)="T")', "登録番号は T と13桁の数字（14文字）で入れてください。")
    custom_validation(ws, f"F{FIRST}:F{LAST}", f"=F{FIRST}>=0", "金額は0以上の数で入れてください。")
    t = LAST + 1   # 23
    merge(ws, f"A{t}:E{t}", "合計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"F{t}", f"=SUM(F{FIRST}:F{LAST})", fill=CALC, fmt=NUM, bold=True, align=RIGHT)
    merge(ws, f"G{t}:J{t}", None)

    # 科目別（左）と精算（右）
    merge(ws, "A25:B25", "勘定科目", fill=HEAD, bold=True, color="FFFFFF", align=CENTER)
    head(ws, "C25", "合計")
    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    for j, k in enumerate(KAMOKU):
        r = 26 + j
        merge(ws, f"A{r}:B{r}", k, fill=GRAY, size=9.5)
        cell(ws, f"C{r}", f'=SUMIF({rng("E")},A{r},{rng("F")})', fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "A33:B33", "計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, "C33", "=SUM(C26:C32)", fill=CALC, fmt=NUM, bold=True, align=RIGHT)

    merge(ws, "D25:E25", "税率", fill=HEAD, bold=True, color="FFFFFF", align=CENTER)
    head(ws, "F25", "合計（税込）")
    for j, lab in enumerate(("10%", "8%", "対象外")):
        r = 26 + j
        merge(ws, f"D{r}:E{r}", lab, fill=GRAY, align=CENTER)
        cell(ws, f"F{r}", f'=SUMIF({rng("G")},D{r},{rng("F")})', fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "D30:E30", "経費の合計", fill=GRAY, align=CENTER)
    cell(ws, "F30", f"=F{t}", fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "D31:E31", "仮払金", fill=GRAY, align=CENTER)
    cell(ws, "F31", 10000, fill=IN, fmt=NUM, align=RIGHT)
    merge(ws, "D32:E32", '=IF(F30-N(F31)>=0,"会社から支払う額","会社へ戻す額")', fill=CALC, align=CENTER, bold=True)
    cell(ws, "F32", "=ABS(F30-N(F31))", fill=CALC, fmt=YEN, align=RIGHT, bold=True)
    ws.row_dimensions[32].height = 24

    for col, t2 in zip("HIJ", ("申請者", "承認", "経理")):
        head(ws, f"{col}25", t2)
        merge(ws, f"{col}26:{col}28", None)
        cell(ws, f"{col}29", "　/　", align=CENTER, size=9)

    merge(ws, "A35:J37",
          "「確認」の欄は、税率が10%か8%なのに登録番号が空いている行に「番号を確認」と出します。インボイスの登録をしていない相手からの支払いや、請求書等の交付を受けるのが難しい一定の取引は扱いが違うので、経理で確かめてください。"
          "メールやネットで受け取った領収書（PDF・画面の控え）は、電子のまま保存します（電子帳簿保存法第7条）。この表に書き写しても、その代わりにはなりません。",
          border=False, size=9)
    a4(ws, "A1:J37")

    howto_sheet(wb, "経費精算書テンプレートの使い方", [
        "■ 入力するところ",
        "申請日・申請者・所属・精算の期間・仮払金と、明細（日付・支払先・内容・勘定科目・金額（税込）・税率・登録番号・領収書の受け取り方）。",
        "勘定科目・税率・領収書は一覧から選びます。勘定科目の一覧は、シートの入力規則と下の科目別の表（A26〜A32）の両方を会社の科目に合わせて直せます。",
        "■ 計算されるところ",
        "合計＝SUM。科目別の合計・税率別の合計＝SUMIF。精算額＝経費の合計−仮払金（プラスなら会社から支払う額、マイナスなら会社へ戻す額）。",
        "確認＝税率が10%か8%なのに登録番号が空いている行に「番号を確認」。",
        "■ 登録番号を書く理由",
        "仕入税額控除を受けるには、一定の事項を書いた帳簿と、インボイスなどの請求書等の保存が要ります（消費税法第30条第7項・国税庁 タックスアンサー No.6498）。登録番号は「T＋13桁の数字」です。",
        "インボイスの登録をしていない相手からの支払いや、請求書等の交付を受けるのが難しい一定の取引は扱いが違うので、経理で確かめます。",
        "■ 領収書の保存",
        "メールの添付やネットの画面で受け取った領収書は「電子取引」に当たり、電子のまま保存します（電子帳簿保存法第7条・第2条第5号）。紙で受け取った領収書は紙で保存するか、要件を満たしてスキャナで保存します（同法第4条第3項）。",
        "保存の細かい要件は、国税庁「電子帳簿保存法の概要」と一問一答で確かめてください。",
    ])
    return finish(wb)
