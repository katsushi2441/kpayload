#!/usr/bin/python3
"""Kurage 悪用された脆弱性トラッカー（exbridge.jp/vuln/）の材料を集める。2026-12-21 作成。

何のためか（利用者「/vuln/ で脆弱性のページを作って」2026-12-21）:
「chrome 脆弱性」「fortigate 脆弱性」「CVE-2025-55182」のように、製品名や CVE 番号で調べる人に、
実際の攻撃で使われたと確認された脆弱性を1件1ページ・製品ごと・ベンダーごとに日本語で出す。守る側の情報だけ
（悪用の手順・攻撃コード・PoC へのリンクは載せない）。

データ:
  1. CISA Known Exploited Vulnerabilities（KEV）カタログ。CC0 1.0（公有と同じ扱いで加工・再配布してよい。
     https://www.cisa.gov/sites/default/files/licenses/kev/license.txt）。CISA のロゴは使わない。
  2. NVD（米国 NIST）の CVSS。米国政府の著作物で著作権なし。API の hasKev で KEV にある CVE を一度に取る（2,000件まで1回）。
     NVD の参照リンク（references）は攻撃コードの置き場を含むので使わない。リンクは KEV の notes にあるベンダーの公表だけ。
  3. 日本語: 説明（shortDescription）と求められる対処（requiredAction）を gemma4（0.3直・think:false）で訳す。
     訳は中身が変わらない限り作り直さない（data/vuln/ja-cache.json）。訳せていないものは英語だけを出す。

出力: data/vuln/items.json
  /usr/bin/python3 scripts/vuln-fetch.py [--ja-limit N]   （N: 1回で訳す説明の数。既定 2000）
"""
import datetime as dt, hashlib, json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'vuln')
OUT = os.path.join(D, 'items.json')
JA = os.path.join(D, 'ja-cache.json')
KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'
NVD_URL = 'https://services.nvd.nist.gov/rest/json/cves/2.0?hasKev&resultsPerPage=2000&startIndex={}'
OLLAMA = 'http://192.168.0.3:11434/api/generate'
MODEL = 'gemma4:12b-it-qat'
JST = dt.timezone(dt.timedelta(hours=9))
UA = {'User-Agent': 'exbridge-vuln-tracker/1.0'}

# notes のリンクのうち、載せないもの（攻撃コード・検証コードの置き場になりうる所）
NG_HOST = re.compile(r'(?i)exploit-db|packetstorm|github\.com/(?!.*(/security/advisories/|/advisories/|/releases/|/commit/))|gist\.github|pastebin|rapid7\.com/db/modules|metasploit')


def get(url, timeout=120):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.load(r)


