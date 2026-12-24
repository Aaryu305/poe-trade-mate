const DEFAULT_STATE = {
  folders: [],
  bookmarks: [],
  pins: [],
  watchers: [],
  liveSearches: [],
  liveSessions: [],
  history: [],
  settings: {
    leagueSelections: {},
    detectedSeasonalLeagues: {},
    leagues: {
      "poe1-softcore": "", "poe1-hardcore": "", "poe1-ruthless": "", "poe1-ruthless-hardcore": "",
      "poe2-softcore": "", "poe2-hardcore": ""
    },
    density: 5,
    fuzzySearch: true,
    sidebarSide: "right",
    bookmarkNameSize: "medium",
    layoutMode: "normal",
    liveDisplayModesByGame: { poe1: "trade-page", poe2: "trade-page" },
    bulkMinQuantityByGame: { poe1: 1, poe2: 1 },
    watcherSettingsByGame: {
      poe1: { autoUpdate: false, intervalMinutes: 60 },
      poe2: { autoUpdate: false, intervalMinutes: 60 }
    }
  }
};

const versionBadge = document.querySelector("#app-version");
if (versionBadge) versionBadge.textContent = `v${chrome.runtime.getManifest().version}`;

const LEAGUE_CATALOG = {
  poe1: [
    { group: "Covens", options: [
      { league: "Covens", name: "Covens" },
      { league: "Hardcore Covens", name: "HC Covens" },
      { league: "SSF Covens", name: "SSF Covens" },
      { league: "HC SSF Covens", name: "HC SSF Covens" },
      { league: "Ruthless Covens", name: "Ruthless Covens" },
      { league: "HC Ruthless Covens", name: "HC Ruthless Covens" },
      { league: "SSF R Covens", name: "SSF Ruthless Covens" },
      { league: "HC SSF R Covens", name: "HC SSF Ruthless Covens" }
    ] },
    { group: "Standard", options: [
      { league: "Standard", name: "Standard", permanent: true },
      { league: "Hardcore", name: "HC Standard", permanent: true },
      { league: "Solo Self-Found", name: "SSF Standard", permanent: true },
      { league: "Hardcore SSF", name: "HC SSF Standard", permanent: true }
    ] },
    { group: "Ruthless", options: [
      { league: "Ruthless", name: "Ruthless", permanent: true },
      { league: "Hardcore Ruthless", name: "HC Ruthless", permanent: true },
      { league: "SSF Ruthless", name: "SSF Ruthless", permanent: true },
      { league: "Hardcore SSF Ruthless", name: "HC SSF Ruthless", permanent: true }
    ] }
  ],
  poe2: [
    { group: "Conquerors of Wraeclast", options: [
      { league: "Conquerors of Wraeclast", name: "Conquerors of Wraeclast" },
      { league: "HC Conquerors of Wraeclast", name: "HC Conquerors of Wraeclast" },
      { league: "SSF Conquerors of Wraeclast", name: "SSF Conquerors of Wraeclast" },
      { league: "HC SSF Conquerors of Wraeclast", name: "HC SSF Conquerors of Wraeclast" }
    ] },
    { group: "Standard", options: [
      { league: "Standard", name: "Standard", permanent: true },
      { league: "Hardcore", name: "HC Standard", permanent: true },
      { league: "Solo Self-Found", name: "SSF Standard", permanent: true },
      { league: "Hardcore SSF", name: "HC SSF Standard", permanent: true }
    ] }
  ]
};

function leagueOptions(game) {
  return LEAGUE_CATALOG[game].flatMap((group) => group.options);
}

const ICON_GROUPS = [
  { icons: ["💎", "🪙", "🔮", "📜", "💠", "⭐", "🧿", "🌀", "⚔️", "🛡️", "🏹", "🗡️", "⚗️", "🗺️", "🧩", "💍", "🧙", "🧝", "🛡️", "🏹", "🔥", "❄️", "☠️", "🌿", "poe-art:item:armor"] }
];
const POE_ART_CDN = "https://art.pobredux.com";
const POE_ART_ICON_GROUPS = [
  {
    game: "poe1",
    version: "3.30.0.4.3",
    groups: [
      { name: "PoE 1", icons: [
        ["IconStr", "Marauder"], ["IconDex", "Ranger"], ["IconInt", "Witch"],
        ["IconStrDex", "Duelist"], ["IconStrInt", "Templar"], ["IconDexInt", "Shadow"],
        ["IconStrDexInt", "Scion"]
      ] },
      { name: "PoE 1 Ascendancy", icons: [
        ["IconStr_Berserker", "Berserker"], ["IconStr_Chieftain", "Chieftain"], ["IconStr_Juggernaut", "Juggernaut"],
        ["IconStrDex_Champion", "Champion"], ["IconStrDex_Gladiator", "Gladiator"], ["IconStrDex_Slayer", "Slayer"],
        ["IconDex_Deadeye", "Deadeye"], ["IconDex_Pathfinder", "Pathfinder"], ["IconDex_Raider", "Raider"],
        ["IconDexInt_Assassin", "Assassin"], ["IconDexInt_Saboteur", "Saboteur"], ["IconDexInt_Trickster", "Trickster"],
        ["IconInt_Elementalist", "Elementalist"], ["IconInt_Necromancer", "Necromancer"], ["IconInt_Occultist", "Occultist"],
        ["IconStrInt_Guardian", "Guardian"], ["IconStrInt_Hierophant", "Hierophant"], ["IconStrInt_Inquisitor", "Inquisitor"],
        ["IconStrDexInt_Ascendant", "Ascendant"], ["IconStrDexInt_Luminary", "Luminary"], ["IconStrDexInt_Reliquarian", "Reliquarian"]
      ] }
    ]
  },
  {
    game: "poe2",
    version: "0.5.5.10",
    groups: [
      { name: "PoE 2", icons: [
        ["IconDexFour", "Ranger"], ["IconDexFourb", "Huntress"], ["IconDexIntFourb", "Monk"],
        ["IconIntFourb", "Sorceress"], ["IconIntFour", "Witch"], ["IconStrDexFourb", "Mercenary"],
        ["IconStrFour", "Warrior"], ["IconStrIntFourb", "Druid"]
      ] },
      { name: "PoE 2 Ascendancy", icons: [
        ["IconDexFour_Ranger1", "Ranger Ascendancy 1"], ["IconDexFour_Ranger2", "Ranger Ascendancy 2"], ["IconDexFour_Ranger3", "Ranger Ascendancy 3"],
        ["IconDexFourb_Huntress1", "Huntress Ascendancy 1"], ["IconDexFourb_Huntress2", "Huntress Ascendancy 2"], ["IconDexFourb_Huntress3", "Huntress Ascendancy 3"],
        ["IconDexIntFourb_Monk1", "Monk Ascendancy 1"], ["IconDexIntFourb_Monk2", "Monk Ascendancy 2"], ["IconDexIntFourb_Monk3", "Monk Ascendancy 3"],
        ["IconIntFour_Infernalist", "Infernalist"], ["IconIntFour_Witch1", "Witch Ascendancy 1"], ["IconIntFour_Witch2", "Witch Ascendancy 2"],
        ["IconIntFour_Witch3", "Witch Ascendancy 3"], ["IconIntFour_Witch3b", "Witch Ascendancy 3 (variant)"],
        ["IconIntFourb_Sorceress1", "Sorceress Ascendancy 1"], ["IconIntFourb_Sorceress2", "Sorceress Ascendancy 2"], ["IconIntFourb_Sorceress3", "Sorceress Ascendancy 3"],
        ["IconStrDexFourb_Mercenary1", "Mercenary Ascendancy 1"], ["IconStrDexFourb_Mercenary2", "Mercenary Ascendancy 2"], ["IconStrDexFourb_Mercenary3", "Mercenary Ascendancy 3"],
        ["IconStrFourb_Warrior1", "Warrior Ascendancy 1"], ["IconStrFourb_Warrior2", "Warrior Ascendancy 2"], ["IconStrFourb_Warrior3", "Warrior Ascendancy 3"],
        ["IconStrIntFourb_Druid1", "Druid Ascendancy 1"], ["IconStrIntFourb_Druid2", "Druid Ascendancy 2"]
      ] }
    ]
  }
];
const BETTER_TRADING_ICON_CDN = "https://raw.githubusercontent.com/exile-center/better-trading/master/public/assets/images/bookmark-folder";
const BETTER_TRADING_ICON_GROUPS = [
  {
    game: "poe1",
    icons: [
      ["alchemy", "Orb of Alchemy"], ["card", "Divination Card"], ["chaos", "Chaos Orb"], ["divine", "Divine Orb"],
      ["essence", "Essence"], ["exalt", "Exalted Orb"], ["fossil", "Fossil"], ["map", "Map"],
      ["mirror", "Mirror of Kalandra"], ["scarab", "Scarab"]
    ]
  },
  {
    game: "poe2",
    icons: [
      ["acolyte-of-chayula", "Acolyte of Chayula"], ["alchemy", "Orb of Alchemy"], ["amazon", "Amazon"],
      ["annul", "Orb of Annulment"], ["artificer", "Artificer's Orb"], ["augment", "Orb of Augmentation"],
      ["blood-mage", "Blood Mage"], ["chance", "Orb of Chance"], ["chaos", "Chaos Orb"],
      ["chronomancer", "Chronomancer"], ["deadeye", "Deadeye"], ["divine", "Divine Orb"],
      ["essence", "Essence"], ["exalt", "Exalted Orb"], ["gemcutter", "Gemcutter's Prism"],
      ["gemling-legionnaire", "Gemling Legionnaire"], ["glassblower", "Glassblower's Bauble"],
      ["infernalist", "Infernalist"], ["invoker", "Invoker"], ["lich", "Lich"],
      ["mirror", "Mirror of Kalandra"], ["pathfinder", "Pathfinder"], ["regal", "Regal Orb"],
      ["ritualist", "Ritualist"], ["rune", "Rune"], ["smith-of-kitava", "Smith of Kitava"],
      ["stormweaver", "Stormweaver"], ["tactician", "Tactician"], ["titan", "Titan"],
      ["transmute", "Orb of Transmutation"], ["vaal", "Vaal Orb"], ["waystone", "Waystone"],
      ["wisdom", "Scroll of Wisdom"], ["witch-hunter", "Witchhunter"]
    ]
  }
];
const POE_ART_ICONS = Object.fromEntries([
  ...POE_ART_ICON_GROUPS.flatMap(({ game, version, groups }) =>
  groups.flatMap((group) => group.icons.map(([id, label]) => [
    `poe-art:${game}:${id}`,
    { label, src: `${POE_ART_CDN}/${game}/Art/2DArt/UIImages/Common/${id}.webp?v=${version}` }
  ]))
  ),
  ...BETTER_TRADING_ICON_GROUPS.flatMap(({ game, icons }) => icons.map(([id, label]) => [
    `poe-art:${game}:better-${id}`,
    { label, src: `${BETTER_TRADING_ICON_CDN}/${game === "poe2" ? `poe2-${id}` : id}.png` }
  ])),
  ["poe-art:item:armor", { label: "Body Armour", src: `${POE_ART_CDN}/poe1/Art/2DItems/Armours/BodyArmours/BodyStr2C.webp?v=3.30.0.6` }]
]);
const FLOPPY_ICON = `<svg class="save-icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 3.75h11.8l3.45 3.45v12.8H3.75V5A1.25 1.25 0 0 1 5 3.75Z"/><path d="M7.25 4v5.25h8V4M6.75 13h10.5v6H6.75z"/><path d="M14.25 4.25v3.25h1.5V4.4"/></svg>`;
const GOLD_ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><ellipse cx="12" cy="18" rx="8" ry="4" fill="#8c5a16" stroke="#f4c557" stroke-width="1.5"/><ellipse cx="12" cy="14" rx="8" ry="4" fill="#b97c1f" stroke="#ffe18a" stroke-width="1.5"/><ellipse cx="12" cy="10" rx="8" ry="4" fill="#e2ad3b" stroke="#fff0a8" stroke-width="1.5"/><path d="M8 10h8M9 14h6" stroke="#ffe89a" stroke-width="1" opacity=".8"/></svg>')}`;

let state = structuredClone(DEFAULT_STATE);
let currentGame = "poe1";
let activeTradeTabId = null;
let activeTab = "bookmarks";
let editingBookmarkId = null;
let pendingNewBookmarkId = null;
let bookmarkIconDraft = null;
let editingFolderId = null;
let folderIconDraft = null;
let draggingFolderId = null;
let iconPicker = null;
let currentListings = [];
let currentBulkGroups = [];
let statusTimer;
let folderMenuId = null;
let bookmarkMenuId = null;
let watcherMenuId = null;
let editingWatcherId = null;
let watcherScheduleTimer = null;
let selectedWatcherIds = new Set();
let selectedLiveSearchIds = new Set();
let liveChoicesExpanded = true;
const liveSearchRuntime = new Map();
let liveSearchResults = [];
let deleteHold = null;

const content = document.querySelector("#panel-content");
const statusBox = document.querySelector("#status-message");

document.addEventListener("DOMContentLoaded", initialize);
document.addEventListener("error", (event) => {
  const image = event.target;
  if (!image.matches?.("[data-poe-art-icon]")) return;
  const fallback = document.createElement("span");
  fallback.className = "icon-image-fallback";
  fallback.setAttribute("aria-hidden", "true");
  fallback.textContent = "✧";
  image.replaceWith(fallback);
}, true);

async function initialize() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  activeTradeTabId = tabs[0]?.id ?? null;
  currentGame = parseTradeUrl(tabs[0]?.url || "").game;
  await loadLiveSelectionForTab(activeTradeTabId);
  const saved = await chrome.storage.local.get("tradeCompanion");
  state = mergeState(saved.tradeCompanion || {});
  const hadSharedLayoutMode = ["normal", "compact"].includes(saved.tradeCompanion?.settings?.layoutMode);
  document.querySelector("#fuzzy-search").checked = state.settings.fuzzySearch !== false;
  syncLiveDisplayModeControl();
  syncAppearanceControls();
  bulkMinQuantity();
  bindEvents();
  if (!hadSharedLayoutMode) await saveState();
  applyLayoutMode();
  render();
  renderLeagueSelection();
  if (activeTradeTabId != null) await refreshLiveRuntimeForTab(activeTradeTabId);
}

