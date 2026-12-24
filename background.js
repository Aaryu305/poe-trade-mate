const liveSessionWriteQueues = new Map();

function liveSessionKey(tabId) { return `wtc-live-session-${tabId}`; }

function updateLiveSession(tabId, update) {
  if (!Number.isInteger(tabId) || !chrome.storage.session) return Promise.resolve();
  const key = liveSessionKey(tabId);
  const previous = liveSessionWriteQueues.get(tabId) || Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const stored = await chrome.storage.session.get(key);
    const current = stored[key] && typeof stored[key] === "object" ? stored[key] : { searches: [], results: [] };
    const state = update({ searches: Array.isArray(current.searches) ? current.searches : [], results: Array.isArray(current.results) ? current.results : [] }) || current;
    if (!state.searches.length && !state.results.length) await chrome.storage.session.remove(key);
    else await chrome.storage.session.set({ [key]: state });
  });
  liveSessionWriteQueues.set(tabId, next);
  return next.finally(() => {
    if (liveSessionWriteQueues.get(tabId) === next) liveSessionWriteQueues.delete(tabId);
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;
  if (message.type === "wtc-live-session-get") {
    const tabId = sender.tab?.id;
    if (!Number.isInteger(tabId) || !isTradeUrl(sender.url || "")) {
      sendResponse({ searches: [], results: [] });
      return;
    }
    chrome.storage.session.get(liveSessionKey(tabId), (stored) => {
      const session = stored[liveSessionKey(tabId)];
      sendResponse({ searches: session?.searches || [], results: session?.results || [] });
    });
    return true;
  }
  if (message.type === "wtc-live-session-start") {
    const tabId = sender.tab?.id;
    const searches = (Array.isArray(message.searches) ? message.searches : []).slice(0, 20).flatMap((entry) => {
      const parsed = parseLiveSearchUrl(entry?.url || "");
      if (!parsed || !entry?.id) return [];
      return [{ id: String(entry.id).slice(0, 120), name: String(entry.name || "Trade Search").slice(0, 100), url: parsed.url, league: parsed.league, game: parsed.game }];
    });
    updateLiveSession(tabId, (session) => {
      const byId = new Map(session.searches.map((entry) => [entry.id, entry]));
      searches.forEach((entry) => byId.set(entry.id, entry));
      session.searches = [...byId.values()].slice(-20);
      return session;
    }).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
  if (message.type === "wtc-live-session-stop" || message.type === "wtc-live-session-clear-results") {
    const tabId = sender.tab?.id;
    const ids = new Set((Array.isArray(message.ids) ? message.ids : []).map(String));
    if (!ids.size) { sendResponse({ ok: true }); return; }
    updateLiveSession(tabId, (session) => {
      if (message.type === "wtc-live-session-stop") session.searches = session.searches.filter((entry) => !ids.has(entry.id));
      if (message.type === "wtc-live-session-clear-results") session.results = session.results.filter((entry) => !ids.has(entry.searchId));
      return session;
    }).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
  if (message.type === "wtc-live-manager-event" && message.event?.kind === "result") {
    const tabId = sender.tab?.id;
    const event = message.event;
    updateLiveSession(tabId, (session) => {
      const resultId = String(event.resultId || crypto.randomUUID());
      const duplicate = session.results.some((entry) => entry.resultId === resultId || (event.itemId && entry.searchId === event.searchId && entry.itemId === event.itemId));
      if (!duplicate) {
        session.results.unshift({ ...event, resultId, receivedAt: Number(event.receivedAt) || Date.now() });
        session.results = session.results.slice(0, 100);
      }
      return session;
    }).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
  if (message.type === "wtc-add-live-search") {
    const parsed = parseLiveSearchUrl(sender.url || "");
    if (!parsed) {
      sendResponse({ ok: false, error: "Open a completed Trade search before adding it to Multi Live." });
      return;
    }
    chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
      const data = tradeCompanion || {};
      data.liveSearches = Array.isArray(data.liveSearches) ? data.liveSearches : [];
      const duplicate = data.liveSearches.find((entry) => entry.game === parsed.game && entry.url === parsed.url);
      if (duplicate) {
        sendResponse({ ok: true, alreadyQueued: true, id: duplicate.id, search: duplicate });
        return;
      }
      const search = {
        id: crypto.randomUUID(),
        name: String(message.name || "Trade Search").trim().slice(0, 100) || "Trade Search",
        url: parsed.url,
        league: parsed.league,
        game: parsed.game,
        addedAt: Date.now()
      };
      data.liveSearches.unshift(search);
      chrome.storage.local.set({ tradeCompanion: data }, () => sendResponse({ ok: true, id: search.id, search }));
    });
    return true;
  }
  if (message.type === "wtc-add-watcher") {
    const listing = message.listing;
    if (!isTradeUrl(sender.url || "") || !listing || listing.url !== sender.url || !String(listing.title || "").trim()) {
      sendResponse({ ok: false, error: "Open a Trade result and try Watch again." });
      return;
    }
    chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
      const data = tradeCompanion || {};
      data.watchers = Array.isArray(data.watchers) ? data.watchers : [];
      const watcher = makeWatcher(listing);
      if (watcher.priceAmount === null || !watcher.priceCurrency) {
        sendResponse({ ok: false, error: "Could not read this listing's price, so it cannot be watched yet." });
        return;
      }
      const duplicate = data.watchers.some((entry) => entry.url === watcher.url && JSON.stringify(entry.identity) === JSON.stringify(watcher.identity));
      if (duplicate) {
        sendResponse({ ok: false, error: "This listing is already being watched." });
        return;
      }
      data.watchers.unshift(watcher);
      chrome.storage.local.set({ tradeCompanion: data }, () => {
        ensureWatcherAlarms();
        sendResponse({ ok: true, id: watcher.id });
      });
    });
    return true;
  }
  if (message.type === "wtc-remove-watcher" || message.type === "wtc-ack-watchers") {
    chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
      const data = tradeCompanion || {};
      data.watchers = Array.isArray(data.watchers) ? data.watchers : [];
      if (message.type === "wtc-remove-watcher") data.watchers = data.watchers.filter((watcher) => watcher.id !== message.id);
      else data.watchers.forEach((watcher) => { watcher.alert = false; });
      chrome.storage.local.set({ tradeCompanion: data }, () => {
        ensureWatcherAlarms();
        sendResponse({ ok: true });
      });
    });
    return true;
  }
  if (message.type === "wtc-refresh-watchers") {
    const game = message.game === "poe2" ? "poe2" : "poe1";
    const ids = Array.isArray(message.ids) ? message.ids.filter((id) => typeof id === "string").slice(0, 100) : null;
    runWatcherChecks(game, ids).then(sendResponse, () => sendResponse({ ok: false, error: "Watcher refresh failed." }));
    return true;
  }

  if (message.type === "sync-trade-page") {
    if (!isTradeUrl(sender.url || "") || typeof message.url !== "string" || !/^https:\/\//.test(message.url)) return;
    const watcherCheckKey = sender.tab?.id ? `wtc-watcher-check-${sender.tab.id}` : "";
    const continueSync = (isWatcherCheck) => chrome.storage.local.get("tradeCompanion", (result) => {
      const data = result.tradeCompanion || {};
      let changed = false;
      data.settings = data.settings || {};
      const game = message.game === "poe2" ? "poe2" : "poe1";
      if (isSeasonalLeague(message.league)) {
        const variant = ["softcore", "hardcore", "ruthless", "ruthless-hardcore"].includes(message.variant) ? message.variant : "softcore";
        if (sender.tab?.active) {
          data.settings.detectedSeasonalLeagues = data.settings.detectedSeasonalLeagues || {};
          if (data.settings.detectedSeasonalLeagues[game] !== message.league) {
            data.settings.detectedSeasonalLeagues[game] = message.league;
            changed = true;
          }
        }
        data.settings.leagues = data.settings.leagues || {};
        const key = `${game}-${variant}`;
        if (data.settings.leagues[key] !== message.league) {
          data.settings.leagues[key] = message.league;
          changed = true;
        }
      }
      if (message.isSearch && !isWatcherCheck) {
        data.history = Array.isArray(data.history) ? data.history : [];
        const last = data.history[0];
        const duplicate = last?.url === message.url && Date.now() - Number(last.openedAt || 0) < 30_000;
        if (!duplicate) {
          data.history.unshift({
            id: crypto.randomUUID(),
            name: typeof message.name === "string" ? message.name.slice(0, 120) : "Trade Search",
            url: message.url,
            game: message.game === "poe2" ? "poe2" : "poe1",
            openedAt: Date.now()
          });
          changed = true;
        }
      }
      if (changed) chrome.storage.local.set({ tradeCompanion: data });
      sendResponse({ ok: true });
    });
    if (watcherCheckKey) chrome.storage.session.get(watcherCheckKey, (value) => continueSync(Boolean(value?.[watcherCheckKey])));
    else continueSync(false);
    return true;
  }
  if (message.type !== "open-live-search") return;

  chrome.tabs.create({ url: message.url, active: true }, (tab) => {
    if (!tab || typeof tab.id !== "number") {
      sendResponse({ ok: false, error: "Could not open the search." });
      return;
    }

    let finished = false;
    const listener = (updatedTabId, info) => {
      if (updatedTabId !== tab.id || info.status !== "complete" || finished) return;
      finished = true;
      chrome.tabs.onUpdated.removeListener(listener);
      chrome.tabs.sendMessage(tab.id, { type: "activate-live-search" }, (result) => {
        const error = chrome.runtime.lastError;
        sendResponse({
          ok: !error && Boolean(result && result.ok),
          tabId: tab.id,
          error: error ? error.message : (result && result.error)
        });
      });
    };
    chrome.tabs.onUpdated.addListener(listener);
  });

  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (!chrome.storage.session) return;
  chrome.storage.session.remove([liveSessionKey(tabId), `wtc-live-selection-${tabId}`]);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "wtc-watcher-poll-poe1") runWatcherChecks("poe1");
  if (alarm.name === "wtc-watcher-poll-poe2") runWatcherChecks("poe2");
});
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.tradeCompanion) ensureWatcherAlarms();
});
chrome.runtime.onStartup.addListener(ensureWatcherAlarms);
chrome.runtime.onInstalled.addListener(ensureWatcherAlarms);

