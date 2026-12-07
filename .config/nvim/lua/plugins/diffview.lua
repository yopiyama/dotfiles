return {
    "sindrets/diffview.nvim",
    -- octo.nvim の PR レビュー時の差分表示にも使われる
    dependencies = { "nvim-lua/plenary.nvim" },
    cmd = {
        "DiffviewOpen",
        "DiffviewClose",
        "DiffviewToggle",
        "DiffviewFileHistory",
        "DiffviewFocusFiles",
        "DiffviewRefresh",
    },
    keys = {
        { "<leader>gd", "<cmd>DiffviewOpen<CR>",             desc = "Diffview: open (working tree)" },
        -- 上流ブランチ (origin/xxx) とローカルの差分
        { "<leader>gu", "<cmd>DiffviewOpen @{u}<CR>",        desc = "Diffview: diff vs upstream" },
        { "<leader>gc", "<cmd>DiffviewClose<CR>",            desc = "Diffview: close" },
        -- main との差分（PR レビュー時の Octo review start 相当の見た目）
        { "<leader>gm", "<cmd>DiffviewOpen main...HEAD<CR>", desc = "Diffview: diff vs main" },
        -- 現在のファイルのコミット履歴
        { "<leader>gh", "<cmd>DiffviewFileHistory %<CR>",    desc = "Diffview: file history (current)" },
        -- リポジトリ全体の履歴
        { "<leader>gH", "<cmd>DiffviewFileHistory<CR>",      desc = "Diffview: file history (repo)" },
    },
    config = function()
        require("diffview").setup({
            enhanced_diff_hl = true,
            view = {
                -- マージコンフリクト解決用の 3-way merge ツール
                merge_tool = {
                    layout = "diff3_mixed",
                    disable_diagnostics = true,
                },
            },
            keymaps = {
                view = {
                    { "n", "q", "<cmd>DiffviewClose<CR>", { desc = "Close diffview" } },
                    -- 空白差分の無視をトグル（git diff -w 相当）
                    {
                        "n",
                        "<leader>gw",
                        function()
                            if vim.tbl_contains(vim.opt.diffopt:get(), "iwhiteall") then
                                vim.opt.diffopt:remove("iwhiteall")
                                vim.notify("Diffview: whitespace 差分を表示")
                            else
                                vim.opt.diffopt:append("iwhiteall")
                                vim.notify("Diffview: whitespace 差分を無視")
                            end
                            vim.cmd("diffupdate")
                        end,
                        { desc = "Toggle ignore whitespace" },
                    },
                },
                file_panel = {
                    { "n", "q", "<cmd>DiffviewClose<CR>", { desc = "Close diffview" } },
                },
                file_history_panel = {
                    { "n", "q", "<cmd>DiffviewClose<CR>", { desc = "Close diffview" } },
                },
            },
        })
    end,
}