function bindEvents() {
  chrome.tabs.onActivated.addListener(({ tabId }) => { void syncActiveTradeTab(tabId); });
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (tabId === activeTradeTabId && typeof changeInfo.url === "string") void syncActiveTradeTab(tabId);
  });
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== "sync-trade-page" || sender.tab?.id !== activeTradeTabId) return;
    const nextGame = message.game === "poe2" ? "poe2" : "poe1";
    if (nextGame !== currentGame) void syncActiveTradeTab(activeTradeTabId);
  });
  document.addEventListener("click", (event) => {
    let changed = false;
    if (folderMenuId && !event.target.closest(".folder-menu, .folder-menu-toggle")) { folderMenuId = null; changed = true; }
    if (bookmarkMenuId && !event.target.closest(".bookmark-menu, .bookmark-menu-toggle")) { bookmarkMenuId = null; changed = true; }
    if (watcherMenuId && !event.target.closest(".watcher-menu, .watcher-menu-toggle")) { watcherMenuId = null; changed = true; }
    if (changed) render();
  });
  document.querySelector(".main-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    activeTab = button.dataset.tab;
    if (activeTab === "watchers") acknowledgeWatcherAlerts();
    render();
  });
  document.querySelector("#menu-toggle").addEventListener("click", () => {
    const menu = document.querySelector("#quick-menu");
    menu.classList.toggle("hidden");
    document.querySelector("#menu-toggle").setAttribute("aria-expanded", String(!menu.classList.contains("hidden")));
  });
  document.querySelector("#quick-menu").addEventListener("click", (event) => {
    const button = event.target.closest("[data-layout-mode]");
    if (button) setLayoutMode(button.dataset.layoutMode);
    const sideButton = event.target.closest("[data-sidebar-side]");
    if (sideButton) setSidebarSide(sideButton.dataset.sidebarSide);
  });
  document.querySelector("#bookmark-name-size").addEventListener("change", async (event) => {
    const size = ["small", "medium", "large"].includes(event.target.value) ? event.target.value : "medium";
    state.settings.bookmarkNameSize = size;
    applyBookmarkNameSize();
    await saveState();
  });
  document.querySelector("#fuzzy-search").addEventListener("change", async (event) => {
    state.settings.fuzzySearch = event.target.checked;
    await saveState();
  });
  document.querySelectorAll("input[name='live-display-mode']").forEach((input) => input.addEventListener("change", async (event) => {
    const mode = event.target.value === "trade-page" ? "trade-page" : "sidebar";
    state.settings.liveDisplayModesByGame[currentGame] = mode;
    await saveState();
    render();
    showStatus(mode === "trade-page" ? "New Live offers will appear on the main Trade page." : "New Live offers will appear in the sidebar.");
  }));
  document.querySelector("#league-select").addEventListener("change", handleLeagueSelectionChange);
  document.querySelector("#panel-collapse").addEventListener("click", () => {
    window.parent.postMessage({ type: "wtc-collapse-sidebar" }, "*");
  });
  document.querySelector("#export-data").addEventListener("click", exportBackup);
  document.querySelector("#import-data").addEventListener("click", () => document.querySelector("#import-file").click());
  document.querySelector("#import-file").addEventListener("change", importBackup);
  document.querySelector("#import-folder-code").addEventListener("click", openFolderImportDialog);
  document.querySelector("#folder-code-copy").addEventListener("click", copyFolderCode);
  document.querySelector("#folder-code-import").addEventListener("click", importFolderCode);
  document.querySelector("#folder-code-dialog").addEventListener("close", () => { document.querySelector("#folder-code-value").value = ""; });
  content.addEventListener("pointerdown", beginFolderDeleteHold);
  ["pointerup", "pointercancel", "pointerleave"].forEach((type) => content.addEventListener(type, cancelFolderDeleteHold, true));
  content.addEventListener("click", handleContentClick);
  content.addEventListener("keydown", handleContentKeydown);
  content.addEventListener("keyup", handleContentKeyup);
  window.addEventListener("blur", () => cancelFolderDeleteHold());
  content.addEventListener("change", handleContentChange);
  content.addEventListener("dragstart", handleFolderDragStart);
  content.addEventListener("dragover", handleFolderDragOver);
  content.addEventListener("dragleave", handleFolderDragLeave);
  content.addEventListener("drop", handleFolderDrop);
  content.addEventListener("dragend", clearFolderDropState);
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.tradeCompanion) return;
    const latest = mergeState(changes.tradeCompanion.newValue || {});
    state.settings.leagues = latest.settings.leagues;
    state.settings.leagueSelections = latest.settings.leagueSelections;
    state.settings.detectedSeasonalLeagues = latest.settings.detectedSeasonalLeagues;
    state.settings.liveDisplayModesByGame = latest.settings.liveDisplayModesByGame;
    state.settings.bulkMinQuantityByGame = latest.settings.bulkMinQuantityByGame;
    state = latest;
    if (activeTab === "watchers") acknowledgeWatcherAlerts();
    document.querySelector("#fuzzy-search").checked = state.settings.fuzzySearch !== false;
    syncLiveDisplayModeControl();
    syncAppearanceControls();
    applyLayoutMode();
    renderLeagueSelection();
    render();
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "wtc-show-live-tab") {
      if (message.id) selectedLiveSearchIds.add(message.id);
      void saveLiveSelectionForTab();
      activeTab = "live";
      render();
      showStatus(message.alreadyQueued ? "Search is already in the Live queue." : "Search added to the Live queue.");
      return;
    }
    if (message?.type === "wtc-live-manager-event") {
      const event = message.event;
      const tabId = sender.tab?.id;
      if (!event?.searchId || tabId == null || tabId !== activeTradeTabId) return;
      const runtimeKey = liveRuntimeKey(tabId, event.searchId);
      const current = liveSearchRuntime.get(runtimeKey) || { status: "Queued", count: 0 };
      if (event.kind === "status") liveSearchRuntime.set(runtimeKey, { ...current, status: event.status || "Queued", detail: event.detail || "" });
      if (event.kind === "result") {
        liveSearchRuntime.set(runtimeKey, { ...current, status: "Active", detail: "Connected. New matching listings will appear here.", count: (current.count || 0) + 1 });
        const duplicate = liveSearchResults.some((entry) => entry.tabId === sender.tab?.id && entry.searchId === event.searchId && (event.itemId ? entry.itemId === event.itemId : entry.resultId === event.resultId));
        if (!duplicate) liveSearchResults.unshift({
          resultId: String(event.resultId || makeId()), searchId: event.searchId, tabId: sender.tab?.id ?? null,
          name: String(event.name || "New listing").slice(0, 150),
          account: String(event.account || "Seller not detected").slice(0, 100),
          amount: Number.isFinite(Number(event.amount)) ? Number(event.amount) : null,
          currency: String(event.currency || "").slice(0, 80),
          itemId: String(event.itemId || ""),
          hideoutToken: String(event.hideoutToken || "").slice(0, 8192),
          whisperToken: String(event.whisperToken || "").slice(0, 8192),
          receivedAt: Number(event.receivedAt) || Date.now()
        });
        liveSearchResults = liveSearchResults.slice(0, 100);
      }
      if (event.kind === "error") liveSearchRuntime.set(runtimeKey, { ...current, status: "Connection error" });
      if (activeTab === "live") renderLive();
      return;
    }
    if (message?.type !== "wtc-pin-trade-result" || !isTradeUrl(sender.url || "")) return;
    pinTradeResult(message.listing).then(
      () => sendResponse({ ok: true }),
      (error) => sendResponse({ ok: false, error: error.message || "Could not pin listing." })
    );
    return true;
  });
}

function liveRuntimeKey(tabId, searchId) { return `${tabId}:${searchId}`; }
function liveSelectionStorageKey(tabId) { return `wtc-live-selection-${tabId}`; }

async function loadLiveSelectionForTab(tabId) {
  selectedLiveSearchIds = new Set();
  if (!Number.isInteger(tabId) || !chrome.storage.session) return;
  try {
    const key = liveSelectionStorageKey(tabId);
    const stored = await chrome.storage.session.get(key);
    selectedLiveSearchIds = new Set(Array.isArray(stored[key]) ? stored[key].filter((id) => typeof id === "string") : []);
  } catch { selectedLiveSearchIds = new Set(); }
}

async function saveLiveSelectionForTab(tabId = activeTradeTabId) {
  if (!Number.isInteger(tabId) || !chrome.storage.session) return;
  try { await chrome.storage.session.set({ [liveSelectionStorageKey(tabId)]: [...selectedLiveSearchIds] }); }
  catch { /* The current panel selection still works if session storage is unavailable. */ }
}

async function syncActiveTradeTab(tabId) {
  activeTradeTabId = tabId;
  let tab;
  try { tab = await chrome.tabs.get(tabId); } catch { return; }
  if (!tab || activeTradeTabId !== tabId) return;
  currentGame = parseTradeUrl(tab.url || "").game;
  await loadLiveSelectionForTab(tabId);
  syncLiveDisplayModeControl();
  applyLayoutMode();
  renderLeagueSelection();
  render();
  await refreshLiveRuntimeForTab(tabId);
}

async function refreshLiveRuntimeForTab(tabId) {
  const prefix = `${tabId}:`;
  for (const key of liveSearchRuntime.keys()) if (key.startsWith(prefix)) liveSearchRuntime.delete(key);
  liveSearchResults = liveSearchResults.filter((result) => result.tabId !== tabId);
  if (activeTab === "live") renderLive();
  try {
    const snapshot = await chrome.tabs.sendMessage(tabId, { type: "wtc-get-live-status" });
    for (const connection of snapshot?.searches || []) {
      liveSearchRuntime.set(liveRuntimeKey(tabId, connection.searchId), {
        status: connection.status || "Queued",
        detail: connection.detail || "",
        count: Number(connection.count) || 0
      });
    }
    for (const result of snapshot?.results || []) {
      const restored = { ...result, tabId };
      const duplicate = liveSearchResults.some((entry) => entry.tabId === tabId && entry.searchId === restored.searchId && (restored.itemId ? entry.itemId === restored.itemId : entry.resultId === restored.resultId));
      if (!duplicate) liveSearchResults.push(restored);
    }
    liveSearchResults = liveSearchResults.slice(0, 100);
    if (activeTab === "live") renderLive();
  } catch { /* The active tab may not be a Trade page or its content script may still be loading. */ }
}

async function saveState() {
  const persistedState = pendingNewBookmarkId
    ? { ...state, bookmarks: state.bookmarks.filter((bookmark) => bookmark.id !== pendingNewBookmarkId) }
    : state;
  await chrome.storage.local.set({ tradeCompanion: persistedState });
  updateCounts();
}

function render({ focusFolderInput = true } = {}) {
  if (activeTab !== "watchers") { clearInterval(watcherScheduleTimer); watcherScheduleTimer = null; }
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === activeTab));
  updateCounts();
  if (activeTab === "bookmarks") renderBookmarks();
  else if (activeTab === "bulk") renderBulk();
  else if (activeTab === "pins") renderPins();
  else if (activeTab === "live") renderLive();
  else if (activeTab === "watchers") renderWatchers();
  else renderHistory();
}

function updateCounts() {
  document.querySelector("#pin-count").textContent = String(state.pins.filter((entry) => itemGame(entry) === currentGame).length);
  document.querySelector("#live-count").textContent = String(state.liveSearches.filter((entry) => itemGame(entry) === currentGame).length + state.liveSessions.filter((entry) => itemGame(entry) === currentGame).length);
  const watchers = state.watchers.filter((entry) => itemGame(entry) === currentGame);
  const watcherTab = document.querySelector("[data-tab='watchers']");
  document.querySelector("#watcher-count").textContent = String(watchers.length);
  watcherTab.classList.toggle("has-watch-alert", watchers.some((entry) => entry.alert));
  watcherTab.setAttribute("aria-label", watchers.some((entry) => entry.alert) ? "Watchers: a watched price dropped" : `Watchers: ${watchers.length}`);
  document.querySelector("#history-count").textContent = String(state.history.filter((entry) => itemGame(entry) === currentGame).length);
}

function itemGame(item) { return item?.game === "poe2" || parseTradeUrl(item?.url || "").game === "poe2" ? "poe2" : "poe1"; }
function bulkMinQuantity() { return Math.max(1, Math.min(9999, Number(state.settings.bulkMinQuantityByGame[currentGame]) || 1)); }

