/**
 * ここに書いた文字列が「ブラウザ内 NodePod」へマウントされる
 * 仮想ファイルシステム上のファイル中身になります。
 * （ローカルの本物のディスクには書かれません）
 */

// 仮想 FS 上の /package.json
export const packageJson = JSON.stringify(
  {
    name: 'in-browser-express-app',
    private: true,
    type: 'commonjs',
    dependencies: {
      express: '^4.19.2',
    },
  },
  null,
  2,
);

// 仮想 FS 上の /server.js（ブラウザ内で動く Express サーバー本体）
// ※ ネストしたテンプレートリテラルを避けるため、文字列連結で書いています。
export const serverJs = `
const express = require('express');
const https = require('https');
const fs = require('fs');

const app = express();
const PORT = 3000;

// --- CORS 対応の外部 API を叩くためのヘルパー（https ポリフィル経由）---
function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'nodepod-demo', Accept: 'application/json' } },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, json: JSON.parse(data) });
          } catch (e) {
            resolve({ status: res.statusCode, raw: String(data).slice(0, 500) });
          }
        });
      },
    );
    req.on('error', reject);
    req.setTimeout(8000, () => req.destroy(new Error('timeout (8s)')));
  });
}

// (1) サーバーがブラウザ内で動いている証拠を返す
app.get('/api/hello', (req, res) => {
  res.json({
    message: 'Hello from Express — これはブラウザ内 NodePod で動く Node.js サーバーです',
    node: process.version,
    platform: process.platform,
    time: new Date().toISOString(),
  });
});

// (2) CORS 対応の外部 API（catfact.ninja）を Express から呼ぶ → 成功するはず
app.get('/api/catfact', async (req, res) => {
  try {
    const r = await getJson('https://catfact.ninja/fact');
    res.json({
      source: 'catfact.ninja（CORS 対応の外部 API）',
      upstreamStatus: r.status,
      data: r.json || r.raw,
    });
  } catch (e) {
    res.status(502).json({ error: String((e && e.message) || e) });
  }
});

// (3) もう一つの CORS 対応 API（GitHub）を呼ぶ
app.get('/api/github', async (req, res) => {
  const user = String(req.query.user || 'octocat');
  try {
    const r = await getJson('https://api.github.com/users/' + encodeURIComponent(user));
    const d = r.json || {};
    res.json({
      source: 'api.github.com（CORS 対応）',
      login: d.login,
      name: d.name,
      public_repos: d.public_repos,
      followers: d.followers,
    });
  } catch (e) {
    res.status(502).json({ error: String((e && e.message) || e) });
  }
});

// (4) allowlist に入っていない / CORS 非対応のドメイン → ブロックされる例
app.get('/api/blocked', async (req, res) => {
  try {
    const r = await getJson('https://example.com/');
    res.json({ note: '（想定外）成功した', status: r.status });
  } catch (e) {
    res.status(502).json({
      blocked: true,
      reason: String((e && e.message) || e),
      explanation:
        'example.com は allowedFetchDomains に入っておらず、CORS 非対応のためブラウザのネットワーク制約でブロック/失敗します。',
    });
  }
});

// (5) iframe プレビュー用の HTML を配信
const page = fs.readFileSync('/www/index.html', 'utf8');
app.get('/', (req, res) => res.type('html').send(page));

app.listen(PORT, () => {
  console.log('[express] listening on port ' + PORT + '  (Node ' + process.version + ')');
});
`;

// 仮想 FS 上の /www/index.html（iframe の中に表示されるミニアプリ）
export const vmIndexHtml = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>In-browser Express app</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 16px; background: #0f172a; color: #e2e8f0; }
    h1 { font-size: 16px; margin: 0 0 4px; }
    p.sub { margin: 0 0 16px; color: #94a3b8; font-size: 12px; }
    button { background: #2563eb; color: #fff; border: 0; border-radius: 6px; padding: 8px 12px; margin: 0 6px 8px 0; cursor: pointer; font-size: 13px; }
    button.warn { background: #b45309; }
    pre { background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 12px; font-size: 12px; white-space: pre-wrap; word-break: break-word; min-height: 60px; }
    .tag { display:inline-block; background:#166534; color:#dcfce7; font-size:11px; padding:2px 8px; border-radius:999px; }
  </style>
</head>
<body>
  <span class="tag">この画面ぜんぶ、サーバーなしでブラウザ内 Express が配信しています</span>
  <h1>🐈 In-browser Express demo</h1>
  <p class="sub">下のボタンは Express の各ルートを fetch で叩きます（Service Worker が仮想サーバーへ中継）。</p>
  <div>
    <button onclick="hit('/api/hello')">/api/hello（自己紹介）</button>
    <button onclick="hit('/api/catfact')">/api/catfact（CORS対応API）</button>
    <button onclick="hit('/api/github?user=torvalds')">/api/github（CORS対応API）</button>
    <button class="warn" onclick="hit('/api/blocked')">/api/blocked（ブロック例）</button>
  </div>
  <pre id="out">ここに結果が表示されます…</pre>
  <script>
    async function hit(path) {
      const out = document.getElementById('out');
      out.textContent = 'GET ' + path + ' …';
      try {
        const r = await fetch(path);
        const text = await r.text();
        let body = text;
        try { body = JSON.stringify(JSON.parse(text), null, 2); } catch (_) { /* keep raw */ }
        out.textContent = 'GET ' + path + '  →  HTTP ' + r.status + '\\n\\n' + body;
      } catch (e) {
        out.textContent = 'GET ' + path + '  →  失敗: ' + (e && e.message || e);
      }
    }
  </script>
</body>
</html>`;