let watcherChecksRunning = new Set();

function makeWatcher(listing) {
  const price = String(listing.price || "Price not detected").slice(0, 160);
  const parsed = parseWatcherPrice(price);
  return {
    id: crypto.randomUUID(),
    identity: [String(listing.stableId || ""), String(listing.account || "").slice(0, 120), String(listing.title || "").slice(0, 200), String(listing.baseType || "").slice(0, 120), String(listing.itemFingerprint || "").slice(0, 80)],
    title: String(listing.title || "Unknown item").slice(0, 200),
    name: String(listing.title || "Unknown item").slice(0, 100),
    baseType: String(listing.baseType || "").slice(0, 120),
    account: String(listing.account || "Seller not detected").slice(0, 120),
    quantity: Math.max(1, Number(listing.quantity) || 1),
    price,
    priceAmount: parsed.amount,
    priceCurrency: parsed.currency,
    goldFee: String(listing.goldFee || "").slice(0, 40),
    itemIcon: String(listing.itemIcon || "").slice(0, 1000),
    currencyIcon: String(listing.currencyIcon || "").slice(0, 1000),
    goldIcon: String(listing.goldIcon || "").slice(0, 1000),
    url: listing.url,
    game: gameForTradeUrl(listing.url),
    createdAt: Date.now(),
    lastCheckedAt: 0,
    status: "Watching",
    enabled: true,
    alert: false
  };
}

