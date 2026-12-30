# Oh My Pi (omp)

本体は Homebrew の `can1357/tap/omp` で最新版に追従し、設定だけを Nix で管理する。
設定の source of truth は `nix/home-manager/programs/omp.nix`、メイン・Advisor・task subagent 共通の指示は `.config/omp/RULES.md`。
公式資料: [設定](https://github.com/can1357/oh-my-pi/blob/main/docs/settings.md)、[モデル](https://github.com/can1357/oh-my-pi/blob/main/docs/models.md)。

## 使い始める

```sh
# このリポジトリで実行。私用 Mac は PROFILE=personal にする。
make apply PROFILE=work
# 以降は作業対象のプロジェクトで実行
omp
```

`make apply` (の `make link`) は Obsidian で使っている vault への書き込み許可も作る ([Obsidian Vault への書き込み](#obsidian-vault-への書き込み))。

起動後、`/login` から利用するプロバイダーへ認証し、`/model` のモデル hub で Advisor (レビュー担当) などを割り当てる。
Advisor はモデル割り当て後に `/advisor on` で有効化する。
default (実装担当) のモデルは `work`・`personal` 共通で、`settings.modelRoles.default` で管理する。認証情報は共有設定に含めない。

OMP は Claude / Codex のユーザー設定 (`~/.claude`、`~/.codex`) を読み込まない。
プロジェクト内の `.claude/CLAUDE.md` やスキルは、OMP の仕様により読み込まれる。

キー操作は [keybindings.md](keybindings.md#omp)。

### MCP の初回認証

`omp.nix` は MCP の設定 `~/.omp/agent/mcp.json` (ctxpack、AWS MCP、Notion MCP) を配置する。
認証が必要なサーバーは初回だけ次の手順を行う。

| サーバー | 接続先 | 初回の手順 |
| --- | --- | --- |
| AWS MCP | 東京 (`ap-northeast-1`) のエンドポイントに HTTP で直接接続 | `/mcp reauth aws-mcp` を実行し、ブラウザーで AWS にサインインしてアクセスを許可する |
| Notion MCP | [公式エンドポイント](https://mcp.notion.com/mcp) に HTTP で接続 | `/mcp reauth notion` を実行し、ブラウザーで接続するワークスペースを選んでアクセスを許可する |

ツール呼び出しの承認は次のとおり。

- ctxpack は pack / pack_content / stats を都度確認し、reset_stats は拒否する
- Notion MCP の読み取り系（Fetch・Search・Query、`get_*`・`list_*` の参照、自分の予定やカレンダー一覧など）は、既定の承認モードで自動承認する
- 同僚の予定詳細を読む `calendar_list_coworkers_events`、それ以外の Notion MCP ツール、AWS MCP のツールは都度確認する
- 自動承認する Notion ツールは `.config/omp/approval-safety.ts` に個別に列挙しており、サーバーに追加された新しいツールは都度確認になる

対象サービスの MCP が設定されていれば、エージェントは未接続でも別の手段へ自動では切り替えず、まず `/mcp reauth <server>` などの認証手順を案内する。
この挙動は `.config/omp/RULES.md` のエージェント向け指示で定めたもので、`eval` などの実行権限による制限ではない。

## 設定の管理

`omp.nix` の activation が `~/.omp/agent/config.yml` を書き込み可能な実ファイルとして配置する。
`/settings`・`/model`・`/advisor` 等で保存したグローバル設定は、次回 rebuild で宣言内容に置き換わる。
継続して使うモデルの割り当ては `omp.nix` の `settings.modelRoles` に、Advisor の常時有効化は `settings.advisor.enabled` に書く。
セッション一覧は worktree 単位に分ける。

認証・セッション・キャッシュは `~/.omp/` のローカルデータとして保持する。ディレクトリ全体を Git 管理・symlink 管理しない。

本体は `make rebuild` の Homebrew 更新で最新版になる。アプリ内の自己更新は使わない。
formula は `/opt/homebrew/bin` にリンクしない。リンクすると、後述の sandbox を通す保護付きラッパーを経由せずに OMP を起動できてしまうためである。

### スキル

OMP で使うスキルは `omp.nix` の `ompSkills` で選び、`skills.customDirectories` に渡す。
配布元は flake input (mattpocock/skills、obsidianmd/obsidian-skills、k16shikano の gist、crit、ponytail、yomiyasu) で、`make update` のたびに最新版を取り込む。
自作スキルは `.config/omp/skills/` に置く。追加するときは `ompSkills` にも名前を書く。
Vault の操作には `obsidian-safe-ops`、PR レビューコメントの扱いには `pr-comments` と `pr-review-triage`、セッションの引き継ぎには `handoff` と `resume-handoff` を使う。
`obs.sh` は `obsidian-safe-ops`、PR コメントの取得スクリプトは `pr-comments` に置き、ほかのスキルからは `skill://<name>/scripts/` で参照する。
ponytail は拡張を読み込まず、スキルだけ使う。
日本語の下書きを推敲するには `/skill:yomiyasu draft.md を推敲して` と入力する。
yomiyasu は検査に `python3` を使う。Claude Code 用のフックは読み込まない。

### Herdr 連携

Herdr の公式 OMP 連携拡張も Home Manager で配置する。
この拡張は、Herdr 内で起動した OMP の作業中・入力待ち・待機状態と会話の復元情報を Herdr に通知する。
`herdr integration status` で導入状態を確認できる。
拡張は Herdr と同じ revision に固定するため、`herdr integration install omp` での個別更新は不要。

### Neovim 連携

[omp.nvim](https://github.com/rauls-kjarners/omp.nvim) で、Neovim で開いているファイルとカーソル行 (ビジュアル選択中は行範囲) を OMP に渡す。
OMP はプロンプトを送るたびに `path:行` を非表示のメッセージとして添え、OMP の画面にも表示する。
ファイルの中身は送らないため、未保存の変更は伝わらない。

- OMP 側の拡張は flake input `omp-nvim` から起動ラッパーが読み込む。`omp plugin install` は使わない
- Neovim 側は `.config/nvim/lua/plugins/omp.lua` で入れる。両者は同じリリースタグに固定し、更新するときは flake.nix の ref と `omp.lua` の `tag` を揃えて変える
- 接続先は、Neovim の作業ディレクトリと起動ディレクトリが完全に一致する OMP。同じディレクトリで複数の OMP を起動すると、全員に同じファイル情報が付く。サブディレクトリで起動した OMP と task subagent には付かない
- 接続状態は Neovim の `:checkhealth omp` で確認できる

### 表示

暗色テーマは同梱の `dark-terminal` をベースに、補助テキストのグレーを明るくした `dark-terminal-readable`。
ベースは `.config/omp/themes/dark-terminal.json` (v19.4.9 の同梱テーマの写し)。
明色テーマと端末側の配色は変更しない。入力欄は `claude`、記号は `ascii`。

## 安全設定

安全設定・commit・Herdr 連携・Neovim 連携の拡張は起動ラッパーが明示的に読み込み、ほかの拡張は自動検出しない。

### sandbox

通常の `omp` コマンドは macOS の `sandbox-exec` 経由で起動する。
`.env*`、`*.env`、`id_*`、`*.pem`、`*.key` の内容の読み取り・変更を OMP 本体と子プロセスで拒否する。
起動時の dotenv 読み込みも対象。sandbox を開始できなければ OMP も起動しない。
ファイル名による保護のため、既に環境変数へ読み込まれた値や別名コピーは保護対象外。

書き込み先は起動ディレクトリ配下、`/tmp` (`/private/tmp`)、macOS のユーザー別 `$TMPDIR`、OMP の動作に必要な `~/.omp` に制限する。
`~/.omp/permissions.d/obsidian-vault` を設定した場合は、指定した Vault にも書き込める ([ローカル権限設定](#ローカル権限設定-permissionsd))。
起動ディレクトリと Vault のルート自体は削除・移動できない。ホームやその親からの起動は拒否する。
`--cwd` や `cd` は書き込み範囲を広げない。範囲外への書き込みは通常のターミナルで行う。

書き込み先を制限しているため、Go のビルド・依存・チェックサム検証 (`GOPATH/pkg/sumdb`)、golangci-lint、mise、Deno と XDG のキャッシュは、OMP 起動時に `~/.omp/cache/` 配下へ変更する。
`GOPROXY` が未設定、空、または区切り文字だけの場合は `https://proxy.golang.org,direct` を使う。プロキシを指定する場合は起動環境に設定する。
Go の依存を展開する `~/.omp/cache/go-mod` 内では、ZIP 内の名前や階層にかかわらず作成と部分展開の回収ができる。
ほかの場所への書き込み禁止や `.env` と鍵ファイルの内容の読み取り禁止は維持する。
`id_test.go` などの Go ソースは、保護対象の親ディレクトリがない場合に限り、このキャッシュ内で読める。
保護対象のファイルを読む `go mod verify` や `go:embed` は通常のターミナルで実行する。
Docker や外部サービスの接続・認証に秘密ファイルが必要な Task も通常のターミナルで実行する。

### 承認

`tools.approvalMode = "write"` で、Bash・`eval`・`write`・browser・MCP 呼び出しは個別ポリシーがなければ自動承認する。
通常の `git push` や MCP 経由の外部サービスへの変更も、個別ポリシーがなければツール側では確認しない。

| 操作 | 扱い |
| --- | --- |
| Bash の危険パターン (`curl \| sh` など) | 確認する |
| `bash.patterns` の明示的な `prompt` | `--auto-approve` を付けても確認する |
| エージェントが Bash で直接実行する `aws`、`aws-vault`、`sam`、`cdk` など | 都度確認する (Task やスクリプトの内部で実行する AWS 操作は対象外) |
| `eval` の破壊的操作 (`rm`、`rmSync` など) | `safety.ts` がコードを検査して拒否する |
| `rm`、force push、hard reset、PR の merge/close など | 拒否する |
| computer use | スクリーンショット・AX の読み取りは自動承認、入力・変更は確認する。前面の操作を奪う `computer.control` は承認モードに関係なく確認する |
| `file_change` による削除・移動 | 起動ディレクトリ配下では対象パスを表示して都度確認する。一時領域内だけで完結する操作は承認不要 |

エージェントには、ファイルごとの削除と移動に `file_change` を使わせる (RULES.md)。
`mktemp` で作った一時ディレクトリも、シェルの `trap` ではなく `file_change` で後片付けさせる。
移動先の上書きやシンボリックリンク経由の操作は拒否する。

### コミット

コミットは公式 OMP の公開 API で登録した `commit` 拡張で行う。本体にはパッチを当てない。
公式の `/commit` と `eval` のコミット機能は無効化する。amend・フックのスキップ・push は対象外。

- 依頼されたファイルを `paths` に列挙してコミットする。行単位の切り分けはしない
- ステージ済みと未ステージの変更が混在するファイルや、保護対象は拒否する
- 選択外のステージ内容は維持する
- 専用ツールは自動承認する

Lefthook は、非対話のパイプ実行に対応した Nix 管理版を OMP の起動時に指定する。
選択コミットでは Lefthook のチェックを実行するが、自動再ステージと共有 stash は使わない。
フックが検知対象のファイルを変更した場合はコミットを止め、結果を残す。
その場合は差分を確認し、意図した整形・生成結果だけを含めて再実行する。
変更検知のために `.envrc` などの保護対象や、シンボリックリンクのリンク先は読み取らない。

### サブエージェント

並列数の上限は 4。対話型の親セッションからの起動はすべて自動承認する。
子・Advisor・非対話セッションでは編集・shell・eval・MCP・LSP を拒否する。

## ローカル権限設定 (permissions.d)

ローカル権限設定は `~/.omp/permissions.d/` に置き、Git には入れない。
設定は OMP の起動時に読み込むため、通常のターミナルで編集してから OMP を起動し直す。

### Obsidian Vault への書き込み

`~/.omp/permissions.d/obsidian-vault` に Vault ルートの実パスを 1 行で書く。
`make link` (`make setup` / `make apply` に含まれる) と `make omp-permissions` は、`obs.sh` と同じく Obsidian のレジストリで開いている Vault (なければ登録順の先頭) からこのファイルを作る。
既存のファイルは上書きせず、レジストリの Vault と異なれば表示だけする。切り替えるにはファイルを削除して再実行する。
手で書く場合は `~` やシンボリックリンクを含まない絶対パスを使う。ホームとその親は指定できない。
ファイルがなければ Vault への書き込み許可は追加せず、不正な設定があれば起動を拒否する。

```text
/Users/alice/Documents/My Vault
```

この許可は `obs.sh` に限らず Bash や `eval` にも適用するが、機密ファイル保護は維持する。

### プロジェクト固有の Bash ルール

対象プロジェクトのルートで `pwd -P` を評価し、その結果を使って `~/.omp/permissions.d$(pwd -P).yml` に置く。
たとえば、プロジェクトが `/Users/alice/src/my-app` なら `~/.omp/permissions.d/Users/alice/src/my-app.yml` に次のように書く。

```yaml
bash:
  patterns:
    - match: "task package:lint"
      approval: allow
    - match: "task package:deploy"
      approval: deny
```

`match` は引数を含む完全一致で、許可と確認のルールはその実パスからの起動にのみ適用する。

### リンク済み worktree での継承

リンク済み worktree では、元リポジトリの `bash.patterns` にある拒否ルールだけを継承し、worktree の許可ルールより先に判定する。
継承用の設定は起動時に `permissions.d` 内に生成し、元の設定と同様に OMP からは書き換えられない。
起動パス固有の設定または継承した拒否ルールを使う場合、Bash の `cwd` は起動ディレクトリに固定する。

元リポジトリの設定を継承したリンク済み worktree では、起動時のブランチへの専用コミットツールも利用できる。
許可するのは、その worktree の index とコミット用一時ファイル、起動時のブランチの ref・reflog と loose object の書き込み。
共有 Git 設定、他ブランチと他 worktree の管理領域には書き込めない。ブランチを切り替えた場合は OMP を起動し直す。

## 安全設定の検証

OMP の起動や `make rebuild` ごとに検証を実行する必要はない。
OMP の安全設定を変えたときや別の Mac で初めて適用するときは、設定を反映してから通常のターミナルで `make omp-check` を実行する。
`make omp-check` は一時ファイルだけを使い、実際の秘密ファイルは読まない。

リンク済み worktree の検証では、インストール済みの OMP を起動し、一時 index の作成と大きな index での選択コミットを試す。
フックが実行されること、対象外のステージ済み変更が残ること、共有 Git 設定に書き込めないことも確認する。

削除・移動の承認も OMP 本体で確認する場合:

```sh
# rebuild 後、既定モデルを選択済みの状態で実行。モデルにはリクエストしない。
omp --no-session --mode rpc --trusted-extension "$PWD/.config/omp/workspace-safety.test.mjs" </dev/null
```

`make omp-check` 内の `check-sandbox.mjs` が `Sandbox could not start` を出したなら、その起動環境では保護付き OMP も起動できない。
既存の sandbox 内から実行すると macOS が二重 sandbox を拒否することがあるため、通常の Herdr ペインでも検証してから適用する。
sandbox を開始できない場合も、`--yolo` や拡張の無効化で回避して運用しない。
