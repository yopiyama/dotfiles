--!strict
-- OmniWM の設定。キーと既定値は https://omniwm.app/config/settings-reference/ を参照。
-- 書いていないキーは既定値になる。Settings ウィンドウで変えた値もこのファイルに書き戻される。
local settings: OmniWMSettings = {
    general = {
        -- Nix store から起動しており、アプリ内からは更新できない。
        -- 更新は flake.lock (make update) 側で行う。
        updateChecksEnabled = false,
    },
    gestures = {
        -- 既定の 3 本指は system.nix の三本指ドラッグ (TrackpadThreeFingerDrag) と衝突する。
        fingerCount = 4,
    },
}
return settings
