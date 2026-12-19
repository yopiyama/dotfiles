#!/usr/bin/env bash
#
# OMP の sandbox に Obsidian vault への書き込みを許可する
# ~/.omp/permissions.d/obsidian-vault を、Obsidian のレジストリから作る。
#
#   scripts/sync-omp-vault.sh
#   scripts/sync-omp-vault.sh --dry-run
#
# - vault は obs.sh と同じく、レジストリで open な vault、無ければ登録順の先頭を使う。
# - 既存の設定は上書きしない。書き込み範囲が黙って変わらないよう、差異は表示だけする。
# - 書けない状況 (Obsidian 未導入など) は表示して正常終了し、make link を止めない。
# - 値の検証は omp.nix の起動ラッパーと同じ条件 (実パス、HOME とその親以外)。
# - macOS 標準の bash 3.2 でも動くように書いている。
set -euo pipefail

DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

skip() { echo "  [SKIP] $*"; exit 0; }
ng() { echo "  [NG]   $*" >&2; exit 0; }

reg="$HOME/Library/Application Support/obsidian/obsidian.json"
[ -f "$reg" ] || skip "Obsidian の vault 登録がありません ($reg)"
command -v jq >/dev/null 2>&1 || skip "jq がないため vault を解決できません"

p="$(jq -r '[.vaults[]? | select(.path)] | (map(select(.open == true)) + .) | .[0].path // empty' "$reg")"
[ -n "$p" ] || skip "Obsidian に vault が登録されていません"
vault="$(cd -P -- "$p" 2>/dev/null && pwd -P)" || skip "vault が見つかりません: $p"

home="$(cd -P -- "$HOME" && pwd -P)"
case "$home/" in
  "$vault/"*) ng "HOME とその親は vault に指定できません: $vault" ;;
esac
[ "$vault" != / ] || ng "/ は vault に指定できません"
case "$vault" in
  *$'\n'*) ng "改行を含む vault パスは指定できません" ;;
esac

state="$home/.omp"
policies="$state/permissions.d"
file="$policies/obsidian-vault"
if [ -L "$state" ] || [ -L "$policies" ] || [ -L "$file" ] || { [ -e "$file" ] && [ ! -f "$file" ]; }; then
  ng "$file とその親はシンボリックリンクにできません"
fi

if [ -f "$file" ]; then
  current="$(cat "$file")"
  if [ "$current" = "$vault" ]; then
    echo "  [OK]   $file ($vault)"
  else
    echo "  [KEEP] $file は既存の ${current} のまま"
    echo "         Obsidian の vault は ${vault}。切り替えるには削除して再実行する"
  fi
  exit 0
fi

echo "  [WRITE] $file <- $vault"
[ "$DRY_RUN" -eq 1 ] && exit 0
mkdir -p "$policies"
printf '%s\n' "$vault" >"$file"
