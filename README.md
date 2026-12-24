# PoE Trade Mate — Chromium prototype (Chrome and Opera)

![PoE Trade Mate promotional banner](PoE-Trade-Mate-Discord-Banner.png)

Current build: **0.6.18**. The PoE 2 league selector includes Conquerors of Wraeclast in Softcore, Hardcore, SSF, and HC SSF modes, plus the permanent Standard variants.

The folder and bookmark icon picker combines generic currency, item, and character symbols in one grid, including original body-armour artwork. PoE 1 and PoE 2 class, ascendancy, currency, and item artwork share one game-specific group. Class artwork loads from the community-maintained [poe-art CDN](https://github.com/pobredux/poe-art); additional currency and item art loads from the [Better Trading bookmark icon assets](https://github.com/exile-center/better-trading/tree/master/public/assets/images/bookmark-folder). Images are not bundled in the extension, so an internet connection is needed to display them. Existing emoji icons remain available and continue to work offline.

A local MV3 extension that injects a compact, resizable sidebar into official Path of Exile Trade pages. It does not add an overlay to the game. Chrome and Opera use the same extension folder; there is no separate Opera build at this stage.

## Install locally

1. Open `chrome://extensions` in Chrome or another Chromium browser.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose this `chrome-extension` folder.
5. Find **PoE Trade Mate** on the extensions page and make sure it is enabled.
6. Open or reload an official PoE Trade page, such as `pathofexile.com/trade/...`, `pathofexile.com/trade2/...`, or `pathofexile2.com/trade/...`. The sidebar appears automatically inside Trade; it does not need to be pinned to the browser toolbar and does not appear on Google or other sites.
7. Drag the sidebar's left edge to resize it. Choose **Normal** or **Compact** from the header menu; Compact starts at 250 px and can be narrowed to 200 px. Use the arrow in the header to collapse it; the small `PT` tab on the page reopens it.

After changing the source files, select **Reload** on the extensions page and reload the Trade tab.

## Install locally in Opera

1. Open `opera://extensions` in Opera or Opera GX.
2. Turn on **Developer mode**.
3. Select **Load unpacked** (in some Opera versions this is labeled **Load Extension**).
4. Choose this same `chrome-extension` folder — the one containing `manifest.json`.
5. Make sure **PoE Trade Mate** is enabled, then open or reload an official PoE Trade page, such as `pathofexile.com/trade/...`, `pathofexile.com/trade2/...`, or `pathofexile2.com/trade/...`. The sidebar appears inside the Trade page.
6. After changing source files, select **Reload** on `opera://extensions` and reload the Trade tab.

Opera keeps extension storage in its own browser profile, separately from Chrome. To move your bookmarks between them, use **Export backup** in one browser and **Import backup** in the other.

This is a local developer-mode install for testing, not a published Opera Add-ons release. Opera uses the Chromium extension architecture, but the extension still needs a real Opera run to confirm compatibility with that installed Opera version.

## Prototype features
