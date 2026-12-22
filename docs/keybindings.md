# キー操作

## Neovim

`<Space>d` は、レジスタやクリップボードを上書きせずに削除する。
ノーマルモードでは後ろにモーションを続ける。`<Space>d40G` なら現在行から 40 行目まで、`<Space>dd` なら現在行、`3<Space>dd` なら現在行から 3 行を削除する。
`<Space>d` のあと少し待つと、which-key に `d` (現在行) と `w` (次の単語まで) の候補が出る。
ビジュアルモードでは `<Space>d` で選択範囲を削除する。

検索欄 (`/`、`?`) とコマンドライン (`:`) では、`<C-a>` で入力の先頭に、`<C-e>` で末尾に移動する。

LSP のシンボル検索は、現在のファイルなら `<Space>fs`、ワークスペース全体なら `<Space>fS` (大文字の `S`)。
Telescope の検索欄に関数名や変数名を入力する。

挿入モードで `<C-n>` を押すと `nvim-cmp` の補完候補が開く。候補が表示済みなら次の候補へ進む。

### マーク

ノーマルモードで使う。`a` はマーク名の例。

- `ma`：カーソル位置にマーク `a` を付ける。
- `<Space>m`：Telescope でマークを検索し、`Enter` で選んだ位置へ移動する。`:marks` は一覧の表示だけ。
- `<Space>dm`：Telescope で英字のマークを検索し、`Enter` で選んだ 1 件を削除する。`Esc` で取り消す。
- `'a`：マーク `a` の行の最初の非空白文字へ移動する。`` `a `` または `<Space>Ma` は記録した行と列へ移動する。

小文字のマークはファイルごとに保持され、大文字のマークはファイルをまたいで使える。
`<Space>fk` はキーマップの一覧なので、標準操作の `ma` は表示されない。

## Karabiner の右⌘レイヤー

内蔵キーボードの右 `⌘` を押している間は、`;` が `←`、`[` が `↑`、`'` が `↓`、`Enter` が `→` になる。
`Backspace` は `Delete` (カーソルの右側を削除) になる。
右 `⌘` はレイヤー専用で、通常のショートカットは発動しない。
ほかの修飾キーは変換後も残る。たとえば `左⌃ + 左⌥ + 右⌘ + [` は `左⌃ + 左⌥ + ↑` になる。
左 `⌘` と外付けキーボードの `⌘` は通常どおり使える。
設定は [`karabiner.nix`](../nix/home-manager/programs/karabiner.nix) で管理し、`make rebuild PROFILE=...` で反映する。

## Herdr (prefix = Ctrl-P)

Herdr で割り当てたキーは次のとおり。tmux からの移行の経緯と制約は [herdr-tmux.md](herdr-tmux.md)。

| キー | Herdr の操作 |
| --- | --- |
| `prefix + C-o` | `projects.json` のプロファイル picker (workspace/tab/pane を生成) |
| `prefix + C-w` | 既存 Git worktree の native picker |
| `prefix + C-d` | 既存 Git worktree の native remove (ブランチは削除しない) |
| `prefix + Shift-g` | 既存ローカルブランチの worktree を `gwt new` の popup で作成 (作成後にローカル設定も同期) |
| `prefix + C-c` | 新しい workspace |
| `prefix + C-r` | workspace の rename |
| `prefix + s` | workspace/session navigator |
| `prefix + w` | workspace picker |
| `prefix + c/n/p/1..9` | tab の作成・移動 |
| `prefix + \` / `prefix + -` | pane を縦 / 横に分割 |
| `prefix + h/j/k/l` | pane 移動 |
| `prefix + H/J/K/L` | pane resize (`prefix + r` は Herdr の resize mode) |
| `prefix + z` | pane の zoom |
| `prefix + C-↑` / `prefix + C-↓` | 前 / 次の agent へ |
| `prefix + Alt-1..9` | 番号で agent にフォーカス |
| `prefix + [` | copy mode |
| `prefix + e` | scrollback をエディタで開く |
| `prefix + q` | detach |
| `prefix + Shift-r` | 設定の再読み込み |
| `prefix + Shift-s` | 設定画面 |

## tmux (legacy)

| キー | スクリプト | 一覧に出るもの |
| --- | --- | --- |
| `prefix + C-p` | `.tmux/launch_project.sh` | `projects.json` の `projects[]` |
| `prefix + C-w` | `.tmux/worktree_session.sh` | カレントペインのリポジトリの git worktree (`C-d` で削除) |

ランチャーの挙動は [herdr-tmux.md](herdr-tmux.md#tmux-legacy)。

## OMP

| キー | 動作 |
| --- | --- |
| `Cmd+Enter` | 入力を送信する (既定の `Enter` から変更) |
| `Enter` / `Shift+Enter` / `Ctrl+J` | 改行する |
| `F6` / `Shift+F6` | モデルを次 / 前へ切り替える (Herdr の prefix `Ctrl-P` との衝突を避けるため既定から変更) |
| `Alt+M` | モデルの役割の割り当て (`/model` と同じ) |
| `Ctrl+↑` / `Ctrl+↓` | 承認プロンプトの詳細 (`Ctrl+O` で展開) やリストを 1 ページ上 / 下へスクロールする (`PageUp` / `PageDown` も有効)。入力欄に下書きがあるとキーは下書きの編集に回る |

キー設定は `omp.nix` が `~/.omp/agent/keybindings.yml` に配置する。変更を反映するには OMP を再起動する。
