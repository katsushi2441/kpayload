"""有給管理（年次有給休暇管理簿・1人1枚）。基準日・付与日数・繰越・取得した日（時季）と日数を記録し、残日数と年5日の取得の状況を出す。
根拠は data/excel/materials（労働基準法第39条・第115条、施行規則第24条の6・第24条の7・附則第71条、
厚労省「年5日の年次有給休暇の確実な取得 わかりやすい解説」・リーフレット「年次有給休暇の時季指定義務」）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import PatternFill

from .common import (CALC, CENTER, GRAY, HEAD, IN, RIGHT, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 16, 35   # 取得の記録（20行）
D = dt.date
SAMPLE = [
    (D(2026, 10, 15), 1, "本人の請求", "通院"),
    (D(2026, 11, 20), 0.5, "本人の請求", "午後半休"),
    (D(2026, 12, 28), 1, "計画的付与", "年末の一斉休暇"),
    (D(2027, 9, 30), 1, "使用者の時季指定", "本人の意見を聴いて指定"),
    (D(2026, 9, 28), 1, "本人の請求", "前の期間の分（前のシートにも記録）"),
]


def serial(d):
    return float((d - D(1899, 12, 30)).days)


CHECKS = [
    ("有給管理簿", "D5", 18), ("有給管理簿", "F5", 11),
    ("有給管理簿", "F7", serial(D(2027, 9, 30))), ("有給管理簿", "F8", serial(D(2028, 9, 30))),
    ("有給管理簿", "B10", 15), ("有給管理簿", "D10", 3.5), ("有給管理簿", "F10", 11.5), ("有給管理簿", "F6", serial(D(2027, 9, 30))),
    ("有給管理簿", "B12", "対象"), ("有給管理簿", "D12", 3.5), ("有給管理簿", "F12", 1.5),
    ("有給管理簿", "E16", "○"), ("有給管理簿", "E19", "○"), ("有給管理簿", "E20", "期間外"), ("有給管理簿", "E21", ""),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "有給管理簿"
    for col, w in zip("ABCDEF", (16, 11, 18, 14, 16, 22)):
        ws.column_dimensions[col].width = w
    merge(ws, "A1:F1", "年次有給休暇管理簿", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 32

    cell(ws, "A3", "氏名", fill=GRAY, align=CENTER)
    merge(ws, "B3:C3", "〇〇 〇〇", fill=IN)
    cell(ws, "D3", "所属", fill=GRAY, align=CENTER)
    merge(ws, "E3:F3", "営業部", fill=IN)
    cell(ws, "A4", "入社日", fill=GRAY, align=CENTER)
    cell(ws, "B4", D(2025, 4, 1), fill=IN, fmt="yyyy/m/d", align=CENTER)
    cell(ws, "C4", "働き方", fill=GRAY, align=CENTER)
    merge(ws, "D4:F4", "通常の労働者", fill=IN, align=CENTER)
    list_validation(ws, "D4", "通常の労働者,比例付与の対象", "週の所定労働日数・時間が少ない人は「比例付与の対象」")
    cell(ws, "A5", "今回の基準日", fill=GRAY, align=CENTER)
    cell(ws, "B5", D(2026, 10, 1), fill=IN, fmt="yyyy/m/d", align=CENTER)
    cell(ws, "C5", "勤続（か月）", fill=GRAY, align=CENTER)
    cell(ws, "D5", '=IF(OR(B4="",B5=""),"",DATEDIF(B4,B5,"m"))', fill=CALC, align=CENTER)
    cell(ws, "E5", "法定の付与日数", fill=GRAY, align=CENTER)
    cell(ws, "F5", '=IF(D5="","",IF(D4="比例付与の対象","比例付与の表で確認",LOOKUP(D5,{0,6,18,30,42,54,66,78},{0,10,11,12,14,16,18,20})))',
         fill=CALC, align=CENTER)
    cell(ws, "A6", "今回の付与日数", fill=GRAY, align=CENTER)
    cell(ws, "B6", 11, fill=IN, align=CENTER, fmt="0.0#")
    cell(ws, "C6", "前年からの繰越", fill=GRAY, align=CENTER)
    cell(ws, "D6", 4, fill=IN, align=CENTER, fmt="0.0#")
    custom_validation(ws, "B6:D6", "=AND(ISNUMBER(B6),B6>=0)", "日数を0以上の数で入れてください。")
    cell(ws, "E6", "繰越分の期限", fill=GRAY, align=CENTER, size=9)
    cell(ws, "F6", '=IF(B5="","",EDATE(B5,12)-1)', fill=CALC, fmt="yyyy/m/d", align=CENTER)
    merge(ws, "A7:E7", "年5日を取らせる期間の終わり（基準日から1年）", fill=GRAY, align=CENTER)
    cell(ws, "F7", '=IF(B5="","",EDATE(B5,12)-1)', fill=CALC, fmt="yyyy/m/d", align=CENTER)
    merge(ws, "A8:E8", "今回付与した分を使える期限（時効2年）", fill=GRAY, align=CENTER)
    cell(ws, "F8", '=IF(B5="","",EDATE(B5,24)-1)', fill=CALC, fmt="yyyy/m/d", align=CENTER)

    cell(ws, "A10", "使える日数", fill=GRAY, align=CENTER)
    cell(ws, "B10", "=N(B6)+N(D6)", fill=CALC, align=CENTER, fmt="0.0#", bold=True)
    cell(ws, "C10", "期間内に取った日数", fill=GRAY, align=CENTER)
    cell(ws, "D10", f'=SUMIFS(B{FIRST}:B{LAST},A{FIRST}:A{LAST},">="&B5,A{FIRST}:A{LAST},"<="&F7)', fill=CALC, align=CENTER, fmt="0.0#", bold=True)
    cell(ws, "E10", "残りの日数", fill=GRAY, align=CENTER)
    cell(ws, "F10", "=B10-D10", fill=CALC, align=CENTER, fmt="0.0#", bold=True)
    cell(ws, "A12", "年5日の義務", fill=GRAY, align=CENTER)
    cell(ws, "B12", '=IF(N(B6)>=10,"対象","対象外")', fill=CALC, align=CENTER, bold=True)
    cell(ws, "C12", "5日に数える日数", fill=GRAY, align=CENTER)
    cell(ws, "D12", "=D10", fill=CALC, align=CENTER, fmt="0.0#")
    cell(ws, "E12", "5日まであと", fill=GRAY, align=CENTER)
    cell(ws, "F12", '=IF(B12="対象",MAX(0,5-D12),"—")', fill=CALC, align=CENTER, fmt="0.0#", bold=True)

    for col, t in zip("ABEF", ("取得した日（時季）", "日数", "基準日から1年の内", "備考")):
        head(ws, f"{col}{FIRST - 1}", t)
    merge(ws, f"C{FIRST - 1}:D{FIRST - 1}", "取り方", fill=HEAD, bold=True, color="FFFFFF", align=CENTER)
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 4
        cell(ws, f"A{r}", s[0], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(ws, f"B{r}", s[1], fill=IN, fmt="0.0#", align=CENTER)
        merge(ws, f"C{r}:D{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"E{r}", f'=IF(A{r}="","",IF(AND(A{r}>=$B$5,A{r}<=$F$7),"○","期間外"))', fill=CALC, align=CENTER)
        cell(ws, f"F{r}", s[3], fill=IN, size=9.5)
    custom_validation(ws, f"B{FIRST}:B{LAST}", f"=OR(B{FIRST}=1,B{FIRST}=0.5)", "日数は 1（1日）か 0.5（半日）で入れてください。")
    list_validation(ws, f"C{FIRST}:C{LAST}", "本人の請求,計画的付与,使用者の時季指定", "どの取り方かを選んでください")
    ws.conditional_formatting.add(f"A{FIRST}:F{LAST}", FormulaRule(formula=[f'$E{FIRST}="期間外"'], fill=PatternFill("solid", fgColor="EEEEEE")))
    ws.conditional_formatting.add("F12", FormulaRule(formula=['AND($B$12="対象",$F$12>0)'], fill=PatternFill("solid", fgColor="FBE3E3")))

    merge(ws, f"A{LAST + 2}:F{LAST + 5}",
          "法定の付与日数は、入社から6か月で10日、その後1年ごとに11・12・14・16・18・20日（6年6か月以上は20日）で、通常の労働者の日数です（労働基準法第39条）。"
          "全労働日の8割以上出勤したかどうかはこの表では見ていません。週の所定労働日数が少ない人は比例付与の日数になるので、今回の付与日数を手で入れてください。"
          "年5日の義務は、今回付与した日数が10日以上の人が対象で、繰越分を取った日も5日に数えます。半日は0.5日として数え、時間単位で取った分は数えません（厚生労働省の解説）。",
          border=False, size=9)
    a4(ws, f"A1:F{LAST + 5}")

    howto_sheet(wb, "有給管理（年次有給休暇管理簿）テンプレートの使い方", [
        "■ 入力するところ",
        "氏名・所属・入社日・働き方（通常の労働者／比例付与の対象）・今回の基準日・今回の付与日数・前年からの繰越。",
        "取得の記録: 取った日・日数（1日か0.5日）・取り方（本人の請求／計画的付与／使用者の時季指定）・備考。",
        "■ 計算されるところ",
        "勤続（か月）＝DATEDIF(入社日, 基準日, \"m\")。法定の付与日数は、通常の労働者なら勤続の月数から LOOKUP で出します。",
        "期間内に取った日数＝基準日から1年の内に取った日数（SUMIFS）。残りの日数＝付与日数＋繰越−期間内に取った日数。",
        "年5日の義務: 今回の付与日数が10日以上なら「対象」。5日まであと＝5−期間内に取った日数（0未満にはしません）。残っているあいだは赤くなります。",
        "■ 1年ごとの使い方",
        "基準日が来たら、このシートをコピーして新しい1年分にします。新しいシートの「前年からの繰越」には、前のシートの残りの日数のうち、時効（2年）にかかっていない分を入れます。",
        "■ 法令で決まっていること",
        "年次有給休暇管理簿には、時季（取った日）・日数・基準日を労働者ごとに書き、年休を与えた期間中と、その期間が終わってから5年間（当分の間は3年間）保存します（労働基準法施行規則第24条の7・附則第71条）。",
        "年10日以上の年休が付与される人には、基準日から1年以内に5日を、使用者が時季を指定して取らせます。本人が取った日数と計画的付与の日数はその5日から引けます（労働基準法第39条第7項・第8項）。",
        "使用者が時季を指定するときは、先に本人の意見を聴き、その意見を尊重するよう努めます（施行規則第24条の6）。",
    ])
    return finish(wb)