function parseWatcherPrice(value) {
  const match = String(value || "").trim().match(/^([\d,.]+)\s*[×x]?\s*(.*?)\s*$/i);
  const amount = match ? Number(match[1].replace(/,/g, "")) : NaN;
  return { amount: Number.isFinite(amount) ? amount : null, currency: match?.[2]?.trim().toLocaleLowerCase() || "" };
}

function parseLiveSearchUrl(value) {
  try {
    const url = new URL(value);
    if (!isTradeUrl(url.href)) return null;
    const segments = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
    const searchIndex = segments.indexOf("search");
    const game = gameForTradeUrl(url.href);
    if (searchIndex < 0) return null;
    const poe2PrefixIndex = game === "poe2" && segments[searchIndex + 1]?.toLowerCase() === "poe2" ? searchIndex + 1 : -1;
    const poe2SuffixIndex = game === "poe2" && segments[searchIndex + 2]?.toLowerCase() === "poe2" ? searchIndex + 2 : -1;
    const leagueIndex = game === "poe2" ? (poe2PrefixIndex >= 0 ? searchIndex + 2 : searchIndex + 1) : searchIndex + 1;
    const league = segments[leagueIndex];
    const searchId = game === "poe2" && poe2SuffixIndex >= 0 ? segments[poe2SuffixIndex + 1] : segments[leagueIndex + 1];
    if (!league || !searchId || (game === "poe2" && poe2PrefixIndex < 0 && poe2SuffixIndex < 0)) return null;
    url.pathname = url.pathname.replace(/\/live\/?$/i, "").replace(/\/$/, "");
    url.search = "";
    url.hash = "";
    return { game, league, searchId, url: url.toString() };
  } catch { return null; }
}

