"""名刺管理表（名刺一覧＋会社別）。2026-12-22。
根拠は data/excel/materials/11_group_b.md（個人情報保護法第16条・第21条・第22条・第23条・第27条、
個人情報保護委員会ガイドライン（通則編）の「名刺の情報を表計算ソフトで入力・整理している場合」と「名刺交換と利用目的」の記述）。

1枚1行。同じ人の名刺（氏名と会社名が同じ、またはメールが同じ）を「重複あり」にし、氏名と会社名が同じものの中で
受け取った日が一番新しい行を「最新」、それより古い行を「古い」にする（肩書が変わった名刺を残したまま見分けるため）。
"""
import datetime as dt

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter as L

from .common import (CALC, CENTER, GRAY, IN, NUM, RIGHT, a4, cell, finish, head, howto_sheet, list_validation, merge)

FIRST, LAST = 5, 1004
D = dt.date
JOTAI = ["在籍", "異動", "退職", "不明"]
SAMPLE = [  # 受取日, 会社名, 部署・役職, 氏名, フリガナ, 電話, メール, 住所, 受け取った人, 交換した場, 状態, 原本・画像, メモ
    (D(2026, 11, 5), "〇〇商事", "総務部 課長", "山田 太郎", "ヤマダ タロウ", "052-000-0001", "yamada@example.co.jp", "〇〇県〇〇市〇〇町1-1", "佐藤", "展示会（〇〇フェア）", "在籍", "箱A-001", None),
    (D(2027, 1, 12), "〇〇商事", "総務部 部長", "山田 太郎", "ヤマダ タロウ", "052-000-0001", "yamada@example.co.jp", "〇〇県〇〇市〇〇町1-1", "佐藤", "訪問", "在籍", "箱A-014", "1月から部長"),
    (D(2026, 12, 3), "〇〇商事", "経理部", "高橋 美咲", "タカハシ ミサキ", "052-000-0011", "takahashi@example.co.jp", "〇〇県〇〇市〇〇町1-1", "山田", "訪問", "在籍", "箱A-009", None),
    (D(2027, 1, 20), "△△工業", "購買課", "佐藤 花子", "サトウ ハナコ", "052-000-0002", "sato@example.jp", "〇〇県〇〇市△△町2-2", "鈴木", "来社", "在籍", "箱A-015", None),
    (D(2026, 10, 14), "□□食品", "店長", "鈴木 一郎", "スズキ イチロウ", "052-000-0003", "suzuki@example.com", "〇〇県〇〇市□□町3-3", "山田", "展示会（〇〇フェア）", "異動", "箱A-004", "後任は未確認"),
    (D(2027, 2, 1), "◇◇設計", "代表", "田中 次郎", "タナカ ジロウ", "052-000-0004", "tanaka@example.net", "〇〇県〇〇市◇◇町4-4", "鈴木", "紹介", "在籍", "箱A-016", None),
]
COMPANIES = ["〇〇商事", "△△工業", "□□食品", "◇◇設計"]


def serial(d):
    return float((d - D(1899, 12, 30)).days)


CHECKS = [
    ("名刺一覧", "M5", 3), ("名刺一覧", "N5", "重複あり"), ("名刺一覧", "O5", "古い"),
    ("名刺一覧", "M6", 3), ("名刺一覧", "N6", "重複あり"), ("名刺一覧", "O6", "最新"),
    ("名刺一覧", "M7", 3), ("名刺一覧", "N7", ""), ("名刺一覧", "O7", ""),
    ("名刺一覧", "M8", 1), ("名刺一覧", "N8", ""),
    ("名刺一覧", "M11", ""), ("名刺一覧", "N11", ""),
    ("名刺一覧", "C2", 6), ("名刺一覧", "F2", 2), ("名刺一覧", "I2", 1),
    ("会社別", "B4", 3), ("会社別", "C4", serial(D(2027, 1, 12))), ("会社別", "D4", 2),
    ("会社別", "B6", 1), ("会社別", "C6", serial(D(2026, 10, 14))), ("会社別", "D6", 1), ("会社別", "B8", ""),
]


