# nodepod-express-demo

![NodePod](https://img.shields.io/badge/NodePod-1.8.2-3b82f6)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=node.js&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

ブラウザのタブの中だけで **Express サーバーを起動**し、そこから **CORS 対応の外部 API** を叩くデモです。
バックエンド・サーバーは一切立てず、[`@scelar/nodepod`](https://github.com/ScelarOrg/Nodepod)（WebAssembly ベースのブラウザ内 Node.js ランタイム）がすべてをブラウザ内で動かしています。

> 「クライアントサイドで Node.js を動かせるのか？」を実際に手を動かして確かめるための最小デモです。

## できること

- ブラウザ内で **本物の Node.js（v22 系）+ Express** が起動する
- `npm install express` を **ブラウザ内で実行**（依存 70 パッケージを取得・展開）
- Express から **CORS 対応の外部 API（catfact.ninja / GitHub）を呼んで実データを取得**
- CORS 非対応ドメイン（example.com）は **ブロックされる様子も体験**できる
- 起動ログ・iframe プレビュー・API レスポンスを 1 画面で確認

## 成果物

スクリーンショットは [`npm run screenshot`](#スクリーンショットの自動生成) で再生成できます。

### 起動完了
ブラウザ内で Express が listen し、iframe にプレビューが表示される。

![起動完了](docs/screenshot-ready.png)

### `/api/catfact` — CORS 対応の外部 API 呼び出しが ✅ 成功（HTTP 200）
ブラウザ内 Express が catfact.ninja を叩いて実データを取得。

![外部API成功](docs/screenshot-catfact.png)

### `/api/blocked` — allowlist 外ドメインが ❌ ブロック（HTTP 502）
example.com は許可外＝CORS 非対応のため「Failed to fetch」で弾かれる。

![ブロック](docs/screenshot-blocked.png)

## 動作要件

| 項目 | 要件 |
|------|------|
| Node.js | v20 以上（ホストアプリのビルド用） |
| ブラウザ | Chrome / Chromium 系推奨（Service Worker + Web Worker を使用） |
| ネットワーク | **初回起動時のみ必須**（NodePod ランタイムと npm パッケージを取得するため） |

## クイックスタート

```bash
npm install      # 初回のみ（ホストアプリの依存）
npm run dev      # → http://localhost:5173 を開く
```

ブラウザで開いたら **「▶ NodePod を起動して Express を立てる」** をクリックするだけ。
起動ログ → iframe プレビュー → API ボタン、の順に試せます。

## アーキテクチャ

「サーバー」が 2 つある点に注意してください。詳しい図解は [docs/architecture.md](docs/architecture.md) を参照。

```
あなたの PC
 └─ ① Vite 開発サーバー (localhost:5173)   ← 本物のサーバー（静的ファイルを配るだけ）
        │ index.html / main.ts / __sw__.js を配信
        ▼
   ブラウザのタブ
     ┌──────────────────────────────────────────┐
     │  ホストページ (main.ts)                     │
     │     │ boot / spawn          ▲ iframe表示    │
     │     ▼                       │              │
     │  ┌─ NodePod（WASM の Node.js 環境）──────┐  │
     │  │   server.js → Express → Node.js      │  │
     │  │   ② Express (port 3000) = 仮想サーバー │  │  ← 「サーバー不要」の主役
     │  └──────────────────────────────────────┘  │
     │     ▲                                       │
     │     │ Service Worker (/__sw__.js) が中継     │
     └─────┼───────────────────────────────────────┘
           ▼  CORS 対応ドメインのみ通過
   外部 API（catfact.ninja ✅ / api.github.com ✅ / example.com ❌）
```

- **① localhost:5173** … 静的ファイルを配るだけの開発サーバー。本番は静的ホスティング（Netlify 等）で代替可
- **② Express (port 3000)** … ブラウザ内（WASM）で動く仮想サーバー。Node.js の実処理はここで完結

## 動作シーケンス

```mermaid
sequenceDiagram
    participant U as ユーザー
    participant H as ホストページ
    participant SW as Service Worker
    participant NP as NodePod
    participant EX as Express (3000)
    participant API as 外部API

    U->>H: 「起動」クリック
    H->>NP: Nodepod.boot()
    H->>NP: spawn('npm', ['install','express'])
    H->>NP: spawn('node', ['server.js'])
    NP->>EX: Express が listen(3000)
    EX-->>H: onServerReady(port, url) → iframe 表示
    U->>H: 「/api/catfact」クリック
    H->>SW: fetch(previewUrl + '/api/catfact')
    SW->>EX: 仮想サーバーへ中継
    EX->>API: https.get（CORS 対応のみ通過）
    API-->>EX: JSON
    EX-->>SW: レスポンス
    SW-->>H: JSON
    H-->>U: 結果を表示
```

## ディレクトリ構成

```
nodepod-express-demo/
├─ index.html          # ホストアプリ（操作 UI・ログ・iframe）
├─ vite.config.ts      # nodepod() プラグインで /__sw__.js を配信
├─ src/
│  ├─ main.ts          # NodePod を boot → npm install → node server.js
│  └─ vm-project.ts    # ブラウザ内 FS にマウントする Express プロジェクト
├─ scripts/
│  └─ screenshot.mjs   # Playwright でデモを自動操作しスクショ生成
├─ docs/
│  ├─ architecture.md  # 構成図・シーケンス図まとめ
│  └─ screenshot-*.png # 自動生成したスクリーンショット
├─ package.json
├─ tsconfig.json
└─ README.md
```

`src/vm-project.ts` の文字列が「ブラウザ内の仮想ファイルシステム」に展開されます。
ローカルの本物のディスクには書かれません。

## スクリーンショットの自動生成

[Playwright](https://playwright.dev/) でデモを自動操作し、`docs/` にスクショを保存します。

```bash
npm run dev          # 別ターミナルで dev サーバーを起動しておく
npm run screenshot   # ヘッドレス Chromium が起動 → 自動キャプチャ
```

ヘッドレスは新規プロファイル（IndexedDB キャッシュが空）のため、初回は npm install に
最大 2 分ほどかかります。スクリプト側で待機を長めに取ってあります。

## ハマったポイント / 制約

- **`install` / `request` は使わなかった**
  README には `nodepod.install()` / `nodepod.request()` の記載があるが、型定義（v1.8.2）には存在しない。
  確実に動く `spawn('npm', ['install','express'])` と `fetch(previewUrl + path)` で実装している。
- **外部通信はブラウザの制約に従う**
  任意ホストへの生 TCP 接続（外部 DB 直結など）は不可。外部連携は「CORS 対応 HTTP API」または「自前の CORS プロキシ経由」になる。
  許可ドメインは `allowedFetchDomains` で制御（`null` で全許可、npm/github/esm.sh は既定許可）。
- **`enableSharedArrayBuffer: false` で動かしている**
  COOP/COEP ヘッダー不要で動かすため。`execSync` や一部 WASI モジュールを使う場合は
  `vite.config.ts` の Cross-Origin Isolation ヘッダーを有効化すること。
- **npm install の速度はキャッシュ次第**
  初回はネット取得で数分かかるが、2 回目以降は IndexedDB スナップショットキャッシュから復元され 1 秒未満になる。
  公称「最大 10 倍速い」のカラクリの一面。

## ライセンス注意

このデモ自体は MIT 相当ですが、依存している **NodePod は `MIT WITH Commons-Clause`** です。
自分のアプリに組み込んで使うのは無料ですが、**NodePod そのものを再販することは禁止**されています。

## 参考リンク

- [NodePod (ScelarOrg/Nodepod)](https://github.com/ScelarOrg/Nodepod)
- [WebContainers (StackBlitz)](https://webcontainers.io/)
