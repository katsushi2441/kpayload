"""請求書（インボイスの記載事項つき）。根拠は data/excel/materials（消費税法第57条の4・施行令第70条の10）。

明細の行ごとに税率（10% か 8%）を入れ、税率ごとに税抜の合計を出し、消費税は税率ごとに1回だけ端数を切り捨てる。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.styles import Alignment

from .common import (BOX, CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, YEN, a4, cell, custom_validation, finish, head,
                     howto_sheet, merge)

FIRST, LAST = 14, 28   # 明細の行（15行）

SAMPLE = [
    (dt.date(2027, 1, 10), "業務システムの保守作業（1月分）", 2, "時間", 10000, 0.1),
    (dt.date(2027, 1, 15), "コピー用紙 A4", 5, "箱", 2800, 0.1),
    (dt.date(2027, 1, 20), "打ち合わせ用の弁当（飲食料品）", 4, "個", 810, 0.08),
]

CHECKS = [
    ("請求書", "I14", 20000), ("請求書", "I15", 14000), ("請求書", "I16", 3240), ("請求書", "I17", ""),
    ("請求書", "D16", "※"), ("請求書", "D14", ""),
    ("請求書", "I30", 34000), ("請求書", "I31", 3400), ("請求書", "I32", 3240), ("請求書", "I33", 259),
    ("請求書", "I34", 40899), ("請求書", "C11", 40899),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "請求書"
    for col, w in zip("ABCDEFGHI", (8, 11, 31, 4, 7, 6, 12, 8, 14)):
        ws.column_dimensions[col].width = w
    for r in range(1, 37):
        ws.row_dimensions[r].height = 20
    merge(ws, "A1:I1", "請　求　書", bold=True, size=20, align=CENTER, border=False)
    ws.row_dimensions[1].height = 36

    cell(ws, "G3", "請求番号", fill=GRAY, align=CENTER)
    merge(ws, "H3:I3", "2027-0001", fill=IN)
    cell(ws, "G4", "請求日", fill=GRAY, align=CENTER)
    merge(ws, "H4:I4", dt.date(2027, 1, 31), fill=IN, fmt=DATE_JA)

    merge(ws, "A6:D6", "〇〇株式会社　御中", fill=IN, size=14, bold=True)
    ws.row_dimensions[6].height = 26
    cell(ws, "A8", "件名", fill=GRAY, align=CENTER)
    merge(ws, "B8:E8", "1月分のご請求", fill=IN)
    cell(ws, "A9", "支払期限", fill=GRAY, align=CENTER)
    merge(ws, "B9:E9", dt.date(2027, 2, 28), fill=IN, fmt=DATE_JA)

    merge(ws, "G6:I6", "株式会社△△（発行元）", fill=IN, bold=True)
    merge(ws, "G7:I7", "〒000-0000 〇〇県〇〇市〇〇町1-2-3", fill=IN)
    merge(ws, "G8:I8", "電話 000-000-0000", fill=IN)
    cell(ws, "G9", "登録番号", fill=GRAY, align=CENTER)
    merge(ws, "H9:I9", "T1234567890123", fill=IN)
    custom_validation(ws, "H9", '=AND(LEN(H9)=14,LEFT(H9,1)="T")', "登録番号は T と13桁の数字（14文字）で入れてください。")

    merge(ws, "A11:B11", "ご請求金額（税込）", fill=GRAY, bold=True, align=CENTER)
    merge(ws, "C11:E11", "=I34", fill=CALC, fmt=YEN, bold=True, size=16, align=RIGHT)
    ws.row_dimensions[11].height = 30

    for col, t in zip("ABCDEFGHI", ("No", "取引日", "品名・内容", "※", "数量", "単位", "単価（税抜）", "税率", "金額（税抜）")):
        head(ws, f"{col}13", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        cell(ws, f"A{r}", i + 1, align=CENTER, fill=GRAY)
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 6
        cell(ws, f"B{r}", s[0], fill=IN, fmt="m/d", align=CENTER)
        cell(ws, f"C{r}", s[1], fill=IN)
        cell(ws, f"D{r}", f'=IF(H{r}=0.08,"※","")', fill=CALC, align=CENTER)
        cell(ws, f"E{r}", s[2], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"F{r}", s[3], fill=IN, align=CENTER)
        cell(ws, f"G{r}", s[4], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", s[5], fill=IN, fmt="0%", align=CENTER)
        cell(ws, f"I{r}", f'=IF(OR(E{r}="",G{r}=""),"",E{r}*G{r})', fill=CALC, fmt=NUM, align=RIGHT)
    custom_validation(ws, f"H{FIRST}:H{LAST}", f"=OR(H{FIRST}=0.1,H{FIRST}=0.08)", "税率は 10% か 8% を入れてください。")

    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    rows = [
        (30, "10%対象（税抜）", f"=SUMIF({rng('H')},0.1,{rng('I')})"),
        (31, "消費税（10%）", "=ROUNDDOWN(I30*10%,0)"),
        (32, "8%対象（税抜）", f"=SUMIF({rng('H')},0.08,{rng('I')})"),
        (33, "消費税（8%）", "=ROUNDDOWN(I32*8%,0)"),
        (34, "合計（税込）", "=I30+I31+I32+I33"),
    ]
    for r, label, f in rows:
        merge(ws, f"G{r}:H{r}", label, fill=GRAY, align=CENTER, bold=(r == 34))
        cell(ws, f"I{r}", f, fill=CALC, fmt=NUM, align=RIGHT, bold=(r == 34))
    merge(ws, "A30:A31", "振込先", fill=GRAY, align=CENTER)
    merge(ws, "B30:F31", "〇〇銀行 〇〇支店 普通 1234567 カ）△△", fill=IN)
    merge(ws, "A32:A34", "備考", fill=GRAY, align=CENTER)
    merge(ws, "B32:F34", "振込手数料はご負担ください。", fill=IN)
    merge(ws, "A36:I36", "※は軽減税率（8%）の対象です。消費税は税率ごとに合計してから1円未満を切り捨てています。", border=False, size=9)
    ws[f"A36"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = None
    a4(ws, "A1:I36")

    howto_sheet(wb, "請求書テンプレートの使い方", [
        "■ 入力するところ",
        "請求番号・請求日・宛先・件名・支払期限・発行元（会社名・住所・電話）・登録番号・明細（取引日・品名・数量・単位・単価・税率）・振込先・備考。",
        "明細の税率は 10% か 8% を入れます（それ以外は入りません）。8% の行には品名の横に「※」が自動で付きます。",
        "■ 計算されるところ",
        "金額（税抜）＝数量×単価。10%対象・8%対象の合計は SUMIF で税率ごとに足しています。",
        "消費税は「税率ごとの合計×税率」を1回だけ計算し、1円未満を ROUNDDOWN で切り捨てています（明細の行ごとに端数を処理して足し上げる方法は使っていません）。",
        "四捨五入にしたいときは ROUNDDOWN を ROUND に替えてください。端数の処理の仕方は、条文では一つに決められていません。",
        "■ インボイス（適格請求書）にするには",
        "登録番号（T＋13桁）・取引年月日・取引内容（軽減税率の対象である旨）・税率ごとの合計と適用税率・税率ごとの消費税額・宛名の6つが要ります（消費税法第57条の4）。",
        "交付した請求書の写しは保存が要ります（消費税法第57条の4第6項・施行令第70条の13）。",
        "■ 明細が15行を超えるとき",
        "行を挿入するときは、明細の最後の行より上で挿入してください。合計の SUMIF の範囲が自動で広がります。",
    ])
    return finish(wb)
