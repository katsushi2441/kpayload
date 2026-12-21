"""棚卸表（棚卸の当日に数えた数と帳簿の数の差異を出し、再カウントの要否と差異の原因を残す）。
根拠は data/excel/materials/12_group_c.md（法人税法施行令第28条・第31条、法人税法施行規則第59条）。
在庫管理表（入出庫の記録と SUMIFS）は vibeblog の記事が受け持ち、ここは「当日の数え方と差異の処理」だけを扱う。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, PatternFill

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 6, 20   # 品目の行（15行）
CAUSES = "数え違い,記録漏れ（入庫）,記録漏れ（出庫）,単位・入数の違い,破損・劣化,紛失・盗難,原因不明"

# 保管場所, 品番, 品名, 単位, 単価, 帳簿数, 1回目, 再カウント, 差異の原因, 確認者
SAMPLE = [
    ("A-01", "P-1001", "六角ボルト M8×30", "箱", 1200, 25, 25, None, None, None),
    ("A-01", "P-1002", "六角ナット M8", "箱", 600, 40, 38, None, "数え違い", "佐藤"),
    ("A-02", "P-1101", "結束バンド 200mm", "袋", 350, 60, 48, 58, "記録漏れ（出庫）", "佐藤"),
    ("A-02", "P-1102", "絶縁テープ 黒", "巻", 180, 120, 100, None, None, None),
    ("B-01", "S-2001", "段ボール箱 60サイズ", "枚", 95, 300, 310, None, "記録漏れ（入庫）", "鈴木"),
    ("B-01", "S-2002", "緩衝材 ロール", "本", 1500, 8, 8, None, None, None),
    ("B-02", "S-2101", "ラベル用紙 A4", "冊", 1100, 0, 2, None, None, None),
    ("C-01", "T-3001", "作業用手袋 L", "双", 120, 150, None, None, None, None),
]

CHECKS = [
    ("棚卸表", "J6", 25), ("棚卸表", "K6", 0), ("棚卸表", "L6", 0), ("棚卸表", "M6", "一致"),
    ("棚卸表", "J7", 38), ("棚卸表", "K7", -2), ("棚卸表", "L7", -1200), ("棚卸表", "M7", "差異あり"),
    ("棚卸表", "J8", 58), ("棚卸表", "K8", -2), ("棚卸表", "L8", -700), ("棚卸表", "M8", "差異あり"),
    ("棚卸表", "K9", -20), ("棚卸表", "L9", -3600), ("棚卸表", "M9", "要再カウント"),
    ("棚卸表", "K10", 10), ("棚卸表", "L10", 950), ("棚卸表", "M10", "差異あり"),
    ("棚卸表", "M11", "一致"), ("棚卸表", "L12", 2200), ("棚卸表", "M12", "要再カウント"),
    ("棚卸表", "J13", ""), ("棚卸表", "K13", ""), ("棚卸表", "M13", "未カウント"), ("棚卸表", "M14", ""),
    ("棚卸表", "C23", 8), ("棚卸表", "E23", 7), ("棚卸表", "H23", 1), ("棚卸表", "J23", 2), ("棚卸表", "L23", 3),
    ("棚卸表", "N23", 2),
    ("棚卸表", "C25", 137100), ("棚卸表", "G25", -2350), ("棚卸表", "J25", 134750), ("棚卸表", "M25", 3150),
    ("棚卸表", "O25", -5500),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "棚卸表"
    for col, w in zip("ABCDEFGHIJKLMNO", (5, 8, 9, 20, 5, 8, 8, 8, 9, 8, 8, 10, 12, 15, 8)):
        ws.column_dimensions[col].width = w
    for r in range(1, 28):
        ws.row_dimensions[r].height = 20
    merge(ws, "A1:O1", "棚　卸　表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32

    cell(ws, "A2", "棚卸日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "B2:C2", dt.date(2027, 3, 31), fill=IN, fmt=DATE_JA, size=9)
    cell(ws, "D2", "倉庫・場所", fill=GRAY, align=CENTER)
    merge(ws, "E2:G2", "本社倉庫", fill=IN)
    merge(ws, "H2:I2", "数えた人", fill=GRAY, align=CENTER)
    cell(ws, "J2", "田中", fill=IN, align=CENTER)
    merge(ws, "K2:L2", "記録した人", fill=GRAY, align=CENTER)
    cell(ws, "M2", "山本", fill=IN, align=CENTER)
    cell(ws, "N2", "再カウントの目安", fill=GRAY, align=CENTER, size=9)
    cell(ws, "O2", 0.05, fill=IN, fmt="0%", align=CENTER)
    custom_validation(ws, "O2", "=AND(O2>=0,O2<1)", "0%〜99% の割合で入れてください。")
    cell(ws, "A3", "締め", fill=GRAY, align=CENTER, size=9)
    merge(ws, "B3:G3", "3/31 17:00 までの入出庫を帳簿に入れてから数えた", fill=IN, size=9)
    merge(ws, "H3:I3", "承認", fill=GRAY, align=CENTER)
    cell(ws, "J3", None, fill=IN, align=CENTER)
    merge(ws, "K3:O3", "差異率がこの割合を超える品目と、帳簿が0なのに有る品目は「要再カウント」", size=9, border=False)

    heads = ("No", "保管場所", "品番", "品名", "単位", "単価", "帳簿数", "1回目", "再カウント", "実数", "差異数",
             "差異金額", "判定", "差異の原因", "確認者")
    for col, t in zip("ABCDEFGHIJKLMNO", heads):
        head(ws, f"{col}5", t)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 10
        cell(ws, f"A{r}", i + 1, align=CENTER, fill=GRAY)
        cell(ws, f"B{r}", s[0], fill=IN, align=CENTER)
        cell(ws, f"C{r}", s[1], fill=IN, align=CENTER)
        cell(ws, f"D{r}", s[2], fill=IN)
        cell(ws, f"E{r}", s[3], fill=IN, align=CENTER)
        cell(ws, f"F{r}", s[4], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", s[5], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"H{r}", s[6], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"I{r}", s[7], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"J{r}", f'=IF(H{r}="","",IF(I{r}="",H{r},I{r}))', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"K{r}", f'=IF(J{r}="","",J{r}-G{r})', fill=CALC, fmt='+#,##0;-#,##0;0', align=RIGHT)
        cell(ws, f"L{r}", f'=IF(K{r}="","",K{r}*F{r})', fill=CALC, fmt='+#,##0;-#,##0;0', align=RIGHT)
        cell(ws, f"M{r}", f'=IF(C{r}="","",IF(J{r}="","未カウント",IF(K{r}=0,"一致",'
                          f'IF(AND(I{r}="",OR(G{r}=0,ABS(K{r})>G{r}*$O$2)),"要再カウント","差異あり"))))',
             fill=CALC, align=CENTER, size=10)
        cell(ws, f"N{r}", s[8], fill=IN, size=9)
        cell(ws, f"O{r}", s[9], fill=IN, align=CENTER)
    custom_validation(ws, f"F{FIRST}:I{LAST}", f"=AND(ISNUMBER(F{FIRST}),F{FIRST}>=0)", "0以上の数を入れてください。")
    list_validation(ws, f"N{FIRST}:N{LAST}", CAUSES, "差異の原因を選んでください")
    red = PatternFill("solid", fgColor="F6C1C1")
    amber = PatternFill("solid", fgColor="FBE7B5")
    rng = f"M{FIRST}:M{LAST}"
    ws.conditional_formatting.add(rng, FormulaRule(formula=[f'M{FIRST}="要再カウント"'], fill=red))
    ws.conditional_formatting.add(rng, FormulaRule(formula=[f'M{FIRST}="差異あり"'], fill=amber))
    ws.conditional_formatting.add(rng, FormulaRule(formula=[f'M{FIRST}="未カウント"'], fill=PatternFill("solid", fgColor="DDE3E5")))

    m = f"$M${FIRST}:$M${LAST}"
    counts = [("A23:B23", "品目数", "C23", f"=COUNTA(C{FIRST}:C{LAST})"), ("D23", "数えた", "E23", f"=COUNT(J{FIRST}:J{LAST})"),
              ("F23:G23", "未カウント", "H23", f'=COUNTIF({m},"未カウント")'), ("I23", "一致", "J23", f'=COUNTIF({m},"一致")'),
              ("K23", "差異あり", "L23", f'=COUNTIF({m},"差異あり")'), ("M23", "要再カウント", "N23", f'=COUNTIF({m},"要再カウント")')]
    merge(ws, "A22:O22", "集計（件数）", bold=True, border=False)
    for lref, label, vref, f in counts:
        (merge if ":" in lref else cell)(ws, lref, label, fill=GRAY, align=CENTER, size=9)
        cell(ws, vref, f, fill=CALC, align=CENTER)
    merge(ws, "A24:O24", "集計（金額）", bold=True, border=False)
    money = [("A25:B25", "帳簿金額（数えた品目）", "C25:D25", f'=SUMPRODUCT((J{FIRST}:J{LAST}<>"")*F{FIRST}:F{LAST}*G{FIRST}:G{LAST})'),
             ("E25:F25", "差異金額の合計", "G25", f"=SUM(L{FIRST}:L{LAST})"),
             ("H25:I25", "実在庫金額", "J25:K25", "=C25+G25"),
             ("L25", "増えた分", "M25", f'=SUMIF(L{FIRST}:L{LAST},">0")'),
             ("N25", "減った分", "O25", f'=SUMIF(L{FIRST}:L{LAST},"<0")')]
    for lref, label, vref, f in money:
        (merge if ":" in lref else cell)(ws, lref, label, fill=GRAY, align=CENTER, size=9)
        (merge if ":" in vref else cell)(ws, vref, f, fill=CALC, fmt='#,##0;-#,##0;0', align=RIGHT)
    ws.row_dimensions[25].height = 28
    merge(ws, "A27:O27", "実数＝再カウントがあればその数、なければ1回目の数。差異数＝実数−帳簿数。帳簿の数は直接書き換えず、"
          "入出庫の記録に「調整」の行を足して直します。単価は会社が選んだ棚卸資産の評価方法で決めた1単位の金額を入れます。", border=False, size=9)
    ws["A27"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[27].height = 30
    ws.freeze_panes = f"A{FIRST}"
    ws.print_title_rows = "5:5"
    a4(ws, "A1:O27", landscape=True)

    howto_sheet(wb, "棚卸表テンプレートの使い方", [
        "■ 前の日までにすること",
        "品目を保管場所（棚番）の順に並べ、品番・品名・単位・単価を入れます。棚を回る順に並んでいると、数え漏れが減ります。",
        "締めの時刻を決め、その時刻までの入庫・出庫をすべて帳簿に入れてから「帳簿数」を写します。数えている間の入出庫は止めるか、別の紙に書いておき、棚卸が終わってから帳簿に入れます。",
        "■ 当日の数え方",
        "数える人と書く人の2人1組で回ると、読み違い・書き違いに気づきやすくなります。数え終わった棚には札やテープで印を付けます。",
        "帳簿の数を見ながら数えると、帳簿に合わせてしまうことがあります。現場に持っていく紙は、G列（帳簿数）を非表示にしてから印刷してください。",
        "1回目の数を「1回目」に書きます。判定が「要再カウント」になった品目は、別の人がもう一度数えて「再カウント」に書きます（1回目の数は消さずに残します）。",
        "■ 計算されるところ",
        "実数＝IF(再カウント が空, 1回目, 再カウント)。差異数＝実数−帳簿数。差異金額＝差異数×単価。",
        "判定: 1回目が空なら「未カウント」、差異が0なら「一致」、再カウント前で差異率（差異数÷帳簿数）が右上の目安を超えるか帳簿が0なら「要再カウント」、それ以外は「差異あり」。",
        "下の集計は、件数を COUNTIF で、帳簿金額を SUMPRODUCT で、差異金額を SUM・SUMIF で出しています。実在庫金額＝帳簿金額（数えた品目）＋差異金額の合計。",
        "■ 差異が出たら",
        "「差異の原因」を一覧から選び、確かめた人の名前を書きます。原因が分かったものは、伝票の入れ忘れなら伝票を入れ、それ以外は在庫の記録に「調整」の行を足して直します。帳簿の数を上書きすると、いつ・いくつずれたかが残りません。",
        "入出庫の記録から現在庫を出す在庫管理表の作り方は、https://exbridge.jp/vibeblog/2026-12-22-zaiko-kanri-excel-hyo-tsukurikata.html にまとめています。",
        "■ 会計とのつながり",
        "期末の棚卸資産の評価方法は、原価法（個別法・先入先出法・総平均法・移動平均法・最終仕入原価法・売価還元法）か低価法から選びます（法人税法施行令第28条）。選んでいなければ最終仕入原価法です（同第31条）。",
        "青色申告の法人は、棚卸表を7年間保存します（法人税法施行規則第59条）。",
    ])
    return finish(wb)
