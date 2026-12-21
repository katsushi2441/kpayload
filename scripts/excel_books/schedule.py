"""スケジュール表。1枚目は月間スケジュール（年と月を入れると、日曜はじまりのカレンダーに日付が並ぶ）、
2枚目はタイムスケジュール（開始時刻と、項目ごとの所要時間（分）を入れると、各項目の開始・終了の時刻が自動で並ぶ）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Font, PatternFill

from .common import (CALC, CENTER, FONT, GRAY, HM, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet, merge)

T = 1 / 24
MEMO = {4: "仕事始め\n9:00 朝礼", 12: "14:00 A社 打ち合わせ", 20: "10:00 月例会議", 29: "請求書の締め"}
TS0, TS1 = 6, 25   # タイムスケジュールの行
ITEMS = [(30, "受付", "総務", "入口"), (10, "開会のあいさつ", "部長", "会場"), (45, "製品の説明", "営業", "会場"),
         (15, "休憩", "", ""), (30, "質疑応答", "営業", "会場"), (40, "個別相談", "営業・技術", "相談コーナー"),
         (20, "片付け", "全員", "")]

CHECKS = [
    ("月間スケジュール", "A5", 46383.0), ("月間スケジュール", "F5", 46388.0), ("月間スケジュール", "A7", 46390.0),
    ("月間スケジュール", "G15", 46424.0),
    ("タイムスケジュール", "B6", 13 * T), ("タイムスケジュール", "C6", 13.5 * T), ("タイムスケジュール", "B7", 13.5 * T),
    ("タイムスケジュール", "B12", (13 + 170 / 60) * T), ("タイムスケジュール", "C12", (13 + 190 / 60) * T),
    ("タイムスケジュール", "B13", ""), ("タイムスケジュール", "F3", (13 + 190 / 60) * T),
    ("タイムスケジュール", "D26", 190), ("タイムスケジュール", "E26", 190 / 1440),
]


def month_sheet(ws):
    for col in "ABCDEFG":
        ws.column_dimensions[col].width = 15
    merge(ws, "A1:G1", "月間スケジュール", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    cell(ws, "A2", "年", fill=GRAY, align=CENTER)
    cell(ws, "B2", 2027, fill=IN, align=CENTER)
    cell(ws, "C2", "月", fill=GRAY, align=CENTER)
    cell(ws, "D2", 1, fill=IN, align=CENTER)
    custom_validation(ws, "D2", "=AND(D2>=1,D2<=12)", "月は 1〜12 で入れてください。")
    cell(ws, "E2", "部署・名前", fill=GRAY, align=CENTER)
    merge(ws, "F2:G2", "営業部", fill=IN)
    for i, (col, wd) in enumerate(zip("ABCDEFG", "日月火水木金土")):
        c = head(ws, f"{col}4", wd)
        if i == 0:
            c.fill = PatternFill("solid", fgColor="B42318")
        if i == 6:
            c.fill = PatternFill("solid", fgColor="1F4E99")
    first = "DATE($B$2,$D$2,1)-WEEKDAY(DATE($B$2,$D$2,1))+1"
    n = 0
    for w in range(6):
        dr, mr = 5 + 2 * w, 6 + 2 * w
        for j, col in enumerate("ABCDEFG"):
            if n == 0:
                f = f"={first}"
            elif j == 0:
                f = f"=G{dr - 2}+1"
            else:
                f = f"={chr(ord(col) - 1)}{dr}+1"
            cell(ws, f"{col}{dr}", f, fill=CALC, fmt="d", align=Alignment(horizontal="left", vertical="center"), bold=True)
            d = dt.date(2026, 12, 27) + dt.timedelta(days=n)
            memo = MEMO.get(d.day) if d.month == 1 else None
            c = cell(ws, f"{col}{mr}", memo, fill=IN, size=9.5)
            c.alignment = Alignment(wrap_text=True, vertical="top")
            n += 1
        ws.row_dimensions[mr].height = 58
    gray = Font(name=FONT, color="B0B8BC")
    ws.conditional_formatting.add("A5:G15", FormulaRule(formula=["AND(ISNUMBER(A5),MONTH(A5)<>$D$2)"], font=gray))
    merge(ws, "A18:G18", "今月のメモ", fill=GRAY, bold=True)
    merge(ws, "A19:G21", "1/29 までに12月分の経費精算を出す。", fill=IN)
    ws["A19"].alignment = Alignment(wrap_text=True, vertical="top")
    a4(ws, "A1:G21", landscape=True)


def time_sheet(ws):
    for col, w in zip("ABCDEFG", (5, 9, 9, 10, 30, 14, 18)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:G1", "タイムスケジュール", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    merge(ws, "A2:B2", "行事・会議", fill=GRAY, align=CENTER)
    merge(ws, "C2:E2", "〇〇製品の説明会", fill=IN, bold=True)
    cell(ws, "F2", "日付", fill=GRAY, align=CENTER)
    cell(ws, "G2", dt.date(2027, 2, 5), fill=IN, fmt='yyyy"年"m"月"d"日"', align=CENTER)
    merge(ws, "A3:B3", "開始時刻", fill=GRAY, align=CENTER)
    cell(ws, "C3", 13 * T, fill=IN, fmt="h:mm", align=CENTER, bold=True)
    cell(ws, "D3", None)
    cell(ws, "E3", "終わる時刻（自動）", fill=GRAY, align=CENTER)
    cell(ws, "F3", f'=C3+SUM(D{TS0}:D{TS1})/1440', fill=CALC, fmt="h:mm", align=CENTER, bold=True)
    cell(ws, "G3", None)
    for col, t in zip("ABCDEFG", ("No", "開始", "終了", "所要（分）", "内容", "担当", "場所・備考")):
        head(ws, f"{col}5", t)
    for r in range(TS0, TS1 + 1):
        i = r - TS0
        s = ITEMS[i] if i < len(ITEMS) else (None,) * 4
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        start = "$C$3" if r == TS0 else f"$C$3+SUM(D${TS0}:D{r - 1})/1440"
        cell(ws, f"B{r}", f'=IF(D{r}="","",{start})', fill=CALC, fmt="h:mm", align=CENTER)
        cell(ws, f"C{r}", f'=IF(D{r}="","",$C$3+SUM(D${TS0}:D{r})/1440)', fill=CALC, fmt="h:mm", align=CENTER)
        cell(ws, f"D{r}", s[0], fill=IN, align=RIGHT)
        cell(ws, f"E{r}", s[1], fill=IN)
        cell(ws, f"F{r}", s[2] or None, fill=IN, align=CENTER)
        cell(ws, f"G{r}", s[3] or None, fill=IN, size=9.5)
    custom_validation(ws, f"D{TS0}:D{TS1}", f"=AND(ISNUMBER(D{TS0}),D{TS0}>=0)", "所要時間は分の数で入れてください（例 30）。")
    t = TS1 + 1
    merge(ws, f"A{t}:C{t}", "合計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"D{t}", f"=SUM(D{TS0}:D{TS1})", fill=CALC, bold=True, align=RIGHT)
    cell(ws, f"E{t}", f"=D{t}/1440", fill=CALC, fmt=HM, bold=True, align=Alignment(horizontal="left", vertical="center"))
    merge(ws, f"F{t}:G{t}", "← 時間:分", border=False, size=9)
    merge(ws, f"A{t + 2}:G{t + 3}", "所要時間を変えたり、途中に行を挿入したりすると、それより下の開始・終了の時刻が全部ずれて並び直します。"
          "途中で所要時間を空けた行は、時刻も空欄になります。", border=False, size=9)
    a4(ws, f"A1:G{t + 3}")


def build():
    wb = Workbook()
    month_sheet(wb.active)
    wb.active.title = "月間スケジュール"
    time_sheet(wb.create_sheet("タイムスケジュール"))
    howto_sheet(wb, "スケジュール表テンプレートの使い方", [
        "■ 月間スケジュール（1枚目）",
        "年と月を入れると、日曜はじまりのカレンダーに日付が並びます。前後の月の日は薄い色になります。日付の下の黄色い欄に予定を書きます（セルの中で改行するときは Alt＋Enter）。",
        "日付＝DATE(年,月,1)−WEEKDAY(DATE(年,月,1))+1 で、その月の1日を含む週の日曜を出し、そこから1日ずつ足しています。",
        "月が変わったら、シートをコピーして月だけ直すと、1年分を1つのファイルにまとめられます。",
        "■ タイムスケジュール（2枚目）",
        "開始時刻と、項目ごとの所要時間（分）・内容・担当・場所を入れると、各項目の開始・終了の時刻が自動で並びます。",
        "開始＝開始時刻＋それより上の所要時間の合計÷1440、終了＝開始時刻＋その行までの所要時間の合計÷1440（1日＝1440分）。",
        "所要時間を変えると、それより下の時刻が全部ずれるので、説明会・会議・行事の進行表を何度も組み直すときに使えます。",
        "■ 共有するとき",
        "複数の人で同じファイルを書き換えると、どれが最新か分からなくなりがちです。書く人を決めるか、共有のカレンダー（グループウェアなど）に移すことを考えてください。",
    ])
    return finish(wb)
