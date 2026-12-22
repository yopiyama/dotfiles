# Yopi Toolkit

開発でよく使う変換を 1 つの Raycast 拡張にまとめたもの。外部ライブラリは使わず、Node 標準の `crypto` / `Buffer` / `Intl` で実装している。

| コマンド | 内容 |
| --- | --- |
| Decode JWT | Header / Payload の整形表示、`exp` / `nbf` / `iat` の日時表示、HS256/384/512 の署名検証 (⌘⇧V) |
| Encode JWT | JSON Payload を HS256/384/512 で署名 |
| Convert Datetime | 空欄なら現在時刻。Unix 秒 / ミリ秒 / マイクロ秒 / ナノ秒 (桁数で判別) や日時文字列を Unix・ISO 8601・HTTP Date・相対時間に変換 |
| Generate UUID | UUID v4 (ハイフンあり / なし)。⌘R で再生成 |
| Generate Email | 設定した User part + ランダムな小文字英数字 + Domain のアドレスを生成し、コピーして最前面のアプリに貼り付け。ランダム部分の長さは設定で指定 (ローカル部 64 文字・全体 254 文字以内) |
| URL Encode / Decode | `encodeURIComponent` / `encodeURI` / デコード |
| Generate Hash | MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 (UTF-8 として計算) |
| Base64 Encode / Decode | 標準 Base64 / Base64URL へのエンコード、両形式のデコード |
| Text ⇄ Hex | UTF-8 バイト列の 16 進表記との相互変換 (`0x` 付きや区切り文字入りも可) |
| Format JSON | 整形 / 最小化。数値の表記やキー順は入力のまま保つ |
| Count Words | 文字数 (書記素単位、空白・改行除くも)・単語数 (日本語も分割)・行数・UTF-8 バイト数を入力に合わせて表示。初期値はクリップボード |

変換系のコマンドは引数を受け付けるので、ルート検索から `Base64 Encode / Decode hello` のように直接渡せる。Enter でコピー、⌘Enter で最前面のアプリに貼り付け。

## 開発

```sh
npm install
npm run dev   # Raycast に読み込んで開発モードで起動
npm test      # src/lib の単体テスト (node --test)
npm run lint
```
