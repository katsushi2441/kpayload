"""顧客管理表（顧客台帳＋対応履歴）。2026-12-22。
根拠は data/excel/materials/11_group_b.md（個人情報保護法第16条・第17条・第21条・第22条・第23条・第27条、
個人情報保護委員会「個人情報の保護に関する法律についてのガイドライン（通則編）」）。

台帳は1社（1人）1行。対応の記録は別シートに1件1行で足していき、台帳の「最終の対応日」「対応件数」は
その履歴から数式で出す（台帳の行に記録を書き足していく作りにすると、履歴が上書きで消えるため）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, DATE_JA, GRAY, IN, NUM, RIGHT, a4, cell, finish, head, howto_sheet,
                     list_validation, merge)

FIRST, LAST = 6, 305        # 顧客台帳の行
HF, HL = 4, 1003            # 対応履歴の行
D = dt.date
BASE = D(2027, 2, 15)
KUBUN = ["見込み", "取引中", "休止", "取引終了"]
KEIRO = ["名刺交換", "問い合わせ", "紹介", "展示会", "その他"]
HOHO = ["電話", "メール", "訪問", "来社", "オンライン"]
SAMPLE = [  # ID, 会社名, フリガナ, 担当者, 部署・役職, 電話, メール, 住所, 区分, 経路, 備考
    ("C001", "〇〇商事", "マルマルショウジ", "山田 太郎", "総務部 部長", "052-000-0001", "yamada@example.co.jp", "〇〇県〇〇市〇〇町1-1", "取引中", "紹介", None),
    ("C002", "△△工業", "サンカクコウギョウ", "佐藤 花子", "購買課", "052-000-0002", "sato@example.jp", "〇〇県〇〇市△△町2-2", "取引中", "展示会", None),
    ("C003", "□□食品", "シカクショクヒン", "鈴木 一郎", "店長", "052-000-0003", "suzuki@example.com", "〇〇県〇〇市□□町3-3", "見込み", "問い合わせ", "見積を送付済み"),
    ("C004", "◇◇設計", "ヒシガタセッケイ", "田中 次郎", "代表", "052-000-0004", "tanaka@example.net", "〇〇県〇〇市◇◇町4-4", "見込み", "名刺交換", None),
    ("C005", "☆☆不動産", "ホシフドウサン", "伊藤 三郎", "営業部", "052-000-0005", "ito@example.org", "〇〇県〇〇市☆☆町5-5", "休止", "紹介", None),
    ("C006", "(株)〇〇商事", "マルマルショウジ", "山田 太郎", "総務部", "052-000-0001", "yamada@example.co.jp", "〇〇県〇〇市〇〇町1-1", "取引中", "名刺交換", "C001 と同じ人？"),
]
HIST = [  # 日付, ID, 方法, 内容, 担当, 次にやること, 期日
    (D(2027, 1, 10), "C001", "訪問", "保守契約の更新の説明", "佐藤", "更新の見積を送る", D(2027, 1, 20)),
    (D(2027, 1, 20), "C002", "メール", "部品の在庫の問い合わせに回答", "佐藤", None, None),
    (D(2027, 2, 5), "C001", "電話", "更新の内諾をいただいた", "佐藤", "契約書を送る", D(2027, 2, 19)),
    (D(2026, 11, 12), "C003", "電話", "見積の件で連絡。年明けに検討とのこと", "山田", "1月に電話する", D(2027, 1, 15)),
    (D(2027, 2, 12), "C004", "オンライン", "初回の打ち合わせ", "鈴木", "提案書を作る", D(2027, 2, 26)),
    (D(2026, 10, 1), "C005", "訪問", "移転のため取引を休止", "鈴木", None, None),
]


def serial(d):
    return float((d - D(1899, 12, 30)).days)


CHECKS = [
    ("顧客台帳", "K6", serial(D(2027, 2, 5))), ("顧客台帳", "L6", 2), ("顧客台帳", "M6", 10), ("顧客台帳", "N6", "重複あり"),
    ("顧客台帳", "K7", serial(D(2027, 1, 20))), ("顧客台帳", "L7", 1), ("顧客台帳", "M7", 26), ("顧客台帳", "N7", ""),
    ("顧客台帳", "M8", 95), ("顧客台帳", "M9", 3), ("顧客台帳", "M10", 137),
    ("顧客台帳", "K11", ""), ("顧客台帳", "L11", 0), ("顧客台帳", "M11", ""), ("顧客台帳", "N11", "重複あり"),
    ("顧客台帳", "K12", ""), ("顧客台帳", "L12", ""),
    ("顧客台帳", "E2", 2), ("顧客台帳", "G2", 3), ("顧客台帳", "I2", 1), ("顧客台帳", "K2", 0), ("顧客台帳", "M2", 6),
    ("対応履歴", "C4", "〇〇商事"), ("対応履歴", "C7", "□□食品"), ("対応履歴", "C10", ""),
    ("対応履歴", "I4", "済"), ("対応履歴", "I6", "期日まで"), ("対応履歴", "I7", "期日切れ"), ("対応履歴", "I5", ""),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "顧客台帳"
    hs = wb.create_sheet("対応履歴")
    widths = (7, 14, 14, 10, 11, 13, 20, 18, 8, 9, 11, 7, 7, 9, 16)
    for i, w in enumerate(widths):
        ws.column_dimensions[L(i + 1)].width = w
    merge(ws, "A1:O1", "顧 客 台 帳", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    cell(ws, "A2", "基準日", fill=GRAY, align=CENTER, size=9)
    merge(ws, "B2:C2", BASE, fill=IN, fmt=DATE_JA, align=CENTER)
    for j, k in enumerate(KUBUN):
        c = 4 + j * 2
        cell(ws, f"{L(c)}2", k, fill=GRAY, align=CENTER, size=9)
        cell(ws, f"{L(c + 1)}2", f'=COUNTIF($I${FIRST}:$I${LAST},"{k}")', fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "L2", "登録数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "M2", f'=COUNTA($A${FIRST}:$A${LAST})', fill=CALC, fmt=NUM, align=RIGHT)
    cell(ws, "N2", "色を付ける日数", fill=GRAY, align=CENTER, size=8)
    cell(ws, "O2", 90, fill=IN, fmt='0"日"', align=CENTER)
    merge(ws, "A3:O3", "この台帳には個人情報が入ります。利用目的の範囲で使い、ファイルの置き場所と見られる人を決めてください（使い方のシート）。", border=False, size=9, color="B42318")

    heads = ("顧客ID", "会社名", "フリガナ", "担当者", "部署・役職", "電話", "メール", "住所", "区分", "知った経路",
             "最終の対応日", "対応件数", "経過日数", "重複", "備考")
    for i, t in enumerate(heads):
        head(ws, f"{L(i + 1)}5", t)
    hid = f"対応履歴!$B${HF}:$B${HL}"
    hdt = f"対応履歴!$A${HF}:$A${HL}"
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 11
        for col, v, kw in (("A", s[0], dict(align=CENTER, size=9)), ("B", s[1], {}), ("C", s[2], dict(size=9)), ("D", s[3], {}),
                           ("E", s[4], dict(size=9)), ("F", s[5], dict(size=9)), ("G", s[6], dict(size=9)), ("H", s[7], dict(size=9)),
                           ("I", s[8], dict(align=CENTER)), ("J", s[9], dict(align=CENTER, size=9)), ("O", s[10], dict(size=9))):
            cell(ws, f"{col}{r}", v, fill=IN, **kw)
        cell(ws, f"K{r}", f'=IF(A{r}="","",IF(COUNTIF({hid},A{r})=0,"",SUMPRODUCT(MAX(({hid}=A{r})*{hdt}))))', fill=CALC, fmt="yyyy/m/d", align=CENTER, size=9)
        cell(ws, f"L{r}", f'=IF(A{r}="","",COUNTIF({hid},A{r}))', fill=CALC, fmt=NUM, align=CENTER)
        cell(ws, f"M{r}", f'=IF(K{r}="","",$B$2-K{r})', fill=CALC, fmt="0", align=CENTER)
        cell(ws, f"N{r}", f'=IF(A{r}="","",IF(OR(AND(F{r}<>"",COUNTIF($F${FIRST}:$F${LAST},F{r})>1),AND(G{r}<>"",COUNTIF($G${FIRST}:$G${LAST},G{r})>1)),"重複あり",""))',
             fill=CALC, align=CENTER, size=9)
    list_validation(ws, f"I{FIRST}:I{LAST}", ",".join(KUBUN), "区分を選んでください")
    list_validation(ws, f"J{FIRST}:J{LAST}", ",".join(KEIRO), "どこで知り合ったかを選んでください")
    red = PatternFill("solid", fgColor="F6C1C1")
    ws.conditional_formatting.add(f"M{FIRST}:M{LAST}", FormulaRule(formula=[f'AND(ISNUMBER(M{FIRST}),M{FIRST}>$O$2,OR(I{FIRST}="取引中",I{FIRST}="見込み"))'], fill=red))
    ws.conditional_formatting.add(f"N{FIRST}:N{LAST}", FormulaRule(formula=[f'N{FIRST}="重複あり"'], fill=PatternFill("solid", fgColor="FFE08A")))
    ws.freeze_panes = f"C{FIRST}"
    ws.auto_filter.ref = f"A5:O{LAST}"
    a4(ws, f"A1:O{LAST}", landscape=True)
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = "5:5"

    # ---- 対応履歴
    for col, w in zip("ABCDEFGHI", (11, 8, 14, 10, 34, 8, 20, 11, 9)):
        hs.column_dimensions[col].width = w
    merge(hs, "A1:I1", "対応履歴（1件1行で下に足していく）", bold=True, size=14, border=False)
    merge(hs, "A2:I2", "顧客IDを選ぶと会社名が出ます。台帳の「最終の対応日」「対応件数」は、このシートから数えています。", border=False, size=9)
    for col, t in zip("ABCDEFGHI", ("日付", "顧客ID", "会社名", "方法", "内容", "担当", "次にやること", "期日", "次の状態")):
        head(hs, f"{col}3", t)
    for r in range(HF, HL + 1):
        i = r - HF
        s = HIST[i] if i < len(HIST) else (None,) * 7
        cell(hs, f"A{r}", s[0], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(hs, f"B{r}", s[1], fill=IN, align=CENTER)
        cell(hs, f"C{r}", f'=IF(B{r}="","",IFERROR(INDEX(顧客台帳!$B${FIRST}:$B${LAST},MATCH(B{r},顧客台帳!$A${FIRST}:$A${LAST},0)),"IDが台帳に無い"))', fill=CALC, size=9)
        cell(hs, f"D{r}", s[2], fill=IN, align=CENTER)
        cell(hs, f"E{r}", s[3], fill=IN, size=9)
        cell(hs, f"F{r}", s[4], fill=IN, align=CENTER)
        cell(hs, f"G{r}", s[5], fill=IN, size=9)
        cell(hs, f"H{r}", s[6], fill=IN, fmt="yyyy/m/d", align=CENTER)
        cell(hs, f"I{r}", f'=IF(H{r}="","",IF(SUMPRODUCT(({hid}=B{r})*({hdt}>A{r}))>0,"済",IF(H{r}<顧客台帳!$B$2,"期日切れ","期日まで")))', fill=CALC, align=CENTER, size=9)
    list_validation(hs, f"B{HF}:B{HL}", f"=顧客台帳!$A${FIRST}:$A${LAST}", "顧客IDを選んでください")
    list_validation(hs, f"D{HF}:D{HL}", ",".join(HOHO))
    hs.conditional_formatting.add(f"I{HF}:I{HL}", FormulaRule(formula=[f'I{HF}="期日切れ"'], fill=red))
    hs.freeze_panes = f"A{HF}"
    hs.auto_filter.ref = f"A3:I{HL}"
    a4(hs, f"A1:I{HL}", landscape=True)
    hs.page_setup.fitToHeight = 0
    hs.print_title_rows = "3:3"

    howto_sheet(wb, "顧客管理表テンプレートの使い方", [
        "■ 入力するところ",
        "「顧客台帳」に1社（1人）1行で、顧客ID・会社名・フリガナ・担当者・部署と役職・電話・メール・住所・区分（一覧から）・知った経路（一覧から）・備考。顧客IDは重ならない番号にします。",
        "電話やメールのやりとり・訪問などは「対応履歴」シートに1件1行で足します。顧客IDは一覧から選びます。",
        "■ 計算されるところ",
        "最終の対応日＝対応履歴のうち、その顧客IDの日付の最大（SUMPRODUCT(MAX((ID列=ID)*日付列))）。対応件数＝COUNTIF。経過日数＝基準日−最終の対応日。",
        "経過日数が上の段で決めた日数（記入例は90日）を超えた「取引中」「見込み」の顧客は赤くなります。日数は自社の営業の間隔に合わせて変えてください。",
        "重複＝同じ電話番号か同じメールアドレスが台帳に2行以上あると「重複あり」。会社名の表記ゆれ（株式会社の有無など）を見つけるのに使います。",
        "対応履歴の「次の状態」は、期日があり、そのあとに同じ顧客の記録が無ければ「期日まで」か「期日切れ」、あとの記録があれば「済」です。",
        "■ 個人情報として扱うときの決まり（個人情報保護法）",
        "担当者の氏名・メールアドレスなどを表計算ソフトで検索できるように並べた台帳は「個人情報データベース等」に当たり、それを事業に使う会社は個人情報取扱事業者です（第16条）。",
        "利用目的をできる限り特定し（第17条）、取得したら利用目的を本人に通知するか公表します。あらかじめ公表していれば足ります（第21条）。",
        "利用目的の範囲を超えて使うには本人の同意が要り（第18条）、台帳を本人の同意なく他社に渡すことはできません（第27条。グループ会社への提供も第三者提供に当たります）。",
        "漏えい・滅失・毀損を防ぐ安全管理措置が要ります（第23条）。ファイルの置き場所、見られる人、持ち出すときのパスワード、消すときの方法を決めてください。",
        "内容は正確で最新に保ち、使う必要がなくなったデータは遅滞なく消すよう努めます（第22条）。",
    ])
    return finish(wb)
