"""給与計算（1か月・最大10人）と給与明細。時間外・休日・深夜の割増賃金、総支給額、控除、差引支給額を出す。
社会保険料・源泉所得税・住民税は年度や人で変わるので、表に率や税額を埋め込まず、入力欄にする（額表・税額表・通知で確かめて入れる）。
根拠は data/excel/materials（労働基準法第24条・第37条・第108条、施行規則第19条・第21条・第54条、割増賃金令、
所得税法第183条、国税庁 No.2511・No.2582、日本年金機構・協会けんぽの保険料額表、厚労省「雇用保険料率について」）。
"""
import datetime as dt

from openpyxl import Workbook

from .common import (CALC, CENTER, GRAY, IN, NUM, RIGHT, YEN, a4, cell, custom_validation, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 6, 15
TOTAL = LAST + 1
CALCSH = "給与計算"
HOURS = '0.0#'

# 氏名, 基本給, 手当(算入), 手当(不算入), 通勤(非課税), 時間外h, 休日h, 深夜h, 健保, 厚年, 雇用, 源泉, 住民税
SAMPLE = [
    ("山田 一郎", 250000, 20000, 10000, 12000, 12.5, 0, 2, 15000, 27450, 1600, 6000, 12000),
    ("佐藤 花子", 220000, 0, 0, 8000, 65, 8, 0, 12000, 22000, 2000, 9000, 10000),
]
COLS = [  # 列, 見出し, 種類
    ("A", "氏名", "in"), ("B", "基本給", "in"), ("C", "手当\n（割増に\n入れる）", "in"), ("D", "手当\n（割増に\n入れない）", "in"),
    ("E", "通勤手当\n（非課税）", "in"), ("F", "時間外\n（時間）", "in"), ("G", "うち\n60時間超", "calc"), ("H", "法定休日\n（時間）", "in"),
    ("I", "深夜\n（時間）", "in"), ("J", "1時間の\n単価", "calc"), ("K", "時間外\n手当", "calc"), ("L", "休日\n手当", "calc"),
    ("M", "深夜\n手当", "calc"), ("N", "総支給額", "calc"), ("O", "健康\n保険料", "in"), ("P", "厚生年金\n保険料", "in"),
    ("Q", "雇用\n保険料", "in"), ("R", "社会保険\n料の計", "calc"), ("S", "税額表に\n当てはめる\n金額", "calc"), ("T", "源泉\n所得税", "in"),
    ("U", "住民税", "in"), ("V", "控除の\n合計", "calc"), ("W", "差引\n支給額", "calc"),
]

CHECKS = [
    (CALCSH, "J6", 1687.5), (CALCSH, "G6", 0), (CALCSH, "K6", 26367), (CALCSH, "L6", 0), (CALCSH, "M6", 844),
    (CALCSH, "N6", 319211), (CALCSH, "R6", 44050), (CALCSH, "S6", 263161), (CALCSH, "V6", 62050), (CALCSH, "W6", 257161),
    (CALCSH, "J7", 1375), (CALCSH, "G7", 5), (CALCSH, "K7", 113438), (CALCSH, "L7", 14850), (CALCSH, "M7", 0),
    (CALCSH, "N7", 356288), (CALCSH, "S7", 312288), (CALCSH, "W7", 301288),
    (CALCSH, "J8", ""), (CALCSH, "N8", ""),
    (CALCSH, "N16", 675499), (CALCSH, "V16", 117050), (CALCSH, "W16", 558449), (CALCSH, "F16", 77.5),
    ("給与明細", "B7", 250000), ("給与明細", "B14", 319211), ("給与明細", "E10", 44050), ("給与明細", "E11", 6000), ("給与明細", "E14", 62050),
    ("給与明細", "B17", 12.5), ("給与明細", "B19", 0), ("給与明細", "B20", 2), ("給与明細", "C22", 257161), ("給与明細", "B4", "2027年1月分"),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = CALCSH
    widths = dict(A=11, B=9, C=8, D=8, E=8, F=6.5, G=6.5, H=6.5, I=6.5, J=7.5, K=8, L=7.5, M=7.5, N=9.5, O=8, P=8, Q=7,
                  R=8, S=9.5, T=7.5, U=7.5, V=8, W=9.5)
    for c, w in widths.items():
        ws.column_dimensions[c].width = w
    merge(ws, "A1:W1", "給与計算表", bold=True, size=18, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A2", "支給する月", fill=GRAY, align=CENTER)
    merge(ws, "B2:C2", "2027年1月分", fill=IN, align=CENTER)
    cell(ws, "D2", "支給日", fill=GRAY, align=CENTER)
    merge(ws, "E2:F2", dt.date(2027, 1, 25), fill=IN, fmt="yyyy/m/d", align=CENTER)
    merge(ws, "G2:I2", "1か月平均の所定労働時間", fill=GRAY, align=CENTER, size=9)
    cell(ws, "J2", 160, fill=IN, fmt=HOURS, align=CENTER)
    custom_validation(ws, "J2", "=J2>0", "所定労働時間を時間の数で入れてください（例 160）。")
    merge(ws, "K2:W2", "← 就業規則の所定労働時間から出した、1年間の1か月平均の時間（労働基準法施行規則第19条）", border=False, size=9)
    cell(ws, "A3", "割増の率", fill=GRAY, align=CENTER)
    cell(ws, "B3", "時間外", fill=GRAY, align=CENTER, size=9)
    cell(ws, "C3", 0.25, fill=IN, fmt="0%", align=CENTER)
    cell(ws, "D3", "60時間超", fill=GRAY, align=CENTER, size=9)
    cell(ws, "E3", 0.5, fill=IN, fmt="0%", align=CENTER)
    cell(ws, "F3", "休日", fill=GRAY, align=CENTER, size=9)
    cell(ws, "G3", 0.35, fill=IN, fmt="0%", align=CENTER)
    cell(ws, "H3", "深夜", fill=GRAY, align=CENTER, size=9)
    cell(ws, "I3", 0.25, fill=IN, fmt="0%", align=CENTER)
    merge(ws, "J3:W3", "← 法律で決まっている最低の率（労働基準法第37条・割増賃金の率を定める政令）。就業規則でこれより高い率にしているときは直してください。", border=False, size=9)

    for c, t, _k in COLS:
        head(ws, f"{c}5", t)
    ws.row_dimensions[5].height = 46
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 13
        inputs = dict(zip("ABCDEFHIOPQTU", s))
        for c, _t, kind in COLS:
            if kind == "in":
                v = inputs.get(c)
                fmt = HOURS if c in "FHI" else (None if c == "A" else NUM)
                cell(ws, f"{c}{r}", v, fill=IN, fmt=fmt, align=CENTER if c == "A" else RIGHT, size=9.5)
        blank = f'$A{r}=""'
        f = {
            "G": f'=IF({blank},"",MAX(0,N(F{r})-60))',
            "J": f'=IF({blank},"",(N(B{r})+N(C{r}))/$J$2)',
            "K": f'=IF({blank},"",ROUND(J{r}*(MIN(N(F{r}),60)*(1+$C$3)+G{r}*(1+$E$3)),0))',
            "L": f'=IF({blank},"",ROUND(J{r}*N(H{r})*(1+$G$3),0))',
            "M": f'=IF({blank},"",ROUND(J{r}*N(I{r})*$I$3,0))',
            "N": f'=IF({blank},"",N(B{r})+N(C{r})+N(D{r})+N(E{r})+K{r}+L{r}+M{r})',
            "R": f'=IF({blank},"",N(O{r})+N(P{r})+N(Q{r}))',
            "S": f'=IF({blank},"",N{r}-N(E{r})-R{r})',
            "V": f'=IF({blank},"",R{r}+N(T{r})+N(U{r}))',
            "W": f'=IF({blank},"",N{r}-V{r})',
        }
        for c, formula in f.items():
            cell(ws, f"{c}{r}", formula, fill=CALC, fmt=HOURS if c == "G" else ("#,##0.00" if c == "J" else NUM), align=RIGHT, size=9.5,
                 bold=(c in "NW"))
        ws.row_dimensions[r].height = 20
    custom_validation(ws, f"B{FIRST}:I{LAST}", f"=B{FIRST}>=0", "0以上の数を入れてください。")
    cell(ws, f"A{TOTAL}", "合計", fill=GRAY, bold=True, align=CENTER)
    for c, _t, _k in COLS[1:]:
        if c == "J":
            cell(ws, f"J{TOTAL}", None, fill=GRAY)
            continue
        cell(ws, f"{c}{TOTAL}", f"=SUM({c}{FIRST}:{c}{LAST})", fill=CALC, fmt=HOURS if c in "FGHI" else NUM, align=RIGHT, bold=True, size=9.5)
    merge(ws, f"A{TOTAL + 2}:W{TOTAL + 4}",
          "・1時間の単価＝（基本給＋割増に入れる手当）÷1か月平均の所定労働時間。家族手当・通勤手当・別居手当・子女教育手当・住宅手当・臨時の賃金・1か月を超える期間ごとの賃金は割増の基礎に入れません（第37条第5項・施行規則第21条）。"
          "　・時間外手当＝単価×（60時間までの時間×1.25＋60時間を超えた時間×1.5）、休日手当＝単価×法定休日の時間×1.35、深夜手当＝単価×深夜の時間×0.25（深夜の時間の分の賃金は、所定内なら基本給、時間外なら時間外手当に入っているので、ここは割増の分だけ）。手当は1円未満を四捨五入しています。"
          "　・健康保険料・厚生年金保険料・雇用保険料・源泉所得税・住民税は入力欄です。記入例の額は計算の流れを見せるための仮の数字で、実際の額ではありません。",
          border=False, size=8.5)
    ws.row_dimensions[TOTAL + 2].height = 22
    ws.freeze_panes = "B6"
    a4(ws, f"A1:W{TOTAL + 4}", landscape=True)

    # ---- 給与明細（1人を選んで印刷）
    sl = wb.create_sheet("給与明細")
    for c, w in zip("ABCDE", (18, 14, 4, 18, 14)):
        sl.column_dimensions[c].width = w
    merge(sl, "A1:E1", "給　与　明　細", bold=True, size=18, align=CENTER, border=False)
    sl.row_dimensions[1].height = 32
    cell(sl, "A3", "氏名（一覧から選ぶ）", fill=GRAY, align=CENTER)
    cell(sl, "B3", "山田 一郎", fill=IN, bold=True, align=CENTER)
    list_validation(sl, "B3", f"='{CALCSH}'!$A${FIRST}:$A${LAST}", "給与計算のシートの氏名から選びます")
    cell(sl, "A4", "支給する月", fill=GRAY, align=CENTER)
    cell(sl, "B4", f"='{CALCSH}'!B2", fill=CALC, align=CENTER)
    cell(sl, "D4", "支給日", fill=GRAY, align=CENTER)
    cell(sl, "E4", f"='{CALCSH}'!E2", fill=CALC, fmt="yyyy/m/d", align=CENTER)

    def pick(col):
        return f"=IFERROR(INDEX('{CALCSH}'!${col}${FIRST}:${col}${LAST},MATCH($B$3,'{CALCSH}'!$A${FIRST}:$A${LAST},0)),\"\")"

    head(sl, "A6", "支給")
    head(sl, "B6", "金額")
    head(sl, "D6", "控除")
    head(sl, "E6", "金額")
    pay = [("基本給", "B"), ("手当（割増に入れる）", "C"), ("手当（割増に入れない）", "D"), ("通勤手当（非課税）", "E"),
           ("時間外手当", "K"), ("休日手当", "L"), ("深夜手当", "M"), ("総支給額", "N")]
    ded = [("健康保険料", "O"), ("厚生年金保険料", "P"), ("雇用保険料", "Q"), ("社会保険料の計", "R"), ("源泉所得税", "T"),
           ("住民税", "U"), ("", None), ("控除の合計", "V")]
    for i, ((pl, pc), (dl, dc)) in enumerate(zip(pay, ded)):
        r = 7 + i
        last = i == len(pay) - 1
        cell(sl, f"A{r}", pl, fill=GRAY, bold=last)
        cell(sl, f"B{r}", pick(pc), fill=CALC, fmt=NUM, align=RIGHT, bold=last)
        cell(sl, f"D{r}", dl or None, fill=GRAY, bold=last)
        cell(sl, f"E{r}", pick(dc) if dc else None, fill=CALC if dc else None, fmt=NUM, align=RIGHT, bold=last)
    head(sl, "A16", "勤怠")
    head(sl, "B16", "時間")
    for i, (lab, src) in enumerate((("時間外", "F"), ("うち60時間超", "G"), ("法定休日", "H"), ("深夜", "I"))):
        cell(sl, f"A{17 + i}", lab, fill=GRAY)
        cell(sl, f"B{17 + i}", pick(src), fill=CALC, fmt=HOURS, align=RIGHT)
    merge(sl, "A22:B22", "差引支給額", fill=GRAY, bold=True, align=CENTER, size=12)
    merge(sl, "C22:E22", pick("W"), fill=CALC, fmt=YEN, bold=True, size=16, align=RIGHT)
    sl.row_dimensions[22].height = 30
    merge(sl, "A24:E25", "この明細は「給与計算」のシートの値を、選んだ氏名で引いて表示しています。直すときは給与計算のシートを直してください。",
          border=False, size=9)
    a4(sl, "A1:E25")

    howto_sheet(wb, "給与計算テンプレートの使い方", [
        "■ 入力するところ（給与計算のシート）",
        "上の段: 支給する月・支給日・1か月平均の所定労働時間・割増の率。",
        "人ごと: 氏名・基本給・手当（割増の基礎に入れるもの／入れないもの）・通勤手当（非課税の分）・時間外・法定休日・深夜の時間・健康保険料・厚生年金保険料・雇用保険料・源泉所得税・住民税。",
        "時間は 12.5 のように数で入れます（12時間30分＝12.5）。勤怠管理表の [h]:mm の時間は、24を掛けると数になります。",
        "■ 計算されるところ",
        "1時間の単価、時間外・休日・深夜の手当、総支給額、社会保険料の計、税額表に当てはめる金額、控除の合計、差引支給額。",
        "時間外が1か月60時間を超えた分は5割以上の率です（労働基準法第37条第1項ただし書）。法定休日の労働の時間は60時間に数えません。",
        "■ 自分で調べて入れるもの（表に率や額を入れていません）",
        "健康保険料・厚生年金保険料: 加入している健康保険（協会けんぽなど）と日本年金機構の保険料額表で、その年度・都道府県の額を確かめて入れます。",
        "雇用保険料: 厚生労働省「雇用保険料率について」で、その年度の労働者負担の率を確かめて計算した額を入れます。",
        "源泉所得税: 国税庁の「給与所得の源泉徴収税額表（月額表）」で、「税額表に当てはめる金額」と扶養親族等の数から引きます（扶養控除等申告書を出している人は甲欄、出していない人は乙欄）。税額表は年で変わることがあるので、支給する年の表を使ってください。",
        "住民税: 市区町村から届く特別徴収の通知の額を入れます。",
        "■ 給与明細のシート",
        "B3 で氏名を選ぶと、その人の明細になります。印刷して渡すときは、人ごとに選び直して印刷します。",
        "■ 賃金台帳と保存",
        "賃金台帳には、氏名・性別・賃金計算期間・労働日数・労働時間数・時間外・休日・深夜の時間数・賃金の種類ごとの額・控除した額を、人ごとに記入します（労働基準法第108条・施行規則第54条）。この表は1か月の計算用なので、性別・賃金計算期間・労働日数などを足して、月ごとに残してください。",
        "賃金台帳は5年間（附則第143条により当分の間は3年間）保存します（労働基準法第109条）。",
    ])
    return finish(wb)