def gemma(prompt, n=500):
    body = json.dumps({'model': MODEL, 'prompt': prompt, 'stream': False, 'think': False,
                       'options': {'temperature': 0.1, 'num_predict': n}}).encode()
    req = urllib.request.Request(OLLAMA, body, {'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.load(r).get('response', '').strip()


def ja(cache, key, src, kind):
    hsh = hashlib.sha1(src.encode()).hexdigest()[:12]
    if cache.get(key, {}).get('h') == hsh:
        return cache[key]['ja'], False
    if kind == 'desc':
        p = ('次は米国 CISA の「悪用が確認された脆弱性」カタログの説明文です。日本の会社のIT担当者向けに、自然な日本語に訳してください。\n'
             '決まり: 意味を足さない・削らない。製品名・型番・バージョン・CVE番号は英語のまま。攻撃の手順は書き足さない。訳文だけを出す（前置き・引用符なし）。\n\n' + src)
    else:
        p = ('次は米国 CISA が求める対処の文です。日本語に訳してください。BOD 22-01 などの指示の名前は英語のまま残す。訳文だけを出す。\n\n' + src)
    try:
        t = gemma(p).strip().strip('「」"')
    except Exception as e:
        print('gemma失敗', key, e, file=sys.stderr)
        return cache.get(key, {}).get('ja', ''), False
    if not t or len(t) > len(src) * 3:
        return '', False
    cache[key] = {'h': hsh, 'ja': t}
    return t, True


def cvss(cve):
    m = cve.get('metrics') or {}
    for k in ('cvssMetricV40', 'cvssMetricV31', 'cvssMetricV30', 'cvssMetricV2'):
        rows = m.get(k) or []
        rows = sorted(rows, key=lambda r: r.get('type') != 'Primary')
        for r in rows:
            c = r.get('cvssData') or {}
            sev = c.get('baseSeverity') or r.get('baseSeverity') or ''
            if c.get('baseScore') is not None:
                return {'ver': c.get('version', ''), 'score': c['baseScore'], 'sev': sev, 'vector': c.get('vectorString', ''),
                        'src': 'NVD' if r.get('source') == 'nvd@nist.gov' else 'CNA'}
    return None


def main():
    limit = int(sys.argv[sys.argv.index('--ja-limit') + 1]) if '--ja-limit' in sys.argv else 2000
    os.makedirs(D, exist_ok=True)
    kev = get(KEV_URL)
    nvd = {}
    start = 0
    while True:
        try:
            d = get(NVD_URL.format(start), timeout=180)
        except Exception as e:
            print('NVD失敗（CVSS なしで続ける）', e, file=sys.stderr)
            break
        for v in d.get('vulnerabilities', []):
            nvd[v['cve']['id']] = v['cve']
        start += d.get('resultsPerPage', 0)
        if not d.get('resultsPerPage') or start >= d.get('totalResults', 0):
            break
        time.sleep(7)   # 鍵なしは30秒に5回まで
    old = {}
    if os.path.exists(OUT):
        old = {x['cve']: x for x in json.load(open(OUT, encoding='utf-8')).get('items', [])}
    cache = json.load(open(JA, encoding='utf-8')) if os.path.exists(JA) else {}
    items, n_ja = [], 0
    for v in kev['vulnerabilities']:
        cid = v['cveID']
        c = nvd.get(cid) or {}
        links = []
        for u in re.findall(r'https?://[^\s;]+', v.get('notes') or ''):
            u = u.rstrip('.,)')
            if 'nvd.nist.gov' in u or 'cisa.gov' in u or NG_HOST.search(u):
                continue
            if u not in links:
                links.append(u)
        desc = v.get('shortDescription') or ''
        act = v.get('requiredAction') or ''
        dj = cache.get('d-' + cid, {}).get('ja', '') if cache.get('d-' + cid, {}).get('h') == hashlib.sha1(desc.encode()).hexdigest()[:12] else ''
        if not dj and desc and n_ja < limit:
            dj, made = ja(cache, 'd-' + cid, desc, 'desc')
            n_ja += made
            if made and n_ja % 20 == 0:
                json.dump(cache, open(JA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        aj = ''
        if act:
            ak = 'a-' + hashlib.sha1(act.encode()).hexdigest()[:12]
            aj, _ = ja(cache, ak, act, 'act')
        items.append({
            'cve': cid, 'vendor': v.get('vendorProject', ''), 'product': v.get('product', ''), 'name': v.get('vulnerabilityName', ''),
            'added': v.get('dateAdded', ''), 'due': v.get('dueDate', ''), 'ransom': v.get('knownRansomwareCampaignUse', '') == 'Known',
            'desc': desc, 'desc_ja': dj, 'action': act, 'action_ja': aj, 'links': links, 'cwes': v.get('cwes') or [],
            'cvss': cvss(c) if c else (old.get(cid) or {}).get('cvss'), 'published': (c.get('published') or '')[:10] or (old.get(cid) or {}).get('published', ''),
        })
    json.dump(cache, open(JA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    out = {'catalog_version': kev.get('catalogVersion', ''), 'kev_released': (kev.get('dateReleased') or '')[:10],
           'fetched': dt.datetime.now(JST).strftime('%Y-%m-%d'), 'nvd_count': len(nvd), 'items': items}
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"vuln: KEV {out['catalog_version']} {len(items)}件・NVD {len(nvd)}件・訳した説明 {n_ja}・訳あり {sum(1 for x in items if x['desc_ja'])} → {OUT}")


if __name__ == '__main__':
    main()
