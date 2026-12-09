# GitHub Review Groups

GitHub PR の `/changes`（旧 `/files` も対応）にレビュー用の分類一覧を追加する Chrome 拡張。
ビルド不要の Manifest V3 拡張として、このディレクトリを直接読み込む。

## 導入

1. Chrome で `chrome://extensions/` を開き、「デベロッパーモード」を有効にする。
2. 「パッケージ化されていない拡張機能を読み込む」で、この `chrome/extensions/github-review/` ディレクトリを選ぶ。
3. GitHub の PR の `/changes` を開く。既に開いていたタブは再読み込みする。

ファイルを更新したら `chrome://extensions/` で拡張を再読み込みし、PR のタブも再読み込みする。
`make link` や Nix の適用、npm install は導入に不要。ディレクトリを移動すると Chrome 側で再登録が必要になる。

## 操作

- 標準ファイルツリーの位置に **Review groups** を追加する。標準ツリーを検出できない場合は左下に表示する。見出しをクリックすると折りたためる。
- **標準ツリーを表示** は初期 OFF。OFF の間は GitHub 標準のファイルツリーを CSS で隠す（DOM は残す）。設定は全 PR 共通で `chrome.storage.local` に保存する。
  標準ツリーの上にあるファイル名フィルタ欄は対象外で、表示されたままになる。
- **定義 → 実装 → テスト → 依存関係 → CI/CD → インフラ → ドキュメント → その他** の順で分類する。
- グループ内は GitHub 標準と同じ形式のディレクトリツリーで表示する。ディレクトリを先、ファイルを後にパス順で並べ、子がディレクトリ 1 つだけの階層は `a/b/c` のように 1 行にまとめる。
  フォルダの開閉状態は同じ PR のページ内で保持する。
- ファイル行の末尾に、標準ツリーと同じ追加・変更・削除・リネームのアイコンを表示する。標準ツリーの行に状態アイコンがないファイルは表示しない。
- ファイル行のチェックボックスは GitHub の **Viewed** と同期する。チェックすると差分ヘッダーの Viewed を押したのと同じ操作になる。Viewed 済みの行は文字色を薄くする。
  差分が DOM に読み込まれていないファイルは操作できない。一度読み込まれた後に GitHub が差分を外した場合は、最後の状態を表示する。
- ファイル名をクリックすると、標準ファイルツリーのリンクを通じて該当する差分へ移動する。
  移動後 2 秒間は、差分ヘッダーが GitHub のスティッキーヘッダーの直下に来るよう位置を補正し続ける。上にある差分の遅延描画で位置がずれるのを防ぐためで、ホイール・キー・クリック・タッチの操作があれば補正をやめる。
- フォントは GitHub のものを継承し、文字サイズ・行の高さ・余白・ホバー色を標準ファイルツリーに揃える。
- **生成ファイルを表示**・**ロックファイルを表示** は初期 OFF。対象のファイルを分類一覧・標準ファイルツリー・差分本体から非表示にする。
  ON にするとそのグループも（折りたたんだ状態で）表示する。非表示の解除は拡張が付けた属性だけを取り除き、GitHub 側の折りたたみやフィルタは維持する。
- **分類設定** で、そのリポジトリのパスルールを変更できる。保存すると開いている PR にも反映する。

