"""工事台帳（1工事1枚）。上に建設業法の帳簿の事項（工事の名称・現場・注文者・契約日・完成検査・引渡し）、
下に原価の明細を材料費・労務費・外注費・経費の区分で入れると、区分ごとの実績と実行予算との差、粗利が出る。
根拠は data/excel/materials/12_group_c.md（建設業法第40条の3、同施行規則第26条・第28条、建設省告示第1660号の完成工事原価報告書の科目）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 22, 41   # 原価の明細（20行）
KINDS = ["材料費", "労務費", "外注費", "経費"]
BUDGET = [850000, 600000, 1100000, 150000]
CONTRACT, CHANGE = 3800000, 250000
D = dt.date
DETAIL = [
    (D(2027, 2, 3), "材料費", "〇〇建材", "軽量鉄骨・石こうボード", 420000, D(2027, 2, 28), "N-1021"),
    (D(2027, 2, 5), "労務費", "自社の作業員", "解体・下地（延べ12人日）", 216000, D(2027, 2, 25), None),
    (D(2027, 2, 10), "外注費", "△△電設", "電気設備工事", 480000, D(2027, 3, 31), "D-552"),
    (D(2027, 2, 12), "経費", "〇〇リース", "高所作業車のリース", 45000, D(2027, 2, 28), "R-88"),
    (D(2027, 2, 15), "材料費", "□□商店", "床材・壁紙", 310000, D(2027, 3, 31), "S-310"),
    (D(2027, 2, 18), "労務費", "自社の作業員", "内装仕上げ（延べ15人日）", 270000, D(2027, 3, 25), None),
    (D(2027, 2, 20), "外注費", "◇◇設備", "給排水設備工事", 520000, D(2027, 3, 31), "K-204"),
    (D(2027, 2, 25), "経費", "〇〇環境", "廃材の運搬・処分", 68000, D(2027, 3, 31), "E-71"),
    (D(2027, 3, 1), "材料費", "〇〇建材", "追加の造作材", 95000, D(2027, 3, 31), "N-1088"),
    (D(2027, 3, 5), "外注費", "△△電設", "照明の追加工事（変更契約分）", 150000, D(2027, 4, 30), "D-571"),
    (D(2027, 3, 8), "労務費", "自社の作業員", "手直し・清掃（延べ4人日）", 72000, D(2027, 3, 25), None),
    (D(2027, 3, 10), "経費", "〇〇パーキング", "現場の駐車場代", 18000, D(2027, 3, 31), None),
]


def _checks():
    sh = "工事台帳"
    act = [sum(x[4] for x in DETAIL if x[1] == k) for k in KINDS]
    tot = sum(act)
    out = []
    for i, k in enumerate(KINDS):
        r = 12 + i
        out += [(sh, f"D{r}", act[i]), (sh, f"E{r}", BUDGET[i] - act[i]), (sh, f"F{r}", act[i] / BUDGET[i]),
                (sh, f"G{r}", act[i] / tot)]
    rev = CONTRACT + CHANGE
    out += [(sh, "C16", sum(BUDGET)), (sh, "D16", tot), (sh, "E16", sum(BUDGET) - tot),
            (sh, "C18", rev), (sh, "E18", tot), (sh, "G18", rev - tot), (sh, "C19", (rev - tot) / rev),
            (sh, "E19", rev - sum(BUDGET)), (sh, "G19", (rev - sum(BUDGET)) / rev),
            (sh, "G8", "引渡し済み"), (sh, "C9", float((D(2032, 3, 31) - D(1899, 12, 30)).days))]
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "工事台帳"
    for col, w in zip("ABCDEFGH", (9, 9, 15, 22, 12, 10, 10, 9)):
        ws.column_dimensions[col].width = w
    for r in range(1, 45):
        ws.row_dimensions[r].height = 18
    merge(ws, "A1:H1", "工　事　台　帳", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30

    lab = lambda ref, t: (merge if ":" in ref else cell)(ws, ref, t, fill=GRAY, align=CENTER, size=9)  # noqa: E731
    lab("A3:B3", "工事番号")
    cell(ws, "C3", "2027-015", fill=IN)
    lab("D3", "工事の名称")
    merge(ws, "E3:H3", "〇〇ビル1階 店舗内装工事", fill=IN, bold=True)
    lab("A4:B4", "工事現場の所在地")
    merge(ws, "C4:H4", "〇〇県〇〇市〇〇町1-2-3 〇〇ビル1階", fill=IN)
    lab("A5:B5", "注文者（商号・住所）")
    merge(ws, "C5:F5", "株式会社〇〇　〇〇県〇〇市〇〇町4-5-6", fill=IN, size=9)
    lab("G5", "許可番号")
    cell(ws, "H5", "（建設業者なら）", fill=IN, size=7)
    lab("A6:B6", "請負契約の締結日")
    cell(ws, "C6", D(2027, 1, 20), fill=IN, fmt=DATE_JA, align=CENTER, size=9)
    lab("D6", "工期")
    merge(ws, "E6:H6", "2027年2月1日〜2027年3月20日", fill=IN, size=9)
    lab("A7:B7", "完成検査の完了日")
    cell(ws, "C7", D(2027, 3, 24), fill=IN, fmt=DATE_JA, align=CENTER, size=9)
    lab("D7", "引渡しの日")
    merge(ws, "E7:H7", D(2027, 3, 31), fill=IN, fmt=DATE_JA, align=CENTER, size=9)
    lab("A8:B8", "請負金額（税抜）")
    cell(ws, "C8", CONTRACT, fill=IN, fmt=NUM, align=RIGHT)
    lab("D8", "追加・変更（税抜）")
    merge(ws, "E8:F8", CHANGE, fill=IN, fmt=NUM, align=RIGHT)
    merge(ws, "G8:H8", '=IF(E7<>"","引渡し済み",IF(C7<>"","完成検査済み","施工中"))', fill=CALC, align=CENTER, bold=True)
    lab("A9:B9", "帳簿の保存期限の目安")
    cell(ws, "C9", '=IF(E7="","",EDATE(E7,IF(G9="はい",120,60)))', fill=CALC, fmt=DATE_JA, align=CENTER, size=9)
    merge(ws, "D9:F9", "発注者と結んだ住宅の新築工事か", fill=GRAY, align=CENTER, size=9)
    merge(ws, "G9:H9", "いいえ", fill=IN, align=CENTER)
    list_validation(ws, "G9", "はい,いいえ")

    merge(ws, "A10:H10", "■ 原価の集計（下の明細から区分ごとに合計）", bold=True, border=False)
    for ref, t in (("A11:B11", "区分"), ("C11", "実行予算"), ("D11", "実績"), ("E11", "残り"), ("F11", "消化率"),
                   ("G11:H11", "原価に占める割合")):
        if ":" in ref:
            merge(ws, ref, t, fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF", bold=True, align=CENTER)
        else:
            head(ws, ref, t)
    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    for i, k in enumerate(KINDS):
        r = 12 + i
        merge(ws, f"A{r}:B{r}", k, fill=GRAY, align=CENTER, bold=True)
        cell(ws, f"C{r}", BUDGET[i], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"D{r}", f'=SUMIF({rng("B")},A{r},{rng("E")})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"E{r}", f"=C{r}-D{r}", fill=CALC, fmt="#,##0;-#,##0", align=RIGHT)
        cell(ws, f"F{r}", f'=IF(N(C{r})=0,"",D{r}/C{r})', fill=CALC, fmt="0.0%", align=RIGHT)
        merge(ws, f"G{r}:H{r}", f'=IF($D$16=0,"",D{r}/$D$16)', fill=CALC, fmt="0.0%", align=RIGHT)
    merge(ws, "A16:B16", "合計", fill=GRAY, align=CENTER, bold=True)
    cell(ws, "C16", "=SUM(C12:C15)", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "D16", "=SUM(D12:D15)", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "E16", "=C16-D16", fill=CALC, fmt="#,##0;-#,##0", align=RIGHT, bold=True)
    cell(ws, "F16", '=IF(N(C16)=0,"",D16/C16)', fill=CALC, fmt="0.0%", align=RIGHT, bold=True)
    merge(ws, "G16:H16", None, fill=GRAY)
    ws.conditional_formatting.add("F12:F16", FormulaRule(formula=["AND(ISNUMBER(F12),F12>1)"], fill=PatternFill("solid", fgColor="F6C1C1")))

    lab("A18:B18", "請負金額の合計")
    cell(ws, "C18", "=C8+E8", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    lab("D18", "原価の合計")
    cell(ws, "E18", "=D16", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    lab("F18", "粗利")
    merge(ws, "G18:H18", "=C18-E18", fill=CALC, fmt="#,##0;-#,##0", align=RIGHT, bold=True)
    lab("A19:B19", "粗利率")
    cell(ws, "C19", '=IF(N(C18)=0,"",G18/C18)', fill=CALC, fmt="0.0%", align=RIGHT, bold=True)
    lab("D19", "予算での粗利")
    cell(ws, "E19", "=C18-C16", fill=CALC, fmt="#,##0;-#,##0", align=RIGHT)
    lab("F19", "予算での粗利率")
    merge(ws, "G19:H19", '=IF(N(C18)=0,"",E19/C18)', fill=CALC, fmt="0.0%", align=RIGHT)

    for col, t in zip("ABCDEFGH", ("日付", "区分", "支払先", "内容", "金額（税抜）", "支払日", "伝票番号", "備考")):
        head(ws, f"{col}21", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = DETAIL[i] if i < len(DETAIL) else (None,) * 7
        cell(ws, f"A{r}", s[0], fill=IN, fmt="m/d", align=CENTER, size=9)
        cell(ws, f"B{r}", s[1], fill=IN, align=CENTER, size=9)
        cell(ws, f"C{r}", s[2], fill=IN, size=9)
        cell(ws, f"D{r}", s[3], fill=IN, size=9)
        cell(ws, f"E{r}", s[4], fill=IN, fmt=NUM, align=RIGHT, size=9)
        cell(ws, f"F{r}", s[5], fill=IN, fmt="m/d", align=CENTER, size=9)
        cell(ws, f"G{r}", s[6], fill=IN, align=CENTER, size=9)
        cell(ws, f"H{r}", None, fill=IN, size=9)
    list_validation(ws, f"B{FIRST}:B{LAST}", ",".join(KINDS), "原価の区分を選んでください")
    custom_validation(ws, f"E{FIRST}:E{LAST}", f"=ISNUMBER(E{FIRST})", "金額は数で入れてください。")
    merge(ws, f"A{LAST + 2}:H{LAST + 3}", "区分は完成工事原価報告書の科目（材料費・労務費・外注費・経費）に合わせています。"
          "工種・工程ごとに完成を請け負わせ、その大部分が労務費である外注は、労務費に入れることができます（労務外注費）。", border=False, size=8)
    ws[f"A{LAST + 2}"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.print_title_rows = "21:21"
    a4(ws, f"A1:H{LAST + 3}")

    howto_sheet(wb, "工事台帳テンプレートの使い方", [
        "■ 1工事1枚",
        "工事を請け負ったらシートをコピーして、シート名を工事番号にします。上の欄（工事の名称・現場の所在地・注文者・契約日・工期・請負金額）を入れ、実行予算を区分ごとに入れます。",
        "■ 原価の明細",
        "材料の請求書、外注先の請求書、自社の作業員の日報、リース・処分費などが届いたら、1件1行で日付・区分・支払先・内容・金額（税抜）を入れます。区分は一覧から選びます。",
        "自社の作業員の労務費は、日報の人日に、会社で決めた1人1日あたりの額を掛けて入れます。額は会社ごとに違うので、表には固定の額を入れていません。",
        "■ 計算されるところ",
        "区分ごとの実績＝SUMIF(明細の区分, 区分, 明細の金額)。残り＝実行予算−実績（マイナスは予算を超えた分）。消化率＝実績÷実行予算（100%を超えると赤）。",
        "請負金額の合計＝請負金額＋追加・変更。粗利＝請負金額の合計−原価の合計。粗利率＝粗利÷請負金額の合計。",
        "状態は、引渡しの日が入れば「引渡し済み」、完成検査の完了日だけなら「完成検査済み」、どちらも空なら「施工中」。",
        "帳簿の保存期限の目安＝EDATE(引渡しの日, 60か月)。発注者と結んだ住宅の新築工事なら120か月。",
        "■ 建設業法の帳簿との関係",
        "建設業者は、営業所ごとに帳簿を備えて保存します（建設業法第40条の3）。記載する事項は施行規則第26条にあり、工事の名称と現場の所在地、注文者と請負契約を結んだ年月日・注文者の商号と住所・注文者が建設業者ならその許可番号、完成を確認する検査が完了した年月日と引渡しの年月日、下請契約に関する事項などです。",
        "この表の上の欄は注文者との契約の事項に合わせていますが、下請契約の事項（下請負人の商号・住所・許可番号、下請代金の支払など）と、添付する契約書の写しは別に要ります。この1枚だけで帳簿のすべてがそろうわけではありません。",
        "帳簿と添付書類は、工事の目的物を引き渡したときから5年間（発注者と結んだ住宅を新築する工事は10年間）保存します（施行規則第28条）。電子計算機のファイルに記録し、必要なときに画面や紙に出せれば、それを帳簿への記載に代えられます（同第26条第6項）。",
    ])
    return finish(wb)
