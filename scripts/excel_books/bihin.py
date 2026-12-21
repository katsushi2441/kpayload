"""備品管理表（備品台帳）。管理番号ごとに置き場所・使う人・状態・貸出と返却予定・現物を確かめた日を残し、
返却の遅れ・現物確認が空いているもの・番号の重複を「注意」の列に出す。
根拠は data/excel/materials/12_group_c.md（法人税法施行令第133条・第133条の2、国税庁 No.5403・No.5408）。
経理の区分の金額の基準は改正で変わるので、判定の式は入れず、一覧から選ぶ入力欄にしている。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 6, 25   # 20行
BASE = dt.date(2027, 4, 1)
KINDS = "パソコン・周辺機器,事務机・椅子,収納・棚,家電・AV,工具・計測器,車両,その他"
STATES = "使用中,貸出中,保管,修理中,廃棄済み"
ACCT = "固定資産,一括償却資産,少額減価償却資産,消耗品,リース・レンタル"
D = dt.date
# 管理番号, 品名, 分類, メーカー・型番, 設置場所, 使用者, 購入日, 取得価額, 数量, 状態, 貸出先, 返却予定日, 最終確認日, 経理の区分
SAMPLE = [
    ("PC-001", "ノートパソコン", "パソコン・周辺機器", "〇〇社 AB-1234", "本社2F", "総務 山田", D(2024, 4, 10), 148000, 1, "使用中", None, None, D(2026, 4, 5), "固定資産"),
    ("PC-002", "ノートパソコン", "パソコン・周辺機器", "〇〇社 AB-1100", "本社2F", "共用", D(2022, 10, 1), 128000, 1, "貸出中", "営業 鈴木", D(2027, 3, 25), D(2026, 10, 1), "固定資産"),
    ("PC-003", "液晶モニター 24型", "パソコン・周辺機器", "△△社 M24", "本社2F", "経理 高橋", D(2025, 6, 15), 23800, 2, "使用中", None, None, D(2026, 4, 5), "少額減価償却資産"),
    ("DK-001", "事務机", "事務机・椅子", "□□社 D-120", "本社2F", "総務", D(2019, 4, 1), 45000, 6, "使用中", None, None, D(2025, 12, 1), "少額減価償却資産"),
    ("TL-001", "電動ドリル", "工具・計測器", "◇◇社 DR-18", "倉庫", "工事部", D(2023, 7, 20), 32000, 1, "貸出中", "現場 佐藤", D(2027, 4, 10), D(2026, 7, 20), "少額減価償却資産"),
    ("PJ-001", "プロジェクター", "家電・AV", "〇〇社 PJ-300", "会議室", "共用", D(2020, 2, 1), 89000, 1, "修理中", None, None, D(2026, 5, 1), "少額減価償却資産"),
    ("PC-004", "ノートパソコン（旧）", "パソコン・周辺機器", "〇〇社 AB-0900", "倉庫", "なし", D(2018, 4, 1), 98000, 1, "廃棄済み", None, None, None, "少額減価償却資産"),
    ("CB-001", "書類キャビネット", "収納・棚", "□□社 C-90", "倉庫", "総務", D(2021, 8, 1), 36000, 2, "保管", None, None, None, "少額減価償却資産"),
]

CHECKS = [
    ("備品台帳", "P6", ""), ("備品台帳", "P7", "返却遅れ"), ("備品台帳", "P8", ""), ("備品台帳", "P9", "要確認"),
    ("備品台帳", "P10", ""), ("備品台帳", "P11", ""), ("備品台帳", "P12", ""), ("備品台帳", "P13", "要確認"), ("備品台帳", "P14", ""),
    ("備品台帳", "N6", 2), ("備品台帳", "N7", 4), ("備品台帳", "N8", 1), ("備品台帳", "N9", 8), ("備品台帳", "N12", 9),
    ("備品台帳", "N13", 5), ("備品台帳", "N14", ""),
    ("備品台帳", "C28", 8), ("備品台帳", "E28", 3), ("備品台帳", "G28", 2), ("備品台帳", "I28", 1), ("備品台帳", "K28", 1),
    ("備品台帳", "M28", 1), ("備品台帳", "C29", 1), ("備品台帳", "E29", 2), ("備品台帳", "G29", 0), ("備品台帳", "K29", 786600),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "備品台帳"
    widths = (8, 15, 13, 13, 8, 10, 9, 9, 5, 8, 9, 9, 9, 8, 12, 9)
    for col, w in zip("ABCDEFGHIJKLMNOP", widths):
        ws.column_dimensions[col].width = w
    for r in range(1, 32):
        ws.row_dimensions[r].height = 19
    merge(ws, "A1:P1", "備 品 管 理 表（備品台帳）", bold=True, size=17, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    merge(ws, "A2:B2", "確認する日（基準日）", fill=GRAY, align=CENTER, size=9)
    merge(ws, "C2:D2", BASE, fill=IN, fmt=DATE_JA, align=CENTER)
    merge(ws, "E2:G2", "現物確認の周期（日）", fill=GRAY, align=CENTER, size=9)
    cell(ws, "H2", 365, fill=IN, align=CENTER)
    merge(ws, "I2:P2", "←最終確認日からこの日数を過ぎた備品は「要確認」。基準日をいつも今日にするなら =TODAY()", border=False, size=8)
    merge(ws, "A3:P3", "注意の列: 番号重複＝同じ管理番号が2行以上／返却遅れ＝貸出中で返却予定日を過ぎた／要確認＝現物確認が周期より空いている（廃棄済みは除く）",
          border=False, size=8)

    heads = ("管理番号", "品名", "分類", "メーカー・型番", "設置場所", "使用者・部署", "購入日", "取得価額", "数量", "状態",
             "貸出先", "返却予定日", "最終確認日", "経過年数", "経理の区分", "注意")
    for col, t in zip("ABCDEFGHIJKLMNOP", heads):
        head(ws, f"{col}5", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 14
        cell(ws, f"A{r}", s[0], fill=IN, align=CENTER, size=9)
        cell(ws, f"B{r}", s[1], fill=IN, size=9)
        cell(ws, f"C{r}", s[2], fill=IN, size=8)
        cell(ws, f"D{r}", s[3], fill=IN, size=8)
        cell(ws, f"E{r}", s[4], fill=IN, size=9)
        cell(ws, f"F{r}", s[5], fill=IN, size=9)
        cell(ws, f"G{r}", s[6], fill=IN, fmt="yyyy/m/d", align=CENTER, size=8)
        cell(ws, f"H{r}", s[7], fill=IN, fmt=NUM, align=RIGHT, size=9)
        cell(ws, f"I{r}", s[8], fill=IN, align=CENTER, size=9)
        cell(ws, f"J{r}", s[9], fill=IN, align=CENTER, size=9)
        cell(ws, f"K{r}", s[10], fill=IN, size=8)
        cell(ws, f"L{r}", s[11], fill=IN, fmt="yyyy/m/d", align=CENTER, size=8)
        cell(ws, f"M{r}", s[12], fill=IN, fmt="yyyy/m/d", align=CENTER, size=8)
        cell(ws, f"N{r}", f'=IF(G{r}="","",IF(G{r}>$C$2,0,DATEDIF(G{r},$C$2,"Y")))', fill=CALC, align=CENTER, size=9)
        cell(ws, f"O{r}", s[13], fill=IN, size=8)
        cell(ws, f"P{r}", f'=IF(A{r}="","",IF(COUNTIF($A${FIRST}:$A${LAST},A{r})>1,"番号重複",'
                          f'IF(AND(J{r}="貸出中",L{r}<>"",L{r}<$C$2),"返却遅れ",'
                          f'IF(AND(J{r}<>"廃棄済み",OR(M{r}="",$C$2-M{r}>$H$2)),"要確認",""))))',
             fill=CALC, align=CENTER, size=9)
    list_validation(ws, f"C{FIRST}:C{LAST}", KINDS, "分類を選んでください")
    list_validation(ws, f"J{FIRST}:J{LAST}", STATES, "状態を選んでください")
    list_validation(ws, f"O{FIRST}:O{LAST}", ACCT, "経理の区分は税理士・経理の担当と決めたものを選んでください")
    custom_validation(ws, f"A{FIRST}:A{LAST}", f"=COUNTIF($A${FIRST}:$A${LAST},A{FIRST})=1", "同じ管理番号がすでにあります。")
    red = PatternFill("solid", fgColor="F6C1C1")
    amber = PatternFill("solid", fgColor="FBE7B5")
    ws.conditional_formatting.add(f"P{FIRST}:P{LAST}", FormulaRule(formula=[f'OR(P{FIRST}="返却遅れ",P{FIRST}="番号重複")'], fill=red))
    ws.conditional_formatting.add(f"P{FIRST}:P{LAST}", FormulaRule(formula=[f'P{FIRST}="要確認"'], fill=amber))
    ws.conditional_formatting.add(f"A{FIRST}:O{LAST}", FormulaRule(formula=[f'$J{FIRST}="廃棄済み"'],
                                  fill=PatternFill("solid", fgColor="DDE3E5")))

    st = f"$J${FIRST}:$J${LAST}"
    pv = f"$P${FIRST}:$P${LAST}"
    merge(ws, "A27:P27", "集計", bold=True, border=False)
    row28 = [("A28:B28", "登録件数", "C28", f"=COUNTA(A{FIRST}:A{LAST})"), ("D28", "使用中", "E28", f'=COUNTIF({st},"使用中")'),
             ("F28", "貸出中", "G28", f'=COUNTIF({st},"貸出中")'), ("H28", "保管", "I28", f'=COUNTIF({st},"保管")'),
             ("J28", "修理中", "K28", f'=COUNTIF({st},"修理中")'), ("L28", "廃棄済み", "M28", f'=COUNTIF({st},"廃棄済み")')]
    row29 = [("A29:B29", "返却遅れ", "C29", f'=COUNTIF({pv},"返却遅れ")'), ("D29", "要確認", "E29", f'=COUNTIF({pv},"要確認")'),
             ("F29", "番号重複", "G29", f'=COUNTIF({pv},"番号重複")'),
             ("H29:J29", "取得価額×数量の合計（廃棄済みを除く）", "K29:M29",
              f'=SUMPRODUCT(({st}<>"廃棄済み")*($A${FIRST}:$A${LAST}<>"")*$H${FIRST}:$H${LAST}*$I${FIRST}:$I${LAST})')]
    for lref, label, vref, f in row28 + row29:
        (merge if ":" in lref else cell)(ws, lref, label, fill=GRAY, align=CENTER, size=8 if len(label) > 8 else 9)
        (merge if ":" in vref else cell)(ws, vref, f, fill=CALC, align=CENTER, fmt=NUM)
    ws.row_dimensions[29].height = 26
    merge(ws, "A31:P31", "取得価額は1単位（通常1組で取引するものは1組）の税抜か税込かを社内で決めて、そろえて入れます。経理の区分は金額の基準が改正で変わるため、"
          "式では判定せず、決めたものを選びます。", border=False, size=8)
    ws["A31"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[31].height = 26
    ws.freeze_panes = "C6"
    ws.print_title_rows = "5:5"
    a4(ws, "A1:P31", landscape=True)

    howto_sheet(wb, "備品管理表テンプレートの使い方", [
        "■ 入力するところ",
        "管理番号・品名・分類・メーカーと型番・設置場所・使用者・購入日・取得価額・数量・状態・貸出先と返却予定日・最終確認日・経理の区分。",
        "管理番号は1つの備品（または1組）に1つです。同じ番号を2回入れると入力規則で止まり、貼り付けで入った場合も「注意」に「番号重複」と出ます。番号のラベルを備品に貼っておくと、現物確認のときに台帳と突き合わせやすくなります。",
        "分類・状態・経理の区分は一覧から選びます。一覧を変えたいときは「データ」→「データの入力規則」で直してください。",
        "■ 計算されるところ",
        "経過年数＝DATEDIF(購入日, 基準日, \"Y\")（満の年数）。",
        "注意: 管理番号が2行以上あれば「番号重複」、貸出中で返却予定日が基準日より前なら「返却遅れ」、廃棄済み以外で最終確認日が空か、基準日−最終確認日 が周期の日数を超えると「要確認」。",
        "下の集計は、状態ごとの件数と注意ごとの件数を COUNTIF で、取得価額×数量の合計（廃棄済みを除く）を SUMPRODUCT で出しています。",
        "■ 現物確認（備品の棚卸）",
        "年に1回など決めた時期に台帳を印刷して回り、備品があったら最終確認日を書き換えます。見つからない備品は状態をそのままにして備考を残し、担当者に確かめてから「廃棄済み」にします。廃棄した行は消さずに残すと、いつ何を処分したかが分かります。",
        "■ 経理の区分（法人税）",
        "取得価額が10万円未満（または使用可能期間が1年未満）の減価償却資産は、使い始めた事業年度に全額を損金経理できます（法人税法施行令第133条）。20万円未満は、3年で償却する一括償却資産を選べます（同第133条の2）。",
        "中小企業者等には、取得価額が一定額未満の減価償却資産の特例があり、金額の基準と期限は改正で変わります。最新の扱いは国税庁のタックスアンサー（No.5403・No.5408）で確かめ、区分は税理士・経理の担当と決めてください。",
    ])
    return finish(wb)
