"""点検表（始業前点検表・1台1か月）。日ごとに点検項目へ ○（良）・×（不良）・ー（使わない日）を選ぶと、
日ごとの判定（良・不良・漏れ・休）と項目ごとの不良の回数が出て、不良の記録（措置の内容）がまだのものを数える。
記入例はフォークリフトで、点検項目は労働安全衛生規則第151条の25の4つの事項を分けたもの。
根拠は data/excel/materials/12_group_c.md（安衛則第151条の21〜第151条の26・第567条）。
"""
import datetime as dt
from calendar import monthrange

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, GRAY, IN, a4, cell, finish, head, howto_sheet, list_validation, merge)

YEAR, MONTH = 2027, 2
FIRST, LAST = 7, 16       # 点検項目の行（10行）
DAY0 = 3                  # C 列が1日
SUMC = DAY0 + 31          # AH: 不良の回数
REC0, REC1 = 23, 27       # 不良の記録（5行）
ITEMS = [
    "制動装置の機能（ブレーキ・駐車ブレーキの効き）",
    "操縦装置の機能（ハンドルの遊び・がた）",
    "荷役装置の機能（フォーク・マスト・チェーン）",
    "油圧装置の機能（油漏れ・リフト・ティルトの動き）",
    "車輪の異常の有無（タイヤの傷・ナットの緩み）",
    "前照灯・後照灯の機能",
    "方向指示器の機能",
    "警報装置の機能（ホーン・後退時の警報）",
]
NAMES = {1: "佐藤", 2: "佐藤", 3: "鈴木", 4: "鈴木", 5: "佐藤", 8: "佐藤", 9: "鈴木", 10: "鈴木", 11: "佐藤", 12: "佐藤",
         15: "鈴木", 16: "鈴木", 17: "佐藤", 18: "佐藤", 19: "鈴木"}
FILLED_TO = 19
D = dt.date


def mark(day, i):
    if day > FILLED_TO:
        return None
    if D(YEAR, MONTH, day).weekday() >= 5:
        return "ー"
    if (day, i) in ((9, 4), (19, 5)):
        return "×"
    if (day, i) == (16, 7):
        return None
    return "○"


def judge(day):
    ms = [mark(day, i) for i in range(len(ITEMS))]
    if all(m is None for m in ms):
        return ""
    if "×" in ms:
        return "不良"
    if "ー" in ms:
        return "休"
    if ms.count("○") < len(ITEMS):
        return "漏れ"
    return "良"


RECORDS = [
    (D(2027, 2, 9), "車輪の異常の有無", "左前輪のナットの緩み", "ナットを締め直し、ほかの車輪も確かめた", D(2027, 2, 9), "山田"),
    (D(2027, 2, 19), "前照灯・後照灯の機能", "右の前照灯が点かない", None, None, None),
]


def _checks():
    sh = "点検表"
    days = monthrange(YEAR, MONTH)[1]
    js = [judge(d) for d in range(1, days + 1)]
    out = [(sh, "C5", float((D(YEAR, MONTH, 1) - D(1899, 12, 30)).days)), (sh, "C6", "月"), (sh, f"{L(DAY0 + 30)}5", ""),
           (sh, "AE2", 8)]
    for d in (1, 6, 9, 16, 19, 22):
        out.append((sh, f"{L(DAY0 + d - 1)}18", judge(d)))
    for i in range(len(ITEMS)):
        out.append((sh, f"{L(SUMC)}{FIRST + i}", sum(1 for d in range(1, days + 1) if mark(d, i) == "×")))
    out.append((sh, f"{L(SUMC)}{FIRST + len(ITEMS)}", ""))
    out += [(sh, "AE3", sum(1 for j in js if j in ("良", "不良", "漏れ"))), (sh, "AG3", js.count("不良")),
            (sh, "AE4", js.count("漏れ")), (sh, "AG4", 1)]
    return out