function applyLayoutMode() {
  const layoutMode = state.settings.layoutMode === "compact" ? "compact" : "normal";
  const compact = layoutMode === "compact";
  document.querySelector(".app-shell").classList.toggle("compact", compact);
  document.querySelectorAll("[data-layout-mode]").forEach((button) => {
    const selected = button.dataset.layoutMode === layoutMode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function syncAppearanceControls() {
  const side = state.settings.sidebarSide === "left" ? "left" : "right";
  document.querySelector(".app-shell").dataset.sidebarSide = side;
  document.querySelectorAll("[data-sidebar-side]").forEach((button) => {
    const selected = button.dataset.sidebarSide === side;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  const size = ["small", "medium", "large"].includes(state.settings.bookmarkNameSize) ? state.settings.bookmarkNameSize : "medium";
  document.querySelector("#bookmark-name-size").value = size;
  document.querySelector("#panel-collapse").textContent = side === "left" ? "‹" : "›";
  applyBookmarkNameSize();
}

function applyBookmarkNameSize() {
  const size = ["small", "medium", "large"].includes(state.settings.bookmarkNameSize) ? state.settings.bookmarkNameSize : "medium";
  document.querySelector(".app-shell").dataset.bookmarkNameSize = size;
}

async function setSidebarSide(side) {
  if (side !== "left" && side !== "right") return;
  state.settings.sidebarSide = side;
  syncAppearanceControls();
  await saveState();
  showStatus(`Sidebar position set to ${side}.`);
}

function syncLiveDisplayModeControl() {
  const mode = state.settings.liveDisplayModesByGame[currentGame] === "sidebar" ? "sidebar" : "trade-page";
  document.querySelectorAll("input[name='live-display-mode']").forEach((input) => { input.checked = input.value === mode; });
}

async function setLayoutMode(mode) {
  if (mode !== "normal" && mode !== "compact") return;
  state.settings.layoutMode = mode;
  applyLayoutMode();
  document.querySelector("#quick-menu").classList.add("hidden");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  await saveState();
}

function renderBookmarks() {
  content.innerHTML = `
    <div class="bookmark-toolbar">
      <button class="button save-current-search" data-action="save-search"><span class="save-icon-wrap" aria-hidden="true">${FLOPPY_ICON}</span> Save Search</button>
      <label class="filter-control" title="Filter folders and bookmarks"><span aria-hidden="true">⌕</span><input id="bookmark-filter" type="search" placeholder="Filter…" aria-label="Filter folders and bookmarks"></label>
      <button class="button button-secondary add-folder-button" data-action="add-folder" title="Create folder">＋ <span class="folder-label">Folder</span></button>
    </div>
    <div id="folder-tree">${renderFolderLevel(null, 0)}</div>
    <p class="notice">Seasonal bookmarks follow the league detected when you open Trade.</p>`;
  if (editingFolderId && focusFolderInput) focusFolderRename();
  if (editingBookmarkId) focusRename();
}

function renderFolderLevel(parentId, depth) {
  const folders = state.folders.filter((folder) => folder.parentId === parentId && itemGame(folder) === currentGame).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const bookmarks = state.bookmarks.filter((bookmark) => bookmark.folderId === parentId && itemGame(bookmark) === currentGame);
  if (!folders.length && !bookmarks.length) {
    return depth === 0 ? `<div class="empty-state">No folders or saved searches yet.<br>Save the current Trade page or create a folder.</div>` : "";
  }
  return `${folders.map((folder) => `
    <section class="folder-card" data-folder-card="${escapeAttr(folder.id)}">
      <div class="folder-heading ${depth ? "child" : ""}">
        ${editingFolderId === folder.id ? "" : `<span class="folder-drag-grip" data-folder-drag-handle draggable="true" title="Drag to reorder or nest">⠿</span>`}
        ${editingFolderId === folder.id ? "" : `<button class="folder-toggle" data-action="toggle-folder" data-id="${escapeAttr(folder.id)}" aria-label="Expand or collapse">${folder.collapsed ? "▸" : "▾"}</button>`}
        ${editingFolderId === folder.id ? `<button class="entity-icon" data-action="toggle-icon-picker" data-entity-type="folder" data-id="${escapeAttr(folder.id)}" title="Choose folder icon" aria-label="Choose folder icon">${renderIconGraphic(folderIconDraft?.id === folder.id ? folderIconDraft.icon : folder.icon || "📁")}</button><input class="folder-rename-input" data-folder-rename="${escapeAttr(folder.id)}" value="${escapeAttr(folder.name)}" aria-label="Folder name"><button class="small-icon" data-action="save-folder-name" data-id="${escapeAttr(folder.id)}" title="Save folder">✓</button><button class="small-icon" data-action="cancel-folder-name" data-id="${escapeAttr(folder.id)}" title="Cancel">×</button>` : `<button class="entity-icon folder-open" data-action="toggle-folder" data-id="${escapeAttr(folder.id)}" title="Expand or collapse folder" aria-label="Expand or collapse folder">${renderIconGraphic(folder.icon || "📁")}</button><button class="folder-name text-button" data-action="toggle-folder" data-id="${escapeAttr(folder.id)}" title="Expand or collapse folder">${escapeHtml(folder.name)}${folder.imported ? ` <span class="folder-imported-label">(Imported)</span>` : ""}</button><button class="folder-save-icon" data-action="save-search" data-folder-id="${escapeAttr(folder.id)}" title="Save Current Search" aria-label="Save Current Search">${FLOPPY_ICON}</button><button class="small-icon folder-menu-toggle" data-action="toggle-folder-menu" data-id="${escapeAttr(folder.id)}" title="Folder options" aria-label="Folder options" aria-expanded="${folderMenuId === folder.id}">•••</button>`}
      </div>
      ${folderMenuId === folder.id && editingFolderId !== folder.id ? `<div class="folder-menu"><button type="button" class="menu-action" data-action="edit-folder" data-id="${escapeAttr(folder.id)}">Edit</button><button type="button" class="menu-action" data-action="export-folder" data-id="${escapeAttr(folder.id)}">Export</button><button type="button" class="menu-action folder-delete-hold" data-action="hold-delete-folder" data-id="${escapeAttr(folder.id)}" title="Press and hold for 2 seconds to delete">Delete <span data-delete-progress>(hold 2s)</span></button><p class="folder-delete-warning">This also deletes every nested folder and saved search inside it. This cannot be undone.</p><p class="folder-menu-hint">Drag a folder onto another to nest it.</p></div>` : ""}
      ${iconPicker?.type === "folder" && iconPicker.id === folder.id ? renderIconPicker() : ""}
      ${folder.collapsed ? "" : `<div class="folder-content">${renderBookmarkRows(state.bookmarks.filter((bookmark) => bookmark.folderId === folder.id && itemGame(bookmark) === currentGame))}<div class="folder-children">${renderFolderLevel(folder.id, depth + 1)}</div></div>`}
    </section>`).join("")}${renderBookmarkRows(bookmarksForRootOnly(parentId, bookmarks))}`;
}

function bookmarksForRootOnly(parentId, bookmarks) { return parentId === null ? bookmarks : []; }

function sortBookmarksOldestFirst(bookmarks) {
  return bookmarks
    .map((bookmark, index) => ({ bookmark, index, createdAt: Number(bookmark.createdAt) }))
    .sort((a, b) => {
      const aHasDate = Number.isFinite(a.createdAt) && a.createdAt > 0;
      const bHasDate = Number.isFinite(b.createdAt) && b.createdAt > 0;
      if (aHasDate && bHasDate && a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
      if (aHasDate !== bHasDate) return aHasDate ? 1 : -1;
      return a.index - b.index;
    })
    .map(({ bookmark }) => bookmark);
}

function renderBookmarkRows(bookmarks) {
  return sortBookmarksOldestFirst(bookmarks).map((bookmark) => `
    <article class="bookmark-card" data-bookmark-id="${escapeAttr(bookmark.id)}">
      <div class="bookmark-head">
        ${editingBookmarkId === bookmark.id
          ? `<button class="entity-icon bookmark-icon" data-action="toggle-icon-picker" data-entity-type="bookmark" data-id="${escapeAttr(bookmark.id)}" title="Choose bookmark icon" aria-label="Choose bookmark icon">${renderIconGraphic(bookmarkIconDraft?.id === bookmark.id ? bookmarkIconDraft.icon : bookmark.icon || "🔎")}</button>`
          : `<span class="entity-icon bookmark-icon" aria-hidden="true">${renderIconGraphic(bookmark.icon || "🔎")}</span>`}
        <div class="bookmark-copy">
        ${editingBookmarkId === bookmark.id
            ? `<input class="rename-input" data-rename-bookmark="${escapeAttr(bookmark.id)}" value="${escapeAttr(bookmark.name)}" aria-label="Bookmark name">`
            : `<button class="bookmark-name text-button" data-action="open-bookmark" data-id="${escapeAttr(bookmark.id)}" title="Open ${escapeAttr(bookmark.name)}">${escapeHtml(bookmark.name)}</button>`}
        </div>
        ${editingBookmarkId === bookmark.id ? `<div class="bookmark-action-tools"><button class="button button-small" data-action="save-bookmark-name" data-id="${escapeAttr(bookmark.id)}">Save</button><button class="button button-small button-secondary" data-action="cancel-bookmark-name">Cancel</button></div>` : `<div class="bookmark-action-tools"><button class="bookmark-live-action" data-action="live-bookmark" data-id="${escapeAttr(bookmark.id)}" title="Start Live Search" aria-label="Start Live Search">LIVE</button><button class="bookmark-menu-toggle" data-action="toggle-bookmark-menu" data-id="${escapeAttr(bookmark.id)}" title="Saved search options" aria-label="Saved search options" aria-expanded="${bookmarkMenuId === bookmark.id}">•••</button></div>`}
      </div>
      ${bookmarkMenuId === bookmark.id && editingBookmarkId !== bookmark.id ? `<div class="bookmark-menu"><button class="menu-action" data-action="edit-bookmark-name" data-id="${escapeAttr(bookmark.id)}">Edit</button><button class="menu-action" data-action="update-bookmark-search" data-id="${escapeAttr(bookmark.id)}" title="Replace the saved query and league with the current Trade search">Save Current Search</button><button class="menu-action folder-delete-hold" data-action="hold-delete-bookmark" data-id="${escapeAttr(bookmark.id)}" title="Press and hold for 2 seconds to delete">Delete <span data-delete-progress>(hold 2s)</span></button></div>` : ""}
      ${iconPicker?.type === "bookmark" && iconPicker.id === bookmark.id ? renderIconPicker() : ""}
    </article>`).join("");
}

function renderIconPicker() {
  const genericGroups = ICON_GROUPS.map((group) => ({ ...group, choices: group.icons.map((icon) => ({ value: icon, label: POE_ART_ICONS[icon]?.label || icon })) }));
  const gameGroups = POE_ART_ICON_GROUPS.map(({ game, groups }) => ({
    name: game === "poe1" ? "PoE 1" : "PoE 2",
    choices: [
      ...groups.flatMap((group) => group.icons.map(([id, label]) => ({ value: `poe-art:${game}:${id}`, label }))),
      ...BETTER_TRADING_ICON_GROUPS.find((group) => group.game === game).icons.map(([id, label]) => ({ value: `poe-art:${game}:better-${id}`, label }))
    ]
  }));
  const genericChoices = genericGroups.flatMap((group) => group.choices);
  return `<div class="icon-picker"><div class="icon-picker-heading">Choose icon</div><div class="icon-grid">${genericChoices.map(({ value, label }) => `<button class="icon-choice" type="button" data-action="choose-icon" data-icon="${escapeAttr(value)}" title="${escapeAttr(label)}" aria-label="${escapeAttr(label)}">${renderIconGraphic(value)}</button>`).join("")}</div>${gameGroups.map((group) => `<section class="icon-group"><div class="icon-group-title">${escapeHtml(group.name)}</div><div class="icon-grid">${group.choices.map(({ value, label }) => `<button class="icon-choice" type="button" data-action="choose-icon" data-icon="${escapeAttr(value)}" title="${escapeAttr(label)}" aria-label="${escapeAttr(label)}">${renderIconGraphic(value)}</button>`).join("")}</div></section>`).join("")}</div>`;
}

function renderIconGraphic(icon) {
  const art = POE_ART_ICONS[icon];
  if (art) return `<img data-poe-art-icon src="${escapeAttr(art.src)}" alt="${escapeAttr(art.label)}" loading="lazy" referrerpolicy="no-referrer" draggable="false">`;
  return escapeHtml(icon);
}

function renderBulk() {
  const groups = groupListings(currentListings);
  currentBulkGroups = groups;
  const minimum = bulkMinQuantity();
  const visibleGroups = groups.filter((group) => group.quantity >= minimum);
  content.innerHTML = `
    <div class="bulk-toolbar">
      <div class="bulk-toolbar-title"><div class="section-heading">Bulk offers</div></div>
      <div class="bulk-controls" role="group" aria-label="Minimum quantity per offer group">
        <label class="bulk-min-label" for="bulk-min-quantity" title="Minimum quantity for each item and seller">Min</label>
        <button class="bulk-min-button" type="button" data-action="bulk-min-adjust" data-delta="-1" aria-label="Decrease minimum quantity" ${minimum <= 1 ? "disabled" : ""}>−</button>
        <input class="bulk-min-input" id="bulk-min-quantity" type="number" inputmode="numeric" min="1" max="9999" step="1" value="${minimum}" aria-label="Minimum quantity" title="Type a minimum from 1 to 9999, then press Enter or leave the field">
        <button class="bulk-min-button" type="button" data-action="bulk-min-adjust" data-delta="1" aria-label="Increase minimum quantity" ${minimum >= 9999 ? "disabled" : ""}>+</button>
        <button class="button button-small button-secondary bulk-refresh" data-action="scan-bulk">Refresh</button>
      </div>
    </div>
    ${visibleGroups.length ? visibleGroups.map((group) => `<article class="bulk-card">
      <div class="bulk-item-row"><span class="bulk-item-name">${escapeHtml(group.title)}</span><span class="bulk-quantity">×${group.quantity}</span></div>
      <div class="bulk-account">${escapeHtml(group.account)}</div>
      <div class="bulk-pricing">
        ${renderBulkPrice(group.price, group.currencyIcon)}
        <span class="bulk-gold">Gold <img class="gold-icon" src="${escapeAttr(group.goldIcon || GOLD_ICON)}" alt=""> ${escapeHtml(formatGoldFee(group.goldFee || "—"))}</span>
        <button class="button button-small button-secondary bulk-pin-button" data-action="pin-bulk-group" data-id="${escapeAttr(group.id)}">＋ Pin offer</button>
      </div>
    </article>`).join("") : groups.length
      ? `<div class="empty-state">No offers have ${minimum} or more items in a single group.<br>Choose a lower minimum to show more.</div>`
      : `<div class="empty-state">Open a search with results on the official site, then select Refresh.</div>`}`;
}

function renderPins() {
  const pins = state.pins.filter((pin) => itemGame(pin) === currentGame);
  content.innerHTML = pins.length ? pins.map((pin) => {
    const title = getPinTitleParts(pin);
    return `<article class="pin-card">
      <div class="bulk-item-row"><span class="bulk-item-name">${escapeHtml(title.name)}${title.baseType ? ` <span class="pin-base-type">(${escapeHtml(title.baseType)})</span>` : ""}</span>${pin.quantity > 1 ? `<span class="bulk-quantity">×${pin.quantity}</span>` : ""}<button class="pin-remove" data-action="remove-pin" data-id="${escapeAttr(pin.id)}" title="Remove pinned offer" aria-label="Remove pinned offer">×</button></div>
      <div class="bulk-account">${escapeHtml(pin.account)}</div>
      <div class="pin-pricing-row">
        <div class="bulk-pricing">${renderBulkPrice(pin.price, pin.currencyIcon)}${pin.goldFee ? `<span class="bulk-gold">Gold <img class="gold-icon" src="${escapeAttr(pin.goldIcon || GOLD_ICON)}" alt=""> ${escapeHtml(formatGoldFee(pin.goldFee))}</span>` : ""}</div>
        <button class="button pin-open" data-action="open-pin" data-id="${escapeAttr(pin.id)}">Open Search</button>
      </div>
    </article>`;
  }).join("") : `<div class="empty-state">No pinned listings yet.<br>Go to Bulk and pin a listing.</div>`;
}

function getPinTitleParts(pin) {
  const title = String(pin.title || "").trim();
  let name = title;
  let baseType = String(pin.baseType || "").trim();
  const isMetadata = /^(?:Quality\b|Item Level\b|Requires\b|Armou?r\b|Evasion\b|Energy Shield\b|Ward\b|Sockets?\b|Corrupted\b|Unidentified\b)/i;
  const itemSegments = String(pin.itemText || "").split(/\s*[·|]\s*/).map((part) => part.trim()).filter(Boolean);
  if (isMetadata.test(name) && itemSegments.length >= 2) name = `${itemSegments[0]} ${itemSegments[1]}`;
  if (!baseType && itemSegments.length >= 2) {
    const combined = `${itemSegments[0]} ${itemSegments[1]}`.replace(/\s+/g, " ").trim().toLowerCase();
    if (name.replace(/\s+/g, " ").trim().toLowerCase() === combined) {
      name = itemSegments[0];
      baseType = itemSegments[1];
    }
  }
  if (baseType && name.toLowerCase().endsWith(` ${baseType.toLowerCase()}`)) {
    name = name.slice(0, -(baseType.length + 1)).trim();
  }
  return { name: name || "Unknown item", baseType };
}

function formatGoldFee(value) {
  const raw = String(value ?? "").trim();
  const numeric = raw.replace(/,/g, "");
  const match = numeric.match(/^(-?)(\d+)(\.\d+)?$/);
  if (!match) return raw;
  return `${match[1]}${match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${match[3] || ""}`;
}

function renderPriceIcon(source) {
  return source ? `<img class="currency-icon" src="${escapeAttr(source)}" alt="">` : "";
}

function liveCurrencyDetails(game, slug) {
  const normalized = String(slug || "").trim().toLowerCase();
  if (!normalized) return { label: "", icon: "" };
  const icon = POE_ART_ICONS[`poe-art:${game}:better-${normalized}`];
  const label = icon?.label || normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());
  return { label, icon: icon?.src || "" };
}

function renderBulkPrice(price, currencyIcon) {
  const text = String(price ?? "");
  const match = text.match(/^([\d][\d,.]*)\s*[x×]\s*(.+)$/i);
  if (!match) return `<span class="bulk-price">${renderPriceIcon(currencyIcon)}<span>${escapeHtml(text)}</span></span>`;
  return `<span class="bulk-price"><span class="price-amount">${escapeHtml(match[1])}×</span>${renderPriceIcon(currencyIcon)}<span class="currency-name">${escapeHtml(match[2])}</span></span>`;
}

function renderLive() {
  const currentChoices = content.querySelector(".live-choice-group");
  if (currentChoices) liveChoicesExpanded = currentChoices.open;
  const showInTradePage = state.settings.liveDisplayModesByGame[currentGame] === "trade-page";
  const searches = state.liveSearches.filter((entry) => itemGame(entry) === currentGame);
  const sessions = state.liveSessions.filter((session) => itemGame(session) === currentGame);
  const visibleIds = new Set(searches.map((search) => search.id));
  const previousSelectionSize = selectedLiveSearchIds.size;
  selectedLiveSearchIds.forEach((id) => { if (!visibleIds.has(id)) selectedLiveSearchIds.delete(id); });
  if (selectedLiveSearchIds.size !== previousSelectionSize) void saveLiveSelectionForTab();
  const selectedCount = searches.filter((search) => selectedLiveSearchIds.has(search.id)).length;
  const allSelected = searches.length > 0 && selectedCount === searches.length;
  const partialSelection = selectedCount > 0 && !allSelected;
  const selectedSearches = searches.filter((search) => selectedLiveSearchIds.has(search.id));
  const selectedRunningCount = selectedSearches.filter((search) => {
    const runtime = liveSearchRuntime.get(liveRuntimeKey(activeTradeTabId, search.id));
    return ["Active", "Starting", "Retrying"].includes(runtime?.status) || (runtime?.status === "Queued" && runtime.detail === "Queued to start shortly.");
  }).length;
  const selectedAllRunning = selectedSearches.length > 0 && selectedRunningCount === selectedSearches.length;
  const selectedSomeRunning = selectedRunningCount > 0 && !selectedAllRunning;
  const selectedSearchIds = new Set(selectedSearches.map((search) => search.id));
  const selectedResults = liveSearchResults
    .filter((result) => result.tabId === activeTradeTabId && selectedSearchIds.has(result.searchId))
    .sort((a, b) => (Number(b.receivedAt) || 0) - (Number(a.receivedAt) || 0));
  const searchNames = new Map(searches.map((search) => [search.id, search.name]));
  const searchCards = searches.map((search) => {
    const runtime = liveSearchRuntime.get(liveRuntimeKey(activeTradeTabId, search.id)) || { status: "Queued", count: 0 };
    const runtimeLabel = ({ Active: "Listening", Starting: "Connecting", Retrying: "Reconnecting", "Connection error": "Error" })[runtime.status] || runtime.status || "Queued";
    const runtimeClass = runtime.status === "Active" ? "is-active" : runtime.status === "Retrying" || runtime.status === "Starting" ? "is-reconnecting" : runtime.status === "Unavailable" || runtime.status === "Limit reached" || runtime.status === "Fetch failed" || runtime.status === "Rate limited" || runtime.status === "Connection error" ? "is-error" : "";
    return `<article class="live-search-card">
      ${showInTradePage ? `<label class="live-search-row live-search-row-simple"><input type="checkbox" data-live-select="${escapeAttr(search.id)}" aria-label="Select ${escapeAttr(search.name)} for multi live search" ${selectedLiveSearchIds.has(search.id) ? "checked" : ""}><span class="live-search-name" title="${escapeAttr(search.name)}">${escapeHtml(search.name)}</span><span class="live-search-status ${runtimeClass}" title="${escapeAttr(runtime.detail || runtimeLabel)}">${escapeHtml(runtimeLabel)}</span></label>` : `<div class="live-search-row"><input type="checkbox" data-live-select="${escapeAttr(search.id)}" aria-label="Select ${escapeAttr(search.name)} for multi live search" ${selectedLiveSearchIds.has(search.id) ? "checked" : ""}><span class="live-search-name" title="${escapeAttr(search.name)}">${escapeHtml(search.name)}</span><span class="live-search-status ${runtimeClass}" title="${escapeAttr(runtime.detail || runtimeLabel)}">${escapeHtml(runtimeLabel)}</span><button class="small-icon" data-action="open-live-search-url" data-id="${escapeAttr(search.id)}" type="button" title="Open search" aria-label="Open search">⌕</button><button class="small-icon" data-action="remove-live-search" data-id="${escapeAttr(search.id)}" type="button" title="Remove search" aria-label="Remove search">×</button></div>
      <div class="muted">${escapeHtml(search.league || "League not detected")}${runtime.count ? ` · ${runtime.count} new` : ""}</div>
      ${runtime.detail && !["Active", "Stopped"].includes(runtime.status) ? `<div class="live-runtime-detail">${escapeHtml(runtime.detail)}</div>` : ""}`}
    </article>`;
  }).join("");
  const offerRows = selectedResults.map((result) => {
    const currency = liveCurrencyDetails(currentGame, result.currency);
    const token = result.hideoutToken || result.whisperToken;
    const travel = Boolean(result.hideoutToken);
    const price = result.amount == null ? "Price not detected" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(result.amount);
    const sourceName = searchNames.get(result.searchId) || "Live Search";
    return `<div class="live-result">
      <button class="live-result-open" data-action="open-live-search-url" data-id="${escapeAttr(result.searchId)}" type="button" title="Open ${escapeAttr(sourceName)} in Trade">
        <strong>${escapeHtml(result.name || "New listing")}</strong>
        <span>${escapeHtml(result.account || "Seller not detected")} · ${escapeHtml(sourceName)}</span>
        <b class="live-result-price" title="${escapeAttr(currency.label || "Price not detected")}">${escapeHtml(price)}${currency.icon ? ` ${renderPriceIcon(currency.icon)}` : currency.label ? ` ${escapeHtml(currency.label)}` : ""}</b>
      </button>
      ${token ? `<button class="live-result-contact" data-action="contact-live-seller" data-id="${escapeAttr(result.resultId)}" type="button" title="${travel ? "Travel to seller's Hideout" : "Whisper seller"}" aria-label="${travel ? "Travel to seller's Hideout" : "Whisper seller"}">${travel ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/><path d="M12 8v5m-2-2 2 2 2-2"/></svg>` : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v12H9l-5 4z"/><path d="M8 9h8M8 13h5"/></svg>`}</button>` : ""}
    </div>`;
  }).join("");
  content.innerHTML = `
    <section class="live-manager">
      <div class="section-heading"><span>Multi Live Search</span><span class="muted">${searches.length} searches</span></div>
      ${searches.length ? `<div class="live-bulk-actions">
        <input id="live-select-all" type="checkbox" ${allSelected ? "checked" : ""} aria-label="Select all Live searches" title="Select or deselect all searches">
        <span>${selectedCount === 1 ? "One selected" : `${selectedCount} selected`}</span>
        <div class="live-bulk-buttons">
          <button class="live-group-action live-group-toggle ${selectedAllRunning ? "is-pressed" : selectedSomeRunning ? "is-partial" : ""}" data-action="toggle-live-selected" type="button" title="${selectedAllRunning ? "Stop selected searches" : selectedSomeRunning ? "Some selected searches are active. Start or retry all selected searches" : "Start selected searches"}" aria-label="${selectedAllRunning ? "Stop selected searches" : selectedSomeRunning ? "Start or retry selected searches" : "Start selected searches"}" aria-pressed="${selectedAllRunning}" ${selectedCount ? "" : "disabled"}><svg viewBox="0 0 16 16" aria-hidden="true">${selectedAllRunning ? "<path d=\"M3 3h10v10H3z\"/>" : "<path d=\"M4 2.5 13 8l-9 5.5z\"/>"}</svg><span>${selectedAllRunning ? "Stop" : "Play"}</span></button>
          <button class="live-group-action live-group-delete" data-action="remove-live-selected" type="button" title="Remove selected searches" aria-label="Remove selected searches" ${selectedCount ? "" : "disabled"}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>
        </div>
      </div>` : ""}
      ${searches.length ? showInTradePage
        ? `<div class="live-search-list">${searchCards}</div>`
        : `<details class="live-choice-group" ${liveChoicesExpanded ? "open" : ""}>
            <summary><span>Search choices</span><span>${selectedCount} selected · ${searches.length} total</span></summary>
            <div class="live-search-list">${searchCards}</div>
          </details>
          <section class="live-offers-panel" aria-label="Offers from selected Live searches">
            <div class="live-offers-heading"><strong>Offers</strong><span>${selectedResults.length}</span></div>
            ${selectedResults.length ? `<div class="live-offers-list">${offerRows}</div>` : `<div class="live-offers-empty">${selectedCount ? "No new offers from the selected searches yet." : "Select one or more searches above to see their offers here."}</div>`}
          </section>`
        : `<div class="empty-state">No searches in the Live queue yet.<br>Use the LIVE icon on a Trade result to add its current search.</div>`}
      ${searches.length ? `<div class="live-manager-footer">${showInTradePage ? "New offers appear on the main Trade page after Live shows Listening. Only listings posted after it starts are shown." : "Live Search reports new listings posted after it starts; it does not replay existing results."}</div>` : ""}
    </section>
    ${sessions.length ? `<section class="live-legacy-sessions"><div class="section-heading"><span>Opened Live tabs</span></div>${sessions.map((session) => `<article class="live-card"><div class="bookmark-row"><span class="bookmark-name">${escapeHtml(session.name)}</span><span class="price">● Live</span></div><div class="muted">${escapeHtml(session.league || "League not detected")} · started ${escapeHtml(new Date(session.startedAt).toLocaleString("en-GB"))}</div><div class="card-actions"><button class="button button-small button-secondary" data-action="open-live" data-id="${escapeAttr(session.id)}">Open tab</button><button class="button button-small button-danger" data-action="remove-live" data-id="${escapeAttr(session.id)}">Remove</button></div></article>`).join("")}</section>` : ""}`;
  const selectAll = content.querySelector("#live-select-all");
  if (selectAll) selectAll.indeterminate = partialSelection;
}

function renderWatchers() {
  const watchers = state.watchers.filter((entry) => itemGame(entry) === currentGame);
  const visibleIds = new Set(watchers.map((watcher) => watcher.id));
  selectedWatcherIds.forEach((id) => { if (!visibleIds.has(id)) selectedWatcherIds.delete(id); });
  const preferences = watcherPreferences();
  const selectedCount = watchers.filter((watcher) => selectedWatcherIds.has(watcher.id)).length;
  const allSelected = watchers.length > 0 && selectedCount === watchers.length;
  const partiallySelected = selectedCount > 0 && !allSelected;
  const lastUpdated = watchers.reduce((latest, watcher) => Math.max(latest, Number(watcher.lastCheckedAt) || 0), 0);
  const lastUpdatedLabel = lastUpdated ? new Date(lastUpdated).toLocaleTimeString("en-GB") : "—";
  clearInterval(watcherScheduleTimer);
  content.innerHTML = `
    <section class="watcher-controls" aria-label="Watcher update settings">
      <div class="watcher-toolbar">
        <span class="watcher-auto-label">Auto Update</span>
        <button class="watcher-auto-toggle ${preferences.autoUpdate ? "is-running" : ""}" data-action="toggle-watcher-auto-update" type="button" aria-pressed="${preferences.autoUpdate}" title="${preferences.autoUpdate ? "Stop automatic updates" : "Start automatic updates"}">${preferences.autoUpdate ? "Stop" : "Start"}</button>
        <select id="watcher-interval" aria-label="Watcher update interval">
          <option value="15" ${preferences.intervalMinutes === 15 ? "selected" : ""}>15 minutes</option>
          <option value="30" ${preferences.intervalMinutes === 30 ? "selected" : ""}>30 minutes</option>
          <option value="60" ${preferences.intervalMinutes === 60 ? "selected" : ""}>1 hour</option>
          <option value="120" ${preferences.intervalMinutes === 120 ? "selected" : ""}>2 hours</option>
        </select>
        <button class="button button-small button-secondary watcher-refresh" data-action="refresh-watchers">Refresh</button>
      </div>
      <div class="watcher-schedule"><span id="watcher-next-update">Next update: —</span><span>Last updated: ${escapeHtml(lastUpdatedLabel)}</span></div>
    </section>
    ${selectedCount ? `<div class="watcher-bulk-actions">
      <input id="watcher-select-all" class="watcher-select-all" type="checkbox" ${allSelected ? "checked" : ""} aria-label="Select all Watchers" title="Select or deselect all Watchers">
      <span>${selectedCount === 1 ? "One selected" : `${selectedCount} selected`}</span>
      <div class="watcher-bulk-buttons">
        <button class="watcher-group-action" data-action="watch-selected" type="button" title="Enable selected Watchers" aria-label="Enable selected Watchers"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5 13 8l-9 5.5z"/></svg></button>
        <button class="watcher-group-action" data-action="pause-selected" type="button" title="Pause selected Watchers" aria-label="Pause selected Watchers"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 3h2.8v10H4.5zM8.7 3h2.8v10H8.7z"/></svg></button>
        <button class="watcher-group-action watcher-delete" data-action="hold-delete-watchers" type="button" title="Delete selected Watchers" aria-label="Delete selected Watchers"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>
      </div>
    </div>` : ""}
    <div class="watcher-list">${watchers.length ? watchers.map((watcher) => {
      const changed = Boolean(watcher.lastDropTo && watcher.priceDroppedAt);
      const editing = editingWatcherId === watcher.id;
      const paused = watcher.enabled === false;
      const menuOpen = watcherMenuId === watcher.id;
      return `<article class="watcher-card ${watcher.alert ? "watcher-alert" : ""} ${paused ? "watcher-paused" : ""}">
        <div class="watcher-row">
          <input class="watcher-enabled" data-watcher-select="${escapeAttr(watcher.id)}" type="checkbox" title="Select for group actions" aria-label="Select ${escapeAttr(watcher.name || watcher.title)} for group actions" ${selectedWatcherIds.has(watcher.id) ? "checked" : ""}>
          <button class="watcher-open-icon" data-action="open-watcher" data-id="${escapeAttr(watcher.id)}" type="button" title="Open this listing's search" aria-label="Open this listing's search">⌕</button>
          <span class="watcher-item-icon">${watcher.itemIcon ? `<img src="${escapeAttr(watcher.itemIcon)}" alt="">` : "◈"}</span>
          ${editing ? `<input class="watcher-name-input" data-rename-watcher="${escapeAttr(watcher.id)}" value="${escapeAttr(watcher.name || watcher.title)}" aria-label="Watcher name" maxlength="100">` : `<span class="watcher-name" title="${escapeAttr(watcher.name || watcher.title)}">${escapeHtml(watcher.name || watcher.title)}</span>`}
          ${editing ? `<button class="small-icon watcher-menu-toggle" data-action="save-watcher-name" data-id="${escapeAttr(watcher.id)}" type="button" title="Save name" aria-label="Save name">✓</button><button class="small-icon watcher-menu-toggle" data-action="cancel-watcher-name" data-id="${escapeAttr(watcher.id)}" type="button" title="Cancel" aria-label="Cancel">×</button>` : `<div class="watcher-menu-wrap"><button class="small-icon watcher-menu-toggle" data-action="toggle-watcher-menu" data-id="${escapeAttr(watcher.id)}" type="button" title="Watcher options" aria-expanded="${menuOpen}" aria-label="Watcher options">•••</button>${menuOpen ? `<div class="watcher-menu"><button class="menu-action" data-action="rename-watcher" data-id="${escapeAttr(watcher.id)}" type="button">Rename</button><button class="menu-action" data-action="${paused ? "resume-watcher" : "pause-watcher"}" data-id="${escapeAttr(watcher.id)}" type="button">${paused ? "Resume watching" : "Pause watching"}</button><button class="menu-action" data-action="remove-watcher" data-id="${escapeAttr(watcher.id)}" type="button">Remove</button></div>` : ""}</div>`}
        </div>
        <div class="watcher-details"><span>${escapeHtml(watcher.account)}</span><span>${renderBulkPrice(watcher.price, watcher.currencyIcon)}</span></div>
        ${changed ? `<div class="watcher-drop">Price dropped: ${escapeHtml(watcher.lastDropFrom)} → ${escapeHtml(watcher.lastDropTo)}</div>` : ""}
        ${watcher.status && watcher.status !== "Watching" ? `<div class="watcher-meta">${escapeHtml(paused ? "Paused" : watcher.status)}${watcher.lastCheckedAt ? ` · ${escapeHtml(new Date(watcher.lastCheckedAt).toLocaleTimeString("en-GB"))}` : ""}</div>` : ""}
        ${watcher.priceNote ? `<div class="watcher-note">${escapeHtml(watcher.priceNote)}</div>` : ""}
      </article>`;
    }).join("") : `<div class="empty-state">No Watchers yet.<br>Use the eye icon on a Trade listing to add an item and seller.</div>`}</div>`;
  const selectAll = content.querySelector("#watcher-select-all");
  if (selectAll) selectAll.indeterminate = partiallySelected;
  refreshWatcherSchedule();
  watcherScheduleTimer = setInterval(refreshWatcherSchedule, 1000);
}

function watcherPreferences() {
  return state.settings.watcherSettingsByGame[currentGame];
}

async function updateWatcherSettings(patch) {
  const next = { ...watcherPreferences(), ...patch };
  if ("intervalMinutes" in patch && ![15, 30, 60, 120].includes(Number(next.intervalMinutes))) return;
  next.intervalMinutes = Number(next.intervalMinutes) || 60;
  state.settings.watcherSettingsByGame[currentGame] = next;
  await saveState();
  refreshWatcherSchedule();
}

async function setWatcherEnabled(id, enabled) {
  const watcher = state.watchers.find((entry) => entry.id === id);
  if (!watcher) return;
  watcher.enabled = Boolean(enabled);
  watcher.status = watcher.enabled ? "Watching" : "Paused";
  await saveState();
  renderWatchers();
}

async function setSelectedWatchersEnabled(enabled) {
  const ids = new Set(selectedWatcherIds);
  state.watchers.forEach((watcher) => {
    if (!ids.has(watcher.id) || itemGame(watcher) !== currentGame) return;
    watcher.enabled = Boolean(enabled);
    watcher.status = enabled ? "Watching" : "Paused";
  });
  await saveState();
  renderWatchers();
}

function refreshWatcherSchedule() {
  const nextLabel = content.querySelector("#watcher-next-update");
  if (!nextLabel) return;
  const preferences = watcherPreferences();
  const activeCount = state.watchers.filter((watcher) => itemGame(watcher) === currentGame && watcher.enabled !== false).length;
  if (!preferences.autoUpdate) { nextLabel.textContent = "Next update: paused"; return; }
  if (!activeCount) { nextLabel.textContent = "Next update: no active items"; return; }
  chrome.alarms.get(`wtc-watcher-poll-${currentGame}`, (alarm) => {
    if (!nextLabel.isConnected) return;
    const seconds = alarm ? Math.max(0, Math.ceil((alarm.scheduledTime - Date.now()) / 1000)) : preferences.intervalMinutes * 60;
    const minutes = Math.floor(seconds / 60);
    nextLabel.textContent = `Next update in ${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  });
}

function setWatcherSelectionAll() {
  const watchers = state.watchers.filter((entry) => itemGame(entry) === currentGame);
  const selectedCount = watchers.filter((watcher) => selectedWatcherIds.has(watcher.id)).length;
  if (selectedCount === watchers.length) watchers.forEach((watcher) => selectedWatcherIds.delete(watcher.id));
  else watchers.forEach((watcher) => selectedWatcherIds.add(watcher.id));
  renderWatchers();
}

async function removeSelectedWatchers() {
  const ids = new Set(selectedWatcherIds);
  const removing = state.watchers.filter((watcher) => ids.has(watcher.id) && itemGame(watcher) === currentGame);
  if (!removing.length) return;
  state.watchers = state.watchers.filter((watcher) => !ids.has(watcher.id) || itemGame(watcher) !== currentGame);
  removing.forEach((watcher) => selectedWatcherIds.delete(watcher.id));
  await saveState();
  renderWatchers();
  showStatus(`${removing.length} Watcher${removing.length === 1 ? "" : "s"} deleted.`);
}

async function refreshWatchers(button, ids = null) {
  const activeCount = state.watchers.filter((watcher) => itemGame(watcher) === currentGame && watcher.enabled !== false).length;
  const selectedIds = ids?.filter((id) => state.watchers.some((watcher) => watcher.id === id && itemGame(watcher) === currentGame && watcher.enabled !== false));
  if (ids && !selectedIds.length) return showStatus("Select at least one active watcher to refresh it.", true);
  if (!ids && !activeCount) return showStatus("Enable at least one watcher to refresh it.", true);
  button.disabled = true;
  button.textContent = "Refreshing…";
  let response;
  try {
    response = await chrome.runtime.sendMessage({ type: "wtc-refresh-watchers", game: currentGame, ids: selectedIds });
  } catch {
    response = { ok: false, error: "Could not reach the Watcher service. Reload the extension and try again." };
  } finally {
    button.disabled = false;
    button.textContent = "Refresh";
  }
  if (!response?.ok) return showStatus(response?.error || "Could not refresh Watchers.", true);
  showStatus("Watchers updated.");
}

async function acknowledgeWatcherAlerts() {
  let changed = false;
  state.watchers.forEach((watcher) => {
    if (itemGame(watcher) === currentGame && watcher.alert) { watcher.alert = false; changed = true; }
  });
  if (changed) await saveState();
}

function renderHistory() {
  const history = state.history.filter((entry) => itemGame(entry) === currentGame);
  content.innerHTML = history.length
    ? `<div class="section-heading"><span>Search History</span><span class="muted">${history.length} searches</span></div>${history.map(renderHistoryEntry).join("")}`
    : `<div class="empty-state">No searches in your history yet.<br>Open or save a Trade search to add it here.</div>`;
}

function renderHistoryEntry(entry) {
  const league = parseTradeUrl(entry.url || "").league || "Trade search";
  const date = new Date(entry.openedAt).toLocaleString("en-GB");
  return `<article class="history-card">
    <div class="history-entry-row"><button class="history-open" data-action="open-history" data-id="${escapeAttr(entry.id)}">${escapeHtml(entry.name || "Search")}</button><button class="small-icon" data-action="remove-history" data-id="${escapeAttr(entry.id)}" title="Remove from history" aria-label="Remove from history">×</button></div>
    <div class="history-meta">${escapeHtml(league)} · ${escapeHtml(date)}</div>
  </article>`;
}

function handleFolderDragStart(event) {
  const handle = event.target.closest("[data-folder-drag-handle]");
  if (!handle) { event.preventDefault(); return; }
  const card = handle.closest("[data-folder-card]");
  if (!card) return;
  draggingFolderId = card.dataset.folderCard;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggingFolderId);
  card.classList.add("dragging");
}

function handleFolderDragOver(event) {
  if (!draggingFolderId) return;
  event.preventDefault();
  const card = event.target.closest("[data-folder-card]");
  if (card) {
    const targetId = card.dataset.folderCard;
    if (targetId === draggingFolderId || collectFolderIds(draggingFolderId).includes(targetId)) return;
    clearFolderDropMarkers();
    const rect = card.querySelector(".folder-heading").getBoundingClientRect();
    const position = (event.clientY - rect.top) / rect.height;
    const zone = position < 0.25 ? "before" : position > 0.75 ? "after" : "inside";
    card.dataset.dropZone = zone;
    card.classList.add(`drop-${zone}`);
    event.dataTransfer.dropEffect = "move";
    return;
  }
  if (event.target.closest("#folder-tree")) {
    event.preventDefault();
    clearFolderDropMarkers();
    event.target.closest("#folder-tree").classList.add("drop-root");
    event.dataTransfer.dropEffect = "move";
  }
}

function handleFolderDragLeave(event) {
  const card = event.target.closest("[data-folder-card]");
  if (card && !card.contains(event.relatedTarget)) {
    card.classList.remove("drop-before", "drop-after", "drop-inside");
    delete card.dataset.dropZone;
  }
}

async function handleFolderDrop(event) {
  if (!draggingFolderId) return;
  event.preventDefault();
  const card = event.target.closest("[data-folder-card]");
  if (card) {
    const target = state.folders.find((folder) => folder.id === card.dataset.folderCard);
    if (target) await moveFolder(draggingFolderId, target.id, card.dataset.dropZone || "inside");
  } else if (event.target.closest("#folder-tree")) {
    await moveFolderToRoot(draggingFolderId);
  }
  clearFolderDropState();
}

function clearFolderDropMarkers() {
  content.querySelectorAll(".drop-before, .drop-after, .drop-inside, .drop-root").forEach((element) => {
    element.classList.remove("drop-before", "drop-after", "drop-inside", "drop-root");
    delete element.dataset.dropZone;
  });
}

function clearFolderDropState() {
  clearFolderDropMarkers();
  content.querySelectorAll(".dragging").forEach((element) => element.classList.remove("dragging"));
  draggingFolderId = null;
}

async function moveFolder(draggedId, targetId, zone) {
  if (draggedId === targetId || collectFolderIds(draggedId).includes(targetId)) return;
  const dragged = state.folders.find((folder) => folder.id === draggedId);
  const target = state.folders.find((folder) => folder.id === targetId);
  if (!dragged || !target) return;
  const parentId = zone === "inside" ? target.id : target.parentId;
  const siblings = state.folders.filter((folder) => folder.parentId === parentId && folder.id !== draggedId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  let index = zone === "inside" ? siblings.length : siblings.findIndex((folder) => folder.id === targetId);
  if (zone === "after") index += 1;
  siblings.splice(Math.max(0, index), 0, dragged);
  dragged.parentId = parentId;
  dragged.collapsed = zone === "inside" ? false : dragged.collapsed;
  siblings.forEach((folder, order) => { folder.order = order; });
  await saveState(); render();
}

async function moveFolderToRoot(draggedId) {
  const dragged = state.folders.find((folder) => folder.id === draggedId);
  if (!dragged) return;
  const siblings = state.folders.filter((folder) => folder.parentId === null && folder.id !== draggedId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  dragged.parentId = null;
  siblings.push(dragged);
  siblings.forEach((folder, order) => { folder.order = order; });
  await saveState(); render();
}

async function handleContentClick(event) {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) {
    const card = event.target.closest(".bookmark-card");
    if (card && !event.target.closest("button, input, a, select, textarea, .bookmark-menu")) return openBookmark(card.dataset.bookmarkId);
    return;
  }
  const { action, id } = actionButton.dataset;
  if (action === "add-folder") return createFolder(null);
  if (action === "toggle-icon-picker") {
    const type = actionButton.dataset.entityType;
    if (type === "bookmark") bookmarkMenuId = null;
    iconPicker = iconPicker?.type === type && iconPicker.id === id ? null : { type, id };
    render();
    return;
  }
  if (action === "choose-icon") return chooseIcon(actionButton.dataset.icon);
  if (action === "toggle-folder") {
    const folder = state.folders.find((entry) => entry.id === id);
    if (folder) { folder.collapsed = !folder.collapsed; await saveState(); render(); }
    return;
  }
  if (action === "toggle-folder-menu") { folderMenuId = folderMenuId === id ? null : id; bookmarkMenuId = null; render(); return; }
  if (action === "toggle-bookmark-menu") { bookmarkMenuId = bookmarkMenuId === id ? null : id; folderMenuId = null; render(); return; }
  if (action === "edit-folder") { folderMenuId = null; bookmarkMenuId = null; return beginRenameFolder(id); }
  if (action === "export-folder") { folderMenuId = null; render(); return openFolderExportDialog(id); }
  if (action === "save-folder-name") return saveFolderName(id);
  if (action === "cancel-folder-name") return cancelFolderName(id);
  if (action === "hold-delete-folder" || action === "hold-delete-bookmark") return;
  if (action === "save-search") return saveCurrentSearch(actionButton.dataset.folderId || null);
  if (action === "open-bookmark") return openBookmark(id);
  if (action === "open-history") return openHistory(id);
  if (action === "edit-bookmark-name") { bookmarkMenuId = null; editingBookmarkId = id; bookmarkIconDraft = { id, icon: state.bookmarks.find((bookmark) => bookmark.id === id)?.icon || "🔎" }; iconPicker = { type: "bookmark", id }; render(); focusRename(); return; }
  if (action === "save-bookmark-name") return saveBookmarkName(id);
  if (action === "cancel-bookmark-name") return cancelBookmarkEdit();
  if (action === "delete-bookmark") return deleteBookmark(id);
  if (action === "update-bookmark-search") return updateBookmarkFromCurrentSearch(id);
  if (action === "live-bookmark") return startLive(id);
  if (action === "toggle-live-selected") return toggleSelectedLiveSearches();
  if (action === "remove-live-selected") return removeSelectedLiveSearches();
  if (action === "open-live-search-url") return openLiveSearchUrl(id);
  if (action === "contact-live-seller") return contactLiveSeller(id);
  if (action === "remove-live-search") return removeLiveSearch(id);
  if (action === "scan-bulk") return scanBulk();
  if (action === "bulk-min-adjust") {
    const delta = Number(actionButton.dataset.delta);
    if (delta === -1 || delta === 1) {
      state.settings.bulkMinQuantityByGame[currentGame] = Math.max(1, Math.min(9999, bulkMinQuantity() + delta));
      renderBulk();
    }
    return;
  }
  if (action === "pin-bulk-group") return pinBulkGroup(id);
  if (action === "remove-pin") return removePin(id);
  if (action === "open-pin") return openPin(id);
  if (action === "remove-watcher") return removeWatcher(id);
  if (action === "open-watcher") return openWatcher(id);
  if (action === "pause-watcher") return setWatcherEnabled(id, false);
  if (action === "resume-watcher") return setWatcherEnabled(id, true);
  if (action === "watch-selected") return setSelectedWatchersEnabled(true);
  if (action === "pause-selected") return setSelectedWatchersEnabled(false);
  if (action === "toggle-watcher-auto-update") return updateWatcherSettings({ autoUpdate: !watcherPreferences().autoUpdate });
  if (action === "hold-delete-watchers") return;
  if (action === "toggle-watcher-menu") { watcherMenuId = watcherMenuId === id ? null : id; renderWatchers(); return; }
  if (action === "rename-watcher") { watcherMenuId = null; editingWatcherId = id; renderWatchers(); content.querySelector(`[data-rename-watcher='${CSS.escape(id)}']`)?.focus(); return; }
  if (action === "save-watcher-name") return saveWatcherName(id, content.querySelector(`[data-rename-watcher='${CSS.escape(id)}']`)?.value);
  if (action === "cancel-watcher-name") { editingWatcherId = null; renderWatchers(); return; }
  if (action === "refresh-watchers") return refreshWatchers(actionButton);
  if (action === "open-live") return openLive(id);
  if (action === "remove-live") return removeLive(id);
  if (action === "remove-history") return removeHistory(id);
}

async function handleContentKeydown(event) {
  const deleteButton = event.target.closest?.("[data-action='hold-delete-folder'], [data-action='hold-delete-bookmark'], [data-action='hold-delete-watchers']");
  if (deleteButton && (event.key === " " || event.key === "Enter")) {
    event.preventDefault();
    if (!deleteHold) startFolderDeleteTimer(deleteButton, deleteButton.dataset.id || "selected", null, deleteButton.dataset.action === "hold-delete-bookmark" ? "bookmark" : deleteButton.dataset.action === "hold-delete-watchers" ? "watchers" : "folder");
  }
  if (event.target.matches("[data-folder-rename]") && event.key === "Enter") saveFolderName(event.target.dataset.folderRename);
  if (event.target.matches("[data-folder-rename]") && event.key === "Escape") cancelFolderName(event.target.dataset.folderRename);
  if (event.target.matches("[data-rename-bookmark]") && event.key === "Enter") saveBookmarkName(event.target.dataset.renameBookmark);
  if (event.target.matches("[data-rename-bookmark]") && event.key === "Escape") cancelBookmarkEdit();
  if (event.target.matches("[data-rename-watcher]") && event.key === "Enter") saveWatcherName(event.target.dataset.renameWatcher, event.target.value);
  if (event.target.matches("[data-rename-watcher]") && event.key === "Escape") { editingWatcherId = null; renderWatchers(); }
  if (event.target.id === "bookmark-filter") filterBookmarks(event.target.value);
}

function handleContentKeyup(event) {
  if (deleteHold?.keyboard && (event.key === " " || event.key === "Enter")) cancelFolderDeleteHold();
}

function handleContentChange(event) {
  if (event.target.id === "bookmark-filter") filterBookmarks(event.target.value);
  if (event.target.id === "watcher-interval") updateWatcherSettings({ intervalMinutes: Number(event.target.value) });
  if (event.target.id === "watcher-select-all") setWatcherSelectionAll();
  if (event.target.id === "live-select-all") setLiveSearchSelectionAll();
  if (event.target.matches("[data-live-select]")) {
    const id = event.target.dataset.liveSelect;
    if (event.target.checked) selectedLiveSearchIds.add(id); else selectedLiveSearchIds.delete(id);
    void saveLiveSelectionForTab();
    renderLive();
  }
  if (event.target.matches("[data-watcher-select]")) {
    const id = event.target.dataset.watcherSelect;
    if (event.target.checked) selectedWatcherIds.add(id); else selectedWatcherIds.delete(id);
    renderWatchers();
  }
  if (event.target.id === "bulk-min-quantity") {
    const quantity = Number(event.target.value);
    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 9999) state.settings.bulkMinQuantityByGame[currentGame] = quantity;
    saveState();
    renderBulk();
  }
}

async function createFolder(parentId) {
  if (editingFolderId) await saveFolderName(editingFolderId);
  const siblings = state.folders.filter((folder) => folder.parentId === (parentId || null));
  const folder = { id: makeId(), name: "New Folder", icon: "📁", parentId: parentId || null, game: currentGame, collapsed: false, order: siblings.length, isNew: true };
  state.folders.push(folder);
  const parent = state.folders.find((entry) => entry.id === parentId);
  if (parent) parent.collapsed = false;
  editingFolderId = folder.id;
  await saveState(); render(); focusFolderRename();
}

async function chooseIcon(icon) {
  if (!iconPicker) return;
  if (iconPicker.type === "folder" && editingFolderId === iconPicker.id) {
    folderIconDraft = { id: iconPicker.id, icon };
    render({ focusFolderInput: false });
    [...content.querySelectorAll("[data-action='choose-icon']")].find((button) => button.dataset.icon === icon)?.focus();
    return;
  }
  if (iconPicker.type === "bookmark" && editingBookmarkId === iconPicker.id) {
    bookmarkIconDraft = { id: iconPicker.id, icon };
    render({ focusFolderInput: false });
    [...content.querySelectorAll("[data-action='choose-icon']")].find((button) => button.dataset.icon === icon)?.focus();
    return;
  }
  const item = iconPicker.type === "folder"
    ? state.folders.find((entry) => entry.id === iconPicker.id)
    : state.bookmarks.find((entry) => entry.id === iconPicker.id);
  if (!item) return;
  item.icon = icon;
  iconPicker = null;
  await saveState(); render();
}

function beginRenameFolder(id) {
  const folder = state.folders.find((entry) => entry.id === id);
  if (!folder) return;
  editingFolderId = id;
  folderIconDraft = { id, icon: folder.icon || "📁" };
  iconPicker = { type: "folder", id };
  render();
  focusFolderRename();
}

function focusFolderRename() {
  const input = content.querySelector("[data-folder-rename]");
  if (input) { input.focus(); input.select(); }
}

async function saveFolderName(id) {
  const folder = state.folders.find((entry) => entry.id === id);
  const input = content.querySelector(`[data-folder-rename="${CSS.escape(id)}"]`);
  if (folder && input?.value.trim()) folder.name = input.value.trim();
  if (folder && folderIconDraft?.id === id) folder.icon = folderIconDraft.icon;
  if (folder) delete folder.isNew;
  editingFolderId = null;
  folderIconDraft = null;
  if (iconPicker?.type === "folder" && iconPicker.id === id) iconPicker = null;
  await saveState(); render();
}

async function cancelFolderName(id) {
  const folder = state.folders.find((entry) => entry.id === id);
  if (folder?.isNew) state.folders = state.folders.filter((entry) => entry.id !== id);
  editingFolderId = null;
  folderIconDraft = null;
  if (iconPicker?.type === "folder" && iconPicker.id === id) iconPicker = null;
  await saveState(); render();
}

async function deleteFolder(id) {
  const folderIds = collectFolderIds(id);
  const removedFolderIds = new Set(folderIds);
  const removedBookmarkIds = new Set(state.bookmarks.filter((bookmark) => removedFolderIds.has(bookmark.folderId)).map((bookmark) => bookmark.id));
  const previousFolders = state.folders;
  const previousBookmarks = state.bookmarks;
  state.bookmarks = state.bookmarks.filter((bookmark) => !removedBookmarkIds.has(bookmark.id));
  state.folders = state.folders.filter((entry) => !folderIds.includes(entry.id));
  if (editingFolderId && removedFolderIds.has(editingFolderId)) editingFolderId = null;
  if (folderMenuId && removedFolderIds.has(folderMenuId)) folderMenuId = null;
  if (draggingFolderId && removedFolderIds.has(draggingFolderId)) draggingFolderId = null;
  if (folderIconDraft?.id && removedFolderIds.has(folderIconDraft.id)) folderIconDraft = null;
  if (iconPicker?.type === "folder" && removedFolderIds.has(iconPicker.id)) iconPicker = null;
  if (iconPicker?.type === "bookmark" && removedBookmarkIds.has(iconPicker.id)) iconPicker = null;
  if (editingBookmarkId && removedBookmarkIds.has(editingBookmarkId)) editingBookmarkId = null;
  try {
    await saveState();
  } catch (error) {
    state.folders = previousFolders;
    state.bookmarks = previousBookmarks;
    throw error;
  }
  render();
}

function beginFolderDeleteHold(event) {
  const button = event.target.closest("[data-action='hold-delete-folder'], [data-action='hold-delete-bookmark'], [data-action='hold-delete-watchers']");
  if (!button || (event.pointerType === "mouse" && event.button !== 0)) return;
  const kind = button.dataset.action === "hold-delete-bookmark" ? "bookmark" : button.dataset.action === "hold-delete-watchers" ? "watchers" : "folder";
  startFolderDeleteTimer(button, button.dataset.id || "selected", event.pointerId, kind);
}

function startFolderDeleteTimer(button, id, pointerId = null, kind = "folder") {
  if (!button || !id) return;
  cancelFolderDeleteHold();
  const startedAt = Date.now();
  if (pointerId !== null) button.setPointerCapture?.(pointerId);
  button.classList.add("holding");
  const hold = { button, id, kind, ids: kind === "watchers" ? [...selectedWatcherIds] : [], keyboard: pointerId === null, interval: null, timer: null };
  deleteHold = hold;
  const update = () => {
    if (deleteHold !== hold) return;
    const elapsed = Date.now() - startedAt;
    const progress = Math.min(100, elapsed / 20);
    button.style.setProperty("--delete-progress", `${progress}%`);
    const label = button.querySelector("[data-delete-progress]");
      if (label) label.textContent = progress >= 100 ? "(deleting…)" : `(${Math.max(0, ((2000 - elapsed) / 1000)).toFixed(1)}s)`;
  };
  update();
  hold.interval = setInterval(update, 40);
  hold.timer = setTimeout(async () => {
    if (deleteHold !== hold) return;
    clearInterval(hold.interval);
    deleteHold = null;
    if (!button.isConnected) return;
    try {
      if (kind === "watchers") {
        selectedWatcherIds.clear();
        hold.ids.forEach((watcherId) => selectedWatcherIds.add(watcherId));
        await removeSelectedWatchers();
      } else if (kind === "bookmark") {
        bookmarkMenuId = null;
        await deleteBookmark(id);
        showStatus("Saved search deleted.");
      } else {
        await deleteFolder(id);
        showStatus("Folder, nested folders, and saved searches deleted.");
      }
    } catch {
      button.classList.remove("holding");
      button.style.removeProperty("--delete-progress");
      const label = button.querySelector("[data-delete-progress]");
      if (label) label.textContent = "(hold 2s)";
      showStatus("Could not complete the deletion. Please try again.", true);
    }
  }, 2000);
}

function cancelFolderDeleteHold(event) {
  const hold = deleteHold;
  if (!hold) return;
  const button = hold.button;
  if (event?.type === "pointerleave" && button && event.target !== button) return;
  deleteHold = null;
  clearTimeout(hold.timer);
  clearInterval(hold.interval);
  button?.classList.remove("holding");
  button?.style.removeProperty("--delete-progress");
  const label = button?.querySelector("[data-delete-progress]");
  if (label) label.textContent = "(hold 2s)";
}

function encodeFolderShareCode(folderId) {
  const folder = state.folders.find((entry) => entry.id === folderId);
  if (!folder) throw new Error("Folder not found.");
  const payload = {
    format: "wraeclast-trade-folder",
    version: 1,
    folder: exportFolderTree(folderId)
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return `WTC1:${btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

function exportFolderTree(folderId) {
  const folder = state.folders.find((entry) => entry.id === folderId);
  return {
    name: folder.name,
    icon: folder.icon || "📁",
    game: itemGame(folder),
    bookmarks: state.bookmarks.filter((bookmark) => bookmark.folderId === folderId).map(({ name, icon, url, pathPrefix, query, league, leagueMode, leagueVariant, game }) => ({ name, icon, url, pathPrefix, query, league, leagueMode, leagueVariant, game })),
    folders: state.folders.filter((child) => child.parentId === folderId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((child) => exportFolderTree(child.id))
  };
}

function decodeFolderShareCode(value) {
  const code = value.trim();
  if (!code.startsWith("WTC1:")) throw new Error("This folder code is not supported. Expected a WTC1 code.");
  const base64 = code.slice(5).replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const payload = JSON.parse(new TextDecoder().decode(bytes));
  if (payload.format !== "wraeclast-trade-folder" || payload.version !== 1 || !isValidFolderTree(payload.folder)) {
    throw new Error("The folder code is invalid or uses an unsupported version.");
  }
  return payload.folder;
}

function isValidFolderTree(folder, depth = 0) {
  if (!folder || typeof folder.name !== "string" || depth > 20) return false;
  if (folder.bookmarks !== undefined && !Array.isArray(folder.bookmarks)) return false;
  if (folder.folders !== undefined && !Array.isArray(folder.folders)) return false;
  return (folder.bookmarks || []).every((bookmark) => bookmark && typeof bookmark.name === "string" && typeof bookmark.url === "string" && isTradeUrl(bookmark.url)) &&
    (folder.folders || []).every((child) => isValidFolderTree(child, depth + 1));
}

function openFolderExportDialog(id) {
  const dialog = document.querySelector("#folder-code-dialog");
  document.querySelector("#folder-code-title").textContent = "Export folder";
  document.querySelector("#folder-code-description").textContent = "Share this code with another PoE Trade Mate user. It includes this folder, nested folders, and saved searches.";
  document.querySelector("#folder-code-value").value = encodeFolderShareCode(id);
  document.querySelector("#folder-code-value").readOnly = true;
  document.querySelector("#folder-code-destination-wrap").classList.add("hidden");
  document.querySelector("#folder-code-copy").classList.remove("hidden");
  document.querySelector("#folder-code-import").classList.add("hidden");
  dialog.showModal();
  document.querySelector("#folder-code-value").select();
}

function openFolderImportDialog() {
  document.querySelector("#quick-menu").classList.add("hidden");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#folder-code-title").textContent = "Import folder";
  document.querySelector("#folder-code-description").textContent = "Paste a WTC1 folder code. The folder tree and saved searches will be added without overwriting existing items.";
  const value = document.querySelector("#folder-code-value");
  value.value = "";
  value.readOnly = false;
  document.querySelector("#folder-code-destination-wrap").classList.remove("hidden");
  document.querySelector("#folder-code-copy").classList.add("hidden");
  document.querySelector("#folder-code-import").classList.remove("hidden");
  const destination = document.querySelector("#folder-code-destination");
  destination.innerHTML = `<option value="">Root</option>${state.folders.filter((folder) => itemGame(folder) === currentGame).map((folder) => `<option value="${escapeAttr(folder.id)}">${escapeHtml(folderPath(folder.id))}</option>`).join("")}`;
  document.querySelector("#folder-code-dialog").showModal();
  value.focus();
}

function folderPath(folderId) {
  const names = [];
  let current = state.folders.find((folder) => folder.id === folderId);
  while (current) {
    names.unshift(current.name);
    current = state.folders.find((folder) => folder.id === current.parentId);
  }
  return names.join(" / ");
}

async function copyFolderCode() {
  const value = document.querySelector("#folder-code-value");
  try { await navigator.clipboard.writeText(value.value); }
  catch { value.focus(); value.select(); document.execCommand("copy"); }
  showStatus("Folder code copied.");
}

async function importFolderCode() {
  try {
    const tree = decodeFolderShareCode(document.querySelector("#folder-code-value").value);
    const codeGames = folderTreeGames(tree);
    if (codeGames.size > 1) throw new Error("This code contains searches from both games and cannot be imported without mixing them.");
    const codeGame = tree.game || [...codeGames][0];
    if (codeGame && codeGame !== currentGame) throw new Error(`This folder belongs to POE ${codeGame === "poe2" ? "2" : "1"}. Switch to that Trade site to import it.`);
    const parentId = document.querySelector("#folder-code-destination").value || null;
    if (parentId && !state.folders.some((folder) => folder.id === parentId)) throw new Error("The selected destination no longer exists.");
    if (parentId && itemGame(state.folders.find((folder) => folder.id === parentId)) !== currentGame) throw new Error("Choose a destination folder for the current Trade site.");
    const destinationFolders = state.folders.filter((folder) => folder.parentId === parentId);
    const destinationName = parentId ? folderPath(parentId) : "Root";
    const incomingSignature = folderTreeSignature(tree);
    const duplicate = destinationFolders.find((folder) => folderTreeSignature(exportFolderTree(folder.id)) === incomingSignature);
    if (duplicate) {
      document.querySelector("#folder-code-dialog").close();
      render();
      showStatus(`“${tree.name}” is already in ${destinationName}. Import skipped.`);
      return;
    }
    const sameNameExists = destinationFolders.some((folder) => folder.name === tree.name);
    if (parentId) state.folders.find((folder) => folder.id === parentId).collapsed = false;
    importFolderTree(tree, parentId);
    await saveState();
    document.querySelector("#folder-code-dialog").close();
    render();
    showStatus(sameNameExists
      ? `Folder imported separately in ${destinationName}; the existing “${tree.name}” has different contents.`
      : "Folder imported, including its nested folders and saved searches.");
  } catch (error) { showStatus(error.message || "Could not import this folder code.", true); }
}

function folderTreeGames(folder, result = new Set()) {
  for (const bookmark of folder.bookmarks || []) result.add(bookmark.game === "poe2" || parseTradeUrl(bookmark.url).game === "poe2" ? "poe2" : "poe1");
  for (const child of folder.folders || []) folderTreeGames(child, result);
  return result;
}

function folderTreeSignature(folder) {
  const normalized = {
    name: String(folder.name || ""),
    icon: String(folder.icon || "📁"),
    bookmarks: (folder.bookmarks || []).map((bookmark) => ({
      name: String(bookmark.name || ""),
      icon: String(bookmark.icon || "🔎"),
      url: String(bookmark.url || ""),
      pathPrefix: String(bookmark.pathPrefix || ""),
      query: String(bookmark.query || ""),
      league: String(bookmark.league || ""),
      leagueMode: String(bookmark.leagueMode || ""),
      leagueVariant: String(bookmark.leagueVariant || ""),
      game: String(bookmark.game || "")
    })),
    folders: (folder.folders || []).map((child) => JSON.parse(folderTreeSignature(child)))
  };
  return JSON.stringify(normalized);
}

function importFolderTree(tree, parentId, isImportedRoot = true) {
  const siblings = state.folders.filter((folder) => folder.parentId === parentId);
  const folder = { id: makeId(), name: tree.name, icon: tree.icon || "📁", parentId, game: currentGame, collapsed: false, order: siblings.length, ...(isImportedRoot ? { imported: true } : {}) };
  state.folders.push(folder);
  for (const bookmark of [...(tree.bookmarks || [])].reverse()) {
  state.bookmarks.push({ ...bookmark, game: currentGame, id: makeId(), folderId: folder.id, createdAt: Date.now() });
  }
  for (const child of tree.folders || []) importFolderTree(child, folder.id, false);
}

function collectFolderIds(rootId) {
  const result = [];
  const visited = new Set();
  const pending = [rootId];
  while (pending.length) {
    const id = pending.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    result.push(id);
    state.folders.filter((folder) => folder.parentId === id).forEach((folder) => pending.push(folder.id));
  }
  return result;
}

async function saveCurrentSearch(folderId = null) {
  if (pendingNewBookmarkId) return showStatus("Save or cancel the current search draft first.", true);
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url || !isTradeUrl(tab.url)) return showStatus("Open an official Trade search page first.", true);
  let page = {};
  try { page = await chrome.tabs.sendMessage(tab.id, { type: "get-page-context" }); } catch {}
  const parsed = parseTradeUrl(tab.url);
  const searchName = String(page?.name || "").trim();
  const defaultName = searchName && !/^(?:new search|trade search)$/i.test(searchName) ? searchName : "New Item";
  const bookmark = {
    id: makeId(), name: defaultName, icon: "🔎", folderId, game: parsed.game,
    url: tab.url, pathPrefix: parsed.pathPrefix, query: parsed.query, league: parsed.league,
    leagueMode: parsed.leagueMode, leagueVariant: parsed.leagueVariant, game: parsed.game,
    createdAt: Date.now()
  };
  state.bookmarks.push(bookmark);
  pendingNewBookmarkId = bookmark.id;
  editingBookmarkId = bookmark.id;
  await render(); focusRename();
  const destination = folderId ? state.folders.find((folder) => folder.id === folderId)?.name : "Bookmarks";
  showStatus(`Name this search for ${destination || "Bookmarks"}, then choose Save. Cancel discards the new search.`);
}

async function updateBookmarkFromCurrentSearch(id) {
  const bookmark = state.bookmarks.find((entry) => entry.id === id);
  if (!bookmark) return showStatus("Saved search not found.", true);
  bookmarkMenuId = null;
  render();
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url || !isTradeUrl(tab.url)) return showStatus("Open a Trade search before updating this bookmark.", true);
  const parsed = parseTradeUrl(tab.url);
  if (!parsed.pathPrefix || !parsed.query) return showStatus("Open a completed Trade search before updating this bookmark.", true);

  const previous = { ...bookmark };
  const previousHistory = [...state.history];
  Object.assign(bookmark, {
    url: tab.url,
    pathPrefix: parsed.pathPrefix,
    query: parsed.query,
    league: parsed.league,
    leagueMode: parsed.leagueMode,
    leagueVariant: parsed.leagueVariant,
    game: parsed.game
  });
  addHistoryEntry(bookmark.name, tab.url);
  try {
    await saveState();
  } catch {
    Object.assign(bookmark, previous);
    state.history = previousHistory;
    return showStatus("Could not update this saved search. Please try again.", true);
  }
  render();
  showStatus(`Saved the current Trade search to “${bookmark.name}”.`);
}

async function saveBookmarkName(id) {
  const input = content.querySelector(`[data-rename-bookmark="${CSS.escape(id)}"]`);
  const bookmark = state.bookmarks.find((entry) => entry.id === id);
  if (!bookmark) return;
  const isNewSearch = pendingNewBookmarkId === id;
  const previousHistory = isNewSearch ? [...state.history] : null;
  if (bookmark && input?.value.trim()) bookmark.name = input.value.trim();
  if (bookmark && bookmarkIconDraft?.id === id) bookmark.icon = bookmarkIconDraft.icon;
  editingBookmarkId = null;
  bookmarkIconDraft = null;
  if (iconPicker?.type === "bookmark" && iconPicker.id === id) iconPicker = null;
  if (isNewSearch) addHistoryEntry(bookmark.name, bookmark.url);
  if (isNewSearch) pendingNewBookmarkId = null;
  try { await saveState(); }
  catch {
    if (isNewSearch) {
      pendingNewBookmarkId = id;
      state.history = previousHistory;
      editingBookmarkId = id;
      render();
      focusRename();
      return showStatus("Could not save this search. Try Save again or Cancel to discard it.", true);
    }
    return showStatus("Could not save the bookmark changes.", true);
  }
  render();
  if (isNewSearch) showStatus(`Search saved to ${bookmark.folderId ? state.folders.find((folder) => folder.id === bookmark.folderId)?.name || "folder" : "Bookmarks"}.`);
}

async function cancelBookmarkEdit() {
  const isNewSearch = pendingNewBookmarkId === editingBookmarkId;
  if (isNewSearch) {
    state.bookmarks = state.bookmarks.filter((entry) => entry.id !== pendingNewBookmarkId);
    pendingNewBookmarkId = null;
  }
  editingBookmarkId = null;
  bookmarkIconDraft = null;
  if (iconPicker?.type === "bookmark") iconPicker = null;
  if (isNewSearch) await saveState();
  render();
  if (isNewSearch) showStatus("Save cancelled. The Trade search remains open.");
}

function focusRename() {
  const input = content.querySelector("[data-rename-bookmark]");
  if (input) { input.focus(); input.select(); }
}

async function openBookmark(id) {
  const bookmark = state.bookmarks.find((entry) => entry.id === id);
  if (!bookmark) return;
  const url = buildBookmarkUrl(bookmark);
  await openTradeUrl(url);
  addHistoryEntry(bookmark.name, url);
  await saveState();
}

function addHistoryEntry(name, url) {
  const latest = state.history[0];
  if (latest?.url === url && Date.now() - Number(latest.openedAt || 0) < 30_000) return;
  state.history.unshift({ id: makeId(), name, url, game: itemGame({ url }), openedAt: Date.now() });
}

async function openHistory(id) {
  const entry = state.history.find((item) => item.id === id);
  if (entry?.url) await openTradeUrl(entry.url);
}

async function removeHistory(id) {
  state.history = state.history.filter((entry) => entry.id !== id);
  await saveState(); render();
}

async function deleteBookmark(id) {
  state.bookmarks = state.bookmarks.filter((entry) => entry.id !== id);
  await saveState(); render();
}

async function startLive(id) {
  const bookmark = state.bookmarks.find((entry) => entry.id === id);
  if (!bookmark) return;
  const url = buildBookmarkUrl(bookmark);
  const parsed = parseTradeUrl(url);
  const queued = queueLiveSearch({ name: bookmark.name, url, league: parsed.league, game: parsed.game });
  selectedLiveSearchIds.add(queued.id);
  await saveLiveSelectionForTab();
  activeTab = "live";
  await saveState(); render();
  showStatus(queued.alreadyQueued ? "Search is already in the Live queue." : "Search added to the Live queue.");
}

function queueLiveSearch(search) {
  const url = canonicalLiveSearchUrl(search.url);
  const game = search.game === "poe2" || parseTradeUrl(url).game === "poe2" ? "poe2" : "poe1";
  const duplicate = state.liveSearches.find((entry) => itemGame(entry) === game && canonicalLiveSearchUrl(entry.url) === url);
  if (duplicate) return { ...duplicate, alreadyQueued: true };
  const entry = { id: makeId(), name: String(search.name || "Trade Search").trim().slice(0, 100) || "Trade Search", url, league: String(search.league || parseTradeUrl(url).league || ""), game, addedAt: Date.now() };
  state.liveSearches.unshift(entry);
  return entry;
}

function canonicalLiveSearchUrl(value) {
  try {
    const url = new URL(value);
    url.pathname = url.pathname.replace(/\/live\/?$/i, "").replace(/\/$/, "");
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch { return String(value || ""); }
}

function setLiveSearchSelectionAll() {
  const visible = state.liveSearches.filter((entry) => itemGame(entry) === currentGame);
  const allSelected = visible.length > 0 && visible.every((entry) => selectedLiveSearchIds.has(entry.id));
  visible.forEach((entry) => allSelected ? selectedLiveSearchIds.delete(entry.id) : selectedLiveSearchIds.add(entry.id));
  void saveLiveSelectionForTab();
  renderLive();
}

async function startSelectedLiveSearches() {
  const selected = state.liveSearches.filter((entry) => selectedLiveSearchIds.has(entry.id) && itemGame(entry) === currentGame);
  if (!selected.length) return showStatus("Select at least one search first.", true);
  if (selected.length > 20) return showStatus("Trade allows up to 20 live searches at once. Select 20 or fewer.", true);
  const tab = await getActiveTab();
  if (!tab?.id || !isTradeUrl(tab.url || "")) return showStatus("Open a Path of Exile Trade page to start these searches.", true);
  if (itemGame({ url: tab.url }) !== currentGame) return showStatus(`Open a ${currentGame === "poe2" ? "PoE 2" : "PoE 1"} Trade page first.`, true);
  selected.forEach((search) => {
    const key = liveRuntimeKey(tab.id, search.id);
    const current = liveSearchRuntime.get(key) || { count: 0 };
    liveSearchRuntime.set(key, { ...current, status: "Starting", detail: "Starting Live Search in this Trade tab." });
  });
  renderLive();
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "wtc-start-live-searches", searches: selected.map(({ id, name, url, league, game }) => ({ id, name, url, league, game })) });
    if (!response?.ok) return showStatus(response?.error || "Could not start the selected Live searches.", true);
    renderLive(); showStatus(`Starting ${selected.length} Live ${selected.length === 1 ? "search" : "searches"} in this Trade tab.`);
  } catch { showStatus("Reload the Trade tab after installing the extension, then try again.", true); }
}

async function toggleSelectedLiveSearches() {
  const selected = state.liveSearches.filter((entry) => selectedLiveSearchIds.has(entry.id) && itemGame(entry) === currentGame);
  if (!selected.length) return showStatus("Select at least one search first.", true);
  const allRunning = selected.every((entry) => {
    const runtime = liveSearchRuntime.get(liveRuntimeKey(activeTradeTabId, entry.id));
    return ["Active", "Starting", "Retrying"].includes(runtime?.status) || (runtime?.status === "Queued" && runtime.detail === "Queued to start shortly.");
  });
  return allRunning ? stopSelectedLiveSearches() : startSelectedLiveSearches();
}

async function stopSelectedLiveSearches() {
  const ids = [...selectedLiveSearchIds];
  if (!ids.length) return showStatus("Select at least one search first.", true);
  const tab = await getActiveTab();
  if (!tab?.id || !isTradeUrl(tab.url || "") || itemGame({ url: tab.url }) !== currentGame) return showStatus("Open the matching Path of Exile Trade tab to stop these searches.", true);
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "wtc-stop-live-searches", ids });
    if (!response?.ok) return showStatus(response?.error || "Could not stop the selected searches.", true);
    ids.forEach((id) => {
      const key = liveRuntimeKey(tab.id, id);
      liveSearchRuntime.set(key, { ...(liveSearchRuntime.get(key) || {}), status: "Stopped" });
    });
    renderLive(); showStatus("Selected Live searches stopped. They remain in your queue.");
  } catch { showStatus("Could not reach the Trade tab. Reload it and try again.", true); }
}

async function removeSelectedLiveSearches() {
  const ids = [...selectedLiveSearchIds];
  if (!ids.length) return showStatus("Select at least one search first.", true);
  const tab = await getActiveTab();
  if (tab?.id && isTradeUrl(tab.url || "") && itemGame({ url: tab.url }) === currentGame) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "wtc-stop-live-searches", ids });
      await chrome.tabs.sendMessage(tab.id, { type: "wtc-clear-live-search-results", ids });
    } catch { /* Queue cleanup remains available when the Trade tab is closed. */ }
  }
  state.liveSearches = state.liveSearches.filter((entry) => !ids.includes(entry.id));
  ids.forEach((id) => {
    selectedLiveSearchIds.delete(id);
    for (const key of liveSearchRuntime.keys()) if (key.endsWith(`:${id}`)) liveSearchRuntime.delete(key);
  });
  liveSearchResults = liveSearchResults.filter((entry) => !ids.includes(entry.searchId));
  await saveLiveSelectionForTab();
  await saveState(); renderLive();
}

