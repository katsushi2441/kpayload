#!/usr/bin/python3
"""/vendor-qa/ の根拠に使う条文を e-Gov 法令API（api/1/articles）で取り、材料の写しの形（■第◯条（見出し）＋本文）で出す。
  python3 scripts/fetch_vendor_qa_jobun.py <lawId> <条番号 例 2 / 648_2> ... >> data/vendor-qa/materials/03_jobun_2.md"""
import sys, urllib.request, urllib.parse, xml.etree.ElementTree as ET, json

def txt(e):
    return ''.join(e.itertext()).strip() if e is not None else ''

def article(law, num):
    u = f"https://laws.e-gov.go.jp/api/1/articles;lawId={law};article={urllib.parse.quote(num)}"
    r = ET.fromstring(urllib.request.urlopen(u, timeout=30).read())
    if r.findtext('Result/Code') != '0':
        return f"（取得できず: {law} {num} {r.findtext('Result/Message')}）\n"
    a = r.find('.//LawContents/Article')
    out = [f"■{txt(a.find('ArticleTitle'))}{txt(a.find('ArticleCaption'))}"]
    for p in a.findall('Paragraph'):
        n = txt(p.find('ParagraphNum'))
        out.append(f"{n or ' '}{' ' if n else ''}{txt(p.find('ParagraphSentence'))}")
        for it in p.findall('Item'):
            out.append(f"  {txt(it.find('ItemTitle'))} {txt(it.find('ItemSentence'))}")
            for s in it.findall('Subitem1'):
                out.append(f"    {txt(s.find('Subitem1Title'))} {txt(s.find('Subitem1Sentence'))}")
    return '\n'.join(out) + '\n'

law = sys.argv[1]
for n in sys.argv[2:]:
    print(article(law, n))