function ensureWatcherAlarms() {
  chrome.alarms.clear("wtc-watcher-poll");
  chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
    const watchers = Array.isArray(tradeCompanion?.watchers) ? tradeCompanion.watchers : [];
    const settings = tradeCompanion?.settings?.watcherSettingsByGame || {};
    for (const game of ["poe1", "poe2"]) {
      const alarmName = `wtc-watcher-poll-${game}`;
      const preferences = settings[game] || { autoUpdate: false, intervalMinutes: 60 };
      const interval = [15, 30, 60, 120].includes(Number(preferences.intervalMinutes)) ? Number(preferences.intervalMinutes) : 60;
      const shouldRun = preferences.autoUpdate !== false && watchers.some((watcher) => watcher.enabled !== false && watcherGame(watcher) === game);
      chrome.alarms.get(alarmName, (alarm) => {
        if (!shouldRun) return chrome.alarms.clear(alarmName);
        if (!alarm || alarm.periodInMinutes !== interval) {
          chrome.alarms.clear(alarmName, () => chrome.alarms.create(alarmName, { delayInMinutes: interval, periodInMinutes: interval }));
        }
      });
    }
  });
}

async function runWatcherChecks(game, onlyIds = null) {
  if (watcherChecksRunning.has(game)) return { ok: false, error: "A watcher refresh is already running." };
  watcherChecksRunning.add(game);
  try {
    const { tradeCompanion = {} } = await chrome.storage.local.get("tradeCompanion");
    const selected = onlyIds ? new Set(onlyIds) : null;
    const watchers = Array.isArray(tradeCompanion.watchers) ? tradeCompanion.watchers.filter((watcher) => watcher.enabled !== false && watcherGame(watcher) === game && (!selected || selected.has(watcher.id))) : [];
    for (const watcher of watchers) {
      const result = await checkWatcher(watcher).catch(() => ({ status: "check-failed" }));
      await updateWatcherResult(watcher.id, result);
    }
    return { ok: true, count: watchers.length };
  } finally {
    watcherChecksRunning.delete(game);
  }
}

function watcherGame(watcher) {
  if (watcher?.game === "poe2") return "poe2";
  try { return gameForTradeUrl(watcher?.url || ""); }
  catch { return "poe1"; }
}