async function removeLiveSearch(id) {
  const tab = await getActiveTab();
  if (tab?.id && isTradeUrl(tab.url || "") && itemGame({ url: tab.url }) === currentGame) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "wtc-stop-live-searches", ids: [id] });
      await chrome.tabs.sendMessage(tab.id, { type: "wtc-clear-live-search-results", ids: [id] });
    } catch { /* Keep removal available if the Trade tab has closed. */ }
  }
  state.liveSearches = state.liveSearches.filter((entry) => entry.id !== id);
  selectedLiveSearchIds.delete(id);
  for (const key of liveSearchRuntime.keys()) if (key.endsWith(`:${id}`)) liveSearchRuntime.delete(key);
  liveSearchResults = liveSearchResults.filter((entry) => entry.searchId !== id);
  await saveLiveSelectionForTab();
  await saveState(); renderLive();
}

async function openLiveSearchUrl(id) {
  const search = state.liveSearches.find((entry) => entry.id === id);
  if (search?.url) await chrome.tabs.create({ url: search.url, active: true });
}

async function contactLiveSeller(resultId) {
  const result = liveSearchResults.find((entry) => entry.resultId === resultId);
  if (!result) return showStatus("This listing is no longer available in Live.", true);
  const token = result.hideoutToken || result.whisperToken;
  if (!token) return showStatus("No seller action is available for this listing.", true);
  let tabId = result.tabId;
  if (tabId == null) {
    const tab = await getActiveTab();
    if (!tab?.id || !isTradeUrl(tab.url || "")) return showStatus("Open a Path of Exile Trade page first.", true);
    tabId = tab.id;
  }
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: "wtc-contact-live-seller", token });
    if (!response?.ok) return showStatus(response?.error || "Could not contact the seller.", true);
    showStatus(result.hideoutToken ? "Travel request sent to the seller's Hideout." : "Whisper sent to the seller.");
  } catch {
    showStatus("Trade page unavailable. Reopen the search and try again.", true);
  }
}

