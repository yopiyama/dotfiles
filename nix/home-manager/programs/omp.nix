{ inputs, lib, pkgs, username, ... }:

let
  # 本体は Homebrew (homebrew.nix) で最新版に追従する。PATH に出さず、このラッパーからだけ起動する。
  upstreamOmp = "/opt/homebrew/opt/omp/bin/omp";
  # v19.4.9 の packages/tui/src/theme/data/defaults.json にある dark-terminal をベースに、
  # 本文より弱い文字色だけを明るくする。
  darkTerminal = builtins.fromJSON (builtins.readFile ../../../.config/omp/themes/dark-terminal.json);
  readableTheme = darkTerminal // {
    name = "dark-terminal-readable";
    vars = darkTerminal.vars // { dimGray = "#a6a6a6"; };
    colors = darkTerminal.colors // {
      syntaxOperator = "dimGray";
      syntaxPunctuation = "dimGray";
      statusLineSep = "dimGray";
    };
  };
  # OMP は他エージェントのユーザー設定を読まないため、使うスキルだけを宣言して読み込ませる。
  # 配布元は flake input で、make update で最新版になる。
  skillsFrom = root: map (name: { inherit name; path = root + "/${name}"; });
  # Codex と共有する自作スキルの SKILL.md。~/.codex/skills/<name>/ のスクリプトを指す
  # 記述を skill://<name>/ に置き換え、OMP のスキルディレクトリ内のスクリプトを使わせる。
  codexSkillMd = name: {
    name = "${name}/SKILL.md";
    path = pkgs.writeText "${name}-SKILL.md" (
      builtins.replaceStrings [ "~/.codex/skills/" ] [ "skill://" ]
        (builtins.readFile (../../../.codex/skills + "/${name}/SKILL.md"))
    );
  };
  # スクリプトの実体は Claude 用と共有する。
  claudeScript = name: path: { inherit name; path = ../../../.claude/skills + "/${path}"; };
  ompSkills = pkgs.linkFarm "omp-skills" (
    skillsFrom (inputs.mattpocock-skills + "/skills/productivity") [
      "grill-me"
      # grill-me は grilling を呼び出す入口なので、単体では機能しない。
      "grilling"
    ]
    # Vault の操作は obsidian-safe-ops に任せ、記法・形式のスキルだけを使う。
    ++ skillsFrom (inputs.obsidian-skills + "/plugins/obsidian/skills") [
      "obsidian-markdown"
      "obsidian-bases"
      "json-canvas"
    ]
    # crit が OMP 向けに配布しているスキル。Claude Code のプランレビュー hook は OMP にない。
    ++ skillsFrom (inputs.crit + "/integrations/omp/skills") [ "crit" "crit-cli" "crit-story" ]
    # 拡張は読み込まず、スキルとして必要なときだけ呼び出す。
    ++ skillsFrom (inputs.ponytail + "/skills") [
      "ponytail"
      "ponytail-audit"
      "ponytail-debt"
      "ponytail-gain"
      "ponytail-help"
      "ponytail-review"
    ]
    ++ skillsFrom (inputs.yomiyasu + "/skills") [ "yomiyasu" ]
    ++ [
      {
        name = "japanese-tech-writing/SKILL.md";
        path = inputs."k16shikano-japanese-tech-writing" + "/SKILL.md";
      }
      (codexSkillMd "obsidian-safe-ops")
      (claudeScript "obsidian-safe-ops/scripts/obs.sh" "connect-obsidian/scripts/obs.sh")
      (codexSkillMd "pr-comments")
      (claudeScript "pr-comments/scripts/fetch-pr-comments.sh" "pr-comments/scripts/fetch-pr-comments.sh")
      # obs.sh は自身の位置から ../../obsidian-safe-ops/scripts/obs.sh として解決する。
      (claudeScript "pr-comments/scripts/pr-task-notes.sh" "pr-comments/scripts/pr-task-notes.sh")
      (codexSkillMd "pr-review-triage")
      (claudeScript "pr-review-triage/scripts/fetch-pr-comments.sh" "pr-comments/scripts/fetch-pr-comments.sh")
    ]
  );
  mcpConfig = (pkgs.formats.json { }).generate "omp-mcp.json" {
    mcpServers.ctxpack.command = "/opt/homebrew/bin/ctxpack-mcp";
    mcpServers.aws-mcp = {
      type = "http";
      url = "https://aws-mcp.ap-northeast-1.api.aws/mcp?oauth=initialize";
    };
    mcpServers.notion = {
      type = "http";
      url = "https://mcp.notion.com/mcp";
    };
  };
  safetyExtension = ../../../.config/omp/safety.ts;
  workspaceExtension = ../../../.config/omp/workspace-safety.ts;
  approvalExtension = ../../../.config/omp/approval-safety.ts;
  commitExtension = ../../../.config/omp/commit.ts;
  herdrExtension = inputs.herdr + "/src/integration/assets/omp/herdr-agent-state.ts";
  ompNvimExtension = inputs.omp-nvim + "/src/extension.ts";
  secretsPolicy = builtins.readFile ../../../.config/omp/secrets.sb;
  sandboxProfile = pkgs.writeText "omp-workspace.sb" (
    secretsPolicy + builtins.readFile ../../../.config/omp/workspace.sb
  );
  # コミット拡張と Lefthook の変更検知にも Seatbelt と同じ機密パスの条件を使う。
  secretPathPattern = builtins.head (lib.findFirst (match: match != null)
    (throw "Missing secret filename filter in OMP sandbox policy")
    (map (builtins.match ''[[:space:]]*\(regex #"([^"]+)"\)\)'') (lib.splitString "\n" secretsPolicy)));
  changesetSignature = "func (r *Repo) Changeset() (map[string]string, error) {";
  changesetLoop = "\tfor _, status := range statuses {\n\t\tif status.Index == 'D' || status.Worktree == 'D' {";
  safeLefthook = pkgs.lefthook.overrideAttrs (old: {
    postPatch = (old.postPatch or "") + ''
      substituteInPlace internal/git/repo.go \
        --replace-fail ${lib.escapeShellArg changesetSignature} \
          ${lib.escapeShellArg "var ompProtectedPath = regexp.MustCompile(${builtins.toJSON secretPathPattern})\n\n${changesetSignature}"} \
        --replace-fail $'\t"fmt"\n' $'\t"fmt"\n\t"os"\n' \
        --replace-fail ${lib.escapeShellArg changesetLoop} \
          ${lib.escapeShellArg ("\tfor _, status := range statuses {\n"
            + "\t\tif ompProtectedPath.MatchString(status.Path) {\n\t\t\tcontinue\n\t\t}\n"
            + "\t\tif status.Index == 'D' || status.Worktree == 'D' {")} \
        --replace-fail $'\t\tif isDir, _ := afero.IsDir(r.Fs, filepath.Join(r.Paths.Root, status.Path)); isDir {\n\t\t\tchangeset[status.Path] = "directory"\n\t\t\tcontinue\n\t\t}' \
          ${lib.escapeShellArg ''
            filename := filepath.Join(r.Paths.Root, status.Path)
            if links, ok := r.Fs.(afero.Symlinker); ok {
              stat, _, err := links.LstatIfPossible(filename)
              if os.IsNotExist(err) {
                changeset[status.Path] = "deleted"
                continue
              }
              if err != nil {
                return nil, err
              }
              switch {
              case stat.Mode()&os.ModeSymlink != 0:
                target, err := links.ReadlinkIfPossible(filename)
                if err != nil {
                  return nil, err
                }
                changeset[status.Path] = "symlink:" + target
                continue
              case stat.IsDir():
                changeset[status.Path] = "directory"
                continue
              case !stat.Mode().IsRegular():
                changeset[status.Path] = "special:" + stat.Mode().Type().String()
                continue
              }
            } else if isDir, _ := afero.IsDir(r.Fs, filename); isDir {
              changeset[status.Path] = "directory"
              continue
            }
          ''}
      substituteInPlace internal/git/wrapper/hash_objects.go \
        --replace-fail '"hash-object", "--"' '"hash-object", "--no-filters", "--"'
    '';
  });
  ompLefthook = pkgs.writeShellScript "omp-lefthook" ''
    # 選択コミットの一時 index では、共有 stash と作業ツリーからの再ステージを使わない。
    case "$1:$2:''${GIT_INDEX_FILE##*/}:''${DOTFILES_OMP_SELECTIVE_COMMIT-}" in
      run:pre-commit:next-index-*.lock:1)
        set -- "$@" --no-auto-install --no-stage-fixed --fail-on-changes
        ;;
    esac
    exec ${lib.getExe safeLefthook} "$@"
  '';
  protectedOmp = pkgs.writeShellScriptBin "omp" ''
    set -e
    workspace="$(pwd -P)"
    home="$(cd -P -- "$HOME" && pwd -P)"
    state="$home/.omp"
    temp="$(cd -P -- "$(/usr/bin/getconf DARWIN_USER_TEMP_DIR)" && pwd -P)"
    policies="$state/permissions.d"
    project_policy="$policies$workspace.yml"
    case "$home/" in
      "$workspace/"*) echo "omp: start in a project directory, not HOME or its ancestor" >&2; exit 1 ;;
    esac
    case "$workspace/" in
      //|"$state/"*) echo "omp: invalid workspace: $workspace" >&2; exit 1 ;;
    esac
    if [[ "$temp" != /private/var/folders/*/T || -L "$state" || -L "$policies" ]]; then
      echo "omp: unsafe temporary or state directory" >&2
      exit 1
    fi
    vault="$workspace"
    vault_config="$policies/obsidian-vault"
    if [[ -L "$vault_config" || ( -e "$vault_config" && ! -f "$vault_config" ) ]]; then
      echo "omp: $vault_config must be a regular file, not a symbolic link" >&2
      exit 1
    fi
    if [[ -f "$vault_config" ]]; then
      vault="$(<"$vault_config")"
      if [[ "$vault" != /* || "$vault" == / || "$home/" == "$vault/"* ||
            "$vault" == *$'\n'* || ! -d "$vault" ||
            "$(${pkgs.coreutils}/bin/realpath -e -- "$vault")" != "$vault" ]]; then
        echo "omp: $vault_config must contain one physical vault path, not HOME or its ancestor" >&2
        exit 1
      fi
    fi
    go_mod_cache="$state/cache/go-mod"
    if [[ "$(${pkgs.coreutils}/bin/realpath -m -- "$go_mod_cache")" != "$go_mod_cache" ]]; then
      echo "omp: Go module cache must be a physical path: $go_mod_cache" >&2
      exit 1
    fi
    # SumDB の最新ヘッドは GOMODCACHE ではなく GOPATH/pkg/sumdb に保存される。
    export XDG_CACHE_HOME="$state/cache/xdg" GOCACHE="$state/cache/go-build" GOMODCACHE="$go_mod_cache"
    export GOPATH="$state/cache/go-path"
    export GOLANGCI_LINT_CACHE="$state/cache/golangci-lint" MISE_CACHE_DIR="$state/cache/mise" DENO_DIR="$state/cache/deno"
    # 空または区切りだけの GOPROXY は有効な接続先にならない。off や明示的な社内プロキシは保持。
    if [[ "''${GOPROXY-}" =~ ^[,\|[:space:]]*$ ]]; then
      export GOPROXY=https://proxy.golang.org,direct
    fi
    # 継承した Lefthook 2.1.1 はパイプ経由でも PTY を開こうとする。
    export LEFTHOOK_BIN="${ompLefthook}"
    export DOTFILES_OMP_GIT=${lib.escapeShellArg (lib.getExe pkgs.git)}
    export DOTFILES_OMP_PROTECTED_PATH=${lib.escapeShellArg secretPathPattern}
    git_info() (
      unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_NAMESPACE
      exec ${lib.getExe pkgs.git} "$@"
    )
    regex_literal() {
      printf '%s' "$1" | /usr/bin/sed 's/[][\\.^$*+?(){}|]/\\&/g'
    }
    commit_write='^$'
    commit_parents='^$'
    enable_worktree_commit() {
      local backlink branch path admin objects ref reflog parents
      [[ -f "$workspace/.git" && ! -L "$workspace/.git" &&
        "$git_dir" == "$common_dir/worktrees/"* && "''${git_dir#"$common_dir/worktrees/"}" != */* &&
        -f "$git_dir/gitdir" && ! -L "$git_dir/gitdir" ]] || return 1
      backlink="$(<"$git_dir/gitdir")"
      [[ "$backlink" == /* ]] || backlink="$git_dir/$backlink"
      [[ "$(${pkgs.coreutils}/bin/realpath -e -- "$backlink")" == "$workspace/.git" &&
        "$(git_info rev-parse --show-ref-format)" == files ]] || return 1
      branch="$(git_info symbolic-ref --quiet --no-recurse HEAD)" || return 1
      [[ "$branch" == refs/heads/* ]] && git_info check-ref-format "$branch" || return 1
      for path in "$git_dir" "$git_dir/logs/HEAD" "$common_dir/objects" \
        "$common_dir/$branch" "$common_dir/logs/$branch"; do
        [[ "$(${pkgs.coreutils}/bin/realpath -m -- "$path")" == "$path" ]] || return 1
      done

      admin="$(regex_literal "$git_dir")"
      objects="$(regex_literal "$common_dir/objects")"
      ref="$(regex_literal "$common_dir/$branch")"
      reflog="$(regex_literal "$common_dir/logs/$branch")"
      # Seatbelt の regex には POSIX 文字クラスや {n} を使わない。
      local admin_files='index([.]lock)?|HEAD[.]lock|logs/HEAD([.]lock)?|COMMIT_EDITMSG|omp-commit-[0-9a-f-]+[.]index([.]lock)?|next-index-[0-9]+[.]lock([.]lock)?'
      local tmp_object='[.]tmp[A-Za-z0-9]+|tmp_obj_[A-Za-z0-9]+'
      local hex='[0-9a-f]' sha1 sha256_tail
      # loose object の先頭 2 桁はディレクトリ名。ファイル名は 38 桁か 62 桁。
      printf -v sha1 "%.0s$hex" {1..38}
      printf -v sha256_tail "%.0s$hex" {1..24}
      commit_write="^($admin/($admin_files)|$ref([.]lock)?|$reflog([.]lock)?|$objects/($tmp_object|$hex$hex(/($sha1($sha256_tail)?|$tmp_object))?))$"
      # packed refs や新規 reflog に必要な親ディレクトリだけ作成可能にする。
      for path in "$common_dir/$branch" "$common_dir/logs/$branch" "$git_dir/logs/HEAD"; do
        parents="''${path%/*}"
        while [[ "$parents" == "$common_dir/"* && ! -d "$parents" ]]; do
          commit_parents+="|^$(regex_literal "$parents")$"
          parents="''${parents%/*}"
        done
      done
    }
    launch_config=()
    unset DOTFILES_OMP_PROJECT_POLICY
    if [[ -f "$project_policy" ]]; then
      export DOTFILES_OMP_PROJECT_POLICY=1
      launch_config=(--config "$project_policy")
    fi
    if [[ -d "$policies" ]] && git_dirs="$(git_info rev-parse \
      --path-format=absolute --absolute-git-dir --git-common-dir 2>/dev/null)"; then
      git_dir="''${git_dirs%%$'\n'*}"
      common_dir="''${git_dirs#*$'\n'}"
      if [[ "$git_dir" != "$common_dir" && "$common_dir" == */.git ]]; then
        repo_policy="$policies''${common_dir%/.git}.yml"
        if [[ -f "$repo_policy" ]]; then
          if [[ "$(${pkgs.coreutils}/bin/realpath -e -- "$repo_policy")" != "$repo_policy" ]]; then
            echo "omp: inherited policy must be a physical path under $policies: $repo_policy" >&2
            exit 1
          fi
          # 子プロセスから変更できない permissions.d 内で、拒否だけを原子的に更新する。
          inherited_policy="''${repo_policy%.yml}.worktree-deny.json"
          policy_tmp="$(/usr/bin/mktemp "$inherited_policy.XXXXXX")"
          trap '/bin/rm -f -- "$policy_tmp"' EXIT
          ${lib.getExe pkgs.yq-go} -o=json '
            [(.bash.patterns // [])[] | select((.approval | downcase | trim) == "deny")]
            | if length > 0 then {"bash":{"patterns":.}} else {} end
          ' "$repo_policy" > "$policy_tmp"
          ${pkgs.coreutils}/bin/mv -fT -- "$policy_tmp" "$inherited_policy"
          trap - EXIT
          # OMP は後の overlay の Bash パターンを先頭に置く。
          enable_worktree_commit || :
          launch_config+=(--config "$inherited_policy")
          export DOTFILES_OMP_PROJECT_POLICY=1
        fi
      fi
    fi
    export DOTFILES_OMP_WORKSPACE="$workspace" TMPDIR="$temp"
    exec /usr/bin/sandbox-exec \
      -D "WORKSPACE=$workspace" -D "STATE=$state" -D "TEMP=$temp" \
      -D "OBSIDIAN_VAULT=$vault" \
      -D "POLICIES=$policies" -D "COMMIT_WRITE=$commit_write" -D "COMMIT_PARENTS=$commit_parents" \
      -f ${sandboxProfile} ${upstreamOmp} \
      --trusted-extension ${safetyExtension} --trusted-extension ${workspaceExtension} \
      --trusted-extension ${approvalExtension} --trusted-extension ${commitExtension} \
      --trusted-extension ${herdrExtension} --trusted-extension ${ompNvimExtension} \
      "''${launch_config[@]}" "$@"
  '';
in
{
  home.packages = [ protectedOmp ];

  # 書き込み可能な実ファイルとして config.yml と mcp.json を配置する。OMP は設定の書き換え時に
  # ロックを取るため、読み取り専用の store symlink にはしない。
  # /settings や /mcp 等での変更は次回 rebuild でこの宣言に戻る。
  home.activation.ompConfig = let
    settings = {
      skills.customDirectories = [ "${ompSkills}" ];
      defaultThinkingLevel = "high";
      session.worktreeScope = "directory";
      # 公式の /commit と eval commit は使わず、公開 API の拡張だけを有効にする。
      commit.enabled = false;

      theme.dark = readableTheme.name;
      composer.shape = "claude";
      symbolPreset = "ascii";

      # write モードは computer の読み取り（スクリーンショット・AX）を自動承認し、入力・変更だけ確認する。
      # tools.approval.computer は区分を問わず一律に効くため使わない。その他の exec 区分は個別に許可する。
      # Bash の拒否ルールが及ばない eval の破壊的操作は safety.ts がコードを検査して拒否し、
      # 書き込み先は Seatbelt が制限する。Bash の危険パターン（curl | sh など）は確認される。
      tools.approvalMode = "write";
      tools.approval = {
        edit = "allow";
        bash = "allow";
        eval = "allow";
        browser = "allow";
        commit = "allow";
        task = "allow";
        # Codex と同じく ctxpack は pack / pack_content / stats だけを都度確認で使う。
        mcp__ctxpack_pack = "prompt";
        mcp__ctxpack_pack_content = "prompt";
        mcp__ctxpack_stats = "prompt";
        mcp__ctxpack_reset_stats = "deny";
      };

      # eval の computer プレリュードでデスクトップを操作する。前面の操作を奪う
      # computer.control は承認モードに関係なく都度確認される。
      computer.enabled = true;

      bash = {
        allowCompoundCommands = true;
        patterns =
          map (match: { inherit match; approval = "deny"; }) [
            "find * -delete*"
            "gh pr merge"
            "gh pr merge *"
            "gh pr close"
            "gh pr close *"
          ]
          ++ map (match: { inherit match; approval = "prompt"; }) [
            # メッセージは可変。メッセージより後ろのオプションは自動許可しない。
            "git commit * -*"
            "git stash push * -*"
          ]
          ++ map (match: { inherit match; approval = "allow"; }) [
            "git status"
            "git status --short"
            "git status --short --branch"
            "git status -sb"
            "git log"
            "git log --oneline"
            "git log --oneline --decorate"
            "git log -8 --oneline --decorate"
            "git diff --no-ext-diff --no-textconv"
            "git diff --no-ext-diff --no-textconv --cached"
            "git show --no-ext-diff --no-textconv"
            "git show --no-ext-diff --no-textconv --stat"
            "git ls-files"
            "git rev-parse --show-toplevel"
            "git branch --list"
            "git worktree list"
            "git stash list"
            "git stash"
            "git stash push"
            "git stash push -m *"
            "git fetch"
            "git fetch origin"
            "git fetch origin main"
            "git fetch -- origin *"
            "git add ."
            "git add -A"
            "git add -- *"
            "git commit -m *"
            "pwd"
            "uname -sm"
            "which go"
            "mise ls"
            "mise which go"
            "ghq list"
          ]
          ++ builtins.concatMap (command: [
            { match = command; approval = "allow"; }
            { match = "${command} *"; approval = "allow"; }
          ]) [
            "gh pr view"
            "gh pr list"
            "gh pr diff"
            "gh pr checks"
            "gh issue view"
            "gh repo view"
            "gh release view"
            "gh run list"
            "gh run view"
            "gh workflow list"
            "gh workflow view"
          ];
      };

      task = {
        maxConcurrency = 4;
        isolation.enabled = true;
      };

      # 認証とモデル選択後に /advisor on で有効化する。
      advisor.enabled = false;
      # ツール不具合の自動報告は明示的に無効化する。
      dev.autoqa = false;
    } // lib.optionalAttrs (username == "yoshiyama") {
      # work で選択済みのモデルと完了済みの初期セットアップを保持する。
      modelRoles.default = "anthropic/claude-opus-5-5";
      setupVersion = 3;
      disabledExtensions = [ "context-file:project:copilot-instructions.md" ];
    };
  in lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    run mkdir -p "$HOME/.omp/agent"
    run install -m 600 ${(pkgs.formats.yaml { }).generate "omp-config.yml" settings} "$HOME/.omp/agent/config.yml"
    run install -m 600 ${mcpConfig} "$HOME/.omp/agent/mcp.json"
  '';

  # AGENTS.md は task subagent に渡らないため、共通の作業ルールは RULES.md に置く。
  home.file.".omp/agent/RULES.md".source = ../../../.config/omp/RULES.md;
  home.file.".omp/agent/themes/${readableTheme.name}.json".text = builtins.toJSON readableTheme;

  # 信頼する拡張はラッパーから明示的に読み込む。ロードに失敗したら起動しない。
  # Herdr の導入状態の検出と、拡張への安定したパスも従来どおり維持する。
  home.file.".omp/agent/extensions/herdr-omp-agent-state.ts".source = herdrExtension;
  home.file.".omp/agent/extensions/safety.ts".source = safetyExtension;

  # Herdr の prefix (Ctrl+P) を OMP が必要としないよう、モデル循環を F6 へ移す。
  home.file.".omp/agent/keybindings.yml".source =
    (pkgs.formats.yaml { }).generate "omp-keybindings.yml" {
      "app.model.cycleForward" = "F6";
      "app.model.cycleBackward" = "Shift+F6";
      # Cmd+Enter で送信し、Enter / Shift+Enter は改行にする。
      # キー ID は内部で super+* 表記 (cmd は別名として解決されない)。
      "tui.input.submit" = "Super+Enter";
      "tui.input.newLine" = [ "Enter" "Shift+Enter" "Ctrl+J" ];
      # 承認プロンプトの詳細 (Ctrl+O で展開) は tui.select.pageUp/pageDown でスクロールする。
      # PageUp/PageDown は手元のキーボードで押しにくいため Ctrl+Up / Ctrl+Down を足す。
      # 下部のキーヒントは各アクションの先頭のキーを表示するので、Ctrl+Up / Ctrl+Down を先に書く。
      # tui.select.* はピッカー・設定・ask フォームなど全リスト共通で、そこでも Ctrl+Up / Ctrl+Down がページ送りになる。
      # 既定の app.transcript.lineUp/lineDown (Ctrl+Up/Down) は tui.screen = fullscreen でだけ効き、
      # 承認プロンプトが出ている間は、承認プロンプトが先にキーを受け取る。
      "tui.select.pageUp" = [ "Ctrl+Up" "PageUp" ];
      "tui.select.pageDown" = [ "Ctrl+Down" "PageDown" ];
    };
}
