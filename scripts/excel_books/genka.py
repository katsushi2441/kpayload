"""原価計算表（製品1ロットの材料費・労務費・経費・製造間接費から1個あたりの原価と粗利を出す）。
根拠は data/excel/materials/12_group_c.md（法人税法施行令第32条: 製造した棚卸資産の取得価額は原材料費・労務費・経費の額の合計）。
時間単価・配賦率は会社ごとに違うので、固定の率は書かず入力欄にしている。
"""
import math

from openpyxl import Workbook
from openpyxl.styles import Alignment

from .common import (CALC, CENTER, GRAY, IN, NUM, RIGHT, YEN, a4, cell, custom_validation, finish, head, howto_sheet,
                     merge)

MAT = (8, 15)     # 材料費の行
LAB = (19, 23)    # 労務費の行
EXP = (27, 30)    # 経費の行
LOT, PRICE, TARGET, RATE = 100, 980, 0.30, 600
MATS = [("天然木の板材", 12, "枚", 1800), ("塗料（ウレタン）", 2, "缶", 3200), ("研磨紙", 20, "枚", 60), ("梱包箱", 100, "個", 35)]
LABS = [("切断・加工", 6, 2, 1500), ("研磨・塗装", 8, 1, 1500), ("検品・梱包", 3, 1, 1300)]
EXPS = [("塗装ブースの電気代", 1, "式", 1500), ("外注のレーザー刻印", 100, "個", 40)]


def _checks():
    sh = "原価計算表"
    mat = sum(q * p for _n, q, _u, p in MATS)
    lab = sum(h * n * p for _t, h, n, p in LABS)
    hrs = sum(h * n for _t, h, n, _p in LABS)
    exp = sum(q * p for _n, q, _u, p in EXPS)
    ind = hrs * RATE
    tot = mat + lab + exp + ind
    unit = tot / LOT
    out = [(sh, "F8", 21600), (sh, "F11", 3500), (sh, "F12", ""), (sh, "F16", mat),
           (sh, "F19", 18000), (sh, "F21", 3900), (sh, "F22", ""), (sh, "C24", hrs), (sh, "F24", lab),
           (sh, "F28", 4000), (sh, "F31", exp), (sh, "C33", hrs), (sh, "F33", ind),
           (sh, "F35", tot), (sh, "F36", unit), (sh, "F37", PRICE), (sh, "F38", PRICE - unit),
           (sh, "F39", (PRICE - unit) / PRICE), (sh, "F40", math.ceil(unit / (1 - TARGET))),
           (sh, "G16", mat / tot), (sh, "G24", lab / tot), (sh, "G31", exp / tot), (sh, "G33", ind / tot)]
    return out


CHECKS = _checks()


