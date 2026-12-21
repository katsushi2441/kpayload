"""売上管理表（売上台帳＋月別・取引先別・区分別の集計）。2026-12-22。
根拠は data/excel/materials/11_group_b.md（消費税法第58条の帳簿の記録・保存は、この表で済むかどうかを書かないための確認用）。

1行1件の売上台帳に入れるだけにして、集計は別シートの SUMIFS / COUNTIFS で出す（台帳を並べ替えても集計は崩れない）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, GRAY, IN, NUM, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 5, 504          # 台帳の行（500行）
YEAR = 2027
KUBUN = ["商品", "サービス", "保守", "その他"]
CLIENTS = ["〇〇商事", "△△工業", "□□食品", "◇◇設計", "☆☆不動産"]
D = dt.date
SAMPLE = [  # 売上日, 伝票番号, 取引先, 区分, 品目, 数量, 単価, 税率, 担当
    (D(2027, 1, 8), "S-0101", "〇〇商事", "商品", "業務用プリンター", 1, 85000, 0.1, "山田"),
    (D(2027, 1, 15), "S-0102", "△△工業", "サービス", "設定作業", 3, 12000, 0.1, "佐藤"),
    (D(2027, 1, 20), "S-0103", "□□食品", "商品", "詰め合わせ（飲食料品）", 40, 1500, 0.08, "山田"),
    (D(2027, 1, 31), "S-0104", "〇〇商事", "保守", "保守契約（1月分）", 1, 30000, 0.1, "佐藤"),
    (D(2027, 2, 3), "S-0201", "◇◇設計", "商品", "ノートパソコン", 2, 98000, 0.1, "鈴木"),
    (D(2027, 2, 12), "S-0202", "□□食品", "商品", "詰め合わせ（飲食料品）", 25, 1500, 0.08, "山田"),
    (D(2027, 2, 18), "S-0203", "△△工業", "サービス", "現地調査", 1, 45000, 0.1, "佐藤"),
    (D(2027, 2, 28), "S-0204", "〇〇商事", "保守", "保守契約（2月分）", 1, 30000, 0.1, "佐藤"),
    (D(2027, 3, 5), "S-0301", "☆☆不動産", "サービス", "ホームページ更新", 1, 60000, 0.1, "鈴木"),
    (D(2027, 3, 10), "S-0302", "△△工業", "商品", "ルーター", 3, 18000, 0.1, "佐藤"),
    (D(2027, 3, 22), "S-0303", "□□食品", "その他", "配送料", 1, 3000, 0.1, "山田"),
    (D(2027, 3, 31), "S-0304", "〇〇商事", "保守", "保守契約（3月分）", 1, 30000, 0.1, "佐藤"),
]


def serial(d):
    return float((d - D(1899, 12, 30)).days)


def _checks():
    amt = [(s, s[5] * s[6]) for s in SAMPLE]
    out = [("売上台帳", "H5", 85000), ("売上台帳", "H7", 60000), ("売上台帳", "H17", ""),
           ("売上台帳", "K5", serial(D(2027, 1, 1))), ("売上台帳", "K9", serial(D(2027, 2, 1))),
           ("売上台帳", "C2", float(sum(a for _, a in amt))), ("売上台帳", "H2", len(SAMPLE))]
    total = sum(a for _, a in amt)
    for m in range(1, 13):
        r = 4 + m
        t10 = sum(a for s, a in amt if s[0].month == m and s[7] == 0.1)
        t8 = sum(a for s, a in amt if s[0].month == m and s[7] == 0.08)
        if m <= 4:
            out += [("月別集計", f"B{r}", t10), ("月別集計", f"C{r}", t8), ("月別集計", f"D{r}", t10 + t8),
                    ("月別集計", f"F{r}", sum(1 for s in SAMPLE if s[0].month == m))]
    jan = sum(a for s, a in amt if s[0].month == 1)
    feb = sum(a for s, a in amt if s[0].month == 2)
    out += [("月別集計", "E5", ""), ("月別集計", "E6", feb / jan - 1), ("月別集計", "E8", ""),
            ("月別集計", "D17", total), ("月別集計", "F17", len(SAMPLE))]
    for i, c in enumerate(CLIENTS):
        v = sum(a for s, a in amt if s[2] == c)
        out += [("月別集計", f"B{21 + i}", v), ("月別集計", f"C{21 + i}", v / total),
                ("月別集計", f"D{21 + i}", sum(1 for s in SAMPLE if s[2] == c))]
    for i, k in enumerate(KUBUN):
        v = sum(a for s, a in amt if s[3] == k)
        out += [("月別集計", f"G{21 + i}", v), ("月別集計", f"H{21 + i}", v / total)]
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "売上台帳"
    widths = (11, 9, 14, 9, 24, 6, 11, 12, 6, 8, 9)
    for i, w in enumerate(widths):
        ws.column_dimensions[L(i + 1)].width = w
    merge(ws, "A1:K1", "売 上 台 帳", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    merge(ws, "A2:B2", "台帳の合計（税抜）", fill=GRAY, align=CENTER, size=9)
    merge(ws, "C2:D2", f"=SUM(H{FIRST}:H{LAST})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "G2", "件数", fill=GRAY, align=CENTER)
    cell(ws, "H2", f"=COUNT(A{FIRST}:A{LAST})", fill=CALC, fmt=NUM, align=RIGHT)
    heads = ("売上日", "伝票番号", "取引先", "区分", "品目", "数量", "単価（税抜）", "金額（税抜）", "税率", "担当", "年月")
    for i, t in enumerate(heads):
        head(ws, f"{L(i + 1)}4", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 9
        cell(ws, f"A{r}", s[0], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN, align=CENTER, size=9)
        cell(ws, f"C{r}", s[2], fill=IN)
        cell(ws, f"D{r}", s[3], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[4], fill=IN)
        cell(ws, f"F{r}", s[5], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", s[6], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", f'=IF(OR(F{r}="",G{r}=""),"",F{r}*G{r})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"I{r}", s[7], fill=IN, fmt="0%", align=CENTER)
        cell(ws, f"J{r}", s[8], fill=IN, align=CENTER)
        cell(ws, f"K{r}", f'=IF(A{r}="","",DATE(YEAR(A{r}),MONTH(A{r}),1))', fill=CALC, fmt="yyyy/mm", align=CENTER, size=9)
    list_validation(ws, f"D{FIRST}:D{LAST}", ",".join(KUBUN), "区分を選んでください")
    custom_validation(ws, f"I{FIRST}:I{LAST}", f"=OR(I{FIRST}=0.1,I{FIRST}=0.08)", "税率は 10% か 8% を入れてください。")
    ws.freeze_panes = f"A{FIRST}"
    ws.auto_filter.ref = f"A4:K{LAST}"
    a4(ws, f"A1:K{LAST}", landscape=True)
    ws.page_setup.fitToHeight = 0          # 横は1ページ・縦は行数に応じて
    ws.print_title_rows = "4:4"

    sm = wb.create_sheet("月別集計")
    for col, w in zip("ABCDEFGH", (14, 13, 13, 14, 10, 8, 13, 9)):
        sm.column_dimensions[col].width = w
    merge(sm, "A1:H1", "売上の集計（台帳から自動）", bold=True, size=14, border=False)
    cell(sm, "A2", "集計する年", fill=GRAY, align=CENTER)
    cell(sm, "B2", YEAR, fill=IN, align=CENTER)
    custom_validation(sm, "B2", "=AND(B2>=2000,B2<=2100)", "西暦の年を入れてください。")
    for col, t in zip("ABCDEF", ("月", "10%対象（税抜）", "8%対象（税抜）", "合計（税抜）", "前月比", "件数")):
        head(sm, f"{col}4", t)
    H, A, I_ = f"売上台帳!$H${FIRST}:$H${LAST}", f"売上台帳!$A${FIRST}:$A${LAST}", f"売上台帳!$I${FIRST}:$I${LAST}"
    for m in range(1, 13):
        r = 4 + m
        cell(sm, f"A{r}", f"=DATE($B$2,{m},1)", fill=CALC, fmt="yyyy/m", align=CENTER)
        span = f'{A},">="&$A{r},{A},"<"&DATE(YEAR($A{r}),MONTH($A{r})+1,1)'
        cell(sm, f"B{r}", f"=SUMIFS({H},{span},{I_},0.1)", fill=CALC, fmt=NUM, align=RIGHT)
        cell(sm, f"C{r}", f"=SUMIFS({H},{span},{I_},0.08)", fill=CALC, fmt=NUM, align=RIGHT)
        cell(sm, f"D{r}", f"=B{r}+C{r}", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
        prev = f"D{r - 1}" if m > 1 else None
        cell(sm, f"E{r}", f'=IF(OR({prev}=0,D{r}=0),"",D{r}/{prev}-1)' if prev else "", fill=CALC, fmt="0.0%", align=RIGHT)
        cell(sm, f"F{r}", f"=COUNTIFS({span})", fill=CALC, fmt=NUM, align=RIGHT)
    cell(sm, "A17", "年間", fill=GRAY, align=CENTER, bold=True)
    for col in "BCDF":
        cell(sm, f"{col}17", f"=SUM({col}5:{col}16)", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(sm, "E17", None, fill=GRAY)

    year_span = f'{A},">="&DATE($B$2,1,1),{A},"<"&DATE($B$2+1,1,1)'
    for col, t in zip("ABCD", ("取引先", "年間（税抜）", "構成比", "件数")):
        head(sm, f"{col}20", t)
    for col, t in zip("FGH", ("区分", "年間（税抜）", "構成比")):
        head(sm, f"{col}20", t)
    C, Dk = f"売上台帳!$C${FIRST}:$C${LAST}", f"売上台帳!$D${FIRST}:$D${LAST}"
    for i in range(10):
        r = 21 + i
        cell(sm, f"A{r}", CLIENTS[i] if i < len(CLIENTS) else None, fill=IN)
        cell(sm, f"B{r}", f'=IF(A{r}="","",SUMIFS({H},{C},A{r},{year_span}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(sm, f"C{r}", f'=IF(OR(B{r}="",$D$17=0),"",B{r}/$D$17)', fill=CALC, fmt="0.0%", align=RIGHT)
        cell(sm, f"D{r}", f'=IF(A{r}="","",COUNTIFS({C},A{r},{year_span}))', fill=CALC, fmt=NUM, align=RIGHT)
    for i, k in enumerate(KUBUN):
        r = 21 + i
        cell(sm, f"F{r}", k, fill=IN, align=CENTER)
        cell(sm, f"G{r}", f"=SUMIFS({H},{Dk},F{r},{year_span})", fill=CALC, fmt=NUM, align=RIGHT)
        cell(sm, f"H{r}", f'=IF($D$17=0,"",G{r}/$D$17)', fill=CALC, fmt="0.0%", align=RIGHT)
    merge(sm, "A32:H33", "取引先は左の列に名前を入れると集計されます（台帳の取引先と同じ表記にしてください。「〇〇商事」と「(株)〇〇商事」は別の取引先として数えます）。", border=False, size=9)

    a4(sm, "A1:H33")

    howto_sheet(wb, "売上管理表テンプレートの使い方", [
        "■ 入力するところ",
        "「売上台帳」に1件1行で、売上日・伝票番号（請求書番号など）・取引先・区分（一覧から）・品目・数量・単価（税抜）・税率・担当を入れます。500行あります。",
        "「月別集計」では、集計する年と、取引先の名前（10社まで）を入れます。",
        "■ 計算されるところ",
        "台帳の金額（税抜）＝数量×単価。年月＝DATE(YEAR(売上日),MONTH(売上日),1)。",
        "月別の10%対象・8%対象は SUMIFS で、売上日がその月の1日以上・翌月1日未満、かつ税率が一致する行を足しています。前月比＝今月÷前月−1。",
        "取引先別・区分別は、その年の売上日の行を SUMIFS で足し、年間の合計で割って構成比を出します。",
        "台帳は並べ替え・フィルターをしても、集計の式は崩れません（集計は別のシートで、台帳の列全体を条件で足しているため）。",
        "■ 気を付けること",
        "取引先の表記ゆれ（株式会社の有無・全角半角）は別の取引先として数えられます。表記はそろえてください。",
        "消費税は月の合計に掛けても、請求書ごとに計算した消費税の合計とは1円単位でずれることがあります。消費税の額は請求書の側の数字を使ってください。",
        "この表は売上の管理のためのものです。会計の帳簿（仕訳帳・総勘定元帳）や、消費税法第58条の帳簿の代わりになるかは、この表だけでは決まりません。",
    ])
    return finish(wb)
