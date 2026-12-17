# Git worktree の運用

`gwt` で worktree を選び・作り・消し、`worktree-sync` で作成直後の worktree を開発に使える状態にする。
どちらも `make link` で `~/.local/bin/gwt` と `~/.local/bin/worktree-sync` にリンクされ、どの Git リポジトリからも実行できる。
Herdr からは `prefix + Shift-g` で `gwt new` を開ける ([herdr-tmux.md](herdr-tmux.md#worktree-の操作))。

## gwt

引数なしの `gwt` は fzf の picker を開き、各行をメイン worktree からの相対パスで表示する。
`Enter` は選択した worktree をカレントディレクトリにした新しいシェルを開き、`Ctrl-d` は確認のうえ削除する。
`gwt new` 以外の引数付きの `gwt` は `git worktree` にそのまま委譲する。

### PR の表示

一覧の左端には、ブランチに紐づく最新の GitHub PR を表示する。
PR 情報は起動時に対象ブランチをまとめて取得する。

| 表示 | 状態 |
| --- | --- |
| `#1234` | Open または Draft |
| `Closed` | Closed |
| `Merged` | Merged |
| `-` | PR なし、または detached HEAD |
| `?` | `gh` の未導入・認証エラー・通信エラーなどで取得できない |

### 削除 (Ctrl-d)

worktree の削除を確認した後、ローカルブランチも削除するかを選べる。既定ではブランチを残す。
削除前に対象ブランチの PR を再取得し、未作成、Open、Draft、または取得できない場合は、理由と削除対象 (worktree のみ、またはローカルブランチも) を示して続行するか確認する。
ここで続行しなければ、worktree もブランチも残る。
ブランチを削除するのは worktree の削除に成功した後だけで、Git が通常のブランチ削除を拒否した場合は、強制削除するかを別に確認する。
リモートブランチは削除しない。

### 作成 (gwt new)

`gwt new` は fzf で既存ローカルブランチを選ばせ、その worktree を作成する。
`gwt new <branch> [dir]` は旧 `new-worktree` の後継で、指定名の既存ブランチを checkout し、なければブランチと worktree を作成する。
`gwt new` は作成後に `worktree-sync` でローカル設定を同期して終了する。
実行後のカレントディレクトリは元の位置のまま変わらない。

### 作成先

`dir` を省略した場合の作成先は `<root>/<repo>/<branch>` で、ブランチ名の `/` は `-` に置き換える。
`<root>` は次の優先順で決まる。tmux (legacy) の worktree ランチャーも同じ規則を使う。

1. `git config worktree.root` (リポジトリごとに設定できる。相対指定はメイン worktree からの相対)
2. 環境変数 `WORKTREE_ROOT`
3. `~/worktrees`

リポジトリ内への配置は検索・ファイル監視へ別 worktree が混ざるため推奨しない。

```sh
# 例: リポジトリごとに別の共通ルートを使う
git config worktree.root ~/Developer/worktrees
```

## worktree-sync

新しい worktree には次の 2 点が欠けているため、そのままでは開発に使えない。

- gitignore されたファイル (`.env` など) が付いてこない
- パスが変わるので direnv / mise の許可が引き継がれない

`worktree-sync` はこの 2 点を補う。新規 worktree 作成時に `gwt new` と tmux の worktree ランチャーから呼ばれる。
処理は冪等なので、後から `.env` が増えたときなどは手動で再実行すればよい。

```sh
worktree-sync              # カレント worktree を対象にする
worktree-sync --dry-run    # 何をするか見るだけ
```

### 1. ローカル設定のリンク

メイン worktree 側の実体へ symlink を張る。
コピーではないので片方で書き換えれば全 worktree に反映され、古いコピーが残らない (逆に、worktree 側のツールが `.env` を書き換えるとメインにも波及する)。
既に同名のファイル/リンクがあれば触らない。

対象は「メイン worktree にある ignore 済みファイル」のうち、下記パターンに一致したもの。
ignore 判定は `git ls-files --others --ignored` に任せるのでグローバル/ローカルの `.gitignore` を両方見る。
`node_modules/` のようにディレクトリごと ignore されているものは 1 エントリに畳まれるため中まで走査しない。

- デフォルト: `.env` / `*.env` / `.claude/settings.local.json`
- 追加は `git config --add worktree.sync '<パターン>'` (複数指定可。グローバルにも書ける)

パターンはリポジトリルートからの相対パスに対する glob。
`*` は `/` も跨ぐので `*.env` は `apps/web/.env` にも一致する。
`/` を含むパターンは `*/<パターン>` でも照合する。

### 2. direnv allow / mise trust / mise install

- `direnv`: 許可は `.envrc` の絶対パスに紐づくので worktree ごとに取り直しになる。
  `.envrc` があればそれを、なければ `.env` を `direnv allow` する。
  direnv は `.envrc` → `.env` の順で最初に見つけた 1 つだけを読む。`.env` しかないリポジトリでも、手順 1 で張った `.env` のリンクを direnv が未許可 (blocked) として扱うため、`.env` も allow の対象にしている
- `mise`: trust はメイン worktree の同等パスが trust 済みなら共有されるが、paranoid モードでは共有されない (ブランチによって内容が違いうるため)。
  そのため `mise.toml` などがあれば明示的に trust する
- `mise install`: ツールの実体は `~/.local/share/mise/installs` にバージョン単位で置かれて worktree 間で共有されるため、たいていは何もせずにすぐ終わる。
  実際にインストールが走るのはブランチが `mise.toml` のバージョンを上げているときだけ

`worktree-sync` は `.envrc` を無条件に `direnv allow` する。
`.envrc` は direnv が読み込むときに実行されるコードなので、内容を把握していないブランチを checkout した worktree では、そのディレクトリに入る前に `.envrc` の中身を確認すること。
