# TRViS

## 開発環境構築

`GoogleService-Info.plist`と`Google-services.json`を TRViS.csproj と並べて配置する


### Apple ビルド (Xcode 27)

- Xcode 27.2 (`xcode-select -p` で選択先を確認)
- .NET SDK 10.0.405、workload set 10.0.405.1 (`global.json` に固定)
- iOS 15.1 以降、Mac Catalyst 17.0 以降 (macOS 14 Sonoma 以降)

```sh
dotnet workload install maui-ios maui-maccatalyst
WITHOUT_ANDROID=true dotnet build TRViS/TRViS.csproj -f net10.0-ios -r iossimulator-arm64
WITHOUT_ANDROID=true dotnet build TRViS/TRViS.csproj -f net10.0-maccatalyst -r maccatalyst-arm64
```

Xcode 27 でビルドする iOS / Mac Catalyst アプリは UIScene ライフサイクルを使用する。
両プラットフォームの `SceneDelegate` と `Info.plist` の scene manifest を対で維持する。
`trvis://` のコールド起動は `WillConnect`、起動済みアプリへのリンクは `OpenUrl` で処理する。

Apple CI は `xcode-27` runner 上で Xcode 27.2 を選択する。
UI の検証には `run-ui-tests-apple.sh` を使用し、iOS 27 で通常起動、URL 起動
(終了状態 / 起動済み)、バックグラウンドからの復帰、画面回転を確認する。
OS 更新に伴うスクリーンショット差分は確認してから baseline を更新する。

対応版の組み合わせと移行手順:
[.NET for iOS / Mac Catalyst 27.2.10029](https://github.com/dotnet/macios/releases/tag/dotnet-10.0.1xx-xcode27.2.10029)、
[MAUI の UIScene 移行ガイド](https://devblogs.microsoft.com/dotnet/migrate-dotnet-maui-apps-uikit-scene-lifecycle/)。
