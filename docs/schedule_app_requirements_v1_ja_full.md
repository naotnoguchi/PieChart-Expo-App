# 円グラフスケジュール管理アプリ — 要件定義書 (v1.3)

> **ステータス**: 2025‑08‑06 時点の最新版（Todo 機能・ウィジェット機能を含む）  
> **対象読者**: プロダクト・デザイン・エンジニアリング  
> **スコープ**: MVP モバイル版（iOS / Android, React Native Expo）

---

## 1. 目的・コンセプト

24 時間を **円グラフ** で可視化し、理想的な 1 日の計画（テンプレート）と  
実際の行動ログ（実績）を比較して、時間の使い方を改善する。  
さらに他ユーザのテンプレート公開・共有でインスピレーションを得る。

---

## 2. 想定ペルソナ

| ペルソナ | 特徴 | 期待効果 |
|----------|------|----------|
| ワークライフバランス重視会社員 | 平日は仕事中心／夜は趣味 | ギャップ把握・生活改善 |
| 学生 | 授業・バイト・自習を両立 | 学習時間の確保 |
| マルチプロジェクト系クリエイター | 本業＋副業＋創作 | 集中時間の確保 |

---

## 3. プラットフォーム範囲

| フェーズ | プラットフォーム | 備考 |
|----------|-----------------|------|
| **MVP** | **iOS・Android アプリ (Expo)** | フル機能 |
| 将来 | Web 閲覧専用ビュー | シェアリンク／SEO 用 |

---

## 4. 機能要件

### 4.1 テンプレート作成
* **ブロック**（睡眠・仕事 など）をドラッグ or 時刻入力で配置  
* 色・アイコンをカスタム  
* テンプレート保存（無料 **2 件**、Pro 無制限）

### 4.2 スケジュール適用
* 特定日・曜日パターン・期間指定でテンプレを割当  
* 週／月カレンダーに色帯表示

### 4.3 実績記録
* ブロックを選択 → **▶ 開始 / ■ 終了** で記録  
* 他画面でも右下ミニタイマー FAB が残る  
* 1 分単位で `start_ts / end_ts` 保存

### 4.4 分析
* 計画 vs 実績 を日／週／月で比較  
* Postgres `date_trunc('minute', …)` で集計

### 4.5 テンプレート公開・共有
* **完全公開 URL** (`/t/<slug>`) のみ  
* 未登録ユーザも閲覧・コピー可能  
* メタデータ: `tags[]`, `occupation(任意)`, `likes`, `copies`  
* 登録ユーザが「公開」トグル → Edge Function でスナップショット作成

### 4.6 通知
* 各ブロック **開始◯分前**（デフォルト 5 分）にローカル通知  
* Expo Notifications 使用、バックエンド不要

### 4.7 サブスクリプション＆上限

| プラン | テンプレ数 | ブロックタイプ数 | Todo 数 (BlockType ごと) | 価格 | 制御 |
|-------|-----------|-----------------|------------------------|------|------|
| **Free** | 2 | 15 | 5 | — | 環境変数で制限 |
| **Pro** | 無制限 | 無制限 | 無制限 | 月額／年額 (RevenueCat) | `ENTITLEMENT_PRO` 判定 |

### 4.8 Todo 管理 ✨ **新機能**
* **Todo 定義 (`todos`)** をブロック種別 (`block_type`) に紐付けて作成  
  * 種類: `毎回タスク(recurring)` / `一回タスク(one‑shot)`  
  * 公開可否トグル (`is_public`)  
* スケジュール円グラフでブロックをタップ → **Todo リスト下部シート**  
* Todo チェック = `todo_logs` 行追加 (`todo_id`, `date`, `is_done`)  
* **Todo 一覧画面** — BlockType ごとにセクション化  
* 公開テンプレートに“📋 Todo 付き”バッジ表示  
  * 公開は `is_public=true` の Todo のみコピー  
* 無料プランは BlockType ごとに Todo 5 件まで

### 4.9 ホーム／ロック画面ウィジェット ✨ **新機能**

