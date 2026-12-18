-- OMP に現在のファイルとカーソル行 (ビジュアル選択中は行範囲) を渡す。
-- OMP 側の拡張は omp.nix が flake input `omp-nvim` から読み込む。
-- tag は nix/nix-darwin/flake.nix の omp-nvim の ref と揃える。
return {
    "rauls-kjarners/omp.nvim",
    tag = "v3.0.0",
    event = "VeryLazy",
    config = function()
        require("omp").setup()
    end,
}
