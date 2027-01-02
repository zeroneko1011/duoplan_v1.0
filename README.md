# DuoPlan ❄️

ふたりの日常（「次のデートいつ？」「やりたいこと何だっけ？」「今日なに食べる？」）を1画面で楽しく管理できる、ふたり専用のパステル PWA（Progressive Web App）です。

## 主な機能
- **記念日＆イベントカウントダウン**: 残日数・日付・ひとことメモをその場で編集・リアルタイム同期
- **ふたりのリスト**: カテゴリ（ごはん / おでかけ / 映画・動画 / 欲しいもの）付きで追加・完了チェック・削除
- **即決ルーレット**: 未完了リストからカテゴリ絞り込み付きでランダム決定
- **2人専用アクセス制限**: Firebase Authentication（Googleログイン）＋ 許可された2つの UID 制限（フロント＆Firestoreセキュリティルール）
- **PWA 対応**: iPhone / Android のホーム画面に追加してフルスクリーン（スタンドアロン）で起動可能
- **Face ID / Touch ID 簡易ロック**: WebAuthn による端末内ロック解除（ヘッダーの鍵アイコンから ON/OFF 可能。未対応ブラウザでは自動スキップ）

## 技術スタック
- Vite + React + TypeScript
- Tailwind CSS v4 + Lucide React
- `vite-plugin-pwa`
- Firebase Authentication / Cloud Firestore
- Vercel（ホスティング）

---

## ローカル開発の始め方

1. 依存パッケージをインストールします。
   ```bash
   npm install
   ```
2. `.env.example` をコピーして `.env.local` を作成し、Firebase の設定値と許可する2人の UID を記入します。
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   VITE_ALLOWED_UIDS=YOUR_UID_1,PARTNER_UID_2
   ```
3. 開発サーバーを起動します。
   ```bash
   npm run dev
   ```

---

## Firebase 設定の要点
1. **Authentication**: 「Sign-in method」で **Google** を有効化します。
2. **Cloud Firestore**: データベースを作成（東京リージョン `asia-northeast1` 推奨）し、`firestore.rules` の2つの UID を実際の値に書き換えて「ルール」タブへ貼り付け・公開します。
3. **UID の確認方法**: 一度アプリに Google ログインすると、許可外画面に **「あなたの UID（初回設定用）」とコピーボタン** が表示されます。

---

## Vercel デプロイ手順

### 1. リポジトリを Vercel にインポート
1. [Vercel](https://vercel.com/) にログインし、**Add New... → Project** をクリックします。
2. GitHub の本リポジトリを選択して **Import** をクリックします。
3. ビルド設定は以下の自動検出のまま確認します：
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

### 2. 環境変数（Environment Variables）を設定
デプロイ画面の **Environment Variables** を開き、`.env.local` と同じ7項目を追加します（`Key` と `Value` にクォートや末尾カンマは付けないでください）：

| Key | Value の例 |
| :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Firebase Web アプリの `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `your-project-id` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `your-project.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `123456789012` |
| `VITE_FIREBASE_APP_ID` | `1:123456789012:web:xxxxxx` |
| `VITE_ALLOWED_UIDS` | `UID_1,UID_2`（2人のUIDをカンマ区切り） |
| `GEMINI_API_KEY` | Google AI Studio で取得した Gemini API キー（サーバー側専用・任意） |

入力後、**Deploy** をクリックして完了するまで待ちます。デプロイ完了後に発行された URL（例: `https://duoplan-xxxx.vercel.app`）を控えます。

> **ヒント:** 後から2人目の UID を追加した場合は、Vercel の **Settings → Environment Variables** で `VITE_ALLOWED_UIDS` を更新し、**Deployments** タブから最新のデプロイを **Redeploy** してください（同時に Firebase コンソールの Firestore ルールにも2人目の UID を追加して公開します）。

### 3. Firebase 側で「承認済みドメイン」を追加（必須）
本番の Vercel URL で Google ログインを許可するため、Firebase コンソールで以下を設定します：

1. [Firebase コンソール](https://console.firebase.google.com/) → **Authentication** → **Settings** タブ → **承認済みドメイン** を開きます。
2. **「ドメインを追加」** をクリックし、Vercel のドメイン（例: `duoplan-xxxx.vercel.app`、`https://` は不要）を追加して保存します。
   - 独自ドメインを使う場合はそのドメインも追加してください。

---

## スマホのホーム画面に追加する（PWA）
- **iPhone (Safari)**: デプロイした URL を Safari で開き、画面下部の **共有ボタン（↑）→「ホーム画面に追加」** をタップします。
- **Android (Chrome)**: 右上メニュー（︙）→ **「アプリをインストール」** または **「ホーム画面に追加」** をタップします。

ホーム画面の **DuoPlan** アイコンから起動すると、アドレスバーなしのフルスクリーンでアプリのように使えます。また、ヘッダーの鍵アイコンから **Face ID / Touch ID ロック** を端末ごとに ON/OFF できます。
