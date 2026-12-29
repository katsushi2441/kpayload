#!/usr/bin/env python3
"""AI が読む窓口（/vibeblog/mcp）の確認。

  /usr/bin/python3 scripts/check_vibeblog_mcp.py                      → dist/vibeblog を PHP の内蔵サーバーで立てて叩く
  /usr/bin/python3 scripts/check_vibeblog_mcp.py https://exbridge.jp/vibeblog/mcp   → 公開側を叩く

通信（initialize・tools/list・通知・まとめ・GET）と、3つの道具（探す・読む・手順）を見る。1つでも合わなければ終了コード1。
"""
import json, os, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error

KP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(KP, "dist", "vibeblog")
STEP_SLUG = "2026-12-22-affiliate-jidouka-ai-mcp-kappstore-toritsugi"
ok = ng = 0


def check(name, cond, note=""):
    global ok, ng
    if cond: ok += 1
    else: ng += 1
    print(("ok  " if cond else "NG  ") + name + (f"  … {note}" if note and not cond else ""))


def http(url, body=None, method=None, headers=None):
    req = urllib.request.Request(url, data=(json.dumps(body).encode() if body is not None else None), method=method,
                                 headers={"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "User-Agent": "check-vibeblog-mcp", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")


def call(url, name, args):
    st, _, tx = http(url, {"jsonrpc": "2.0", "id": 9, "method": "tools/call", "params": {"name": name, "arguments": args}})
    d = json.loads(tx)["result"]
    t = d["content"][0]["text"]
    try: return d["isError"], json.loads(t)
    except ValueError: return d["isError"], t


def run(url, local):
    st, hd, tx = http(url, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26"}})
    d = json.loads(tx) if st == 200 else {}
    check("initialize が 200 で名前が vibeblog", st == 200 and d.get("result", {}).get("serverInfo", {}).get("name") == "vibeblog", f"{st} {tx[:120]}")
    check("POST の応答は検索に出さない（X-Robots-Tag）", "noindex" in (hd.get("X-Robots-Tag") or hd.get("x-robots-tag") or ""))
    st, _, tx = http(url, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    names = [t["name"] for t in json.loads(tx)["result"]["tools"]]
    check("道具は blog_search・blog_read・blog_steps の3つ", names == ["blog_search", "blog_read", "blog_steps"], str(names))
    st, _, tx = http(url, {"jsonrpc": "2.0", "method": "notifications/initialized"})
    check("通知には 202 で本文なし", st == 202 and tx == "", f"{st} {tx[:60]}")
    st, _, tx = http(url, [{"jsonrpc": "2.0", "id": 1, "method": "ping"}, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}])
    check("まとめて送ると配列で返る", st == 200 and isinstance(json.loads(tx), list) and len(json.loads(tx)) == 2)
    st, _, tx = http(url, {"jsonrpc": "2.0", "id": 3, "method": "nai/method"})
    check("知らないメソッドは -32601", json.loads(tx).get("error", {}).get("code") == -32601)
    req = urllib.request.Request(url, data=b"{kowareta", method="POST", headers={"Content-Type": "application/json"})
    try: urllib.request.urlopen(req, timeout=30); st = 200
    except urllib.error.HTTPError as e: st = e.code
    check("こわれた JSON は 400", st == 400, str(st))
    st, _, _ = http(url, None, "GET", {"Accept": "text/event-stream"})
    check("SSE の待ち受け（GET）は 405", st == 405, str(st))
    st, hd, tx = http(url, None, "GET", {"Accept": "text/html"})
    check("ブラウザの GET は案内のページ", st == 200 and "このブログを AI に読ませる" in tx and "claude mcp add --transport http vibeblog" in tx, f"{st}")
    check("案内のページは検索に出す（noindex なし）", "noindex" not in tx.lower() and "noindex" not in (hd.get("X-Robots-Tag") or ""))

    err, r = call(url, "blog_search", {})
    check("言葉なしは新しい順で10件", not err and r["returned"] == 10 and r["total"] > 100 and r["posts"][0]["date"] >= r["posts"][9]["date"], str(r)[:200])
    total = r["total"]
    err, r = call(url, "blog_search", {"q": "アフィリエイト MCP", "limit": 5})
    check("「アフィリエイト MCP」で今日の記事が先頭", not err and r["posts"] and r["posts"][0]["slug"] == STEP_SLUG, str(r)[:300])
    err, r = call(url, "blog_search", {"q": "zzzこんな言葉は無いqqq"})
    check("当たらない言葉は0件", not err and r["total"] == 0)
    err, r = call(url, "blog_search", {"with_steps": True, "until": STEP_SLUG[:10], "limit": 50})
    check("手順つきだけにしぼれて、今日の記事が入る", not err and 0 < r["total"] < total and all(p["has_steps"] for p in r["posts"]) and STEP_SLUG in [p["slug"] for p in r["posts"]], str(r)[:200])
    err, r = call(url, "blog_search", {"since": "2026-12-22", "until": "2026-12-22", "limit": 50})
    check("日付でしぼれる", not err and r["total"] >= 1 and all(p["date"] == "2026-12-22" for p in r["posts"]))
    err, r = call(url, "blog_search", {"since": "12/22"})
    check("日付の形が違えばエラー", err)
    err, r = call(url, "blog_search", {"tag": "アフィリエイト"})
    check("タグでしぼれる", not err and STEP_SLUG in [p["slug"] for p in r["posts"]], str(r)[:200])
    err, a = call(url, "blog_search", {"limit": 3}); err2, b = call(url, "blog_search", {"limit": 3, "offset": 3})
    check("offset で続きが読める", not err and not err2 and not set(p["slug"] for p in a["posts"]) & set(p["slug"] for p in b["posts"]))

    err, r = call(url, "blog_read", {"slug": STEP_SLUG})
    check("本文が Markdown で読める", not err and "## 取次の仕組みは、リンク1本から" in r["markdown"] and r["has_steps"] and r["url"].endswith(STEP_SLUG + ".html"), str(r)[:200])
    check("本文に印（ai-steps のコメント）と front matter が残らない", not err and "ai-steps" not in r["markdown"] and not r["markdown"].startswith("---"))
    check("画像は公開の URL", not err and "](https://exbridge.jp/vibeblog/assets/2026-12-22-kappstore-affiliate-mcp/mcp-page.png)" in r["markdown"])
    err, r1 = call(url, "blog_read", {"slug": f"https://exbridge.jp/vibeblog/{STEP_SLUG}.html#ref=x", "max_chars": 800})
    check("URL でも読めて、長い記事は分かれる", not err and r1["returned_chars"] == 800 and r1.get("next_offset") == 800, str(r1)[:200])
    err, r2 = call(url, "blog_read", {"slug": STEP_SLUG, "max_chars": 800, "offset": 800})
    check("続きがつながる", not err and r["markdown"][:1600] == r1["markdown"] + r2["markdown"])
    err, r = call(url, "blog_read", {"slug": "../mcp"})
    check("変な slug はエラー", err)
    err, r = call(url, "blog_read", {"slug": "2020-01-01-nai-kiji"})
    check("無い記事はエラー", err)

    err, r = call(url, "blog_steps", {"slug": STEP_SLUG})
    check("印の付いた手順だけが返る", not err and r["steps"] and "claude mcp add --transport http kappstore" in r["steps"] and "確かめ方" in r["steps"] and "取次の仕組みは" not in r["steps"], str(r)[:300])
    err, r = call(url, "blog_steps", {"slug": "2026-12-21-sumaho-app-web-browser-native-chigai"})
    check("印の無い記事は手順なし（エラーにしない）", not err and r["steps"] is None and "印がありません" in r["note"], str(r)[:200])
    err, r = call(url, "nai_dougu", {})
    check("無い道具はエラー", err)

    base = url.rsplit("/", 1)[0]
    st, _, tx = http(base + "/mcp-data/index.json", None, "GET")
    if local:
        print("--  mcp-data を外から開けないこと（.htaccess）は内蔵サーバーでは見られない。公開側で確かめる")
    else:
        check("mcp-data は外から開けない", st in (403, 404), str(st))
        st, _, tx = http(base + f"/mcp-data/{STEP_SLUG}.json", None, "GET")
        check("記事ごとのデータも外から開けない", st in (403, 404), str(st))
        st, _, tx = http(base + f"/{STEP_SLUG}.html", None, "GET", {"Accept": "text/html"})
        check("記事の下に AI に読ませる箱が出ている", st == 200 and "この記事を、お使いの AI に読ませる" in tx and "AI 向けの手順があります" in tx)
        st, _, tx = http(base + "/sitemap.xml", None, "GET")
        check("サイトマップに /vibeblog/mcp", "<loc>https://exbridge.jp/vibeblog/mcp</loc>" in tx)


def main():
    if len(sys.argv) > 1:
        run(sys.argv[1].rstrip("/"), False)
    else:
        port = next(p for p in list(range(18300, 18500)) if socket.socket().connect_ex(("127.0.0.1", p)) != 0)
        router = tempfile.NamedTemporaryFile("w", suffix=".php", delete=False)
        router.write("<?php $p = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH); if ($p === '/vibeblog/mcp') { chdir(%r); require %r; return true; } return false;" % (DIST, os.path.join(DIST, "mcp.php")))
        router.close()
        root = tempfile.mkdtemp()
        os.symlink(DIST, os.path.join(root, "vibeblog"))
        srv = subprocess.Popen(["php", "-S", f"127.0.0.1:{port}", "-t", root, router.name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.0)
            run(f"http://127.0.0.1:{port}/vibeblog/mcp", True)
        finally:
            srv.terminate(); os.unlink(router.name)
    print(f"\n{ok} 件 ok / {ng} 件 NG")
    sys.exit(1 if ng else 0)


main()