async function scanBulk() {
  const tab = await getActiveTab();
  if (!tab?.id || !isTradeUrl(tab.url || "")) return showStatus("Open Trade results and try again.", true);
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "scan-visible-listings" });
    currentListings = response?.listings || [];
    render();
    if (!currentListings.length) showStatus("Could not recognize the visible listings. No data was saved.", true);
  } catch { showStatus("Reload the Trade tab after installing the extension.", true); }
}

async function pinBulkGroup(id) {
  const group = currentBulkGroups.find((entry) => entry.id === id);
  if (!group) return;
  const pinKey = `bulk:${group.id}:${currentGame}`;
  if (state.pins.some((pin) => pin.pinKey === pinKey)) return showStatus("This bulk offer is already pinned.");
  state.pins.unshift({
    id: makeId(), pinKey, kind: "bulk-group", title: group.title, quantity: group.quantity,
    account: group.account, price: group.price, currencyIcon: group.currencyIcon, goldFee: group.goldFee, goldIcon: group.goldIcon, url: group.url, game: currentGame, pinnedAt: Date.now()
  });
  await saveState(); render();
}

async function pinTradeResult(listing) {
  if (!listing || typeof listing !== "object" || !isTradeUrl(listing.url || "")) return;
  const resultId = String(listing.id || "").slice(0, 160);
  if (!resultId || !String(listing.title || "").trim()) return showStatus("This listing could not be read.", true);
  const pinKey = `listing:${resultId}:${listing.url}`;
  if (state.pins.some((pin) => pin.pinKey === pinKey)) {
    activeTab = "pins"; render(); return showStatus("This listing is already pinned.");
  }
  state.pins.unshift({
    id: makeId(), pinKey, kind: "listing", title: String(listing.title).slice(0, 200), baseType: String(listing.baseType || "").slice(0, 120),
    account: String(listing.account || "Seller not detected").slice(0, 120),
    quantity: Math.max(1, Number(listing.quantity) || 1),
    price: String(listing.price || "Price not detected").slice(0, 160),
    currencyIcon: String(listing.currencyIcon || "").slice(0, 1000),
    goldFee: String(listing.goldFee || "").slice(0, 40), goldIcon: String(listing.goldIcon || "").slice(0, 1000),
    itemText: String(listing.itemText || "").slice(0, 1200), url: listing.url, game: parseTradeUrl(listing.url).game, pinnedAt: Date.now()
  });
  activeTab = "pins";
  await saveState();
  render();
  showStatus("Listing pinned.");
}

