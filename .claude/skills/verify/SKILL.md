---
name: verify
description: このリポジトリ（ジェノグラム作成ツール）の変更をブラウザで実際に動かして確認する手順
---

# 動作確認の手順

ブラウザで動く Vite + React の SPA。UI 変更はヘッドレス Chrome を CDP で操作して確認する。

## 起動

```bash
npx vite --port 5199 --strictPort   # バックグラウンドで起動（サンドボックスは listen 不可なので解除が必要）
```

- **URL は `http://localhost:5199/genogram-generator/`**。vite.config.ts の `base` により `/` は 302 になる。
- Vite は `::1`（IPv6）にしかバインドしないことがある。`127.0.0.1` 直指定だと ERR_CONNECTION_REFUSED になるので必ず `localhost` を使う。
- 5173 は使用者自身の devサーバーが使っていることがある。検証は別ポートで。

## ヘッドレス Chrome + CDP

playwright/puppeteer は未導入・ネットワーク遮断でインストール不可。システムの Chrome を使う:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --remote-debugging-port=9222 --user-data-dir=<scratchpad>/chrome-profile \
  --no-first-run --no-default-browser-check about:blank
```

Node 20 にはグローバル WebSocket も ws パッケージもないため、CDP は自作の最小 WebSocket クライアントで接続する（net + crypto で Upgrade→フレーム送受信、クライアント→サーバーはマスク必須。過去の実装例: セッション scratchpad の cdp.mjs）。`/json/list` の `webSocketDebuggerUrl` に接続し、`Page.navigate` → `Runtime.evaluate` でボタン click → `Page.captureScreenshot`。

## 落とし穴

- **`window.confirm`/`alert` が多用されている**（新規・テンプレ適用・完全消去・起動時の復元確認）。ネイティブダイアログが開くと `Runtime.evaluate` が永久にブロックするので、必ず `Page.enable` + `Page.javascriptDialogOpening` イベントで `Page.handleJavaScriptDialog` を返すこと。ダイアログを放置すると以後の CDP 接続ごと固まり、Chrome の再起動が必要になる。
- 起動時に localStorage の自動保存があると復元 confirm が出る。素の状態で試すなら拒否する。
- スクリプトには必ずグローバルタイムアウト（`setTimeout(process.exit)`) を入れる。
- 主要 UI のセレクタ: ツールバー `.toolbar`、タイトル `.title-input`、モード切替 `.mode-switch button`（ジェノグラム/エコマップ/社会関係図）、テンプレダイアログ `.modal` / `.template-row` / `.template-name`。

## テスト（CI 相当・verify とは別）

`npx vitest run` / `npx tsc --noEmit`
