# TRViS Web

TRViS の JSON 時刻表をブラウザーで閲覧する TypeScript + React アプリです。iOS ではシステムの San Francisco / ヒラギノを優先し、その他の環境ではシステムフォントにフォールバックします。

## 起動

```sh
cd TRViS.Web
npm install
npm run build
npm run dev
```

開発サーバーの表示する URL を開いてください。`apps/web/dist` は静的ファイルなので、任意の静的 Web サーバーに配置できます。サーバー機能や .NET ランタイムは不要です。未同意の場合はURLを直接指定してもスタートページに戻り、プライバシーポリシーへの同意後に利用できます。ローカルの JSON ファイルを選ぶとブラウザー内で読み込みます。デモには MAUI 版と同じ `sample_data.json` を使います。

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

タイトルを押すとQuickSwitchでWorkGroup・Workの選択と列車番号検索を行えます。マーカーヘッダーで色と文字を選び、マーカー編集が有効な間に各行のボタンで適用・解除します。変更は画面を開いている間保持します。PDFはPDF.jsでAppBar以外の全域に全ページを描画します。ズーム用のボタンは置かず、タッチのピンチとトラックパッドのピンチに対応します。URL形式の添付は `sandbox="allow-scripts"` のiframeに表示し、同一オリジン権限や親画面のナビゲーション権限を与えません。ビルド・開発サーバー起動時に必要なCMap・標準フォント・WASMを `public/pdfjs/` に生成し、公開用ビルドではWorkerとともにオフラインキャッシュへ含めます。

## 通信とGPS

同期サーバー欄には HTTP(S) または WebSocket の URL を入力できます。HTTP は2秒間隔で `SyncedData` を取得します。WebSocket は `SyncedData`、全体または範囲指定の `Timetable`、列車選択指示を受け取り、選択 ID をサーバーへ送ります。切断時には3秒後に再接続します。ブラウザーのクロスオリジン通信制限があるため、別ドメインの HTTP サーバーには CORS 設定が必要です。

GPS は「GPS開始」を押したときに限って取得します。ブラウザーの位置情報権限と HTTPS（または localhost）が必要です。時刻表の緯度・経度と検出半径に基づき最寄りの駅を強調します。サーバーから `Location_m` が届いた場合はそちらを優先します。

iPad幅の「運行開始」はWeb版の運行状態を切り替え、運行中だけ位置情報のON/OFFを操作できます。MAUI版の通知処理とは同等ではありません。

SQLiteとMAUI版の一部リモートコマンドは未対応です。通知の受信・表示・受領、時刻表の配信と列車選択、同期情報の反映には対応しています。

起動時に時刻表は読み込みません。サンプルを表示するのは「デモデータで開始」または明示的なサンプル読込を選んだ場合だけです。選択済みのデータと選択中の仕業はSPA内で保持し、収まる場合はブラウザーのセッションにも保存します。未読込・時刻表を閉じた状態はempty表示です。

Start/Homeのメニューはポリシー同意後に常時表示し、Web版ではLiquidGlassの円を付けません。ローカルファイルはブラウザーのFilePickerを直接開きます。「スキャン」はカメラでQRを読み、MAUIの `AppLinkInfo` と同様に `trvis://` のリンクだけを処理します。通常のHTTPリンクなどは無視してスキャンを継続し、受理時・閉じる時にはカメラを停止します。

「サーバーから読み込み」は、MAUIと同様に履歴32件・新規接続・保存スイッチ・未確認の接続先への確認を備えます。HTTPはHEADによるサイズ確認後にJSONを取得し、WebSocketは時刻表を受信してから同じ接続をDTAC側へ引き継ぎます。失敗・キャンセルでサンプルに置き換えることはありません。TRViS AppLinkのJSON、URL-safe Base64、gzip、外部同期先を扱います。Webでは任意のローカルパスを開けないため `local` 指定はFilePickerの利用を案内します。外部サーバーにはブラウザーからのCORS許可、カメラにはHTTPSまたはlocalhostが必要です。

JSONの `Id` はMAUIと同様に省略・null・空文字を許容し、読み込み時に一意なIDを補います。指定済みIDは保持します。`NextTrainId` が未指定の場合は同じWork内の次のJSON要素を使い、明示した空文字は列車のつながりを終えます。

HomeではWorkGroupとWorkを段階的に選択します。選択後は「名前＋変更」のチップへ切り替え、変更時は該当段階以降の選択を解除します。複数Workのあるグループを手動選択した場合はWorkの選択を待ち、1件だけなら自動選択します。初回読み込みでWorkGroupが1件のみの場合は、MAUIと同じくそのグループと先頭Workを選びます。選択は「開く」で確定します。

