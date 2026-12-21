"""出勤簿（1人1か月）。始業・終業・休憩から労働時間・1日8時間を超えた時間・深夜（22時〜5時）を出す。
根拠は data/excel/materials（労働基準法第32条・第109条・附則第143条・施行規則第56条・厚労省ガイドライン）。
"""
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule

from .common import (CALC, CENTER, GRAY, HM, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)
from openpyxl.styles import PatternFill

FIRST = 5          # 1日の行
LAST = FIRST + 30  # 31日の行
T = 1 / 24

# 記入例（2027年1月）: 日 → (区分, 始業, 終業, 休憩)
SAMPLE = {
    4: ("出勤", 9 * T, 18 * T, 1 * T),
    5: ("出勤", 9 * T, 20.5 * T, 1 * T),
    6: ("出勤", 13 * T, 23 * T, 1 * T),
    7: ("有休", None, None, None),
    9: ("休日", None, None, None),
}

CHECKS = [
    ("出勤簿", "A5", 46388.0),   # 2027-01-01 のシリアル値
    ("出勤簿", "B5", "金"), ("出勤簿", "B8", "月"),
    ("出勤簿", "G8", 8 * T), ("出勤簿", "H8", 0), ("出勤簿", "I8", 0),
    ("出勤簿", "G9", 10.5 * T), ("出勤簿", "H9", 2.5 * T),
    ("出勤簿", "G10", 9 * T), ("出勤簿", "H10", 1 * T), ("出勤簿", "I10", 1 * T),
    ("出勤簿", "G11", ""),
    ("出勤簿", "G36", 27.5 * T), ("出勤簿", "H36", 3.5 * T), ("出勤簿", "I36", 1 * T),
    ("出勤簿", "B38", 3), ("出勤簿", "D38", 0), ("出勤簿", "F38", 1), ("出勤簿", "H38", 0),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "出勤簿"
    for col, w in zip("ABCDEFGHIJ", (8, 5, 9, 8, 8, 8, 9, 10, 10, 18)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:J1", "出　勤　簿", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32
    cell(ws, "A2", "年", fill=GRAY, align=CENTER)
    cell(ws, "B2", 2027, fill=IN, align=CENTER)
    cell(ws, "C2", "月", fill=GRAY, align=CENTER)
    cell(ws, "D2", 1, fill=IN, align=CENTER)
    custom_validation(ws, "D2", "=AND(D2>=1,D2<=12)", "月は 1〜12 で入れてください。")
    cell(ws, "E2", "氏名", fill=GRAY, align=CENTER)
    merge(ws, "F2:G2", "〇〇 〇〇", fill=IN)
    cell(ws, "H2", "所属", fill=GRAY, align=CENTER)
    merge(ws, "I2:J2", "総務部", fill=IN)

    for col, t in zip("ABCDEFGHIJ", ("日付", "曜日", "区分", "始業", "終業", "休憩", "労働時間", "時間外\n(1日8時間超)", "深夜\n(22時〜5時)", "備考")):
        head(ws, f"{col}4", t)
    ws.row_dimensions[4].height = 32
    for n in range(1, 32):
        r = FIRST + n - 1
        cell(ws, f"A{r}", f'=IF(MONTH(DATE($B$2,$D$2,{n}))=$D$2,DATE($B$2,$D$2,{n}),"")', fill=CALC, fmt="m/d", align=CENTER)
        cell(ws, f"B{r}", f'=IF(A{r}="","",CHOOSE(WEEKDAY(A{r}),"日","月","火","水","木","金","土"))', fill=CALC, align=CENTER)
        s = SAMPLE.get(n, (None,) * 4)
        cell(ws, f"C{r}", s[0], fill=IN, align=CENTER)
        cell(ws, f"D{r}", s[1], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"E{r}", s[2], fill=IN, fmt="h:mm", align=CENTER)
        cell(ws, f"F{r}", s[3], fill=IN, fmt="h:mm", align=CENTER)
        end = f"IF(E{r}<D{r},E{r}+1,E{r})"   # 日をまたぐ勤務は終業に1日足す
        cell(ws, f"G{r}", f'=IF(OR(D{r}="",E{r}=""),"",MOD(E{r}-D{r},1)-N(F{r}))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"H{r}", f'=IF(G{r}="","",MAX(0,G{r}-TIME(8,0,0)))', fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"I{r}", f'=IF(OR(D{r}="",E{r}=""),"",MAX(0,MIN({end},1+TIME(5,0,0))-MAX(D{r},TIME(22,0,0)))+MAX(0,MIN({end},TIME(5,0,0))-D{r}))',
             fill=CALC, fmt=HM, align=RIGHT)
        cell(ws, f"J{r}", None, fill=IN)
    list_validation(ws, f"C{FIRST}:C{LAST}", "出勤,休日出勤,休日,有休,欠勤,特休", "区分を選んでください")
    # 土日の行に色（日付が空の行には付けない）
    ws.conditional_formatting.add(f"A{FIRST}:B{LAST}", FormulaRule(formula=[f'$B{FIRST}="日"'], fill=PatternFill("solid", fgColor="FBE3E3")))
    ws.conditional_formatting.add(f"A{FIRST}:B{LAST}", FormulaRule(formula=[f'$B{FIRST}="土"'], fill=PatternFill("solid", fgColor="E1ECFA")))

    t = LAST + 1   # 36
    merge(ws, f"A{t}:F{t}", "合計", fill=GRAY, bold=True, align=CENTER)
    for col in "GHI":
        cell(ws, f"{col}{t}", f"=SUM({col}{FIRST}:{col}{LAST})", fill=CALC, fmt=HM, bold=True, align=RIGHT)
    cell(ws, f"J{t}", None)
    k = t + 2      # 38
    for col_l, col_v, label, f in (("A", "B", "出勤", f'=COUNTIF(C{FIRST}:C{LAST},"出勤")+COUNTIF(C{FIRST}:C{LAST},"休日出勤")'),
                                   ("C", "D", "休日出勤", f'=COUNTIF(C{FIRST}:C{LAST},"休日出勤")'),
                                   ("E", "F", "有休", f'=COUNTIF(C{FIRST}:C{LAST},"有休")'),
                                   ("G", "H", "欠勤", f'=COUNTIF(C{FIRST}:C{LAST},"欠勤")')):
        cell(ws, f"{col_l}{k}", label if label == "休日出勤" else label + "日数", fill=GRAY, align=CENTER, size=9)
        cell(ws, f"{col_v}{k}", f, fill=CALC, align=CENTER)
    merge(ws, f"A{k + 2}:J{k + 3}", "時間外は1日8時間を超えた分だけを数えています。週40時間を超えた分、変形労働時間制の扱いは数えていません。"
          "深夜は始業から終業までのうち22時〜5時の長さで、休憩が深夜の時間帯にある日は手で直してください。", border=False, size=9)
    ws.freeze_panes = f"A{FIRST}"
    a4(ws, f"A1:J{k + 3}")

    howto_sheet(wb, "出勤簿テンプレートの使い方", [
        "■ 入力するところ",
        "上の段の年・月・氏名・所属と、日ごとの区分（一覧から選ぶ）・始業・終業・休憩（例 1:00）・備考。",
        "年と月を変えると、日付と曜日が自動で入れ替わります。その月に無い日（2月30日など）は空欄になります。",
        "■ 計算されるところ",
        "労働時間＝MOD(終業−始業,1)−休憩。MOD を使っているので、22:00〜翌6:00 のように日をまたいでも正しく出ます。",
        "時間外＝MAX(0, 労働時間−8:00)。1日8時間を超えた分です（労働基準法第32条第2項）。週40時間を超えた分は数えていません。",
        "深夜＝始業から終業までのうち 22:00〜翌5:00 に重なる長さ。合計は [h]:mm の書式なので24時間を超えても正しく表示されます。",
        "■ 保存",
        "出勤簿やタイムカードなど労働時間の記録は、労働基準法第109条で保存が義務づけられています（条文は5年間、附則第143条により当分の間は3年間）。",
        "■ 気をつけること",
        "始業・終業は、本人の申告だけでなく、タイムカードやパソコンの使用時間などの客観的な記録で確かめるのが原則です（厚生労働省のガイドライン）。",
    ])
    return finish(wb)