差分本体の並べ替えは行わない。Viewed はサイドバーのチェックボックスを操作したときだけ変更し、レビューの入力値は変更しない。
生成ファイル・ロックファイルの表示状態は PR のページを移動・再読み込みすると OFF に戻る。
新 UI の Viewed ボタン（`aria-pressed`）と状態アイコン（`octicon-file-*`）のセレクタは
[Refined GitHub](https://github.com/refined-github/refined-github/blob/main/source/features/batch-mark-files-as-viewed.tsx) と
[同 new-or-deleted-file](https://github.com/refined-github/refined-github/blob/main/source/features/new-or-deleted-file.tsx) を参照した。

## 分類ルール

判定の優先順は **生成 → ロック → 定義 → テスト → 依存関係 → ドキュメント → CI/CD → 実装 → インフラ → その他**。
標準ルールは `rules.js` にあり、主に以下を判定する。

| 分類 | 例 |
| --- | --- |
| 生成 | `gen/`、`generated/`、`__generated__/` 配下、`*.pb.go`、`*_pb.ts`、`*.gen.go`、`*.gen.ts`、`*.generated.*`、`*_gen.go`、`*.sql.go`、`*.mock.go`、`*_enumer.go` |
| ロック | `*.lock`（yarn、Cargo、uv、Poetry、Gemfile、flake など）、`go.sum`、`package-lock.json`、`pnpm-lock.yaml`、`bun.lockb`、`.terraform.lock.hcl`、`Package.resolved` |
| 定義 | `*.proto`、`*.sql`、`*.graphql`、`*.gql`、`openapi.yaml`・`swagger.yml` などの OpenAPI 定義名 |
| テスト | `*_test.go`、`*.test.*`、`*.spec.*`、`test/`・`tests/`・`__tests__/`・`testutil/`・`testdata/`・`testcase/`・`mock/`・`mocks/` 配下、Python のテスト名 |
| 依存関係 | `go.mod`、`package.json`、`Cargo.toml`、`pyproject.toml`、`requirements*.txt`、`Gemfile`、`pom.xml`、`build.gradle`、`dependabot.yml`、Renovate 設定 |
| ドキュメント | `*.md`、`*.mdx`、`*.markdown`、`*.txt`、`LICENSE`、`.github/ISSUE_TEMPLATE/`・`.github/DISCUSSION_TEMPLATE/` 配下、`.github/FUNDING.yml` |
| CI/CD | `.github/workflows/`・`.github/actions/`・`.circleci/`・`.buildkite/` 配下、`action.yml`、`.gitlab-ci.yml`、`Jenkinsfile`、`Dockerfile`、`compose.yaml`・`docker-compose*.yml` |
| 実装 | Go、TypeScript、JavaScript、Python、Rust などのソース、Lua、CSS、HTML、`*.tmpl`、Shell |
| インフラ | `*.tf`、`*.tfvars`、`terragrunt.hcl`、`charts/*/` の `Chart.yaml`・`values*.yaml`・`templates/`、`k8s/`・`kubernetes/` 配下、`kustomization.yaml`、Pulumi・CDK 設定 |
| その他 | どのルールにも一致しないファイル（設定など） |

パスは大文字・小文字を区別する。`*` は `/` を含まず、`**` は階層をまたぎ、`**/` はルートにも一致する。
例: `**/*.pb.go` はルートとサブディレクトリ両方の `.pb.go` に一致する。
`?` は `/` 以外の 1 文字。`!` で始まる行は同じ分類の除外ルールで、一致したパスは次の分類の判定へ進む。
brace 展開などは未対応で、その他の文字は文字どおりに扱う。

リポジトリ別設定は各分類の標準ルールを置き換える。空欄ならその分類のパス判定を無効にする。
GitHub の DOM に生成ファイルの明示的な属性・バッジがある場合も生成として扱う。
ファイル本文の `Code generated` コメントの解析や `.gitattributes` の取得は行わない。
SQL のクエリとマイグレーションはともに「定義」とする。
`buf.gen.yaml` は生成ツールの入力設定なので非表示にしない。`.gen` 接尾辞は出力言語の拡張子まで絞って判定する。
手書きの `mock/generate.go` や `*.mock.impl.go` は「テスト」に残し、`mock/` 配下全体を生成物として扱わない。
Storybook の `*.stories.tsx` は「実装」のままとする。
`*.txt` のうち `CMakeLists.txt`・`robots.txt` はビルド・配信用ファイルなので「ドキュメント」から除外し、「その他」とする。
`requirements*.txt` などは「ドキュメント」より先に「依存関係」として判定する。
`testdata/` などテスト配下の Markdown・テキストは fixture として「テスト」、`generated/` 配下は「生成」に残す。
ロックファイルはテスト配下でも非表示にする。テスト配下の `package.json`・`go.mod` は「テスト」に残す。
`.github/workflows/` などの Markdown は「ドキュメント」、`.github/actions/` 配下の JavaScript は「CI/CD」とする。
「インフラ」は「実装」より後に判定するため、`k8s/` 配下の Go や CDK の TypeScript は「実装」のまま。
`charts/` 全体は対象にせず、フロントエンドの `components/charts/` などと区別する。
`CODEOWNERS`、`Makefile`、通常の YAML 設定は「その他」とする。
保存済みのリポジトリ別設定に存在しない分類は、その分類だけ標準ルールを使う。

`api-schema.yaml` / `api-schema.yml` もパスにかかわらず「定義」とする。
`e2e/runn/`、`e2e/playwright/`、`load-test/scenario/` 配下は「テスト」とする。
`e2e/` 全体は対象にせず、同居するツールのソースは通常の拡張子判定を使う。

社内リポジトリ名・固有パスをコード、テスト、ドキュメントに含めない。
汎用パターンで識別できない生成出力などの個別パスは、「分類設定」から Chrome のローカルストレージに保存する。
保存済みの各分類は標準ルールより優先するため、既存設定を新版に揃える場合は
「分類設定」→「標準ルールを入力」→「保存」を行う（カスタム設定も標準に戻る）。

## 権限と保存

- GitHub の DOM を content script で読み取る。GitHub 内の SPA 遷移にも対応するため `https://github.com/*` を対象とするが、PR の `/changes`・`/files` でだけ UI を追加する。
- GitHub API、PAT、外部通信は使わない。設定画面は content script からのメッセージを受け、service worker が新しいタブで開く。
- `storage` 権限のみ使用。分類設定は `chrome.storage.local` の `rules:<owner>/<repo>`、標準ツリーの表示設定は `nativeTree` に保存する。
- ファイル本文やレビュー内容は保存・送信しない。
- GitHub Enterprise の独自ドメインは未対応。

## 検証と制限

開発用テストだけ Node.js と devDependencies を使う。

```sh
cd chrome/extensions/github-review
npm ci --ignore-scripts
npm test
```

分類・パスルールと、jsdom 上で旧 UI / React UI のファイル検出、生成ファイルの表示切り替え、
遅延追加、SPA 遷移時の解除、設定保存、ツリー表示、状態アイコン、Viewed の同期、標準ツリーの表示切り替え、移動後の位置補正を検証する。

公開 PR `hiro-o918/rinkaku#264` の取得 HTML では、旧 UI の 8 ファイルと標準ツリーへのリンクを抽出できることを確認した。
React UI の DOM セレクタは、[Refined GitHub の差分コンテナ検出](https://github.com/refined-github/refined-github/blob/main/source/features/batch-mark-files-as-viewed.tsx)と
[ファイルパス取得](https://github.com/refined-github/refined-github/blob/main/source/features/actionable-pr-view-file.tsx)も参照した。
ログイン済みの実際の Chrome `/changes` 画面での見た目・レビュー操作は未確認。

一覧の件数は DOM から検出した件数であり、PR の総ファイル数とは限らない。
大きい PR や仮想化された画面では、GitHub がまだ DOM に出していないファイルを列挙できない場合がある。
後から差分やツリーが DOM に追加されると再分類する。GitHub の DOM 変更によって検出できなくなった場合は、
標準ファイルツリーを利用できる。拡張を無効化してタブを再読み込みすれば標準表示に戻る。
