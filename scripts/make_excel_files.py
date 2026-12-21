#!/usr/bin/env python3
"""業務のエクセル表（exbridge.jp/excel/）の xlsx を作り、LibreOffice で再計算して検算し、表の画像を作る。2026-12-22。

  /usr/bin/python3 scripts/make_excel_files.py [slug ...]     （省略時は scripts/excel_books/ にある全業務）

1. scripts/excel_books/<slug>.py の build() で xlsx を作る → /home/kojima/work/exbridge_jp/excel/files/<slug>.xlsx（配るファイル）
2. LibreOffice headless で xlsx→xlsx に変換（このとき数式が計算される）→ outputs/excel-recalc/<slug>.xlsx
3. 再計算した値を CHECKS（期待値）と突き合わせる。エラー値（#VALUE! など）が1つでもあれば失敗
4. LibreOffice で PDF にして1ページ目を PNG に → /home/kojima/work/exbridge_jp/excel/img/<slug>.png（ページの「表の画面」）
結果は outputs/excel-check.json。1つでも合わなければ終了コード 1（ページを公開しない）。
"""
import datetime as dt
import importlib
import json
import pathlib
import subprocess
import sys

from openpyxl import load_workbook
from PIL import Image, ImageChops

KP = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KP / "scripts"))
FILES = pathlib.Path("/home/kojima/work/exbridge_jp/excel/files")
IMG = pathlib.Path("/home/kojima/work/exbridge_jp/excel/img")
RECALC = KP / "outputs" / "excel-recalc"
PROFILE = (KP / "outputs" / "lo-profile-excel").as_uri()
ERRORS = ("#VALUE!", "#REF!", "#NAME?", "#DIV/0!", "#N/A", "#NUM!", "#NULL!", "Err:")


def soffice(args, outdir):
    subprocess.run(["soffice", f"-env:UserInstallation={PROFILE}", "--headless", "--norestore", *args, "--outdir", str(outdir)],
                   check=True, capture_output=True, timeout=180)


def norm(v):
    """openpyxl は書式で日付・時間を datetime / timedelta に直して返すので、Excel のシリアル値（日の数）に戻す。"""
    if isinstance(v, dt.datetime):
        return (v - dt.datetime(1899, 12, 30)).total_seconds() / 86400
    if isinstance(v, dt.timedelta):
        return v.total_seconds() / 86400
    if isinstance(v, dt.time):
        return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
    return v


def same(got, want):
    got = norm(got)
    if want == "":
        return got in ("", None)
    if isinstance(want, (int, float)) and not isinstance(want, bool):
        return isinstance(got, (int, float)) and abs(got - want) < 1e-6
    return got == want


def trim(png: pathlib.Path):
    im = Image.open(png).convert("RGB")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    box = ImageChops.difference(im, bg).getbbox()
    if box:
        pad = 16
        im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    if im.width > 1400:
        im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    im.save(png, optimize=True)
    return im.size


def main():
    slugs = sys.argv[1:] or sorted(p.stem for p in (KP / "scripts" / "excel_books").glob("*.py") if p.stem not in ("__init__", "common"))
    for d in (FILES, IMG, RECALC):
        d.mkdir(parents=True, exist_ok=True)
    report, bad = {}, 0
    for slug in slugs:
        mod = importlib.import_module(f"excel_books.{slug}")
        xlsx = FILES / f"{slug}.xlsx"
        mod.build().save(xlsx)
        soffice(["--convert-to", "xlsx:Calc MS Excel 2007 XML", str(xlsx)], RECALC)
        wb = load_workbook(RECALC / f"{slug}.xlsx", data_only=True)
        ng = []
        for sh, ref, want in mod.CHECKS:
            got = wb[sh][ref].value
            if not same(got, want):
                ng.append(f"{sh}!{ref}: 期待 {want!r} / 再計算 {got!r}")
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                for c in row:
                    if isinstance(c.value, str) and c.value.startswith(ERRORS):
                        ng.append(f"{ws.title}!{c.coordinate}: エラー値 {c.value}")
        # 表の画像（1枚目のシートの印刷範囲・1ページ目）
        soffice(["--convert-to", "pdf", str(RECALC / f"{slug}.xlsx")], RECALC)
        subprocess.run(["pdftoppm", "-png", "-r", "130", "-f", "1", "-l", "1", "-singlefile", str(RECALC / f"{slug}.pdf"), str(IMG / slug)], check=True)
        size = trim(IMG / f"{slug}.png")
        report[slug] = {"checks": len(mod.CHECKS), "ng": ng, "image": f"{IMG / slug}.png", "image_size": size, "xlsx": str(xlsx)}
        bad += bool(ng)
        print(f"{slug}: 検算 {len(mod.CHECKS)}項目・不一致 {len(ng)}・画像 {size[0]}x{size[1]}")
        for x in ng:
            print("  ", x)
    (KP / "outputs" / "excel-check.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