CHECKS = _checks()


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "点検表"
    ws.column_dimensions["A"].width = 4
    ws.column_dimensions["B"].width = 34
    for d in range(31):
        ws.column_dimensions[L(DAY0 + d)].width = 3.3
    ws.column_dimensions[L(SUMC)].width = 6
    last = L(SUMC)
    for r in range(1, REC1 + 4):
        ws.row_dimensions[r].height = 19
    merge(ws, f"A1:{last}1", "始 業 前 点 検 表", bold=True, size=17, align=CENTER, border=False)
    ws.row_dimensions[1].height = 28

    cell(ws, "A2", "年月", fill=GRAY, align=CENTER, size=8)
    cell(ws, "B2", D(YEAR, MONTH, 1), fill=IN, fmt='yyyy"年"m"月"', align=CENTER)
    cell(ws, "A3", "機械", fill=GRAY, align=CENTER, size=8)
    cell(ws, "B3", "フォークリフト FL-01（1.5t・バッテリー式）", fill=IN, size=9)
    cell(ws, "A4", "場所", fill=GRAY, align=CENTER, size=8)
    cell(ws, "B4", "本社倉庫", fill=IN, size=9)
    merge(ws, "C2:J2", "作業の責任者", fill=GRAY, align=CENTER, size=8)
    merge(ws, "K2:Q2", "山田", fill=IN, align=CENTER)
    merge(ws, "C3:Q4", "記号: ○＝良／×＝不良（下の表に内容と措置を書く）／ー＝使わない日。判定: 良・不良・漏れ（空欄あり）・休",
          border=False, size=8)
    ws["C3"].alignment = Alignment(wrap_text=True, vertical="top")
    stats = [("R2:AD2", "点検項目の数", "AE2", f"=COUNTA(B{FIRST}:B{LAST})"),
             ("R3:AD3", "点検した日", "AE3", f'=COUNTIF(C18:{L(DAY0 + 30)}18,"良")+COUNTIF(C18:{L(DAY0 + 30)}18,"不良")+COUNTIF(C18:{L(DAY0 + 30)}18,"漏れ")'),
             ("R4:AD4", "記入漏れの日", "AE4", f'=COUNTIF(C18:{L(DAY0 + 30)}18,"漏れ")')]
    for lref, label, vref, f in stats:
        merge(ws, lref, label, fill=GRAY, align=CENTER, size=8)
        cell(ws, vref, f, fill=CALC, align=CENTER)
    cell(ws, "AF3", "不良", fill=GRAY, align=CENTER, size=7)
    cell(ws, "AG3", f'=COUNTIF(C18:{L(DAY0 + 30)}18,"不良")', fill=CALC, align=CENTER)
    cell(ws, "AF4", "未措置", fill=GRAY, align=CENTER, size=6)
    cell(ws, "AG4", f'=SUMPRODUCT((C{REC0}:C{REC1}<>"")*(AC{REC0}:AC{REC1}=""))', fill=CALC, align=CENTER)
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add("AG3:AG4", FormulaRule(formula=["AG3>0"], fill=red))
    ws.conditional_formatting.add("AE4", FormulaRule(formula=["AE4>0"], fill=PatternFill("solid", fgColor="FBE7B5")))

    merge(ws, "A5:B6", "点検項目（安衛則第151条の25の事項）", fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF",
          bold=True, align=CENTER, size=9)
    for d in range(1, 32):
        col = L(DAY0 + d - 1)
        cell(ws, f"{col}5", f'=IF({d}<=DAY(EOMONTH($B$2,0)),DATE(YEAR($B$2),MONTH($B$2),{d}),"")', fill=CALC, fmt="d",
             align=CENTER, size=8)
        cell(ws, f"{col}6", f'=IF({col}5="","",CHOOSE(WEEKDAY({col}5),"日","月","火","水","木","金","土"))', fill=CALC,
             align=CENTER, size=8)
    merge(ws, f"{last}5:{last}6", "不良の回数", fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF", bold=True,
          align=CENTER, size=7)
    days = monthrange(YEAR, MONTH)[1]
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", ITEMS[i] if i < len(ITEMS) else None, fill=IN, size=8)
        for d in range(1, 32):
            v = mark(d, i) if i < len(ITEMS) and d <= days else None
            cell(ws, f"{L(DAY0 + d - 1)}{r}", v, fill=IN, align=CENTER, size=9)
        cell(ws, f"{last}{r}", f'=IF(B{r}="","",COUNTIF(C{r}:{L(DAY0 + 30)}{r},"×"))', fill=CALC, align=CENTER)
    grid = f"C{FIRST}:{L(DAY0 + 30)}{LAST}"
    list_validation(ws, grid, "○,×,ー", "○＝良／×＝不良／ー＝使わない日")
    ws.conditional_formatting.add(grid, FormulaRule(formula=[f'C{FIRST}="×"'], fill=red))
    ws.conditional_formatting.add(f"C5:{L(DAY0 + 30)}{LAST}", FormulaRule(formula=['OR(C$6="土",C$6="日")'],
                                  fill=PatternFill("solid", fgColor="E6EAEC")))

    merge(ws, "A17:B17", "点検者", fill=GRAY, align=CENTER)
    merge(ws, "A18:B18", "判定", fill=GRAY, align=CENTER)
    for d in range(1, 32):
        col = L(DAY0 + d - 1)
        cell(ws, f"{col}17", NAMES.get(d), fill=IN, align=CENTER, size=6)
        cell(ws, f"{col}18", f'=IF(COUNTA({col}{FIRST}:{col}{LAST})=0,"",IF(COUNTIF({col}{FIRST}:{col}{LAST},"×")>0,"不良",'
                             f'IF(COUNTIF({col}{FIRST}:{col}{LAST},"ー")>0,"休",'
                             f'IF(COUNTIF({col}{FIRST}:{col}{LAST},"○")<$AE$2,"漏れ","良"))))', fill=CALC, align=CENTER, size=7)
    j = f"C18:{L(DAY0 + 30)}18"
    ws.conditional_formatting.add(j, FormulaRule(formula=['C18="不良"'], fill=red))
    ws.conditional_formatting.add(j, FormulaRule(formula=['C18="漏れ"'], fill=PatternFill("solid", fgColor="FBE7B5")))
    ws.row_dimensions[17].height = 22

    merge(ws, f"A20:{last}20", "■ 不良があったときの記録（異常を認めたときは直ちに補修その他必要な措置をとる・安衛則第151条の26）", bold=True,
          border=False, size=9)
    hdr = [("A22", "No"), ("B22", "点検項目"), ("C22:F22", "日付"), ("G22:R22", "不良の内容"), ("S22:AB22", "措置（補修）の内容"),
           ("AC22:AF22", "措置した日"), (f"AG22:{last}22", "確認者")]
    for ref, t in hdr:
        if ":" in ref:
            merge(ws, ref, t, fill=PatternFill("solid", fgColor="0A726B"), color="FFFFFF", bold=True, align=CENTER, size=9)
        else:
            head(ws, ref, t)
    for r in range(REC0, REC1 + 1):
        i = r - REC0
        s = RECORDS[i] if i < len(RECORDS) else (None,) * 6
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN, size=8)
        merge(ws, f"C{r}:F{r}", s[0], fill=IN, fmt="m/d", align=CENTER, size=9)
        merge(ws, f"G{r}:R{r}", s[2], fill=IN, size=8)
        merge(ws, f"S{r}:AB{r}", s[3], fill=IN, size=8)
        merge(ws, f"AC{r}:AF{r}", s[4], fill=IN, fmt="m/d", align=CENTER, size=9)
        merge(ws, f"AG{r}:{last}{r}", s[5], fill=IN, align=CENTER, size=8)
    ws.conditional_formatting.add(f"AC{REC0}:AF{REC1}", FormulaRule(formula=[f'AND($C{REC0}<>"",$AC{REC0}="")'], fill=red))
    merge(ws, f"A{REC1 + 2}:{last}{REC1 + 3}", "この表は作業を始める前の点検（第151条の25）の記録です。月に1回の定期自主検査（第151条の22）と"
          "年に1回の特定自主検査（第151条の21・第151条の24）は、検査年月日・方法・箇所・結果・実施者・補修の内容を別に記録し、3年間保存します（第151条の23）。",
          border=False, size=8)
    ws[f"A{REC1 + 2}"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.print_title_rows = None
    a4(ws, f"A1:{last}{REC1 + 3}", landscape=True)

    howto_sheet(wb, "点検表（始業前点検表）テンプレートの使い方", [
        "■ 入力するところ",
        "年月・機械の名前と番号・場所・作業の責任者、点検項目（空いている2行に会社で決めた項目を足せます）。",
        "毎日、作業を始める前に、項目ごとに ○（良）・×（不良）・ー（その日は使わない）を一覧から選び、点検者の名前を書きます。",
        "×を付けたら、下の「不良があったときの記録」に日付・項目・不良の内容を書き、補修したら措置の内容・措置した日・確認者を書きます。",
        "■ 計算されるところ",
        "判定（日ごと）: ×が1つでもあれば「不良」、ーがあれば「休」、○の数が点検項目の数より少なければ「漏れ」、全部○なら「良」。何も入っていない日は空欄。",
        "不良の回数（項目ごと）＝COUNTIF(その行, \"×\")。点検した日＝判定が良・不良・漏れの日の数。",
        "未措置＝不良の記録のうち、日付があって措置した日が空の件数（SUMPRODUCT）。1以上なら赤くなります。",
        "年月を変えると日付と曜日が並び直し、その月に無い日は空欄になります。",
        "■ 労働安全衛生規則の決まり（フォークリフト）",
        "フォークリフトを使って作業をするときは、その日の作業を始める前に、①制動装置と操縦装置の機能、②荷役装置と油圧装置の機能、③車輪の異常の有無、④前照灯・後照灯・方向指示器・警報装置の機能を点検します（第151条の25）。",
        "点検や自主検査で異常を認めたときは、直ちに補修その他必要な措置をとります（第151条の26）。",
        "1か月を超えない期間ごとの定期自主検査（第151条の22）と、1年を超えない期間ごとの定期自主検査（第151条の21・特定自主検査）は、結果などを記録して3年間保存します（第151条の23）。始業前点検そのものの記録の保存期間は、条文には書かれていません。",
        "■ 足場の点検に使うとき",
        "足場での作業は、その日の作業を始める前に、足場用墜落防止設備の取り外しと脱落の有無を点検します（第567条第1項）。強風・大雨・大雪などの悪天候や中震以上の地震、足場の組立て・一部解体・変更のあとは、床材や緊結部など9つの事項を点検し、結果と点検者の氏名、補修の内容を記録して、足場を使う仕事が終わるまで保存します（同第2項・第3項）。",
        "足場に使うときは、点検項目の行を書き替え、機械の欄に現場名と足場の場所を書いてください。",
    ])
    return finish(wb)