| 項目 | 内容 |
|------|------|
| **対応 OS** | *iOS 17 以上*: ホーム・ロック・スタンバイウィジェット<br>*Android 12 以上*: ホーム画面ウィジェット |
| **表示要素** | ① **円グラフ**（当日テンプレート）＋現在時刻針<br>② **現在時刻** (`HH:mm`、システム設定準拠)<br>③ **現在ブロック名** と色ドット／アイコン |
| **タップ時遷移** | アプリの **今日画面** を Deeplink 起動 |
| **テーマ** | システムのライト／ダークに自動追従 |
| **更新頻度** | OS 管理のタイムライン (最短 15 分程度)。リアルタイム秒単位ではない |
| **実装** | - **iOS**: SwiftUI WidgetKit Extension (EAS Build で組込)<br>- **Android**: Glance / AppWidgetProvider<br>- データは App Group / SharedPreferences に JSON 出力しウィジェット側で読み取り |
| **無料／Pro** | **制限なし** — 全ユーザがウィジェットを複数配置可能 |
| **留意点** | 秒単位精度は保証しない設計にする / 小・中サイズデザインを用意 / OTA では配布不可のためストアビルドでテスト |

---

## 5. データ設計（Supabase）

| テーブル | 主な列 | アクセスポリシー |
|---------|--------|------------------|
| **private_templates** | `id`, `user_id`, `name`, … | `user_id = auth.uid()` |
| **private_blocks** | `template_id`, `start_min`, `end_min`, … | 同上 |
| **log_entries** | `id`, `user_id`, `block_type_id`, `start_ts`, `end_ts` | 同上 |
| **todos** | `id`, `block_type_id`, `title`, `detail`, `todo_type`, `is_public`, `created_at`, `user_id` | `user_id = auth.uid()` |
| **todo_logs** | `todo_id`, `date`, `is_done`, `user_id` | 同上 |
| **public_templates** | `id`, `origin_private_id`, `author_id`, `slug`, `name`, `tags[]`, `likes`, `copies`, `created_at` | **SELECT = anon** |
| **public_blocks** | `public_template_id`, `start_min`, `end_min`, `color`, … | **SELECT = anon** |
| **public_todos** | スナップショット | **SELECT = anon** |
| **public_todo_logs** | スナップショット (基本 0 行) | **SELECT = anon** |

*Edge Function* (service role) が private → public へ Todo を含めてコピー。

---

## 6. ローカル保存と同期

* **expo‑sqlite** + `drizzle‑orm`  
* 初回起動で `device_id` を生成  
* 未登録ユーザはローカルのみ。登録後に Supabase と双方向同期  
* 公開テンプレはオンライン閲覧のみ（キャッシュしない）

---

## 7. 技術スタック

| レイヤ | 採用技術 |
|-------|---------|
| モバイル | React Native Expo SDK 50 + TypeScript |
| グラフ描画 | `react‑native‑svg` |
| ローカル DB | expo‑sqlite |
| 認証 | Supabase Auth |
| 課金 | RevenueCat (`react‑native‑purchases`) |
| バックエンド | Supabase Postgres + Edge Functions |
| 通知 | Expo Notifications (ローカル) |
| ウィジェット | iOS: SwiftUI WidgetKit<br>Android: Glance / AppWidgetProvider |

---

## 8. 環境変数例（`app.config.js`）

```js
extra: {
  maxTemplatesFree: 2,
  maxBlockTypesFree: 15,
  maxTodosFree: 5,
  revenueCatApiKey: "<env>",
  blockStartReminderDefaultMins: 5,
}
```

---

## 9. 非機能要件

* **パフォーマンス**: 日次グラフ < 16 ms、月次集計 < 2 s  
* **オフライン**: 公開閲覧・共有を除く全機能  
* **セキュリティ**: 公開テーブルは read‑only、Private は RLS 保護  
* **コスト目標**: Backend 月額 50 USD 以内  
* **アクセシビリティ**: 色覚対応パレット（将来対応）

---

## 10. バックログ / 拡張予定

* いいね機能 & ランキング  
* `occupation` フィルタ  
* 遅延アラート・日報通知  
* Google カレンダー連携  
* Web/PWA  
* CC‑BY ライセンス表示  
* クラウド高度分析（プラン列＋Webhook 必要）

---

## 11. 用語集

| 用語 | 説明 |
|------|------|
| **ブロック** | 24h 内の時間帯スライス（例: 睡眠） |
| **テンプレート** | 複数ブロックで構成された 24h スケジュール |
| **Todo** | ブロック種別に紐付くタスク定義 |
| **Slug** | 公開テンプレ用 URL ID |
| **Entitlement** | RevenueCat が発行する Pro 権限フラグ |

---

*以上*
