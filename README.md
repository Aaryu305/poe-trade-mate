# PoE Trade Mate — Chromium prototype (Chrome and Opera)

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

- Bookmarks with nested folders and current-search saving.
- Inline folder creation and renaming without browser dialogs, plus drag-and-drop folder ordering and nesting.
- A visible floppy-disk **Save Search** control in the toolbar and each folder header.
- Folder actions in a downward three-dot menu: edit name/icon, export a portable share code, or delete by holding for two seconds.
- Individual folder codes include nested folders and saved searches; paste/import them into the root or a selected folder. Codes use this extension's `WTC1` format and are not claimed to interoperate with other add-ons.
- A dedicated History tab that records and lists Trade searches automatically.
- Normal and Compact display modes; Compact is about two-thirds of the normal sidebar width and reduces spacing and type size while retaining the same information.
- Built-in icon choices for folders and bookmarks, with one combined generic grid and combined PoE 1/PoE 2 character, currency, and item-art groups. Custom file uploads are not supported.
- Inline bookmark renaming immediately after saving.
- Automatic seasonal-league detection from the official Trade URL. Open a search in the current league once; permanent leagues such as Standard stay unchanged.
- JSON backup import and export.
- Compact Bulk offers grouped by item, seller, unit price, and Gold fee, with one pin for the whole offer group.
- Bulk minimum-quantity controls from 1 to 5 filter each grouped offer independently; the selected minimum applies to the quantity shown on that card.
- A pin button on visible Trade listings saves the listing details and opens the Pin tab automatically.
- PoE 2 listings include a **PoB** copy button. On click, it fetches that one listing's full item data from the official Trade2 API and copies a clean game-style item text block, including properties, requirements, sockets, rune/mod lines, and item state flags.
- Visible Trade listings now have Pin, Live, and Watch controls together beside the item heading. Watch stores the item, seller, search URL, and starting price. Its tab supports multiple compact, renameable watchers, a one-row Auto Update Start/Stop control with 15/30/60/120-minute intervals and manual Refresh, plus tri-state group selection to enable, pause, or hold-delete selected watchers.
- When a watched listing is found at a lower price, the Watch tab flashes; opening it clears the flash while preserving the recorded price drop. PoE 1 and PoE 2 keep separate Watch update settings.
- Watch checks only compare the same currency. When the listing cannot be found among the first 100 loaded results or the match is ambiguous, the Watch card reports that state instead of claiming it was sold.
- Multi Live Search: adding a query from a result or bookmark only queues and selects it. Press Play to monitor selected searches together in one Trade tab (up to 20 active connections). Press Stop to end the connections while keeping the searches queued. The Live tab shows new listings posted after start, connection status, and results. Active searches and recent offers resume after a full Trade page reload in the same tab; they reconnect briefly and are cleared when that tab closes or the browser session ends.
- English-only extension interface.
- In-page sidebar that automatically reserves room in supported Trade pages, not on Google or other sites.
- Resizable width from about 220 px to a larger desktop-friendly size.

Bookmarks, settings, and queued searches stay in the browser profile using `chrome.storage.local`. Active Live sessions and their recent offers use in-memory `chrome.storage.session` so they can survive Trade page reloads without carrying over to another tab or browser session. Live Search uses the official Trade live WebSocket and fetch endpoints. Its connection and result parsing still need a real PoE 1 and PoE 2 session check. Import currently supports this prototype's JSON format; conversion from other add-ons is not implemented yet.
