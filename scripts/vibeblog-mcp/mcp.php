<?php
/**
 * バイブコーディング的仕事ブログ（/vibeblog/）を AI が読むための MCP の入口。https://exbridge.jp/vibeblog/mcp で配信
 * （exbridge.jp の .htaccess で vibeblog/mcp → vibeblog/mcp.php）。
 *
 *   POST  MCP（Streamable HTTP・JSON-RPC 2.0）。読むだけ・鍵なし。道具は blog_search・blog_read・blog_steps
 *   GET   ブラウザ向けの案内（build-vibeblog.ts が作った mcp-guide.html をそのまま出す）
 *
 * 記事の一覧は mcp-data/index.json、本文は mcp-data/<slug>.json（どちらも build-vibeblog.ts が書き出す）。
 * このファイルと blog_mcp_core.php の元は kpayload/scripts/vibeblog-mcp/。build のたびに dist/vibeblog/ へ写される。
 */
date_default_timezone_set('Asia/Tokyo');
require_once __DIR__ . '/blog_mcp_core.php';

$src = array(
    'name'  => 'vibeblog',
    'title' => 'バイブコーディング的仕事ブログ（株式会社エクスブリッジ）',
    'about' => '名古屋のAIシステム開発会社 株式会社エクスブリッジが、AIエージェントとオープンソースで業務システムを作り、公開データを調べた記録のブログです。',
    'list'  => function () {
        static $rows = null;
        if ($rows !== null) { return $rows; }
        $rows = array();
        $si = json_decode((string)@file_get_contents(__DIR__ . '/mcp-data/index.json'), true);
        foreach ((array)$si as $x) {
            if (!is_array($x) || empty($x['s']) || empty($x['t'])) { continue; }
            $rows[] = array(
                'slug' => (string)$x['s'], 'title' => (string)$x['t'],
                'description' => isset($x['d']) ? (string)$x['d'] : '',
                'date' => isset($x['dt']) ? (string)$x['dt'] : '',
                'url' => 'https://exbridge.jp/vibeblog/' . $x['s'] . '.html',
                'keyword' => isset($x['k']) ? (string)$x['k'] : '',
                'tags' => isset($x['g']) ? array_values((array)$x['g']) : array(),
                'headings' => isset($x['h']) ? (array)$x['h'] : array(),
                'has_steps' => !empty($x['a']),
            );
        }
        return $rows;
    },
    'read'  => function ($slug) {
        $d = json_decode((string)@file_get_contents(__DIR__ . '/mcp-data/' . $slug . '.json'), true);
        if (!is_array($d) || !isset($d['md'])) { return null; }
        return array('markdown' => (string)$d['md'], 'steps' => isset($d['steps']) ? (string)$d['steps'] : '');
    },
);

if (bmcp_serve($src)) { exit; }

header('Content-Type: text/html; charset=utf-8');
$f = __DIR__ . '/mcp-guide.html';
if (is_file($f)) { readfile($f); exit; }
http_response_code(503);
echo '<!doctype html><meta charset="utf-8"><title>準備中</title><p>案内のページを準備しています。</p>';
