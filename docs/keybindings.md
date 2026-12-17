# キー操作

## Neovim

`<Space>d` は、レジスタやクリップボードを上書きせずに削除する。
ノーマルモードでは後ろにモーションを続ける。`<Space>d40G` なら現在行から 40 行目まで、`<Space>dd` なら現在行、`3<Space>dd` なら現在行から 3 行を削除する。
`<Space>d` のあと少し待つと、which-key に `d` (現在行) と `w` (次の単語まで) の候補が出る。
ビジュアルモードでは `<Space>d` で選択範囲を削除する。

検索欄 (`/`、`?`) とコマンドライン (`:`) では、`<C-a>` で入力の先頭に、`<C-e>` で末尾に移動する。

挿入モードで `<C-n>` を押すと `nvim-cmp` の補完候補が開く。候補が表示済みなら次の候補へ進む。

## Karabiner の右⌘レイヤー

内蔵キーボードの右 `⌘` を押している間は、`;` が `←`、`[` が `↑`、`'` が `↓`、`Enter` が `→` になる。
`Backspace` は `Delete` (カーソルの右側を削除) になる。
右 `⌘` はレイヤー専用で、通常のショートカットは発動しない。
ほかの修飾キーは変換後も残る。たとえば `左⌃ + 左⌥ + 右⌘ + [` は `左⌃ + 左⌥ + ↑` になる。
左 `⌘` と外付けキーボードの `⌘` は通常どおり使える。
設定は [`karabiner.nix`](../nix/home-manager/programs/karabiner.nix) で管理し、`make rebuild PROFILE=...` で反映する。

## OmniWM のウィンドウ配置

Raycast の Window Management に近い操作を [`init.luau`](../.config/omniwm/init.luau) で割り当てている。
Dwindle では、フォーカス中のタイルを左端または右端に置き、残りのタイルを反対側にまとめる。
Niri では、列幅を変えて帯の先頭または末尾へ移す。
フローティング中のウィンドウには、Raycast と同じく画面上の位置とサイズを直接指定する。
ワークスペースにウィンドウが 1 枚しかないときは、フローティングにして指定の位置に置く。
全画面 (`⌃⌘↑`) のウィンドウは、全画面を解除してから配置する。

| キー | 動作 |
| --- | --- |
| `⌃⌘←` / `⌃⌘→` | 幅 1/2 で左端 / 右端へ |
| `⌃⇧⌘←` / `⌃⇧⌘→` | 幅 1/3 で左端 / 右端へ |
| `⌃⌥⌘←` / `⌃⌥⌘→` | 幅 2/3 で左端 / 右端へ |
| `⌃⇧⌘↑` | フローティングにして、今のサイズのまま中央へ |
| `⌃⌥⌘↓` | フローティングにして、幅 1/3・全高で中央へ |
| `⌃⌘↑` | 全画面の切り替え (Maximize 相当。もう一度押すと元に戻る。浮いているウィンドウはタイルに戻してから全画面にする) |
| `⌃⇧⌘↓` | 次のディスプレイへ送る (フォーカスも移る) |
| `⌃⌘↓` | フローティングとタイルを切り替える (中央に浮かせたウィンドウをタイルへ戻す) |

Raycast 側に同じホットキーが残っていると衝突するので外しておく。
`init.luau` を保存すると OmniWM が即座に読み込み直す。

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

キー設定は `omp.nix` が `~/.omp/agent/keybindings.yml` に配置する。変更を反映するには OMP を再起動する。