def build():
    wb = Workbook()
    ws = wb.active
    ws.title = "名刺一覧"
    widths = (10, 13, 12, 10, 13, 12, 20, 17, 8, 14, 6, 9, 7, 8, 6, 14)
    for i, w in enumerate(widths):
        ws.column_dimensions[L(i + 1)].width = w
    merge(ws, "A1:P1", "名 刺 一 覧", bold=True, size=16, align=CENTER, border=False)
    ws.row_dimensions[1].height = 30
    rng = lambda c: f"${c}${FIRST}:${c}${LAST}"  # noqa: E731
    merge(ws, "A2:B2", "登録枚数", fill=GRAY, align=CENTER, size=9)
    cell(ws, "C2", f'=COUNTA({rng("D")})', fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "D2:E2", "重複ありの行", fill=GRAY, align=CENTER, size=9)
    cell(ws, "F2", f'=COUNTIF({rng("N")},"重複あり")', fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "G2:H2", "退職・異動の人", fill=GRAY, align=CENTER, size=9)
    cell(ws, "I2", f'=COUNTIF({rng("K")},"退職")+COUNTIF({rng("K")},"異動")', fill=CALC, fmt=NUM, align=RIGHT)
    merge(ws, "J2:P2", "名刺の情報は個人情報です。利用目的の範囲で使い、ファイルの置き場所と見られる人を決めてください。", border=False, size=8, color="B42318")

    heads = ("受け取った日", "会社名", "部署・役職", "氏名", "フリガナ", "電話", "メール", "住所", "受け取った人",
             "交換した場", "状態", "原本・画像", "同じ会社の枚数", "重複", "新旧", "メモ")
    for i, t in enumerate(heads):
        head(ws, f"{L(i + 1)}4", t)
    ws.row_dimensions[4].height = 32
    for r in range(FIRST, LAST + 1):
        i = r - FIRST
        s = SAMPLE[i] if i < len(SAMPLE) else (None,) * 13
        cols = "ABCDEFGHIJKL"
        for j, col in enumerate(cols):
            kw = dict(align=CENTER) if col in "AIK" else {}
            cell(ws, f"{col}{r}", s[j], fill=IN, fmt="yyyy/m/d" if col == "A" else None, size=9 if col not in "BD" else 10.5, **kw)
        cell(ws, f"P{r}", s[12], fill=IN, size=9)
        cell(ws, f"M{r}", f'=IF(B{r}="","",COUNTIF({rng("B")},B{r}))', fill=CALC, fmt=NUM, align=CENTER)
        same = f'COUNTIFS({rng("D")},D{r},{rng("B")},B{r})'
        cell(ws, f"N{r}", f'=IF(D{r}="","",IF(OR({same}>1,AND(G{r}<>"",COUNTIF({rng("G")},G{r})>1)),"重複あり",""))', fill=CALC, align=CENTER, size=9)
        cell(ws, f"O{r}", f'=IF(OR(D{r}="",{same}<2),"",IF(A{r}=SUMPRODUCT(MAX(({rng("D")}=D{r})*({rng("B")}=B{r})*{rng("A")})),"最新","古い"))',
             fill=CALC, align=CENTER, size=9)
    list_validation(ws, f"K{FIRST}:K{LAST}", ",".join(JOTAI), "いまの状態を選んでください")
    ws.conditional_formatting.add(f"N{FIRST}:N{LAST}", FormulaRule(formula=[f'N{FIRST}="重複あり"'], fill=PatternFill("solid", fgColor="FFE08A")))
    ws.conditional_formatting.add(f"A{FIRST}:P{LAST}", FormulaRule(formula=[f'$O{FIRST}="古い"'], font=Font(color="7A868C")))
    ws.freeze_panes = f"E{FIRST}"
    ws.auto_filter.ref = f"A4:P{LAST}"
    a4(ws, f"A1:P{LAST}", landscape=True)
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = "4:4"

    cb = wb.create_sheet("会社別")
    for col, w in zip("ABCD", (18, 10, 14, 14)):
        cb.column_dimensions[col].width = w
    merge(cb, "A1:D1", "会社別の名刺（名刺一覧から自動）", bold=True, size=14, border=False)
    for col, t in zip("ABCD", ("会社名", "枚数", "最後に受け取った日", "受け取った人の数")):
        head(cb, f"{col}3", t)
    src = lambda c: f"名刺一覧!${c}${FIRST}:${c}${LAST}"  # noqa: E731
    for i in range(20):
        r = 4 + i
        cell(cb, f"A{r}", COMPANIES[i] if i < len(COMPANIES) else None, fill=IN)
        cell(cb, f"B{r}", f'=IF(A{r}="","",COUNTIF({src("B")},A{r}))', fill=CALC, fmt=NUM, align=CENTER)
        cell(cb, f"C{r}", f'=IF(OR(A{r}="",B{r}=0),"",SUMPRODUCT(MAX(({src("B")}=A{r})*{src("A")})))', fill=CALC, fmt="yyyy/m/d", align=CENTER)
        # 受け取った人（社内）の数＝その会社の行のうち、受け取った人ごとに 1/その人の枚数 を足す（同じ人を1回と数える）
        cell(cb, f"D{r}", f'=IF(OR(A{r}="",B{r}=0),"",SUMPRODUCT(({src("B")}=A{r})*({src("I")}<>"")/COUNTIFS({src("B")},{src("B")}&"",{src("I")},{src("I")}&"")))',
             fill=CALC, fmt="0", align=CENTER)
    merge(cb, "A25:D26", "「この会社を社内で誰が知っているか」を見るための表です。会社名は名刺一覧と同じ表記で入れてください。", border=False, size=9)
    a4(cb, "A1:D26")

    howto_sheet(wb, "名刺管理表テンプレートの使い方", [
        "■ 入力するところ",
        "名刺1枚につき1行で、受け取った日・会社名・部署と役職・氏名・フリガナ・電話・メール・住所・受け取った人（社内）・交換した場・状態（一覧から）・原本の置き場所か画像のファイル名・メモ。1000行あります。",
        "肩書が変わった新しい名刺をもらったら、古い行を消さずに新しい行を足します。古い行は自動で薄い文字になります。",
        "■ 計算されるところ",
        "同じ会社の枚数＝COUNTIF(会社名の列, 会社名)。",
        "重複＝氏名と会社名が同じ行が2つ以上あるか、同じメールアドレスの行が2つ以上あると「重複あり」。",
        "新旧＝氏名と会社名が同じ行のうち、受け取った日が一番新しい行が「最新」、それ以外が「古い」（SUMPRODUCT(MAX(...)) で最も新しい日を出して比べています）。",
        "「会社別」シートでは、会社ごとの枚数・最後に受け取った日・社内で受け取った人の数（同じ人は1回）を出します。",
        "■ 名刺と個人情報保護法",
        "名刺の情報を業務用のパソコンの表計算ソフトなどで入力・整理していると「個人情報データベース等」に当たります（個人情報保護委員会のガイドライン。法第16条）。この表もそれに当たります。",
        "一般の慣行として名刺を交換し、今後の連絡や、会社の案内を送るために使う場合は、取得の状況から利用目的が明らかとして、利用目的の通知・公表をしなくてよい場合に当たります（ガイドライン。法第21条第4項第4号）。それ以外の目的に使うなら、あらかじめ公表するか、取得後すみやかに通知か公表をします。",
        "名刺の情報を本人の同意なく他社に渡すことはできません（第27条）。同じ会社の中で他の部署と共有するのは第三者提供に当たりませんが、利用目的の範囲で使います。",
        "漏えいなどを防ぐ安全管理措置が要ります（第23条）。ファイルの置き場所、見られる人、持ち出すときの暗号化やパスワード、消すときの方法を決めてください。",
        "退職・異動が分かった人の情報は直し、使う必要がなくなった情報は遅滞なく消すよう努めます（第22条）。",
    ])
    return finish(wb)