async function removePin(id) { state.pins = state.pins.filter((pin) => pin.id !== id); await saveState(); render(); }
async function openPin(id) { const pin = state.pins.find((entry) => entry.id === id); if (pin?.url) await openTradeUrl(pin.url); }
async function removeWatcher(id) { state.watchers = state.watchers.filter((watcher) => watcher.id !== id); selectedWatcherIds.delete(id); await saveState(); render(); }
async function openWatcher(id) { const watcher = state.watchers.find((entry) => entry.id === id); if (watcher?.url) await openTradeUrl(watcher.url); }
async function saveWatcherName(id, value) {
  const watcher = state.watchers.find((entry) => entry.id === id);
  const name = String(value || "").trim().slice(0, 100);
  if (watcher && name) watcher.name = name;
  editingWatcherId = null;
  await saveState(); renderWatchers();
}
async function openLive(id) { const session = state.liveSessions.find((entry) => entry.id === id); if (session?.tabId) { try { await chrome.tabs.update(session.tabId, { active: true }); } catch { showStatus("The Live Search tab is no longer open.", true); } } }
async function removeLive(id) { state.liveSessions = state.liveSessions.filter((entry) => entry.id !== id); await saveState(); render(); }

async function openTradeUrl(url) {
  const tab = await getActiveTab();
  if (tab?.id && isTradeUrl(tab.url || "")) await chrome.tabs.update(tab.id, { url, active: true });
  else await chrome.tabs.create({ url, active: true });
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  activeTradeTabId = tabs[0]?.id ?? null;
  return tabs[0];
}