## Firebase Analytics / Crashlytics

Web用の公開設定は `apps/web/src/firebase/firebase-config.ts` に配置しています。この設定はブラウザーへ配信されるため、Admin SDKの秘密鍵などを追加しないでください。

プライバシーポリシーへの同意に加え、任意の「利用状況の収集を許可する」をONにした場合だけFirebase Analyticsを初期化します。初期値はOFFで、以前の未実装の収集設定は引き継ぎません。収集を停止するときは確認画面を表示し、確認後に再読み込みします。本アプリから明示的に送るイベントには4種類の固定画面名と固定URLを使います。SPA内で、共通のFirebase Appを使って遅延初期化します。重複する自動計測や入力・リンクの自動測定を避けるため、Google Analytics管理画面の対象Webストリームでは「拡張計測」をOFFにしてください。広告関連の同意とGoogleシグナルは無効です。

Firebase Crashlyticsは更新後のポリシーへの同意後に初期化します。今回の変更前に同意した利用者にも再同意を求めます。`error` / `unhandledrejection` を捕捉し、エラーの種類と本アプリのソース位置を、SPA内で記録します。例外メッセージや任意のthrowオブジェクトは転送せず、スタックから接続先URL・クエリ・フラグメントを除外します。自動のクリック・通信Breadcrumbは有効にしていません。ポリシーへの同意自体も設定画面から取り消せます。確認後に同意を削除して再読み込みし、SDKを再初期化しないことで収集を停止します。別タブでの取り消しも、現在のタブへ反映して再読み込みします。Auth・Firestore・Storageは初期化していません。

Web版のポリシー本文は `apps/web/public/PrivacyPolicy.md` の日本語版を使用し、利用目的と同意・設定の説明を中心にしています。タイトル、説明、同意ボタン、収集許可などの周辺UIは、ほかの画面と同様にブラウザーの言語に応じて日本語／英語で表示します。Google Analytics管理画面のデータ保持期間は未確認です。E2EではFirebase SDKを動かしつつGoogleへの通信をモックし、同意前の通信抑止、例外とURLの除外、再同意、撤回、通信失敗時の動作を検証します。

本番用ビルドは非公開のソースマップを `apps/web/.crashlytics-sourcemaps/` に保存し、配信する `dist/` とPWAキャッシュから除外します。SDKのアプリバージョンにはGitコミットID（必要なら `TRVIS_APP_VERSION` で指定）を使用します。リリースするビルドを作成した後、Firebaseにログイン済みの環境で以下を実行して、そのビルドと一致するソースマップをアップロードしてください。

```sh
npm run build:pages
npm run crashlytics:upload
```

Web Crashlyticsのバックエンド設定にはFirebase CLI 15.35以降と、対象プロジェクトのBlazeプランが必要です。初期設定コマンドは `firebase crashlytics:setup --app <App ID> --project <Project ID>` です。Firebaseの認証情報はリポジトリに保存しないでください。

Crashlyticsを本番へ送信するのは、既定の公開URL `https://tetsuotter.github.io/TRViS/` で実行した本番ビルドだけです。配信先を変える場合はビルド時に `VITE_CRASHLYTICS_PRODUCTION_URL` を指定します。開発サーバー、localhost、別URLのPRプレビューではSDKを初期化しません。自動テストは専用fixtureでテストモードを選び、SDKの送信先を同一オリジンの `__trvis_crashlytics_test__/` に固定します。SDKの設定取得もローカルで応答し、外部へのfetch/beaconは遮断します。Playwrightのネットワークモックを外しても、本番のCrashlyticsには送信されません。

## テスト

```sh
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
npm run test:web-visual
```

`test:web-visual` は、iOS版の `ScreenshotRegressionTests.swift` と共通20画面を iPhone / iPad mini、ライト / ダーク、日本語 / 英語で撮影する160ケースの Web版専用画像回帰テストです。ケース一覧は `parity/cases.json` に保存しています。Web専用画像回帰テストはiOSのソースや画像を読み込みません。比較先は `parity/web-baselines/` のWeb版画像です。RGBAのいずれかのチャンネル差が16を超えるピクセルを数え、差分0.1%未満を合格とします。全ケースの比較画像と結果はPlaywrightの `test-results/` に生成され、Gitには含めません。

