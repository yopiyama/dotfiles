{
  description = "yopiyama's dotfiles";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

    nix-darwin = {
      url = "github:LnL7/nix-darwin";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    home-manager = {
      url = "github:nix-community/home-manager";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    # リリースタグで指定し、Dependabot が新しいタグへ ref を更新する。
    herdr = {
      url = "github:herdrdev/herdr/v0.9.5";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    # Agent Skills を Nix store に固定し、Home Manager から Codex へ配置する。
    agent-skills = {
      url = "github:Kyure-A/agent-skills-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    # flake ではないスキル配布リポジトリ。更新は flake.lock で固定する。
    mattpocock-skills = {
      url = "github:mattpocock/skills";
      flake = false;
    };

    # Obsidian の公式オープン形式を扱うスキル。運用上の安全な CLI 操作は
    # リポジトリ内の wrapper で別途管理するため、obsidian-cli は有効化しない。
    # 旧 kepano/obsidian-skills の移転先。
    obsidian-skills = {
      url = "github:obsidianmd/obsidian-skills";
      flake = false;
    };

    # 日本語技術文書の規範。指定 gist の revision を lock で固定する。
    k16shikano-japanese-tech-writing = {
      url = "git+https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d.git";
      flake = false;
    };

    # OMP 用スキルの配布元。crit の CLI 本体は Homebrew で入れる。
    crit = {
      url = "github:tomasz-tomczyk/crit";
      flake = false;
    };
    ponytail = {
      url = "github:DietrichGebert/ponytail";
      flake = false;
    };
    yomiyasu = {
      url = "github:nanaism/yomiyasu";
      flake = false;
    };

    # Neovim のアクティブファイルを OMP に渡す拡張。nvim 側のプラグイン
    # (.config/nvim/lua/plugins/omp.lua) と同じリリースタグに揃える。
    omp-nvim = {
      url = "github:rauls-kjarners/omp.nvim/v3.0.0";
      flake = false;
    };
  };

  outputs = inputs@{ nixpkgs, nix-darwin, home-manager, herdr, agent-skills, ... }:
    let
      mkSystem = { profile, username }: nix-darwin.lib.darwinSystem {
        system = "aarch64-darwin";
        specialArgs = { inherit profile username; };
        modules = [
          ./system.nix
          ./homebrew.nix
          ./shortcuts.nix
          ./hosts/${profile}.nix
          home-manager.darwinModules.home-manager
          {
            home-manager.useGlobalPkgs = true;
            home-manager.useUserPackages = true;
            home-manager.sharedModules = [
              agent-skills.homeManagerModules.default
            ];
            # scripts/link.sh の symlink 等、既存ファイルと衝突した場合はエラーで止めず
            # *.bak にリネームしてから home-manager 管理下に置き換える
            # (両層で同じパスを管理すると symlink が黙って退避されるので注意)
            home-manager.backupFileExtension = "bak";
            home-manager.extraSpecialArgs = {
              inherit inputs username;
              herdrPackage = herdr.packages.aarch64-darwin.default;
            };
            home-manager.users.${username} = import ../home-manager/home.nix;
          }
        ];
      };
    in {
      darwinConfigurations = {
        personal = mkSystem { profile = "personal"; username = "yopiyama"; };
        work = mkSystem { profile = "work"; username = "yoshiyama"; };
      };
    };
}