function buildBookmarkUrl(bookmark) {
  const parsed = parseTradeUrl(bookmark.url);
  const league = configuredLeague(bookmark) || bookmark.league;
  const path = parsed.pathPrefix && parsed.query
    ? `${parsed.pathPrefix}${encodeURIComponent(league)}${parsed.query}`
      : bookmark.url;
  const url = new URL(bookmark.url);
  url.pathname = path;
  return url.toString();
}

function effectiveLeague(bookmark) {
  return configuredLeague(bookmark) || bookmark.league;
}

function configuredLeague(bookmark) {
  const game = bookmark.game === "poe2" ? "poe2" : "poe1";
  const selection = state.settings.leagueSelections[game] || "seasonal:softcore";
  if (selection.startsWith("permanent:")) return selection.slice("permanent:".length);
  const key = selection.slice("seasonal:".length) || "softcore";
  if (game === "poe2" && (key === "ruthless" || key === "ruthless-hardcore")) {
    return seasonalLeagueBase(game, parseTradeUrl(bookmark.url || "").league || bookmark.league) || bookmark.league;
  }
  const available = leagueOptions(game).find((league) => league.league.toLowerCase() === key.toLowerCase() || league.name.toLowerCase() === key.toLowerCase());
  if (available) return available.league;
  if (!["softcore", "hardcore", "ruthless", "ruthless-hardcore", "poe2"].includes(key)) return key;
  const variant = game === "poe2" && key.startsWith("ruthless") ? "softcore" : key;
  const base = seasonalLeagueBase(game, parseTradeUrl(bookmark.url || "").league || bookmark.league);
  const wantedName = seasonalVariantName(base, variant);
  const seasonalMatch = leagueOptions(game).find((league) => league.name.toLowerCase() === wantedName.toLowerCase());
  return seasonalMatch?.league || wantedName ||
    state.settings.leagues[`${game}-${variant}`] || bookmark.league;
}

function parseTradeUrl(value) {
  try {
    const url = new URL(value);
    const segments = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part).toLowerCase());
    const searchIndex = segments.indexOf("search");
    const hasPoe2Route = searchIndex >= 0 && (segments[searchIndex + 1] === "poe2" || segments[searchIndex + 2] === "poe2");
    const game = url.hostname.includes("pathofexile2") || segments.includes("trade2") || hasPoe2Route ? "poe2" : "poe1";
    const searchPath = url.pathname.replace(/\/live\/?$/i, "").replace(/\/$/, "");
    let match = game === "poe2"
      ? searchPath.match(/^(.*\/search\/poe2\/)([^/]+)(\/[^/]+)$/i)
      : searchPath.match(/^(.*\/search\/)([^/]+)(\/[^/]+)$/i);
    if (game === "poe2" && !match) {
      const alternate = searchPath.match(/^(.*\/search\/)([^/]+)\/poe2(\/[^/]+)$/i);
      if (alternate) match = [alternate[0], `${alternate[1]}${alternate[2]}/poe2`, alternate[2], alternate[3]];
    }
    if (!match) return { pathPrefix: "", query: "", league: "", leagueMode: "fixed", leagueVariant: "softcore", game };
    const league = decodeURIComponent(match[2]);
    const fixed = /^(standard|hardcore|ruthless|hardcore ruthless|hardcore-ruthless)$/i.test(league);
    return {
      pathPrefix: match[1], league, query: match[3],
      leagueMode: fixed ? "fixed" : "seasonal", leagueVariant: variantFor(league),
      game
    };
  } catch { return { pathPrefix: "", query: "", league: "", leagueMode: "fixed", leagueVariant: "softcore", game: "poe1" }; }
}

