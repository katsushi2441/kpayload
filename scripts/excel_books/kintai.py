"""勤怠管理表（1人1か月）。出勤・退勤・休憩から、労働時間・1日8時間を超えた時間・週40時間を超えた時間・深夜・法定休日の労働を出す。
出勤簿（shukkinbo）との違い: 週40時間を超えた分と、法定休日の労働を分けて数える。
根拠は data/excel/materials（労働基準法第32条・第35条・第37条・第109条・附則第143条、割増賃金令、施行規則第54条）。
"""
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import PatternFill

from .common import (CALC, CENTER, GRAY, HM, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST = 5          # 1日の行
LAST = FIRST + 30  # 31日の行
T = 1 / 24
HOL = "法定休日出勤"

# 記入例（2027年1月）: 日 → (区分, 出勤, 退勤, 休憩)
SAMPLE = {
    4: ("出勤", 9 * T, 18 * T, 1 * T),
    5: ("出勤", 9 * T, 20.5 * T, 1 * T),
    6: ("出勤", 9 * T, 18 * T, 1 * T),
    7: ("出勤", 13 * T, 23 * T, 1 * T),
    8: ("出勤", 9 * T, 18 * T, 1 * T),
    9: ("出勤", 9 * T, 14 * T, 0),
    10: (HOL, 9 * T, 13 * T, 0),
    12: ("有休", None, None, None),
}

CHECKS = [
    ("勤怠管理表", "A5", 46388.0), ("勤怠管理表", "B5", "金"),
    ("勤怠管理表", "G8", 8 * T), ("勤怠管理表", "H8", 0), ("勤怠管理表", "I8", 0),
    ("勤怠管理表", "G9", 10.5 * T), ("勤怠管理表", "H9", 2.5 * T),
    ("勤怠管理表", "G11", 9 * T), ("勤怠管理表", "H11", 1 * T), ("勤怠管理表", "J11", 1 * T),
    ("勤怠管理表", "I12", 0), ("勤怠管理表", "P12", 40 * T),
    ("勤怠管理表", "G13", 5 * T), ("勤怠管理表", "I13", 5 * T), ("勤怠管理表", "P13", 45 * T), ("勤怠管理表", "N13", 46390.0),
    ("勤怠管理表", "G14", 4 * T), ("勤怠管理表", "H14", 0), ("勤怠管理表", "I14", 0), ("勤怠管理表", "K14", 4 * T),
    ("勤怠管理表", "P14", 0), ("勤怠管理表", "G16", ""),
    ("勤怠管理表", "G36", 52.5 * T), ("勤怠管理表", "H36", 3.5 * T), ("勤怠管理表", "I36", 5 * T),
    ("勤怠管理表", "J36", 1 * T), ("勤怠管理表", "K36", 4 * T),
    ("勤怠管理表", "B38", 7), ("勤怠管理表", "D38", 1), ("勤怠管理表", "F38", 1), ("勤怠管理表", "H38", 8.5 * T),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "勤怠管理表"
    for col, w in zip("ABCDEFGHIJKLMNOP", (7, 5, 12, 7, 7, 7, 9, 10, 10, 11, 9, 12, 2, 11, 9, 9)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:L1", "勤　怠　管　理　表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    cell(ws, "A2", "年", fill=GRAY, align=CENTER)
    cell(ws, "B2", 2027, fill=IN, align=CENTER)
    cell(ws, "C2", "月", fill=GRAY, align=CENTER)
    cell(ws, "D2", 1, fill=IN, align=CENTER)
    custom_validation(ws, "D2", "=AND(D2>=1,D2<=12)", "月は 1〜12 で入れてください。")
    cell(ws, "E2", "氏名", fill=GRAY, align=CENTER)
    merge(ws, "F2:H2", "〇〇 〇〇", fill=IN)
    cell(ws, "I2", "所属", fill=GRAY, align=CENTER)
    merge(ws, "J2:L2", "製造部", fill=IN)

    titles = ("日付", "曜日", "区分", "出勤", "退勤", "休憩", "労働時間", "時間外\n(1日8時間超)", "時間外\n(週40時間超)",
              "深夜\n(22時〜5時)", "法定休日\nの労働", "備考")
    for col, t in zip("ABCDEFGHIJKL", titles):
        head(ws, f"{col}4", t)
    for col, t in zip("NOP", ("週の始まり\n(日曜)", "週に数える\n時間", "週の累計")):
        cell(ws, f"{col}4", t, fill=GRAY, align=CENTER, size=9)
    cell(ws, "N3", "計算用（印刷されません）", border=False, size=9, color="5A6A72")
    ws.row_dimensions[4].height = 34
    for n in range(1, 32):
        r = FIRST + n - 1
        cell(ws, f"A{r}", f'=IF(MONTH(DATE($B$2,$D$2,{n}))=$D$2,DATE($B$2,$D$2,{n}),"")', fill=CALC, fmt="m/d", align=CENTER)
        cell(ws, f"B{r}", f'=IF(A{r}="","",CHOOSE(WEEKDAY(A{r}),"日","月","火","水","木","金","土"))', fill=CALC, align=CENTER)
        s = SAMPLE.get(n, (None,) * 4)
        cell(ws, f"C{r}", s[0], fill=IN, align=CENTER, size=9.5)
        cell(ws, f"D{r}", s[1], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"E{r}", s[2], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"F{r}", s[3], fill=IN, fmt="h:mm", align=CENTER)
        end = f"IF(E{r}<D{r},E{r}+1,E{r})"   # 日をまたぐ勤務は退勤に1日足す
        cell(ws, f"G{r}", f'=IF(OR(D{r}="",E{r}=""),"",MOD(E{r}-D{r},1)-N(F{r}))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"H{r}", f'=IF(G{r}="","",IF(C{r}="{HOL}",0,MAX(0,G{r}-TIME(8,0,0))))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"I{r}", f'=IF(G{r}="","",IF(C{r}="{HOL}",0,MAX(0,P{r}-40/24)-MAX(0,P{r}-O{r}-40/24)))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"J{r}", f'=IF(OR(D{r}="",E{r}=""),"",MAX(0,MIN({end},1+TIME(5,0,0))-MAX(D{r},TIME(22,0,0)))+MAX(0,MIN({end},TIME(5,0,0))-D{r}))',
             fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"K{r}", f'=IF(G{r}="","",IF(C{r}="{HOL}",G{r},0))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"L{r}", None, fill=IN)
        # 計算用: 週（日曜はじまり）ごとに、1日8時間以内の分を足していく
        cell(ws, f"N{r}", f'=IF(A{r}="","",A{r}-WEEKDAY(A{r})+1)', fill=CALC, fmt="m/d", align=CENTER, size=9)
        cell(ws, f"O{r}", f'=IF(OR(G{r}="",C{r}="{HOL}"),0,G{r}-H{r})', fill=CALC, fmt=HM, align=RIGHT, size=9)
        cell(ws, f"P{r}", f'=IF(N{r}="","",SUMIF(N${FIRST}:N{r},N{r},O${FIRST}:O{r}))', fill=CALC, fmt=HM, align=RIGHT, size=9)
    list_validation(ws, f"C{FIRST}:C{LAST}", f"出勤,{HOL},所定休日,有休,欠勤,特休", "区分を選んでください")
    ws.conditional_formatting.add(f"A{FIRST}:B{LAST}", FormulaRule(formula=[f'$B{FIRST}="日"'], fill=PatternFill("solid", fgColor="FBE3E3")))
    ws.conditional_formatting.add(f"A{FIRST}:B{LAST}", FormulaRule(formula=[f'$B{FIRST}="土"'], fill=PatternFill("solid", fgColor="E1ECFA")))

    t = LAST + 1   # 36
    merge(ws, f"A{t}:F{t}", "合計", fill=GRAY, bold=True, align=CENTER)
    for col in "GHIJK":
        cell(ws, f"{col}{t}", f"=SUM({col}{FIRST}:{col}{LAST})", fill=CALC, fmt=HM, bold=True, align=RIGHT)
    cell(ws, f"L{t}", None)
    k = t + 2      # 38
    items = (("A", "B", "出勤日数", f'=COUNTIF(C{FIRST}:C{LAST},"出勤")+COUNTIF(C{FIRST}:C{LAST},"{HOL}")', None),
             ("C", "D", "法定休日出勤", f'=COUNTIF(C{FIRST}:C{LAST},"{HOL}")', None),
             ("E", "F", "有休日数", f'=COUNTIF(C{FIRST}:C{LAST},"有休")', None),
             ("G", "H", "時間外の合計", f"=H{t}+I{t}", HM))
    for col_l, col_v, label, f, fmt in items:
        cell(ws, f"{col_l}{k}", label, fill=GRAY, align=CENTER, size=9)
        cell(ws, f"{col_v}{k}", f, fill=CALC, align=CENTER, fmt=fmt)
    merge(ws, f"A{k + 2}:L{k + 4}", "週は日曜はじまりで数えています。週40時間を超えた分は、1日8時間を超えた分（その日の時間外）を除いた時間を週ごとに足し、40時間を超えた日に付けています。"
          "月の初めの週は前の月の分を足していないので、月をまたぐ週は前の月の表と合わせて確かめてください。法定休日の労働は時間外に入れず、別に数えています。"
          "変形労働時間制・フレックスタイム制には合わせていません。", border=False, size=9)
    ws.row_dimensions[k + 2].height = 20
    ws.freeze_panes = f"A{FIRST}"
    a4(ws, f"A1:L{k + 4}")

    howto_sheet(wb, "勤怠管理表テンプレートの使い方", [
        "■ 入力するところ",
        "上の段の年・月・氏名・所属と、日ごとの区分（一覧から選ぶ）・出勤・退勤・休憩（例 1:00）・備考。",
        "就業規則で決めた法定休日（週1回の休日）に働いた日は、区分を「法定休日出勤」にします。それ以外の休日（土曜など）に働いた日は「出勤」です。",
        "■ 計算されるところ",
        "労働時間＝MOD(退勤−出勤,1)−休憩。夜勤のように日をまたいでも正しく出ます。",
        "時間外(1日8時間超)＝MAX(0, 労働時間−8:00)（労働基準法第32条第2項）。",
        "時間外(週40時間超)＝週（日曜はじまり）ごとに、1日8時間以内の分を足した累計が40時間を超えた分（第32条第1項）。1日の時間外と二重に数えないよう、1日8時間を超えた分は週の累計に入れていません。",
        "深夜＝出勤から退勤までのうち 22:00〜翌5:00 に重なる長さ。法定休日の労働＝区分が「法定休日出勤」の日の労働時間（時間外には入れません）。",
        "右の N〜P 列は週の計算に使う列です。印刷範囲の外にあり、消すと週40時間超が計算されなくなります。",
        "■ 割増賃金とのつながり",
        "時間外は2割5分以上、法定休日の労働は3割5分以上、深夜は2割5分以上の割増賃金が要ります（労働基準法第37条・割増賃金の率を定める政令）。時間外が1か月60時間を超えた分は5割以上です。",
        "■ 保存",
        "労働時間の記録は、労働基準法第109条で保存が義務づけられています（条文は5年間、附則第143条により当分の間は3年間）。",
    ])
    return finish(wb)