def section(ws, top, title, heads):
    merge(ws, f"A{top - 1}:G{top - 1}", title, bold=True, border=False)
    for col, t in zip("ABCDEFG", heads):
        head(ws, f"{col}{top}", t)


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "原価計算表"
    for col, w in zip("ABCDEFG", (5, 26, 9, 7, 10, 13, 16)):
        ws.column_dimensions[col].width = w
    for r in range(1, 44):
        ws.row_dimensions[r].height = 19
    merge(ws, "A1:G1", "原 価 計 算 表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A3", "製品", fill=GRAY, align=CENTER)
    merge(ws, "B3:D3", "木製トレー（小）", fill=IN, bold=True)
    cell(ws, "E3", "作る数", fill=GRAY, align=CENTER)
    cell(ws, "F3", LOT, fill=IN, fmt=NUM, align=RIGHT)
    cell(ws, "G3", "個（1ロット）", border=False)
    merge(ws, "A4:D4", "販売単価（税抜・1個）", fill=GRAY, align=CENTER)
    merge(ws, "E4:F4", PRICE, fill=IN, fmt=YEN, align=RIGHT)
    merge(ws, "A5:D5", "目標の粗利率", fill=GRAY, align=CENTER)
    merge(ws, "E5:F5", TARGET, fill=IN, fmt="0%", align=RIGHT)
    custom_validation(ws, "F3", "=AND(ISNUMBER(F3),F3>0)", "作る数は1以上を入れてください。")

    section(ws, MAT[0] - 1, "■ 材料費（使った分だけ）", ("No", "材料名", "使用量", "単位", "単価", "金額", "メモ"))
    for r in range(MAT[0], MAT[1] + 1):
        i = r - MAT[0]
        s = MATS[i] if i < len(MATS) else (None,) * 4
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN)
        cell(ws, f"C{r}", s[1], fill=IN, fmt="#,##0.##", align=RIGHT)
        cell(ws, f"D{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"F{r}", f'=IF(OR(C{r}="",E{r}=""),"",C{r}*E{r})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", None, fill=IN, size=9)
    t = MAT[1] + 1
    merge(ws, f"A{t}:E{t}", "材料費 計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"F{t}", f"=SUM(F{MAT[0]}:F{MAT[1]})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"G{t}", f'=IF($F$35=0,"",F{t}/$F$35)', fill=CALC, fmt="0.0%", align=RIGHT)

    section(ws, LAB[0] - 1, "■ 労務費（作業した時間×人数×時間単価）", ("No", "工程", "時間", "人数", "時間単価", "金額", "メモ"))
    for r in range(LAB[0], LAB[1] + 1):
        i = r - LAB[0]
        s = LABS[i] if i < len(LABS) else (None,) * 4
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN)
        cell(ws, f"C{r}", s[1], fill=IN, fmt="0.0", align=RIGHT)
        cell(ws, f"D{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"F{r}", f'=IF(OR(C{r}="",D{r}="",E{r}=""),"",C{r}*D{r}*E{r})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", None, fill=IN, size=9)
    t = LAB[1] + 1
    merge(ws, f"A{t}:B{t}", "労務費 計（C＝延べ時間）", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"C{t}", f"=SUMPRODUCT(C{LAB[0]}:C{LAB[1]},D{LAB[0]}:D{LAB[1]})", fill=CALC, fmt="0.0", align=RIGHT)
    merge(ws, f"D{t}:E{t}", None, fill=GRAY)
    cell(ws, f"F{t}", f"=SUM(F{LAB[0]}:F{LAB[1]})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"G{t}", f'=IF($F$35=0,"",F{t}/$F$35)', fill=CALC, fmt="0.0%", align=RIGHT)

    section(ws, EXP[0] - 1, "■ 経費（外注・電気代など、この製品にかかった分）", ("No", "項目", "数量", "単位", "単価", "金額", "メモ"))
    for r in range(EXP[0], EXP[1] + 1):
        i = r - EXP[0]
        s = EXPS[i] if i < len(EXPS) else (None,) * 4
        cell(ws, f"A{r}", i + 1, fill=GRAY, align=CENTER)
        cell(ws, f"B{r}", s[0], fill=IN)
        cell(ws, f"C{r}", s[1], fill=IN, fmt="#,##0.##", align=RIGHT)
        cell(ws, f"D{r}", s[2], fill=IN, align=CENTER)
        cell(ws, f"E{r}", s[3], fill=IN, fmt=NUM, align=RIGHT)
        cell(ws, f"F{r}", f'=IF(OR(C{r}="",E{r}=""),"",C{r}*E{r})', fill=CALC, fmt=NUM, align=RIGHT)
        cell(ws, f"G{r}", None, fill=IN, size=9)
    t = EXP[1] + 1
    merge(ws, f"A{t}:E{t}", "経費 計", fill=GRAY, bold=True, align=CENTER)
    cell(ws, f"F{t}", f"=SUM(F{EXP[0]}:F{EXP[1]})", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, f"G{t}", f'=IF($F$35=0,"",F{t}/$F$35)', fill=CALC, fmt="0.0%", align=RIGHT)

    merge(ws, "A32:G32", "■ 製造間接費（工場の家賃・機械の減価償却など、製品ごとに分けられない費用を延べ時間で割り振る）", bold=True, border=False, size=9)
    merge(ws, "A33:B33", "製造間接費（配賦）", fill=GRAY, align=CENTER)
    cell(ws, "C33", f"=C{LAB[1] + 1}", fill=CALC, fmt="0.0", align=RIGHT)
    cell(ws, "D33", "時間×", align=CENTER, border=False)
    cell(ws, "E33", RATE, fill=IN, fmt=NUM, align=RIGHT)
    cell(ws, "F33", "=C33*E33", fill=CALC, fmt=NUM, align=RIGHT, bold=True)
    cell(ws, "G33", '=IF($F$35=0,"",F33/$F$35)', fill=CALC, fmt="0.0%", align=RIGHT)

    rows = [
        (35, "製造原価の合計（1ロット）", f"=F{MAT[1] + 1}+F{LAB[1] + 1}+F{EXP[1] + 1}+F33", NUM),
        (36, "1個あたりの原価", '=IF(N(F3)=0,"",F35/F3)', '#,##0.0'),
        (37, "販売単価（税抜）", "=E4", NUM),
        (38, "1個あたりの粗利", '=IF(F36="","",F37-F36)', '#,##0.0;-#,##0.0'),
        (39, "粗利率", '=IF(OR(F36="",N(F37)=0),"",F38/F37)', "0.0%"),
        (40, "目標の粗利率に必要な販売単価", '=IF(OR(F36="",E5>=1),"",ROUNDUP(F36/(1-E5),0))', NUM),
    ]
    for r, label, f, fmt in rows:
        merge(ws, f"A{r}:E{r}", label, fill=GRAY, align=CENTER, bold=r in (36, 38))
        cell(ws, f"F{r}", f, fill=CALC, fmt=fmt, align=RIGHT, bold=r in (36, 38), size=12 if r in (36, 38) else 10.5)
    merge(ws, "G35:G40", "金額は税抜。時間単価は、会社が負担する社会保険料なども含めて決めると実際に近づきます。",
          border=False, size=8)
    ws["G35"].alignment = Alignment(wrap_text=True, vertical="top")
    merge(ws, "A42:G43", "製造間接費の配賦率（円/時間）＝1か月の製造間接費÷1か月の延べ作業時間、で会社ごとに決めて入れます。"
          "右の％は、原価の合計に占める割合です。", border=False, size=9)
    ws["A42"].alignment = Alignment(wrap_text=True, vertical="top")
    a4(ws, "A1:G43")

    howto_sheet(wb, "原価計算表テンプレートの使い方", [
        "■ 入力するところ",
        "製品名・作る数（1ロットの個数）・販売単価（税抜）・目標の粗利率。",
        "材料費: そのロットで使った材料の名前・使用量・単位・単価。労務費: 工程ごとの時間・人数・時間単価。経費: 外注費や電気代など、その製品のためにかかった分。",
        "製造間接費の配賦率（円/時間）: 工場の家賃・機械の減価償却費・間接の人の給与など、製品ごとに分けられない費用の1か月分を、1か月の延べ作業時間で割った値です。",
        "■ 計算されるところ",
        "材料費・経費の金額＝数量×単価。労務費の金額＝時間×人数×時間単価。延べ時間＝SUMPRODUCT(時間, 人数)。",
        "製造間接費＝延べ時間×配賦率。製造原価の合計＝材料費＋労務費＋経費＋製造間接費。",
        "1個あたりの原価＝合計÷作る数。1個あたりの粗利＝販売単価−1個あたりの原価。粗利率＝粗利÷販売単価。",
        "目標の粗利率に必要な販売単価＝ROUNDUP(1個あたりの原価÷(1−目標の粗利率), 0)。",
        "■ 使い方のこつ",
        "見積の段階で作り、作ったあとにもう一度、実際の使用量と時間で作ると、見積と実際の差が分かります。シートをコピーして「見積」「実際」と名前を付けて並べてください。",
        "時間単価と配賦率は、決算の数字が出たら見直してください。古い率のままだと、原価が実際より低く出ます。",
        "■ 会計（法人税）とのつながり",
        "自社で製造した棚卸資産の取得価額は、製造のために要した原材料費・労務費・経費の額と、販売のために直接要した費用の額の合計です（法人税法施行令第32条第1項第2号）。適正な原価計算に基づいて算定した原価の額は、それを取得価額とみなします（同条第2項）。",
        "この表は製品ごとの値決めと採算を見るためのもので、決算の原価計算の方法は税理士・経理の担当と決めてください。",
    ])
    return finish(wb)