function gameForTradeUrl(value) {
  try {
    const url = new URL(value);
    const segments = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part).toLowerCase());
    const searchIndex = segments.indexOf("search");
    const hasPoe2Route = searchIndex >= 0 && (segments[searchIndex + 1] === "poe2" || segments[searchIndex + 2] === "poe2");
    return url.hostname.includes("pathofexile2") || segments.includes("trade2") || hasPoe2Route ? "poe2" : "poe1";
  } catch { return "poe1"; }
}

async function checkWatcher(watcher) {
  if (!isTradeUrl(watcher.url || "")) return { status: "invalid-search" };
  const tab = await chrome.tabs.create({ url: "about:blank", active: false });
  if (!tab?.id) return { status: "check-failed" };
  const sessionKey = `wtc-watcher-check-${tab.id}`;
  try {
    await chrome.storage.session.set({ [sessionKey]: true });
    const loaded = new Promise((resolve) => {
      const listener = (tabId, change) => {
        if (tabId !== tab.id || change.status !== "complete") return;
        chrome.tabs.onUpdated.removeListener(listener);
        resolve(true);
      };
      chrome.tabs.onUpdated.addListener(listener);
      setTimeout(() => { chrome.tabs.onUpdated.removeListener(listener); resolve(false); }, 45_000);
    });
    await chrome.tabs.update(tab.id, { url: watcher.url });
    if (!await loaded) return { status: "check-failed" };
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await new Promise((resolve) => {
        chrome.tabs.sendMessage(tab.id, { type: "scan-watcher-listing", watcher }, (value) => {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(value || null);
        });
      });
      if (response?.status === "found" || response?.status === "ambiguous") return response;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return { status: "not-found" };
  } finally {
    await chrome.storage.session.remove(sessionKey).catch(() => {});
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
}

async function updateWatcherResult(id, result) {
  const { tradeCompanion = {} } = await chrome.storage.local.get("tradeCompanion");
  const watchers = Array.isArray(tradeCompanion.watchers) ? tradeCompanion.watchers : [];
  const watcher = watchers.find((entry) => entry.id === id);
  if (!watcher) return;
  const now = Date.now();
  watcher.lastCheckedAt = now;
  watcher.status = result.status === "found" ? "Listing found" : result.status === "not-found" ? "Not found in the first 100 loaded results" : result.status === "ambiguous" ? "Multiple matching listings" : "Check unavailable";
  if (result.status === "found") {
    const current = parseWatcherPrice(result.listing.price);
    if (current.amount !== null && watcher.priceAmount !== null && current.currency === watcher.priceCurrency) {
      if (current.amount < watcher.priceAmount) {
        watcher.previousPrice = watcher.price;
        watcher.lastDropFrom = watcher.price;
        watcher.lastDropTo = result.listing.price;
        watcher.price = result.listing.price;
        watcher.priceAmount = current.amount;
        watcher.alert = true;
        watcher.priceDroppedAt = now;
      } else {
        watcher.price = result.listing.price;
        watcher.priceAmount = current.amount;
      }
    } else if (result.listing.price !== watcher.price) {
      watcher.price = result.listing.price;
      watcher.priceAmount = current.amount;
      watcher.priceCurrency = current.currency;
      watcher.priceNote = "Currency or price format changed; comparison baseline reset.";
    }
  }
  tradeCompanion.watchers = watchers;
  await chrome.storage.local.set({ tradeCompanion });
}

function isSeasonalLeague(value) {
  return typeof value === "string" && value.trim() && !/^(standard|hardcore|ruthless|hardcore ruthless|hardcore-ruthless)$/i.test(value.trim());
}

function isTradeUrl(value) {
  try {
    const url = new URL(value);
    const isKnownHost = [
      "www.pathofexile.com",
      "pathofexile.com",
      "www.pathofexile2.com",
      "pathofexile2.com"
    ].includes(url.hostname);
    return (isKnownHost && /^\/trade2?\//.test(url.pathname)) || (
      ["www.pathofexile2.com", "pathofexile2.com"].includes(url.hostname) &&
      /^\/trade\//.test(url.pathname)
    );
  } catch {
    return false;
  }
}
