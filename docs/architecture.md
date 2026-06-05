# アーキテクチャ詳細

このドキュメントは、nodepod-express-demo の構成を図でまとめたものです。
README の概要を補完する、ASCII 図 / Mermaid 記法の集約版です。

---

## 1. レイヤー構造（全体像）

各技術がどの層にいるかを示します。**「環境」と「部品」は別の層**である点がポイント。

```
╔══════════════════════════════════════════════════════════════════╗
║                    あなたの PC / ブラウザ (Chrome)                  ║
║                                                                    ║
║  ┌──────────────────────────────────────────────────────────┐    ║
║  │  ブラウザのタブ (localhost:5173)                           │    ║
║  │                                                            │    ║
║  │  ┌────────────────────┐    ┌──────────────────────────┐  │    ║
║  │  │ ホストページ        │    │  NodePod (ブラウザ内 Node) │  │    ║
║  │  │ index.html/main.ts │    │  ┌────────────────────┐  │  │    ║
║  │  │                    │    │  │ server.js (あなた)  │  │  │    ║
║  │  │ [起動ボタン]───────┼───▶│  ├────────────────────┤  │  │    ║
║  │  │ [APIボタン]        │    │  │ Express (npm部品)   │  │  │    ║
║  │  │                    │    │  ├────────────────────┤  │  │    ║
║  │  │ [iframe表示]◀──────┼────│  │ Node.js ランタイム  │  │  │    ║
║  │  └────────┬───────────┘    │  ├────────────────────┤  │  │    ║
║  │           │                │  │ WebAssembly (WASM)  │  │  │    ║
║  │           │                │  └────────────────────┘  │  │    ║
║  │           │ fetch          └────────────▲─────────────┘  │    ║
║  │           ▼                             │ 中継            │    ║
║  │      ┌─────────────────────────────────┴───────────┐    │    ║
║  │      │ Service Worker (/__sw__.js)                  │    │    ║
║  │      └──────────────────────┬───────────────────────┘    │    ║
║  └─────────────────────────────┼────────────────────────────┘    ║
╚════════════════════════════════┼═════════════════════════════════╝
                                  │ CORS 対応ドメインのみ通す
                                  ▼
                   ┌──────────────────────────────┐
                   │  外部の本物のサーバー（インターネット）  │
                   │  ✅ catfact.ninja  (CORS対応)  │
                   │  ✅ api.github.com (CORS対応)  │
                   │  ❌ example.com    (非対応→ブロック)│
                   └──────────────────────────────┘
```

---

## 2. 「環境」と「部品」の関係

```
  WASM ────────▶ NodePod ────────▶ Express ────────▶ server.js
 (土台技術)      (Node.js環境)      (部品/材料)        (あなたのアプリ)
   無料           ← これが「環境」     差し替え可能       自分で書く
   商用OK         WASMで構築          Hono等でもOK
```

| もの | 役割 | たとえ |
|------|------|--------|
| WASM | 無料の土台技術 | 土地・電気・水道 |
| **NodePod** | **WASM で作った Node.js 環境（土俵）** | キッチン（調理できる場所） |
| Express | その環境で動かした部品の一例 | 調理器具のひとつ |
| server.js | 自分で書いたアプリ | レシピ |

> Express は環境そのものではなく、「環境の中で動かしている部品」です。
> `npm install hono` すれば Hono にも差し替えられます。

---

## 3. サーバーは 2 つある

「サーバー不要」と言っているのは ② の話で、① は静的ファイルを配るだけの足場です。

```
┌─ ① localhost:5173（Vite）──────────────────┐
│   本物のサーバー（PCで動く）                  │
│   役割：ホストページとSWファイルを「配る」だけ  │
│   本番：静的ホスティング(Netlify等)で代替可     │
└────────────────────────────────────────────┘
            │ ページを配信
            ▼
┌─ ブラウザのタブ ───────────────────────────┐
│  ┌─ ② Express (port 3000) ──────────────┐  │
│  │   仮想サーバー（ブラウザの中で動く）     │  │
│  │   localhost:5173/__virtual__/.../3000 │  │
│  │   ← これが「サーバー不要」の主役        │  │
│  └───────────────────────────────────────┘  │
└──────────────────────────────────────────────┘
```

| | ① localhost:5173 | ② Express (port 3000) |
|---|---|---|
| 何 | Vite 開発サーバー | ブラウザ内の仮想サーバー |
| どこで動く | あなたの PC（本物） | ブラウザの中（WASM/NodePod） |
| 役割 | 静的ファイルを配るだけ | 実際の API 処理 |
| 本番で必要? | 静的ホスティングで OK | サーバー不要 |

---

## 4. 起動フロー（時系列・ASCII）

```
 ① [起動ボタン] を押す
        │
        ▼
 ② NodePod 起動 (boot 約20ms) → WASM で Node.js 環境が立ち上がる
        │
        ▼
 ③ npm install express  → ブラウザ内に Express を取得・展開
        │                  (初回 約2分 / 2回目以降 約0.5秒 = キャッシュ)
        ▼
 ④ node server.js       → Express が port 3000 で listen
        │
        ▼
 ⑤ [/api/catfact ボタン]
        │
        ├──▶ fetch → Service Worker が仮想サーバー(Express)へ中継
        │
        ▼
 ⑥ Express が外部API(catfact.ninja)へ https リクエスト
        │
        ├─ CORS対応 → ✅ データ取得成功 → JSONで返す
        └─ CORS非対応(example.com) → ❌ "Failed to fetch" でブロック
```

---

## 5. 動作シーケンス（Mermaid）

```mermaid
sequenceDiagram
    participant U as ユーザー
    participant H as ホストページ (main.ts)
    participant SW as Service Worker
    participant NP as NodePod
    participant EX as Express (3000)
    participant API as 外部API

    Note over U,EX: 起動フェーズ
    U->>H: 「起動」クリック
    H->>NP: Nodepod.boot()
    H->>NP: spawn('npm', ['install','express'])
    H->>NP: spawn('node', ['server.js'])
    NP->>EX: Express が listen(3000)
    EX-->>H: onServerReady(port, url)
    H->>H: iframe.src = url で表示

    Note over U,API: API 呼び出しフェーズ
    U->>H: 「/api/catfact」クリック
    H->>SW: fetch(previewUrl + '/api/catfact')
    SW->>EX: 仮想サーバーへ中継
    EX->>API: https.get（CORS 対応のみ通過）
    alt CORS 対応 (catfact.ninja)
        API-->>EX: 200 + JSON
        EX-->>SW: レスポンス
        SW-->>H: JSON
        H-->>U: ✅ 結果を表示
    else CORS 非対応 (example.com)
        API--xEX: Failed to fetch
        EX-->>SW: 502 + blocked:true
        SW-->>H: エラー JSON
        H-->>U: ❌ ブロック表示
    end
```

---

## 6. ネットワーク制約マップ（Mermaid フローチャート）

```mermaid
flowchart TD
    A[Express から外部へリクエスト] --> B{接続方式は?}
    B -->|生 TCP / 任意ポート| C[❌ 不可<br/>ブラウザが許可しない]
    B -->|HTTP/HTTPS| D{相手は CORS 対応?}
    D -->|はい| E[✅ 成功<br/>そのまま取得できる]
    D -->|いいえ| F{自前 CORS プロキシ経由?}
    F -->|あり| G[🔺 プロキシ経由なら可]
    F -->|なし| H[❌ ブロック/失敗]
```
