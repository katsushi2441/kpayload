"""見積書（税率ごとの集計つき）。請求書（seikyusho.py）と同じ見た目・同じ計算にそろえる。2026-12-22。
根拠は data/excel/materials/11_group_b.md（消費税法第57条の4・施行令第70条の10・法人税法施行規則第59条・電子帳簿保存法第2条・第7条）。

見積書・発注書・納品書の3つは、この chohyo() で同じ形に作る（hacchusho.py・nouhinsho.py がここから読む）。
  行 1: 表題／3〜5: 番号・日付・右の追加欄／6〜9: 宛先と発行元／8〜13: 左の項目（最大6つ）
  15: 金額（税込）／17: 明細の見出し／18〜32: 明細（15行）／34〜38: 税率ごとの集計／40: 注記
明細の行ごとに税率（10% か 8%）を入れ、税率ごとに税抜の合計を出し、消費税は税率ごとに1回だけ端数を切り捨てる。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.styles import Alignment

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, YEN, a4, cell, custom_validation, finish, head,
                     howto_sheet, merge)

FIRST, LAST = 18, 32   # 明細の行（15行）
T10, X10, T8, X8, TOTAL = 34, 35, 36, 37, 38


def chohyo(ws, *, title, right, to_name, issuer, fields, lead, amount_label, lines, remarks, note, receipt=False):
    """right: [(ラベル, 値, 書式, fill)] を3〜5行目に。issuer: 発行元の4行（最後は (ラベル, 値) で登録番号など）。
    fields: [(ラベル, 値, 書式, fill)] を8行目から。lines: [(品番, 品名, 数量, 単位, 単価, 税率)]。"""
    for col, w in zip("ABCDEFGHI", (8, 11, 31, 4, 7, 6, 12, 8, 14)):
        ws.column_dimensions[col].width = w
    for r in range(1, 41):
        ws.row_dimensions[r].height = 20
    merge(ws, "A1:I1", title, bold=True, size=20, align=CENTER, border=False)
    ws.row_dimensions[1].height = 36

    for i, (label, value, fmt, fill) in enumerate(right):
        r = 3 + i
        cell(ws, f"G{r}", label, fill=GRAY, align=CENTER)
        merge(ws, f"H{r}:I{r}", value, fill=fill, fmt=fmt)

    merge(ws, "A6:D6", to_name, fill=IN, size=14, bold=True)
    ws.row_dimensions[6].height = 26
    name, addr, tel, (reg_label, reg_value) = issuer
    merge(ws, "G6:I6", name, fill=IN, bold=True)
    merge(ws, "G7:I7", addr, fill=IN)
    merge(ws, "G8:I8", tel, fill=IN)
    cell(ws, "G9", reg_label, fill=GRAY, align=CENTER)
    merge(ws, "H9:I9", reg_value, fill=IN)
    if reg_label == "登録番号":
        custom_validation(ws, "H9", '=AND(LEN(H9)=14,LEFT(H9,1)="T")', "登録番号は T と13桁の数字（14文字）で入れてください。")

    for i, (label, value, fmt, fill) in enumerate(fields):
        r = 8 + i
        cell(ws, f"A{r}", label, fill=GRAY, align=CENTER, size=9 if len(label) > 4 else 10.5)
        merge(ws, f"B{r}:E{r}", value, fill=fill, fmt=fmt)

    if lead:
        merge(ws, "A14:F14", lead, border=False)
    merge(ws, "A15:B15", amount_label, fill=GRAY, bold=True, align=CENTER, size=10)
    merge(ws, "C15:E15", f"=I{TOTAL}", fill=CALC, fmt=YEN, bold=True, size=16, align=RIGHT)
    ws.row_dimensions[15].height = 30

    for col, t in zip("ABCDEFGHI", ("No", "品番", "品名・内容", "※", "数量", "単位", "単価（税抜）", "税率", "金額（税抜）")):
        head(ws, f"{col}17", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        cell(ws, f"A{r}", i + 1, align=CENTER, fill=GRAY)
        s = lines[i] if i < len(lines) else (None,) * 6
        cell(ws, f"B{r}", s[0], fill=IN, align=CENTER, size=9)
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
        (T10, "10%対象（税抜）", f"=SUMIF({rng('H')},0.1,{rng('I')})"),
        (X10, "消費税（10%）", f"=ROUNDDOWN(I{T10}*10%,0)"),
        (T8, "8%対象（税抜）", f"=SUMIF({rng('H')},0.08,{rng('I')})"),
        (X8, "消費税（8%）", f"=ROUNDDOWN(I{T8}*8%,0)"),
        (TOTAL, "合計（税込）", f"=I{T10}+I{X10}+I{T8}+I{X8}"),
    ]
    for r, label, f in rows:
        merge(ws, f"G{r}:H{r}", label, fill=GRAY, align=CENTER, bold=(r == TOTAL))
        cell(ws, f"I{r}", f, fill=CALC, fmt=NUM, align=RIGHT, bold=(r == TOTAL))
    if receipt:
        merge(ws, f"A{T10}:A{X8 - 1}", "備考", fill=GRAY, align=CENTER)
        merge(ws, f"B{T10}:F{X8 - 1}", remarks, fill=IN)
        merge(ws, f"A{X8}:A{TOTAL}", "受領印", fill=GRAY, align=CENTER)
        merge(ws, f"B{X8}:F{TOTAL}", "上記のとおり受領しました。　　年　　月　　日", size=9)
        ws[f"B{X8}"].alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
    else:
        merge(ws, f"A{T10}:A{TOTAL}", "備考", fill=GRAY, align=CENTER)
        merge(ws, f"B{T10}:F{TOTAL}", remarks, fill=IN)
        ws[f"B{T10}"].alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
    merge(ws, "A40:I40", note, border=False, size=9)
    ws["A40"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[40].height = 30
    a4(ws, "A1:I40")


SAMPLE = [
    ("PC-1000", "ノートパソコン（14型・メモリ16GB）", 2, "台", 98000, 0.1),
    ("SV-01", "初期設定・データ移行の作業", 1, "式", 120000, 0.1),
    ("", "お値引き", 1, "式", -6000, 0.1),
    ("DR-24", "ペットボトルのお茶 500ml（飲食料品）", 24, "本", 120, 0.08),
]

CHECKS = [
    ("見積書", "I18", 196000), ("見積書", "I19", 120000), ("見積書", "I20", -6000), ("見積書", "I21", 2880), ("見積書", "I22", ""),
    ("見積書", "D21", "※"), ("見積書", "D18", ""),
    ("見積書", "I34", 310000), ("見積書", "I35", 31000), ("見積書", "I36", 2880), ("見積書", "I37", 230),
    ("見積書", "I38", 344110), ("見積書", "C15", 344110),
    ("見積書", "B12", 46432.0),   # 有効期限 = 2027-01-15 + 30日 = 2027-02-14
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "見積書"
    chohyo(
        ws, title="御　見　積　書",
        right=[("見積番号", "M2027-0001", None, IN), ("見積日", dt.date(2027, 1, 15), DATE_JA, IN),
               ("有効期間", 30, '0"日間"', IN)],
        to_name="〇〇株式会社　御中",
        issuer=("株式会社△△（発行元）", "〒000-0000 〇〇県〇〇市〇〇町1-2-3", "電話 000-000-0000 担当 〇〇",
                ("登録番号", "T1234567890123")),
        fields=[("件名", "事務所のパソコン入れ替え", None, IN),
                ("納期", "ご注文から2週間", None, IN),
                ("受渡場所", "貴社ご指定の場所", None, IN),
                ("支払条件", "月末締め・翌月末払い", None, IN),
                ("有効期限", '=IF(OR(H4="",H5=""),"",H4+H5)', DATE_JA, CALC)],
        lead="下記のとおりお見積り申し上げます。",
        amount_label="御見積金額（税込）",
        lines=SAMPLE,
        remarks="お値引きは10%の品にかかるものとして、10%対象の合計から差し引いています。",
        note="※は軽減税率（8%）の対象です。消費税は税率ごとに合計してから1円未満を切り捨てています（請求書と同じ計算）。",
    )
    howto_sheet(wb, "見積書テンプレートの使い方", [
        "■ 入力するところ",
        "見積番号・見積日・有効期間（日数）・宛先・件名・納期・受渡場所・支払条件・発行元・登録番号・明細（品番・品名・数量・単位・単価・税率）・備考。",
        "有効期限は 見積日＋有効期間 で自動で出ます。日付で決めたいときは、有効期限の欄に日付を直接入れてください（そのときは数式が消えます）。",
        "明細の税率は 10% か 8% を入れます。8% の行には「※」が自動で付きます。値引きは単価をマイナスにして1行で入れ、どちらの税率の品の値引きかを税率の欄で決めます。",
        "■ 計算されるところ",
        "金額（税抜）＝数量×単価。10%対象・8%対象の合計は SUMIF で税率ごとに足しています。",
        "消費税は「税率ごとの合計×税率」を1回だけ計算し、1円未満を ROUNDDOWN で切り捨てています。請求書のテンプレートと同じ計算なので、見積と請求の金額がずれません。",
        "■ 見積書と法令",
        "見積書はインボイス（適格請求書）である必要はありません。ただ、税率ごとの合計と消費税を見積の段階から分けておくと、そのまま請求書に写せます。",
        "受け取った見積書・自分で作った見積書の写しは、法人税の帳簿書類として保存の対象です（青色申告の法人は7年間。法人税法施行規則第59条）。",
        "見積書を PDF にしてメールで送った・受け取った場合は「電子取引」に当たり、そのデータを保存します（電子帳簿保存法第2条・第7条）。",
        "■ 明細が15行を超えるとき",
        "明細の最後の行より上で行を挿入してください。合計の SUMIF の範囲が自動で広がります。",
    ])
    return finish(wb)
