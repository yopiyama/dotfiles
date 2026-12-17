--!strict
-- Raycast の Window Management で使っていたショートカットを OmniWM 用に置き換えたもの。
-- 関数・コマンドは https://omniwm.app/config/init-luau/ を参照。
--
-- タイル中のウィンドウ:
--   Dwindle: フォーカス中のタイルを画面の左/右端に指定の幅で置き、残りのタイルは
--            元の並びのまま反対側に詰める (ウィンドウ 1 枚だけなら何もしない)。
--   Niri:    列幅を変えて帯の先頭/末尾へ移す。
-- フローティング中のウィンドウ: Raycast と同じく画面上の位置とサイズを直接決める。
-- Center 系はウィンドウをフローティングにしてから中央に置く。⌃⇧⌘↓ でタイルへ戻す。
local wm = omniwm

local function find(list: { any }?, pred: (any) -> boolean): any?
    for _, item in list or {} do
        if pred(item) then
            return item
        end
    end
    return nil
end

-- フォーカス中のウィンドウの行と、それがいるディスプレイのタイル領域。
local function current(ctx: ConfigContext): (any?, ConfigRect?)
    local id = ctx.windowId
    local win = find(ctx.workspaceWindows :: any, function(w)
        return w.id == id
    end)
    local display = ctx.placement and ctx.placement.display
    local monitor = find(ctx.monitors :: any, function(m)
        return m.id == display
    end)
    return win, monitor and monitor.workingFrame
end

local function floatTo(id: string, x: number, y: number, width: number, height: number)
    wm.dispatch("window", "set-floating-frame", id, { x = x, y = y, width = width, height = height })
end

-- frame の座標は左下原点。left/width は領域幅に対する割合で、高さは常に全高。
local function setFloatingFrame(id: string, area: ConfigRect, left: number, width: number)
    floatTo(id, area.x + left * area.width, area.y, width * area.width, area.height)
end

-- Dwindle の木 (前順の配列) を入れ子の表に組み立てる。
local function build(nodes: { any }, i: number): (any, number)
    local node = nodes[i]
    if node.kind == "split" then
        local first, j = build(nodes, i + 1)
        local second, k = build(nodes, j)
        return { split = node, first = first, second = second }, k
    end
    return { leaf = node }, i + 1
end

local function findLeaf(tree: any, id: string): any?
    if tree.leaf then
        return if table.find(tree.leaf.members, id) then tree.leaf else nil
    end
    return findLeaf(tree.first, id) or findLeaf(tree.second, id)
end

-- id を含むタイルを抜いた木。抜いたタイルの兄弟が親の位置に繰り上がる。
local function without(tree: any, id: string): any?
    if tree.leaf then
        return if table.find(tree.leaf.members, id) then nil else tree
    end
    local first, second = without(tree.first, id), without(tree.second, id)
    if first == nil then
        return second
    elseif second == nil then
        return first
    end
    return { split = tree.split, first = first, second = second }
end

local function flatten(tree: any, out: { any })
    if tree.leaf then
        table.insert(out, tree.leaf)
    else
        table.insert(out, { kind = "split", orientation = tree.split.orientation, ratio = tree.split.ratio })
        flatten(tree.first, out)
        flatten(tree.second, out)
    end
end

-- ratio は 1 で等分、0〜2 の範囲で、左側 (first) の取り分は ratio / 2。
local function arrangeDwindle(ctx: ConfigContext, side: "first" | "last", fraction: number)
    local tree, id = ctx.dwindle, ctx.windowId
    if not tree or not id or #tree.nodes == 0 then
        return
    end
    local root = build(tree.nodes, 1)
    local leaf = findLeaf(root, id)
    local rest = without(root, id)
    if not leaf or not rest then
        return
    end
    local leftShare = if side == "first" then fraction else 1 - fraction
    local nodes: { any } = { { kind = "split", orientation = "horizontal", ratio = 2 * leftShare } }
    if side == "first" then
        table.insert(nodes, leaf)
        flatten(rest, nodes)
    else
        flatten(rest, nodes)
        table.insert(nodes, leaf)
    end
    local replacement: ConfigDwindleTree = {
        workspaceId = tree.workspaceId,
        revision = tree.revision,
        preselect = tree.preselect,
        nodes = nodes :: any,
    }
    wm.dispatch("dwindle", "replace", replacement)
end

local function edge(side: "first" | "last", fraction: number): ConfigFunction
    return function(ctx)
        local id = ctx.windowId
        local win, area = current(ctx)
        if not id or not win then
            return
        end
        if win.floating then
            if area then
                setFloatingFrame(id, area, if side == "first" then 0 else 1 - fraction, fraction)
            end
        elseif ctx.layout == "dwindle" then
            arrangeDwindle(ctx, side, fraction)
        else
            wm.dispatch("window", "set-container-primary-span", id, string.format("%.3f%%", fraction * 100))
            if side == "first" then
                wm.dispatch("window", "move-column-to-first", id)
            else
                wm.dispatch("window", "move-column-to-last", id)
            end
        end
    end
end

-- 幅を指定しなければ今のサイズのまま中央へ。タイル中ならフローティングにしてから動かす。
local function center(fraction: number?): ConfigFunction
    return function(ctx)
        local id = ctx.windowId
        local win, area = current(ctx)
        if not id or not win or not area then
            return
        end
        if not win.floating then
            wm.dispatch("window", "toggle-floating", id)
        end
        if fraction then
            setFloatingFrame(id, area, (1 - fraction) / 2, fraction)
        elseif win.frame then
            local w: number, h: number = win.frame.width, win.frame.height
            floatTo(id, area.x + (area.width - w) / 2, area.y + (area.height - h) / 2, w, h)
        end
    end
end

-- 押下時のレイアウト・ウィンドウ・ディスプレイ情報を ctx に読み込んでから呼ぶ。
type Read = "dwindle" | "workspaceWindows" | "placement" | "monitors" | "frames"
local READS: { Read } = { "dwindle", "workspaceWindows", "placement", "monitors", "frames" }

local function bind(chord: string, fn: ConfigFunction)
    wm.keymap.set(chord, fn, { reads = READS })
end

-- First Third / Last Third
bind("Control+Shift+Command+Left Arrow", edge("first", 1 / 3))
bind("Control+Shift+Command+Right Arrow", edge("last", 1 / 3))
-- First Two Thirds / Last Two Thirds
bind("Control+Option+Command+Left Arrow", edge("first", 2 / 3))
bind("Control+Option+Command+Right Arrow", edge("last", 2 / 3))
-- Center / Center Third
bind("Control+Shift+Command+Up Arrow", center(nil))
bind("Control+Option+Command+Down Arrow", center(1 / 3))
-- フローティングとタイルの切り替え (Center 系で浮かせたウィンドウをタイルへ戻す)
wm.keymap.set("Control+Shift+Command+Down Arrow", wm.cmd.toggleFocusedWindowFloating())
