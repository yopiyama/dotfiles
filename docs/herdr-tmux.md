# Herdr と tmux

キー操作の一覧は [keybindings.md](keybindings.md#herdr-prefix--ctrl-p)。

## Herdr

Herdr は Nix の flake input `github:herdrdev/herdr/<tag>` としてリリースタグで導入し、新しいタグへの更新は Dependabot が行う。
設定は `.config/herdr/config.toml`、自作ランチャーは `.config/herdr/scripts/` に置き、いずれも `make rebuild PROFILE=...` で `~/.config/herdr/` へ配置される。

### tmux からの移行

`projects.json` は tmux と共用する。
Herdr には tmux の session/window/pane を直接復元する機能がない。
そのため既存の tmux セッションはそのまま残り、Herdr 側で同じディレクトリの workspace を新規作成する。
Git worktree、`.env` の同期、`gwt` や `worktree-sync` などのコマンドは multiplexer に依存しないので、引き続き利用できる。

tmux の `prefix = C-p` と `prefix + C-p` の組み合わせは登録できない。
Herdr が prefix の二度押しを、`Ctrl-P` そのものをアプリへ送る用途に予約しているためである。
そのためプロジェクト picker だけ `prefix + C-o` に置き換えている。

### worktree の操作

`prefix + Shift-g` は Herdr 組み込みの作成ではなく `gwt new` ([worktree.md](worktree.md)) を popup で開く。
Herdr 組み込みの作成には作成後のフックがないため、`gwt new` を使ってローカル設定も同期する。
popup で作れるのは既存ローカルブランチの worktree だけで、新しいブランチはシェルで `gwt new <branch>` を使う。

既存 worktree を開く操作と削除は Herdr 組み込みの picker と remove をそのまま使う。
Herdr の remove ではブランチを削除しない。
作成先は `~/worktrees` 配下で共通化している (Herdr の `[worktrees].directory` も `~/worktrees`)。

## tmux (legacy)

旧 tmux 用の設定・スクリプトも互換確認用として残しているが、通常の起動は Herdr を使う。
以下は tmux を手動で使う場合の仕様である。

`prefix + C-p` (プロジェクト) と `prefix + C-w` (worktree) のランチャーは、どちらも fzf の popup を出し、選んだものに対応する tmux セッションへ移動する。
既に同じセッションがあれば作り直さず attach (tmux 内なら switch-client) するだけ。
ウィンドウ構成は `~/.tmux/projects.json` (`.tmux/projects.json.sample` からコピー) で定義する。
セッション生成の実処理は `.tmux/lib/tmux_session.sh` に共通化してある。

### worktree ランチャー

一覧は `git worktree list` から作る。
git は登録済み worktree の実パスを記録しているので、`~/worktrees/` でも任意の既存配置でも置き場所を問わず一覧に出る (ディレクトリを走査しないので探索パスの設定は要らない)。

- セッション名はメイン worktree が `<repo>`、それ以外が `<repo>@<ブランチ名>`。
  `:` `.` `/` は tmux のターゲット指定と衝突するので `-` に置き換える
- worktree との対応はセッションオプション `@worktree_path` で保持する。名前ではなくパスで突き合わせるので、セッションをリネームしても同じ worktree を開き直せる
- 一覧は `<マーク> <ブランチ名> │ <パス>` の 3 列。`*` は「そのセッションが既にある」印。
  ブランチ名は 60 文字固定で、超過分は末尾を `…` に置き換える。パス列は残りの端末幅を使う。
  パスはメイン worktree からの相対 (`./`, `../`) で見せ、メイン worktree の行だけ相対表示の基準として絶対パスを出す
- ウィンドウ構成は `defaults.windows` だけを使う (なければ `shell` 1 枚)。
  `projects[]` は同じ `path` に複数のプロファイルを登録できる (同じリポジトリに Local Server と Workspace がある等) ため、パスからプロジェクトを一意に決められない

`C-d` を押すと、その worktree を削除する (`Enter` は従来どおり open / attach)。
確認したうえで `git worktree remove` し、`@worktree_path` で紐づく tmux セッションも閉じる。
未コミットの変更や untracked ファイルがあると git が止めるので、その場合だけ強制削除するかを改めて聞く (`worktree_sync.sh` が張った symlink は ignore 済みなので妨げにならない)。
削除後は一覧を作り直して選択に戻るので、続けて削除できる。
ブランチは削除しない。別の worktree で作業を続けることがあるためである。不要なら、表示されるコマンドで削除する。

`+ 新規 worktree を作成` を選ぶとブランチ名を聞き、`git worktree add` してからセッションを開く (既存ブランチならそれを checkout し、なければ新規ブランチを作る)。
作成後に `worktree-sync` を実行する ([worktree.md](worktree.md#worktree-sync))。
置き場所は `gwt new` と同じ規則で決まる ([worktree.md](worktree.md#作成先))。