列車選択メニューは、MAUI標準Pickerとブラウザー標準selectの表示差があるため、プラットフォームごとに基準画像を管理します。Apple版の `timetable-menu.png` は上記の共通20画面に加えて撮影します。Web版は `tests/menu-visual.spec.ts` で同じ端末・テーマ・言語の8ケースを `test:e2e` 内で比較します。Webメニューの画像を更新する場合は `npm run test:e2e -- tests/menu-visual.spec.ts --update-snapshots` を実行し、差分を確認した後、更新オプションなしで再検証してください。

Web版の基準画像を更新するときは `npm run test:web-visual` を実行し、生成された画像を確認した後、`npm run update:web-baselines` を実行してください。比較テストで失敗した場合も、160画面すべてを撮影できていれば更新できます。更新された `parity/web-baselines/` はGitで管理します。

時刻表画面はPC幅でもTRViSのヘッダー・タブ・運行操作を使います。狭幅ではネイティブ版の `VerticalTimetableColumnVisibilityState` に合わせて列を省略します。iPhoneの既存時刻表基準画像は横向きのため、`test:e2e` の `responsive.spec.ts` で320〜1440pxの12幅・ライト／ダークを追加確認し、時刻表とハコの画像を `test-results/` に保存します。

iOS版との比較を確認するときは `npm run test:parity` を実行します。同じ160ケースをiOS版のスクリーンショットと比較し、暫定目標の差分10%以下を判定します。`npm run archive:parity` は最新のiOS版、Web版、差分画像と結果を `parity/evidence/` に保存します。このディレクトリはGitの対象外です。iPhone・ライト・日本語の通常時刻表の撮影位置に関する調査は `parity/timetable-baseline-investigation.md` を参照してください。

GitHub Actions の `Web E2E` では、基準画像と同じmacOS 27上でE2E、Web版専用画像回帰テスト、iOS比較を実行します。失敗時の画像とレポートはActionsのartifactで取得できます。

電車時刻表はAppBarを除く全域を使う仕様のため、左右と下に余白のあるiOS版の既存画像とは意図的に異なります。iOS比較ではこの画面の全面表示を座標で検証し、10%を超えた画像差を `expected-difference` として報告します。Web版の画像比較はこの画面も通常どおり検証します。

プライバシーポリシーも、利用者の指定により日本語のWeb版専用文書と任意のAnalytics同意に変更しています。この画面のiOS比較では差分が10%を超えた場合に理由を添えて `expected-difference` とし、Web版では画像を通常どおり検証します。

設定画面のWeb専用Analytics設定については、そのカードの領域だけを除いた共通部分が10%以内であることを条件に、iOS版との意図した差分として扱います。Web版の画像比較ではカードを含めた画面全体を検証します。

Web版の `selectFile` 画像ケースは、ブラウザーのFilePickerを直接起動・キャンセルした後の画面を撮影します。OSのファイル選択UIはWebページの画像に含められないため、独自のストレージダイアログを使うiOS基準とは意図した差分として報告します。

ハコ図はMAUIの `HakoDiagramLayoutCalculator` と同じ38pxの線間隔・左右81pxの余白を使い、コンテナーの幅の変化に応じて列数を再計算します。折り返し駅の間に最低1列を確保できない場合は一覧に切り替えます（例：744px幅の8駅）。列車ボタンは表示領域内に収め、一覧では狭い中央列に合わせて折り返します。

運行開始時は先頭の停車場に現在位置マーカーを表示します。位置情報がOFFの場合は行タップで停車場／次駅への走行状態を切り替え、終着行では走行状態へ進みません。位置情報がONの場合の手動補正は500ms以内のダブルタップです。ヘッダのマーカーボタンは有効時に濃緑地・白文字となり、「着後」の見出しはライト／ダークの灰色で表示します。

CIはWebとネイティブの変更パスを分離しています。Webはmainへのpush・PRで実行し、過去の同一PRの実行をキャンセルします。ネイティブは関連プロジェクト・共通ビルド入力の変更で実行し、Webだけの変更やworkflowのフィルター編集だけではビルドしません。workflow単体の動作確認には手動実行を利用できます。Webの比較が参照するiOS基準画像・サンプルJSONの変更はWebテストの実行対象です。

位置マーカーの駅が変わると、直前の行も見える位置へ滑らかにスクロールします。通常幅では時刻表内、狭幅・低い横画面では外側のコンテンツをスクロールし、AppBarは固定します。同じ駅で駅／駅間を切り替えるだけならスクロール位置を保ちます。位置情報の一時的な取得失敗・タイムアウトでは監視を継続し、権限拒否時に停止します。
