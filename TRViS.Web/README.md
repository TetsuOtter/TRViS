# TRViS Web

TRViS の JSON 時刻表をブラウザーで閲覧する TypeScript + React アプリです。iOS ではシステムの San Francisco / ヒラギノを優先し、その他の環境ではシステムフォントにフォールバックします。

## 起動

```sh
cd TRViS.Web
npm install
npm run build
npm run dev
```

開発サーバーの表示する URL を開いてください。`apps/web/dist` は静的ファイルなので、任意の静的 Web サーバーに配置できます。サーバー機能や .NET ランタイムは不要です。ローカルの JSON ファイルを選ぶとブラウザー内で読み込みます。初回は MAUI 版と同じ `sample_data.json` を表示します。

サードパーティライセンスは開発サーバー起動時とビルド時に、本番用npm依存ツリーから直接・間接依存を収集して生成します。配布するMaterial IconsとNoto Sans JPの原文は `license-sources/` に保存し、生成した公開用ファイルはGitに含めません。

## GitHub Pages と PWA

リポジトリの Settings → Pages で公開元を **GitHub Actions** に設定します。`main` への push または `main` からの手動実行で、E2E・画像比較が通った後に `/TRViS/` 向けのビルドを公開します。Pull Request では公開しません。画面遷移は `#/start` と `#/settings` を使い、GitHub Pages の静的配信でも直接開けます。

公開用ビルドの確認には `npm run test:pages` を使います。マニフェストとService Workerを含むビルドを作り、アセット、画面遷移、ネットワークを遮断した再起動を確認します。インストール後はアプリ本体とサンプルデータをオフラインで開けます。同期サーバーとの通信には接続が必要です。ビルド内容が変わるとService Workerのキャッシュ名も更新されます。

## 構成

| ワークスペース | 役割 |
| --- | --- |
| `packages/core` | JSON 形式の検証、型、表示用の共通関数。React への依存なし。 |
| `packages/dtac` | `TimetableViewer` と個別の描画方式。React コンポーネントとして再利用可能。 |
| `apps/web` | データ選択、ファイル読込、外観設定を含む単体アプリ。 |

別の React アプリで利用する場合は `@trvis/core`、`@trvis/dtac`、React を依存関係に追加し、スタイルを読み込みます。

```tsx
import { parseTimetableJson } from '@trvis/core';
import { TimetableViewer } from '@trvis/dtac';
import '@trvis/dtac/styles.css';

const group = parseTimetableJson(jsonText)[0];
const work = group.Works[0];
const train = work.Trains[0];
<TimetableViewer group={group} work={work} train={train} />;
```

描画方式を追加するには `TimetableRenderer` を実装し、`renderers` プロパティに渡します。既定の方式を残す場合は `defaultRenderers` と連結してください。`isAvailable` で対象列車だけにタブを表示できます。

```tsx
import { defaultRenderers, TimetableViewer } from '@trvis/dtac';
import type { TimetableRenderer } from '@trvis/dtac';

const compact: TimetableRenderer = {
  id: 'compact',
  label: '簡易表示',
  Component: ({ train }) => <p>{train.TrainNumber}</p>,
};

<TimetableViewer group={group} work={work} train={train}
  renderers={[...defaultRenderers, compact]} />;
```

現在の表示方式は縦型時刻表、後続列車を一覧化する簡易ハコ、横型時刻表の添付ファイル、注意事項です。横型添付は JSON の URL・PNG・JPEG・PDF を扱います。

## 通信とGPS

同期サーバー欄には HTTP(S) または WebSocket の URL を入力できます。HTTP は2秒間隔で `SyncedData` を取得します。WebSocket は `SyncedData`、全体または範囲指定の `Timetable`、列車選択指示を受け取り、選択 ID をサーバーへ送ります。切断時には3秒後に再接続します。ブラウザーのクロスオリジン通信制限があるため、別ドメインの HTTP サーバーには CORS 設定が必要です。

GPS は「GPS開始」を押したときに限って取得します。ブラウザーの位置情報権限と HTTPS（または localhost）が必要です。時刻表の緯度・経度と検出半径に基づき最寄りの駅を強調します。サーバーから `Location_m` が届いた場合はそちらを優先します。

iPad幅の「運行開始」はWeb版の運行状態を切り替え、運行中だけ位置情報のON/OFFを操作できます。MAUI版の通知処理とは同等ではありません。

SQLite、通知、MAUI 版の全リモートコマンドは未対応です。

## テスト

```sh
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
npm run test:web-visual
```

`test:web-visual` は、iOS版の `ScreenshotRegressionTests.swift` と同じ20画面を iPhone / iPad mini、ライト / ダーク、日本語 / 英語で撮影する160ケースの Web版専用画像回帰テストです。ケース一覧は `parity/cases.json` に保存しています。WebテストはiOSのソースや画像を読み込みません。比較先は `parity/web-baselines/` のWeb版画像です。RGBAのいずれかのチャンネル差が16を超えるピクセルを数え、差分0.1%未満を合格とします。全ケースの比較画像と結果はPlaywrightの `test-results/` に生成され、Gitには含めません。

Web版の基準画像を更新するときは `npm run test:web-visual` を実行し、生成された画像を確認した後、`npm run update:web-baselines` を実行してください。比較テストで失敗した場合も、160画面すべてを撮影できていれば更新できます。更新された `parity/web-baselines/` はGitで管理します。

iOS版との比較を確認するときは `npm run test:parity` を実行します。同じ160ケースをiOS版のスクリーンショットと比較し、暫定目標の差分10%以下を判定します。`npm run archive:parity` は最新のiOS版、Web版、差分画像と結果を `parity/evidence/` に保存します。このディレクトリはGitの対象外です。iPhone・ライト・日本語の通常時刻表の撮影位置に関する調査は `parity/timetable-baseline-investigation.md` を参照してください。

GitHub Actions の `Web E2E` では、基準画像と同じmacOS 27上でE2E、Web版専用画像回帰テスト、iOS比較を実行します。失敗時の画像とレポートはActionsのartifactで取得できます。