function variantFor(league) {
  const value = (league || "").toLowerCase();
  if (value.includes("ruthless") && value.includes("hardcore")) return "ruthless-hardcore";
  if (value.includes("ruthless")) return "ruthless";
  if (value.includes("hardcore")) return "hardcore";
  return "softcore";
}

function groupListings(listings) {
  const groups = new Map();
  listings.forEach((listing) => {
    const key = [listing.title, listing.account, listing.price, listing.goldFee].join("\u001f").toLocaleLowerCase();
    if (!groups.has(key)) groups.set(key, { key, title: listing.title, account: listing.account, price: listing.price, currencyIcon: listing.currencyIcon, goldFee: listing.goldFee, goldIcon: listing.goldIcon, quantity: 0, listings: [] });
    const group = groups.get(key);
    group.quantity += Number(listing.quantity) || 1;
    group.listings.push(listing);
  });
  return [...groups.values()]
    .map((group) => ({ ...group, id: `bulk-${hashText(group.key)}`, url: group.listings[0]?.url }))
    .sort((a, b) => b.quantity - a.quantity);
}

function hashText(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) | 0;
  return Math.abs(hash).toString(36);
}

function filterBookmarks(value) {
  const query = value.toLocaleLowerCase();
  content.querySelectorAll(".folder-card, .bookmark-card").forEach((element) => {
    element.classList.toggle("filter-hidden", !element.textContent.toLocaleLowerCase().includes(query));
  });
}

function renderLeagueSelection() {
  const select = document.querySelector("#league-select");
  const note = document.querySelector("#league-selection-note");
  if (!select || !note) return;
  const game = activeTradeGame();
  const baseLeague = seasonalLeagueBase(game);
  let selection = state.settings.leagueSelections[game] || "seasonal:softcore";
  const available = leagueOptions(game);
  let legacyVariant = selection.startsWith("seasonal:") ? selection.slice("seasonal:".length) : "";
  if (game === "poe2" && (legacyVariant === "ruthless" || legacyVariant === "ruthless-hardcore")) {
    legacyVariant = "softcore";
    selection = "seasonal:softcore";
  }
  if (available.length && ["softcore", "hardcore", "ruthless", "ruthless-hardcore", "poe2"].includes(legacyVariant)) {
    const variant = legacyVariant === "poe2" ? "softcore" : legacyVariant;
    const priorName = seasonalVariantName(baseLeague, variant);
    const chosen = available.find((league) => league.league.toLowerCase() === String(priorName).toLowerCase() || league.name.toLowerCase() === String(priorName).toLowerCase()) ||
      available.find((league) => league.name.toLowerCase() === seasonalVariantName(available.find((item) => !item.permanent)?.name, variant).toLowerCase()) ||
      available.find((league) => !league.permanent);
    if (!chosen) return;
    selection = `seasonal:${chosen.league}`;
    state.settings.leagueSelections[game] = selection;
  }
  const selectedOption = available.find((league) => selection === `${league.permanent ? "permanent" : "seasonal"}:${league.league}`);
  if (!selectedOption) {
    const firstSeasonal = available.find((league) => !league.permanent);
    if (firstSeasonal && selection.startsWith("seasonal:")) {
      selection = `seasonal:${firstSeasonal.league}`;
      state.settings.leagueSelections[game] = selection;
    }
  }
  select.innerHTML = LEAGUE_CATALOG[game].map((group) =>
    `<optgroup label="${escapeAttr(group.group)}">${group.options.map((league) => {
      const value = `${league.permanent ? "permanent" : "seasonal"}:${league.league}`;
      return `<option value="${escapeAttr(value)}" ${selection === value ? "selected" : ""}>${escapeHtml(league.name)}</option>`;
    }).join("")}</optgroup>`
  ).join("");
  note.textContent = `Applies to POE ${game === "poe2" ? "2" : "1"} bookmarks and Live Searches. League selection is saved separately for each game.`;
}

async function handleLeagueSelectionChange(event) {
  const game = activeTradeGame();
  state.settings.leagueSelections[game] = event.target.value;
  await saveState();
  renderLeagueSelection();
  showStatus(`League set to ${selectedLeagueName(game, event.target.value)} for POE ${game === "poe2" ? "2" : "1"}.`);
}

function activeTradeGame() {
  return currentGame;
}

function selectedLeagueName(game, selection) {
  const [, slug] = selection.split(":", 2);
  const listed = leagueOptions(game).find((league) => league.league.toLowerCase() === String(slug).toLowerCase() || league.name.toLowerCase() === String(slug).toLowerCase());
  return listed?.name || slug || "League";
}

function seasonalLeagueBase(game, fallback = "") {
  const activeDetected = state.settings.detectedSeasonalLeagues[game];
  if (activeDetected && !(game === "poe2" && /^poe2$/i.test(activeDetected)) && !isPermanentLeague(activeDetected)) return stripLeagueVariant(activeDetected);
  const variants = game === "poe2" ? ["softcore", "hardcore"] : ["softcore", "hardcore", "ruthless", "ruthless-hardcore"];
  for (const variant of variants) {
    const league = state.settings.leagues[`${game}-${variant}`];
    if (league && !(game === "poe2" && /^poe2$/i.test(league)) && !isPermanentLeague(league)) return stripLeagueVariant(league);
  }
  const savedSeasonal = state.bookmarks.find((bookmark) => bookmark.game === game && bookmark.leagueMode === "seasonal")?.league;
  if (savedSeasonal && !(game === "poe2" && /^poe2$/i.test(savedSeasonal)) && !isPermanentLeague(savedSeasonal)) return stripLeagueVariant(savedSeasonal);
  return fallback && !(game === "poe2" && /^poe2$/i.test(fallback)) && !isPermanentLeague(fallback) ? stripLeagueVariant(fallback) : "";
}

function stripLeagueVariant(league) {
  return String(league || "").replace(/^(?:(?:hardcore|hc)\s+)?(?:(?:solo self-found|ssf)\s+)?(?:(?:ruthless|r)\s+)?/i, "").trim();
}

function seasonalVariantName(base, variant) {
  if (!base) return "";
  if (variant === "hardcore") return `HC ${base}`;
  if (variant === "ruthless") return `Ruthless ${base}`;
  if (variant === "ruthless-hardcore") return `HC Ruthless ${base}`;
  return base;
}

function buildSeasonalLeagueName(base, variant) {
  return seasonalVariantName(base, variant);
}

function isPermanentLeague(league) {
  return /^(standard|hardcore|solo self-found|hardcore ssf|ruthless|hardcore ruthless|ruthless hardcore|hardcore-ruthless|ssf ruthless|hardcore ssf ruthless)$/i.test(String(league || "").trim());
}

function exportBackup() {
  const blob = new Blob([JSON.stringify({ format: "wraeclast-trade-companion", version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob); link.download = "poe-trade-mate-backup.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function importBackup(event) {
  const file = event.target.files?.[0]; event.target.value = "";
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const raw = parsed.data || parsed;
    if (!Array.isArray(raw.bookmarks) || !Array.isArray(raw.folders)) throw new Error("Unrecognized JSON format. Only this prototype's backups are supported for now.");
    const incoming = mergeState(raw);
    if (!confirm(`Import ${incoming.folders.length} folders and ${incoming.bookmarks.length} bookmarks? Existing items with matching IDs will be updated.`)) return;
    const mergeById = (oldItems, newItems) => [...oldItems.filter((old) => !newItems.some((item) => item.id === old.id)), ...newItems];
    state.folders = mergeById(state.folders, incoming.folders);
    state.bookmarks = sortBookmarksOldestFirst(mergeById(state.bookmarks, incoming.bookmarks));
    state.pins = mergeById(state.pins, incoming.pins);
    state.watchers = mergeById(state.watchers, incoming.watchers);
    state.liveSearches = mergeById(state.liveSearches, incoming.liveSearches);
    state.liveSessions = mergeById(state.liveSessions, incoming.liveSessions);
    state.history = mergeById(state.history, incoming.history);
    state.settings = {
      ...state.settings, ...incoming.settings,
      leagues: { ...state.settings.leagues, ...incoming.settings.leagues },
      leagueSelections: { ...state.settings.leagueSelections, ...incoming.settings.leagueSelections },
      detectedSeasonalLeagues: { ...state.settings.detectedSeasonalLeagues, ...incoming.settings.detectedSeasonalLeagues },
      bulkMinQuantityByGame: { ...state.settings.bulkMinQuantityByGame, ...incoming.settings.bulkMinQuantityByGame },
      liveDisplayModesByGame: { ...state.settings.liveDisplayModesByGame, ...incoming.settings.liveDisplayModesByGame },
      watcherSettingsByGame: { ...state.settings.watcherSettingsByGame, ...incoming.settings.watcherSettingsByGame }
    };
    await saveState(); render(); renderLeagueSelection(); showStatus("Backup imported.");
  } catch (error) { showStatus(error.message || "Invalid JSON file.", true); }
}

function mergeState(value) {
  const settings = {
    ...DEFAULT_STATE.settings,
    ...(value.settings || {}),
    leagueSelections: { ...DEFAULT_STATE.settings.leagueSelections, ...(value.settings?.leagueSelections || {}) },
    detectedSeasonalLeagues: { ...DEFAULT_STATE.settings.detectedSeasonalLeagues, ...(value.settings?.detectedSeasonalLeagues || {}) },
    leagues: { ...DEFAULT_STATE.settings.leagues, ...(value.settings?.leagues || {}) },
    layoutMode: value.settings?.layoutMode === "compact" || value.settings?.layoutMode === "normal"
      ? value.settings.layoutMode
      : (value.settings?.layoutModesByGame?.[currentGame] || value.settings?.layoutModesByGame?.poe1 || value.settings?.layoutModesByGame?.poe2 || "normal"),
    liveDisplayModesByGame: { ...DEFAULT_STATE.settings.liveDisplayModesByGame, ...(value.settings?.liveDisplayModesByGame || {}) },
    bulkMinQuantityByGame: { ...DEFAULT_STATE.settings.bulkMinQuantityByGame, ...(value.settings?.bulkMinQuantityByGame || {}), poe1: value.settings?.bulkMinQuantityByGame?.poe1 || 1 },
    watcherSettingsByGame: {
      poe1: { ...DEFAULT_STATE.settings.watcherSettingsByGame.poe1, ...(value.settings?.watcherSettingsByGame?.poe1 || {}) },
      poe2: { ...DEFAULT_STATE.settings.watcherSettingsByGame.poe2, ...(value.settings?.watcherSettingsByGame?.poe2 || {}) }
    }
  };
  delete settings.layoutModesByGame;
  delete settings.recentSearchesOpen;
  const merged = {
    ...structuredClone(DEFAULT_STATE), ...value,
    folders: Array.isArray(value.folders) ? value.folders : [],
    bookmarks: Array.isArray(value.bookmarks) ? sortBookmarksOldestFirst(value.bookmarks.map((item) => ({ ...item, game: item.game === "poe2" || parseTradeUrl(item.url || "").game === "poe2" ? "poe2" : "poe1" }))) : [],
    pins: Array.isArray(value.pins) ? value.pins.map((item) => ({ ...item, game: item.game === "poe2" || parseTradeUrl(item.url || "").game === "poe2" ? "poe2" : "poe1" })) : [],
    watchers: Array.isArray(value.watchers) ? value.watchers.map((item) => ({ ...item, game: item.game === "poe2" || parseTradeUrl(item.url || "").game === "poe2" ? "poe2" : "poe1" })) : [],
    liveSearches: Array.isArray(value.liveSearches) ? value.liveSearches.map((item) => ({ ...item, url: canonicalLiveSearchUrl(item.url || ""), game: item.game === "poe2" || parseTradeUrl(item.url || "").game === "poe2" ? "poe2" : "poe1" })) : [],
    liveSessions: Array.isArray(value.liveSessions) ? value.liveSessions.map((item) => {
      const bookmark = value.bookmarks?.find((entry) => entry.id === item.bookmarkId);
      return { ...item, game: item.game === "poe2" || bookmark?.game === "poe2" ? "poe2" : "poe1" };
    }) : [],
    history: Array.isArray(value.history) ? value.history.map((item) => ({ ...item, game: item.game === "poe2" || parseTradeUrl(item.url || "").game === "poe2" ? "poe2" : "poe1" })) : [],
    settings
  };
  migrateFolderGames(merged);
  return merged;
}

function migrateFolderGames(data) {
  const folders = data.folders;
  const bookmarks = data.bookmarks;
  const folderById = (id) => folders.find((folder) => folder.id === id);
  const children = (id) => folders.filter((folder) => folder.parentId === id);
  const gameSet = (folder, seen = new Set()) => {
    if (!folder || seen.has(folder.id)) return new Set();
    seen.add(folder.id);
    const games = new Set(bookmarks.filter((bookmark) => bookmark.folderId === folder.id).map(itemGame));
    for (const child of children(folder.id)) for (const game of gameSet(child, seen)) games.add(game);
    return games;
  };
  const cloneGameTree = (folder, parentId) => {
    const includedChildren = children(folder.id).filter((child) => gameSet(child).has("poe2"));
    const ownBookmarks = bookmarks.filter((bookmark) => bookmark.folderId === folder.id && itemGame(bookmark) === "poe2");
    if (!ownBookmarks.length && !includedChildren.length) return null;
    const copy = { ...folder, id: makeId(), parentId, game: "poe2" };
    folders.push(copy);
    for (const bookmark of ownBookmarks) bookmark.folderId = copy.id;
    for (const child of includedChildren) cloneGameTree(child, copy.id);
    return copy;
  };
  const legacyRoots = folders.filter((folder) => !folder.game).slice();
  for (const folder of legacyRoots) {
    if (!folderById(folder.id)) continue;
    const games = gameSet(folder);
    if (games.size === 1) { folder.game = [...games][0]; continue; }
    if (games.has("poe2") && games.has("poe1")) {
      const parentId = folder.parentId;
      const subtreeIds = collectIdsFrom(folders, folder.id);
      const poe1FolderIds = new Set(folders.filter((entry) => subtreeIds.has(entry.id) && gameSet(entry).has("poe1")).map((entry) => entry.id));
      cloneGameTree(folder, parentId);
      const removeIds = new Set([...subtreeIds].filter((id) => !poe1FolderIds.has(id)));
      for (let index = data.folders.length - 1; index >= 0; index -= 1) if (removeIds.has(data.folders[index].id)) data.folders.splice(index, 1);
      for (let index = data.bookmarks.length - 1; index >= 0; index -= 1) if (removeIds.has(data.bookmarks[index].folderId)) data.bookmarks.splice(index, 1);
      for (const original of data.folders.filter((entry) => subtreeIds.has(entry.id))) original.game = "poe1";
    } else folder.game = "poe1";
  }
  data.folders.forEach((folder) => { if (!folder.game) folder.game = "poe1"; });
}

function collectIdsFrom(folders, rootId) {
  const ids = new Set();
  const pending = [rootId];
  while (pending.length) {
    const id = pending.pop();
    if (ids.has(id)) continue;
    ids.add(id);
    folders.filter((folder) => folder.parentId === id).forEach((folder) => pending.push(folder.id));
  }
  return ids;
}

function suggestName(value) {
  try { return new URL(value).pathname.split("/").filter(Boolean).slice(-2, -1)[0] || "New Search"; } catch { return "New Search"; }
}

function isTradeUrl(value) {
  try {
    const url = new URL(value);
    return /(^|\.)pathofexile(?:2)?\.com$/i.test(url.hostname) && /^\/trade2?(?:\/|$)/.test(url.pathname);
  } catch { return false; }
}

function showStatus(message, isError = false) {
  statusBox.textContent = message; statusBox.classList.remove("hidden", "error");
  if (isError) statusBox.classList.add("error");
  clearTimeout(statusTimer); statusTimer = setTimeout(() => statusBox.classList.add("hidden"), 4500);
}

function makeId() { return crypto.randomUUID(); }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]); }
function escapeAttr(value) { return escapeHtml(value); }
