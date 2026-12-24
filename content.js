(() => {
  const RESULT_SELECTORS = [
    ".resultset .row", ".results .result", ".search-results .result",
    "article.result", "[data-id].result"
  ];
  let fuzzySearchEnabled = true;
  const liveSearchConnections = new Map();
  let liveDisplayMode = "trade-page";
  let livePageResults = [];
  let liveFetchQueue = Promise.resolve();
  let liveRestorePromise = Promise.resolve();

  chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
    setFuzzySearchEnabled(tradeCompanion?.settings?.fuzzySearch !== false);
    liveDisplayMode = readLiveDisplayMode(tradeCompanion?.settings);
    renderMainLiveResults();
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.tradeCompanion) return;
    setFuzzySearchEnabled(changes.tradeCompanion.newValue?.settings?.fuzzySearch !== false);
    liveDisplayMode = readLiveDisplayMode(changes.tradeCompanion.newValue?.settings);
    renderMainLiveResults();
  });
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!fuzzySearchEnabled || event.isComposing || !isFuzzySearchInput(input)) return;
    if (!addFuzzyPrefix(input)) return;
    // Replace the user's event with one carrying the prefixed value so Trade's
    // reactive item/stat autocomplete models receive the tilde.
    event.preventDefault();
    event.stopImmediatePropagation();
    dispatchFuzzySearchInput(input);
  }, true);
  document.addEventListener("click", (event) => {
    if (!fuzzySearchEnabled) return;
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest?.("#trade .search-btn, #trade button, #trade input[type='submit']");
    if (!button) return;
    const isSearchButton = button.matches(".search-btn, input[type='submit']") || /^(?:search|search items?)$/i.test(String(button.textContent || "").trim());
    if (!isSearchButton) return;
    getFuzzySearchInputs().forEach((input) => {
      if (addFuzzyPrefix(input)) dispatchFuzzySearchInput(input);
    });
  }, true);

  function isFuzzySearchInput(input) {
    if (!input?.matches?.("input")) return false;
    if (input.matches("input[name='name']")) return true;
    if (input.matches(".filter-select-mutate input.multiselect__input")) return true;
    const control = input.closest(".search-select");
    if (!control || !control.getClientRects().length) return false;
    return input.matches("input.multiselect__input, input[placeholder*='search items' i], input[aria-label*='item search' i]");
  }

  function getFuzzySearchInputs() {
    const modifierInputs = [...document.querySelectorAll("#trade .filter-group .filter-select-mutate input.multiselect__input, .filter-group .filter-select-mutate input.multiselect__input")];
    const controls = [...document.querySelectorAll(".search-select")].filter((control) => control.getClientRects().length);
    const nameInputs = controls.flatMap((control) => {
      const input = control.querySelector("input[placeholder*='search items' i], input[aria-label*='item search' i]") || control.querySelector("input.multiselect__input");
      return input ? [input] : [];
    });
    const fallbackNameInputs = [...document.querySelectorAll("input[name='name']")];
    return [...new Set([...modifierInputs, ...nameInputs, ...fallbackNameInputs])]
      .filter((input) => input.getClientRects().length && isFuzzySearchInput(input));
  }

  function dispatchFuzzySearchInput(input) {
    const EventConstructor = input.ownerDocument?.defaultView?.Event || Event;
    input.dispatchEvent(new EventConstructor("input", { bubbles: true }));
  }

  function setFuzzySearchEnabled(enabled) {
    if (enabled === fuzzySearchEnabled) return;
    fuzzySearchEnabled = enabled;
    getFuzzySearchInputs().forEach((input) => {
      const changed = enabled ? addFuzzyPrefix(input) : removeFuzzyPrefix(input);
      if (changed) dispatchFuzzySearchInput(input);
    });
  }

  function addFuzzyPrefix(input) {
    const value = input.value;
    const trimmedValue = value.trimStart();
    if (!trimmedValue || trimmedValue.startsWith("~")) return false;
    const prefixIndex = value.length - trimmedValue.length;
    input.setRangeText("~", prefixIndex, prefixIndex, "preserve");
    input.dataset.wtcFuzzyPrefix = "true";
    return true;
  }

  function removeFuzzyPrefix(input) {
    if (input.dataset.wtcFuzzyPrefix !== "true") return false;
    delete input.dataset.wtcFuzzyPrefix;
    const value = input.value;
    const trimmedValue = value.trimStart();
    if (!trimmedValue.startsWith("~")) return false;
    const prefixIndex = value.length - trimmedValue.length;
    input.setRangeText("", prefixIndex, prefixIndex + 1, "preserve");
    return true;
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message) return;
    if (message.type === "get-page-context") {
      sendResponse(readPageContext());
      return;
    }
    if (message.type === "scan-visible-listings") {
      sendResponse({ listings: scanListings() });
      return;
    }
    if (message.type === "scan-watcher-listing") {
      sendResponse(findWatchedListing(message.watcher));
      return;
    }
    if (message.type === "activate-live-search") {
      sendResponse(activateLiveSearch());
      return;
    }
    if (message.type === "wtc-start-live-searches") {
      startLiveSearches(message.searches).then(sendResponse, () => sendResponse({ ok: false, error: "Could not start the selected Live searches." }));
      return true;
    }
    if (message.type === "wtc-get-live-status") {
      liveRestorePromise.then(() => sendResponse({
        searches: [...liveSearchConnections.values()].map((connection) => ({
          searchId: connection.id, status: connection.status, detail: connection.detail,
          count: livePageResults.filter((result) => result.searchId === connection.id).length
        })),
        results: livePageResults
      }));
      return true;
    }
    if (message.type === "wtc-stop-live-searches") {
      stopLiveSearches(message.ids).then(sendResponse, () => sendResponse({ ok: false, error: "Could not stop the selected Live searches." }));
      return true;
    }
    if (message.type === "wtc-clear-live-search-results") {
      const ids = new Set(Array.isArray(message.ids) ? message.ids.map(String) : []);
      livePageResults = livePageResults.filter((result) => !ids.has(result.searchId));
      renderMainLiveResults();
      chrome.runtime.sendMessage({ type: "wtc-live-session-clear-results", ids: [...ids] }, () => sendResponse({ ok: !chrome.runtime.lastError }));
      return true;
    }
    if (message.type === "wtc-contact-live-seller") {
      const token = String(message.token || "").trim();
      const parsedPage = parseLiveSearchUrl(location.href);
      if (!token || !parsedPage) {
        sendResponse({ ok: false, error: "Open the matching Path of Exile Trade page first." });
        return;
      }
      contactTradeSeller(token, parsedPage.game).then(sendResponse);
      return true;
    }
  });

  // Learn the active seasonal league as soon as a Trade search page loads.
  readPageContext();
  liveRestorePromise = restoreLiveSearches().catch(() => {});
  createInPageSidebar();
  installResultPinButtons();
  const livePageObserver = new MutationObserver(() => {
    if (liveDisplayMode !== "trade-page") return;
    const activeCount = [...liveSearchConnections.values()].filter((connection) => !connection.stopped).length;
    if ((activeCount || livePageResults.length) && !document.getElementById("wtc-live-arrivals")) renderMainLiveResults();
  });
  livePageObserver.observe(document.documentElement, { childList: true, subtree: true });
  let lastSeenUrl = location.href;
  window.addEventListener("popstate", recordRouteChange);
  window.addEventListener("hashchange", recordRouteChange);
  window.setInterval(() => {
    if (location.href !== lastSeenUrl) recordRouteChange();
  }, 1000);

  function recordRouteChange() {
    if (location.href === lastSeenUrl) return;
    lastSeenUrl = location.href;
    chrome.storage.local.get("tradeCompanion", ({ tradeCompanion }) => {
      liveDisplayMode = readLiveDisplayMode(tradeCompanion?.settings);
      renderMainLiveResults();
    });
    readPageContext();
  }

  async function restoreLiveSearches() {
    let saved;
    try { saved = await chrome.runtime.sendMessage({ type: "wtc-live-session-get" }); }
    catch { return; }
    const { tradeCompanion } = await chrome.storage.local.get("tradeCompanion");
    const queuedById = new Map((Array.isArray(tradeCompanion?.liveSearches) ? tradeCompanion.liveSearches : []).map((entry) => [String(entry.id), entry]));
    const pageGame = readPageContext().game;
    const savedSearches = Array.isArray(saved?.searches) ? saved.searches : [];
    const entries = savedSearches.filter((entry) => queuedById.has(String(entry.id)) && entry.game === pageGame);
    const queuedIds = new Set([...queuedById.values()].filter((entry) => entry.game === pageGame).map((entry) => String(entry.id)));
    livePageResults = (Array.isArray(saved.results) ? saved.results : []).filter((result) => queuedIds.has(String(result.searchId))).slice(0, 100);
    const staleIds = savedSearches.filter((entry) => !queuedById.has(String(entry.id))).map((entry) => String(entry.id));
    if (staleIds.length) chrome.runtime.sendMessage({ type: "wtc-live-session-stop", ids: staleIds }, () => void chrome.runtime.lastError);
    renderMainLiveResults();
    if (entries.length) await startLiveSearches(entries);
  }

  async function startLiveSearches(entries) {
    const pageGame = readPageContext().game;
    if (!Array.isArray(entries) || !entries.length) return { ok: false, error: "Select at least one Live search." };
    const accepted = [];
    let limitReached = false;
    for (const raw of entries.slice(0, 20)) {
      const parsed = parseLiveSearchUrl(raw?.url);
      if (!parsed || parsed.game !== pageGame || !raw?.id) continue;
      const existing = liveSearchConnections.get(raw.id);
      if (existing && !existing.stopped && (existing.startTimer || existing.retryTimer || existing.socket?.readyState === WebSocket.OPEN || existing.socket?.readyState === WebSocket.CONNECTING)) {
        const status = existing.socket?.readyState === WebSocket.OPEN ? "Active" : existing.status || "Starting";
        sendLiveManagerEvent({ kind: "status", searchId: existing.id, status, detail: existing.detail || "" });
        accepted.push(existing.id);
        continue;
      }
      const activeCount = [...liveSearchConnections.values()].filter((connection) => !connection.stopped && (connection.startTimer || connection.retryTimer || connection.socket?.readyState === WebSocket.OPEN || connection.socket?.readyState === WebSocket.CONNECTING)).length;
      if (activeCount >= 20) {
        limitReached = true;
        sendLiveManagerEvent({ kind: "status", searchId: String(raw.id), status: "Limit reached", detail: "This Trade tab is already monitoring 20 Live searches." });
        continue;
      }
      const connection = { id: String(raw.id), name: String(raw.name || "Trade Search").slice(0, 100), url: String(raw.url || ""), parsed, seen: new Set(), socket: null, startTimer: null, retryTimer: null, connectTimer: null, retryDelay: 5000, stopped: false, status: "Queued", detail: "", retryMessage: "" };
      liveSearchConnections.set(connection.id, connection);
      const startDelay = accepted.length * 1200;
      if (startDelay) {
        connection.detail = "Queued to start shortly.";
        sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: "Queued", detail: connection.detail });
        connection.startTimer = setTimeout(() => {
          connection.startTimer = null;
          connectLiveSearch(connection);
        }, startDelay);
      } else connectLiveSearch(connection);
      accepted.push(connection.id);
    }
    if (!accepted.length && limitReached) return { ok: false, error: "This Trade tab can monitor up to 20 Live searches at a time." };
    if (!accepted.length) return { ok: false, error: "No selected searches match this game's Trade page." };
    const acceptedIds = new Set(accepted);
    const acceptedEntries = entries.filter((entry) => acceptedIds.has(String(entry.id))).map(({ id, name, url, league, game }) => ({ id, name, url, league, game }));
    try { await chrome.runtime.sendMessage({ type: "wtc-live-session-start", searches: acceptedEntries }); }
    catch { /* The current Trade tab can still run these searches without session recovery. */ }
    renderMainLiveResults();
    return { ok: true, started: accepted.length, active: liveSearchConnections.size };
  }

  async function stopLiveSearches(ids) {
    if (!Array.isArray(ids)) return { ok: false, error: "Select searches to stop." };
    let stopped = 0;
    ids.forEach((id) => {
      const connection = liveSearchConnections.get(String(id));
      if (!connection) return;
      connection.stopped = true;
      clearTimeout(connection.startTimer);
      clearTimeout(connection.retryTimer);
      clearTimeout(connection.connectTimer);
      connection.socket?.close(1000, "Stopped by user");
      liveSearchConnections.delete(connection.id);
      sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: "Stopped" });
      stopped += 1;
    });
    try { await chrome.runtime.sendMessage({ type: "wtc-live-session-stop", ids: ids.map(String) }); }
    catch { /* The current tab is already stopped; this only affects recovery after navigation. */ }
    renderMainLiveResults();
    return { ok: true, stopped };
  }

  function connectLiveSearch(connection) {
    if (connection.stopped || !liveSearchConnections.has(connection.id)) return;
    const endpoint = connection.parsed.game === "poe2"
      ? `/api/trade2/live/poe2/${encodeURIComponent(connection.parsed.league)}/${encodeURIComponent(connection.parsed.searchId)}`
      : `/api/trade/live/${encodeURIComponent(connection.parsed.league)}/${encodeURIComponent(connection.parsed.searchId)}`;
    let socket;
    connection.retryMessage = "";
    try { socket = new WebSocket(`wss://${location.host}${endpoint}`); }
    catch {
      connection.status = "Retrying";
      connection.retryMessage = "Could not open the Trade Live connection.";
      connection.detail = connection.retryMessage;
      sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
      scheduleLiveReconnect(connection);
      return;
    }
    connection.socket = socket;
    connection.status = "Starting";
    connection.detail = "Connecting to Trade Live Search.";
    sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
    connection.connectTimer = setTimeout(() => {
      if (connection.stopped || connection.socket !== socket || socket.readyState !== WebSocket.CONNECTING) return;
      connection.status = "Retrying";
      connection.detail = "Connection timed out; retrying automatically.";
      sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
      socket.close(4000, "Connection timed out");
    }, 15000);
    socket.addEventListener("open", () => {
      clearTimeout(connection.connectTimer);
      if (connection.stopped || connection.socket !== socket) { socket.close(1000, "Search stopped"); return; }
      connection.retryDelay = 5000;
      connection.retryMessage = "";
      connection.status = "Active";
      connection.detail = "Connected. New matching listings will appear here.";
      sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
    });
    socket.addEventListener("message", (event) => {
      let payload;
      try { payload = JSON.parse(event.data); } catch { return; }
      const tokens = extractLiveTokens(payload);
      tokens.forEach((token) => {
        if (connection.seen.has(token)) return;
        connection.seen.add(token);
        enqueueLiveFetch(connection, token);
      });
    });
    socket.addEventListener("error", () => {
      if (connection.stopped) return;
      connection.status = "Retrying";
      connection.retryMessage = "Trade connection failed to open.";
      connection.detail = connection.retryMessage;
      sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
    });
    socket.addEventListener("close", (event) => {
      clearTimeout(connection.connectTimer);
      if (connection.stopped || !liveSearchConnections.has(connection.id)) return;
      if (event.code === 1008) {
        connection.stopped = true;
        connection.status = "Unavailable";
        connection.detail = "Trade rejected this Live Search query (close code 1008).";
        sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
        return;
      }
      if (event.code === 1013) {
        connection.retryDelay = Math.max(connection.retryDelay, 60_000);
        connection.retryMessage = "Trade asked Live Search to try again later (close code 1013).";
      } else {
        connection.retryMessage = event.code === 4000
          ? "Live connection timed out."
          : `Trade closed the Live connection (close code ${event.code}${event.reason ? `: ${String(event.reason).slice(0, 80)}` : ""}).`;
      }
      scheduleLiveReconnect(connection);
    });
  }

  function scheduleLiveReconnect(connection) {
    if (connection.stopped || !liveSearchConnections.has(connection.id)) return;
    clearTimeout(connection.retryTimer);
    const delay = Math.round(connection.retryDelay * (0.85 + Math.random() * 0.3));
    connection.status = "Retrying";
    connection.detail = `${connection.retryMessage || "Live connection closed."} Retrying in ${Math.ceil(delay / 1000)}s.`;
    sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: connection.status, detail: connection.detail });
    connection.retryTimer = setTimeout(() => {
      connection.retryTimer = null;
      connectLiveSearch(connection);
    }, delay);
    connection.retryDelay = Math.min(connection.retryDelay * 2, 60000);
  }

  function extractLiveTokens(payload) {
    if (typeof payload === "string") return [payload];
    if (Array.isArray(payload)) return payload.flatMap(extractLiveTokens);
    if (!payload || typeof payload !== "object") return [];
    const candidates = [payload.new, payload.result, payload.results, payload.ids, payload.listings];
    return candidates.flatMap((value) => {
      if (typeof value === "string") return [value];
      if (Array.isArray(value)) return value.flatMap((entry) => typeof entry === "string" ? [entry] : extractLiveTokens(entry));
      return [];
    }).map((token) => token.trim()).filter(isLiveSearchToken);
  }

  function isLiveSearchToken(token) {
    // Trade's live websocket sends JWT fetch tokens, which contain dots and are
    // much longer than the older opaque tokens. Keep both formats supported.
    if (token.length > 8192) return false;
    if (/^[\w-]{6,160}$/.test(token)) return true;
    return /^[A-Za-z0-9_-]{1,4096}\.[A-Za-z0-9_-]{1,4096}\.[A-Za-z0-9_-]{1,4096}$/.test(token);
  }

  function enqueueLiveFetch(connection, token) {
    liveFetchQueue = liveFetchQueue.catch(() => {}).then(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      if (connection.stopped) return;
      const { parsed } = connection;
      const path = parsed.game === "poe2"
        ? `/api/trade2/fetch/${encodeURIComponent(token)}?query=${encodeURIComponent(parsed.searchId)}&realm=poe2`
        : `/api/trade/fetch/${encodeURIComponent(token)}?query=${encodeURIComponent(parsed.searchId)}`;
      try {
        const response = await fetch(path, { credentials: "include", headers: { "Accept": "application/json", "X-Requested-With": "XMLHttpRequest" } });
        if (response.status === 429) {
          sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: "Rate limited" });
          return;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = await response.json();
        const rows = Array.isArray(payload.result) ? payload.result : [];
        for (const row of rows) {
          const listing = row?.listing || {};
          const item = row?.item || {};
          const itemId = String(row?.id || "");
          if (itemId && livePageResults.some((existing) => existing.searchId === connection.id && existing.itemId === itemId)) continue;
          const price = listing.price || {};
          const amount = price.amount;
          const currency = price.currency;
          const result = {
            kind: "result", searchId: connection.id,
            name: String(item.name || item.typeLine || "New listing").trim(),
            account: String(listing.account?.name || listing.account?.lastCharacterName || "Seller not detected").trim(),
            amount: amount != null && Number.isFinite(Number(amount)) ? Number(amount) : null,
            currency: String(currency || "").trim(),
            currencyIcon: tradeCurrencyIcon(currency),
            hideoutToken: String(listing.hideout_token || ""),
            whisperToken: String(listing.whisper_token || ""),
            itemIcon: String(item.icon || ""),
            fee: listing.fee != null ? Number(listing.fee) : null,
            itemId,
            searchUrl: connection.url
          };
          const received = { ...result, resultId: `${Date.now()}-${Math.random().toString(36).slice(2)}`, sourceSearch: connection.name, receivedAt: Date.now() };
          livePageResults.unshift(received);
          livePageResults = livePageResults.slice(0, 100);
          await sendLiveManagerEvent(received);
          renderMainLiveResults();
        }
      } catch {
        sendLiveManagerEvent({ kind: "status", searchId: connection.id, status: "Fetch failed" });
      }
    });
  }

  function parseLiveSearchUrl(value) {
    try {
      const url = new URL(value);
      const segments = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
      const searchIndex = segments.indexOf("search");
      const game = detectTradeGame(url.href);
      if (searchIndex < 0) return null;
      const poe2PrefixIndex = game === "poe2" && segments[searchIndex + 1]?.toLowerCase() === "poe2" ? searchIndex + 1 : -1;
      const poe2SuffixIndex = game === "poe2" && segments[searchIndex + 2]?.toLowerCase() === "poe2" ? searchIndex + 2 : -1;
      const leagueIndex = game === "poe2" ? (poe2PrefixIndex >= 0 ? searchIndex + 2 : searchIndex + 1) : searchIndex + 1;
      const league = segments[leagueIndex];
      const searchId = game === "poe2" && poe2SuffixIndex >= 0 ? segments[poe2SuffixIndex + 1] : segments[leagueIndex + 1];
      if (!league || !searchId || (game === "poe2" && poe2PrefixIndex < 0 && poe2SuffixIndex < 0)) return null;
      return { game, league, searchId };
    } catch { return null; }
  }

  function sendLiveManagerEvent(event) {
    if (event?.kind === "status") renderMainLiveResults();
    return new Promise((resolve) => chrome.runtime.sendMessage({ type: "wtc-live-manager-event", event }, (response) => {
      void chrome.runtime.lastError;
      resolve(response || null);
    }));
  }

  function readLiveDisplayMode(settings) {
    const game = detectTradeGame(location.href);
    return settings?.liveDisplayModesByGame?.[game] === "sidebar" ? "sidebar" : "trade-page";
  }

  function detectTradeGame(value) {
    try {
      const url = new URL(value);
      const segments = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part).toLowerCase());
      const searchIndex = segments.indexOf("search");
      const hasPoe2Route = searchIndex >= 0 && (segments[searchIndex + 1] === "poe2" || segments[searchIndex + 2] === "poe2");
      return url.hostname.includes("pathofexile2") || segments.includes("trade2") || hasPoe2Route ? "poe2" : "poe1";
    } catch { return "poe1"; }
  }

  function tradeCurrencyIcon(currency) {
    const art = {
      chaos: "CurrencyRerollRare.png",
      divine: "CurrencyModValues.png",
      chromatic: "CurrencyRerollSocketColours.png",
      exalted: "CurrencyAddModToRare.png",
      alchemy: "CurrencyUpgradeMagicToRare.png",
      alteration: "CurrencyRerollMagic.png"
    }[String(currency || "").toLowerCase()];
    return art ? `https://web.poecdn.com/image/Art/2DItems/Currency/${art}` : "";
  }

  async function contactTradeSeller(token, game) {
    try {
      const endpoint = game === "poe2" ? "/api/trade2/whisper" : "/api/trade/whisper";
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Accept": "application/json", "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ token })
      });
      let payload = {};
      try { payload = await response.json(); } catch { /* Some failures return no JSON body. */ }
      if (!response.ok || payload.error) {
        const error = payload.error?.message || payload.error || `HTTP ${response.status}`;
        return { ok: false, error: String(error) };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not contact the seller. Try again from Trade." };
    }
  }

  function renderMainLiveResults() {
    const existing = document.getElementById("wtc-live-arrivals");
    const connections = [...liveSearchConnections.values()];
    if (liveDisplayMode !== "trade-page" || (!connections.length && !livePageResults.length)) {
      existing?.remove();
      return;
    }
    const firstResult = RESULT_SELECTORS.flatMap((selector) => [...document.querySelectorAll(selector)])
      .find((node) => node.id !== "wtc-live-arrivals" && node.getBoundingClientRect().height > 0);
    const resultContainer = document.querySelector("#search-results, #results, .resultset, .results, .search-results");
    let parent = firstResult?.parentElement || resultContainer?.parentElement;
    let before = firstResult?.parentElement === parent ? firstResult : resultContainer?.parentElement === parent ? resultContainer : null;
    if (!parent) {
      const searchButton = [...document.querySelectorAll("button, input[type='submit']")]
        .find((node) => /^(search|search items)$/i.test(String(node.innerText || node.value || node.getAttribute("aria-label") || "").trim()));
      const toolbar = searchButton?.closest("form") || searchButton?.parentElement?.parentElement;
      if (toolbar?.parentElement) {
        parent = toolbar.parentElement;
        before = toolbar.nextSibling;
      }
    }
    parent ||= document.querySelector("main, [role='main'], #content, #app, #root") || document.body;
    if (before && before.parentElement !== parent) before = parent.firstChild;
    let section = existing;
    if (!section) {
      section = document.createElement("section");
      section.id = "wtc-live-arrivals";
      section.setAttribute("aria-label", "New live trade offers");
      section.setAttribute("aria-live", "polite");
    }
    if (section.parentElement !== parent || section.nextSibling !== before) parent.insertBefore(section, before || null);
    installMainLiveResultsStyle();
    section.replaceChildren();
    const heading = document.createElement("div");
    heading.className = "wtc-live-arrivals-heading";
    const title = document.createElement("strong");
    title.textContent = "Live Arrivals";
    const count = document.createElement("span");
    const listeningCount = connections.filter((connection) => connection.status === "Active").length;
    const connectingCount = connections.filter((connection) => connection.status === "Starting").length;
    const retryingCount = connections.filter((connection) => connection.status === "Retrying").length;
    count.textContent = `${livePageResults.length} new offers · ${listeningCount} listening${connectingCount ? ` · ${connectingCount} connecting` : ""}${retryingCount ? ` · ${retryingCount} reconnecting` : ""}`;
    heading.append(title, count);
    section.append(heading);

    if (!livePageResults.length) {
      const waiting = document.createElement("div");
      waiting.className = "wtc-live-arrivals-empty";
      const hasConnection = connections.some((connection) => connection.status === "Active");
      waiting.textContent = hasConnection ? "Connected. Waiting for new listings from the selected Live searches…" : "Live Search is not connected yet. Check each search’s status in the Live tab.";
      section.append(waiting);
      connections.filter((connection) => connection.status !== "Active").forEach((connection) => {
        const status = document.createElement("div");
        status.className = "wtc-live-arrivals-status";
        status.textContent = `${connection.name}: ${connection.detail || connection.status || "Queued"}`;
        section.append(status);
      });
      return;
    }

    livePageResults.slice(0, 30).forEach((result) => {
      const card = document.createElement("article");
      card.className = "wtc-live-arrival";
      const source = document.createElement("div");
      source.className = "wtc-live-arrival-source";
      source.textContent = `LIVE · ${result.sourceSearch || "Trade Search"}`;
      const itemRow = document.createElement("div");
      itemRow.className = "wtc-live-arrival-item";
      if (result.itemIcon) {
        const itemIcon = document.createElement("img");
        itemIcon.className = "wtc-live-arrival-icon";
        itemIcon.src = result.itemIcon;
        itemIcon.alt = "";
        itemRow.append(itemIcon);
      } else itemRow.classList.add("wtc-live-arrival-no-icon");
      const itemCopy = document.createElement("div");
      itemCopy.className = "wtc-live-arrival-copy";
      const itemName = document.createElement("a");
      itemName.href = result.searchUrl || location.href;
      itemName.target = "_blank";
      itemName.rel = "noopener noreferrer";
      itemName.className = "wtc-live-arrival-search-link";
      itemName.title = "Open this listing's Trade search";
      itemName.textContent = result.name || "New listing";
      itemCopy.append(itemName);
      const seller = document.createElement("span");
      seller.className = "wtc-live-arrival-seller";
      seller.textContent = result.account || "Seller not detected";
      itemCopy.append(seller);
      itemRow.append(itemCopy);
      const main = document.createElement("div");
      main.className = "wtc-live-arrival-main";
      main.append(itemRow);

      const footer = document.createElement("div");
      footer.className = "wtc-live-arrival-offer";
      const cost = document.createElement("div");
      cost.className = "wtc-live-arrival-cost";
      const price = document.createElement("strong");
      price.className = "wtc-live-arrival-price";
      const formattedAmount = result.amount == null ? "Price not detected" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(result.amount);
      price.textContent = result.currencyIcon || !result.currency ? formattedAmount : `${formattedAmount} ${result.currency}`;
      cost.append(price);
      if (result.currencyIcon) {
        const currencyIcon = document.createElement("img");
        currencyIcon.className = "wtc-live-arrival-currency-icon";
        currencyIcon.src = result.currencyIcon;
        currencyIcon.alt = result.currency || "Currency";
        currencyIcon.title = result.currency || "Currency";
        cost.append(currencyIcon);
      }
      footer.append(cost);
      if (Number.isFinite(result.fee)) {
        const fee = document.createElement("span");
        fee.className = "wtc-live-arrival-fee";
        fee.textContent = `Gold ${new Intl.NumberFormat("en-US").format(result.fee)}`;
        footer.append(fee);
      }
      const token = result.hideoutToken || result.whisperToken;
      if (token) {
        const action = document.createElement("button");
        const isTravel = Boolean(result.hideoutToken);
        action.type = "button";
        action.className = "wtc-live-arrival-action";
        action.title = isTravel ? "Travel to seller's Hideout" : "Whisper seller";
        action.textContent = isTravel ? "Travel to Hideout" : "Whisper seller";
        action.addEventListener("click", async () => {
          action.disabled = true;
          action.textContent = "Sending…";
          const response = await contactTradeSeller(token, detectTradeGame(location.href));
          action.textContent = response.ok ? (isTravel ? "Travel requested" : "Whisper sent") : "Try again";
          action.title = response.error || (isTravel ? "Travel to seller's Hideout" : "Whisper seller");
          action.disabled = false;
        });
        footer.append(action);
      }
      main.append(footer);
      card.replaceChildren(source, main);
      section.append(card);
    });
  }

  function installMainLiveResultsStyle() {
    if (document.getElementById("wtc-live-arrivals-style")) return;
    const style = document.createElement("style");
    style.id = "wtc-live-arrivals-style";
    style.textContent = `
      #wtc-live-arrivals { box-sizing:border-box; width:100%; margin:0 0 8px; padding:7px 9px; border:1px solid #74572d; border-radius:4px; background:linear-gradient(135deg,#17130d,#0c0b09 60%); color:#eee2ca; font:13px/1.3 Arial,sans-serif; }
      .wtc-live-arrivals-heading { display:flex; align-items:baseline; justify-content:space-between; gap:8px; margin-bottom:4px; padding-bottom:4px; border-bottom:1px solid #46361f; color:#ffd478; }
      .wtc-live-arrivals-heading strong { font:700 16px Georgia,serif; }
      .wtc-live-arrivals-heading span { color:#b9ad98; font-size:10px; }
      .wtc-live-arrivals-empty { padding:12px 5px; color:#b9ad98; text-align:center; }
      .wtc-live-arrivals-status { padding:3px 6px; color:#e0b66d; font-size:11px; }
      .wtc-live-arrival { display:grid; grid-template-columns:minmax(0,1fr); gap:2px; padding:4px 7px; border-bottom:1px solid #29241c; background:#0b0a08; }
      .wtc-live-arrival:last-child { border-bottom:0; }
      .wtc-live-arrival-source { overflow:hidden; color:#c69a4f; font-size:10px; font-weight:700; letter-spacing:.04em; text-overflow:ellipsis; text-transform:uppercase; white-space:nowrap; }
      .wtc-live-arrival-main { min-width:0; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:12px; }
      .wtc-live-arrival-item { min-width:0; display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:8px; }
      .wtc-live-arrival-item.wtc-live-arrival-no-icon { grid-template-columns:minmax(0,1fr); }
      .wtc-live-arrival-icon { width:28px; height:28px; object-fit:contain; }
      .wtc-live-arrival-copy { min-width:0; display:grid; gap:1px; }
      .wtc-live-arrival-search-link { display:block; min-width:0; overflow:hidden; color:#ffe3a2; font:700 17px/1.1 Georgia,serif; text-decoration:none; text-overflow:ellipsis; white-space:nowrap; }
      .wtc-live-arrival-search-link:hover,.wtc-live-arrival-search-link:focus-visible { color:#fff0c5; text-decoration:underline; outline:1px solid #c69a4f; }
      .wtc-live-arrival-seller { max-width:28vw; overflow:hidden; color:#d5c39f; font-size:10px; line-height:1.1; text-overflow:ellipsis; white-space:nowrap; }
      .wtc-live-arrival-offer { display:flex; align-items:center; justify-content:flex-end; gap:9px; }
      .wtc-live-arrival-cost { display:flex; align-items:center; gap:6px; white-space:nowrap; }
      .wtc-live-arrival-price { color:#f3c568; font-size:21px; line-height:1; }
      .wtc-live-arrival-currency-icon { width:28px; height:28px; object-fit:contain; }
      .wtc-live-arrival-fee { color:#c5b58f; font-size:11px; white-space:nowrap; }
      .wtc-live-arrival-action { min-height:27px; padding:4px 9px; border:1px solid #72572e; border-radius:3px; background:#201a10; color:#f0c66b; font:600 11px Arial,sans-serif; cursor:pointer; }
      .wtc-live-arrival-action:hover,.wtc-live-arrival-action:focus-visible { border-color:#ffe3a2; background:#382b16; color:#ffe08a; outline:2px solid #d4aa62; }
      .wtc-live-arrival-action:disabled { opacity:.7; cursor:wait; }
      @media (max-width:720px) { .wtc-live-arrival-main { grid-template-columns:minmax(0,1fr); gap:4px; } .wtc-live-arrival-offer { justify-content:flex-start; padding-left:36px; } }
    `;
    (document.head || document.documentElement).append(style);
  }

  function createInPageSidebar() {
    const hostId = "poe-trademate-host";
    if (!document.documentElement || document.getElementById(hostId)) return;

    const host = document.createElement("div");
    host.id = hostId;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        :host { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; }
        #dock { position: absolute; top: 0; right: 0; width: 300px; height: 100%; pointer-events: auto; background: #111110; box-shadow: -8px 0 22px rgba(0,0,0,.38); transition: transform .18s ease; }
        #dock.side-left { left: 0; right: auto; box-shadow: 8px 0 22px rgba(0,0,0,.38); }
        #dock.side-right { left: auto; right: 0; }
        #dock.collapsed.side-right { transform: translateX(100%); pointer-events: none; }
        #dock.collapsed.side-left { transform: translateX(-100%); pointer-events: none; }
        iframe { display: block; width: 100%; height: 100%; border: 0; background: #111110; }
        #resize { position: absolute; z-index: 2; top: 0; bottom: 0; left: -3px; width: 7px; cursor: ew-resize; touch-action: none; }
        #dock.side-left #resize { left: auto; right: -3px; }
        #resize:hover, #resize.dragging { background: rgba(198,154,79,.55); }
        #launcher { position: absolute; top: 42%; right: 0; width: 34px; height: 68px; border: 1px solid #8b6a37; border-right: 0; border-radius: 7px 0 0 7px; background: #171410; color: #edc477; font: bold 15px Georgia,serif; box-shadow: -3px 2px 12px rgba(0,0,0,.4); cursor: pointer; pointer-events: auto; }
        #launcher.side-left { left: 0; right: auto; border: 1px solid #8b6a37; border-left: 0; border-radius: 0 7px 7px 0; box-shadow: 3px 2px 12px rgba(0,0,0,.4); }
        #launcher[hidden] { display: none; }
        @media (prefers-reduced-motion: reduce) { #dock { transition: none; } }
      </style>
      <aside id="dock" aria-label="PoE Trade Mate">
        <div id="resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
        <iframe title="PoE Trade Mate" src="${chrome.runtime.getURL("panel.html")}"></iframe>
      </aside>
      <button id="launcher" type="button" title="Open PoE Trade Mate" aria-label="Open PoE Trade Mate" hidden>PT</button>`;
    document.documentElement.append(host);

    const dock = shadow.querySelector("#dock");
    const frame = shadow.querySelector("iframe");
    const launcher = shadow.querySelector("#launcher");
    const resizeHandle = shadow.querySelector("#resize");
    const pageBody = document.body;
    const game = detectTradeGame(location.href);
    const bodyProperties = ["width", "box-sizing", "margin-left", "margin-right"];
    const originalBodyStyles = new Map(bodyProperties.map((property) => [
      property,
      { value: pageBody.style.getPropertyValue(property), priority: pageBody.style.getPropertyPriority(property) }
    ]));
    let width = 300;
    let layoutMode = "normal";
    let sidebarSide = "right";
    let savedWidths = { normal: 300, compact: 250 };
    let collapsed = false;

    const defaultWidth = (mode) => mode === "compact" ? 250 : 300;
    const clampWidth = (value) => {
      const max = Math.min(560, Math.floor(window.innerWidth * 0.66));
      const min = Math.min(layoutMode === "compact" ? 200 : 220, max);
      return Math.max(min, Math.min(max, value));
    };
    const setWidth = (value) => {
      width = clampWidth(value);
      dock.style.width = `${width}px`;
      if (!collapsed) reservePageWidth();
    };

    function setSidebarSide(side) {
      sidebarSide = side === "left" ? "left" : "right";
      dock.classList.toggle("side-left", sidebarSide === "left");
      dock.classList.toggle("side-right", sidebarSide === "right");
      launcher.classList.toggle("side-left", sidebarSide === "left");
      if (!collapsed) reservePageWidth();
    }

    function reservePageWidth() {
      pageBody.style.setProperty("width", `calc(100% - ${width}px)`, "important");
      pageBody.style.setProperty("box-sizing", "border-box", "important");
      pageBody.style.setProperty("margin-left", sidebarSide === "left" ? `${width}px` : "0", "important");
      pageBody.style.setProperty("margin-right", sidebarSide === "right" ? `${width}px` : "0", "important");
    }

    function restorePageWidth() {
      for (const [property, original] of originalBodyStyles) {
        if (original.value) pageBody.style.setProperty(property, original.value, original.priority);
        else pageBody.style.removeProperty(property);
      }
    }

    chrome.storage.local.get(["tradeCompanion", "wtcSidebarWidths", "wtcSidebarWidth", "wtcSidebarWidthsByGame", "wtcSidebarWidthsShared", "wtcCompactWidthDefault"], (stored) => {
      const settings = stored.tradeCompanion?.settings || {};
      setSidebarSide(settings.sidebarSide);
      layoutMode = (settings.layoutMode || settings.layoutModesByGame?.[game]) === "compact" ? "compact" : "normal";
      const previousSharedWidths = {
        normal: Number(stored.wtcSidebarWidth) || 300,
        compact: 250,
        ...(stored.wtcSidebarWidths || {}),
        ...(stored.wtcSidebarWidthsByGame?.poe1 || {})
      };
      savedWidths = { ...previousSharedWidths, ...(stored.wtcSidebarWidthsShared || {}) };
      if (stored.wtcCompactWidthDefault !== 250) {
        if (!stored.wtcSidebarWidthsShared && (!stored.wtcSidebarWidths || Number(stored.wtcSidebarWidths.compact) === 200)) savedWidths.compact = 250;
        chrome.storage.local.set({ wtcCompactWidthDefault: 250 });
      }
      setWidth(Number(savedWidths[layoutMode]) || defaultWidth(layoutMode));
      if (!stored.wtcSidebarWidthsShared) {
        chrome.storage.local.set({
          wtcSidebarWidthsShared: savedWidths,
          wtcSidebarWidthsByGame: { poe1: savedWidths, poe2: savedWidths }
        });
      }
    });
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      if (changes.tradeCompanion) {
        const settings = changes.tradeCompanion.newValue?.settings || {};
        setSidebarSide(settings.sidebarSide);
        const newMode = (settings.layoutMode || settings.layoutModesByGame?.[game]) === "compact" ? "compact" : "normal";
        if (newMode !== layoutMode) {
          layoutMode = newMode;
          setWidth(Number(savedWidths[layoutMode]) || defaultWidth(layoutMode));
        }
      }
      if (changes.wtcSidebarWidthsShared) {
        savedWidths = { ...savedWidths, ...(changes.wtcSidebarWidthsShared.newValue || {}) };
        setWidth(Number(savedWidths[layoutMode]) || defaultWidth(layoutMode));
      }
    });

    launcher.addEventListener("click", () => {
      collapsed = false;
      dock.classList.remove("collapsed");
      launcher.hidden = true;
      reservePageWidth();
    });
    window.addEventListener("message", (event) => {
      if (event.source !== frame.contentWindow || event.data?.type !== "wtc-collapse-sidebar") return;
      collapsed = true;
      dock.classList.add("collapsed");
      launcher.hidden = false;
      restorePageWidth();
    });

    let startX = 0;
    let startWidth = width;
    resizeHandle.addEventListener("pointerdown", (event) => {
      startX = event.clientX;
      startWidth = width;
      resizeHandle.classList.add("dragging");
      resizeHandle.setPointerCapture(event.pointerId);
    });
    resizeHandle.addEventListener("pointermove", (event) => {
      if (!resizeHandle.hasPointerCapture(event.pointerId)) return;
      setWidth(startWidth + (sidebarSide === "left" ? event.clientX - startX : startX - event.clientX));
    });
    resizeHandle.addEventListener("pointerup", (event) => {
      if (!resizeHandle.hasPointerCapture(event.pointerId)) return;
      resizeHandle.releasePointerCapture(event.pointerId);
      resizeHandle.classList.remove("dragging");
      savedWidths[layoutMode] = width;
      chrome.storage.local.set({
        wtcSidebarWidthsShared: savedWidths,
        wtcSidebarWidthsByGame: { poe1: savedWidths, poe2: savedWidths }
      });
    });
    resizeHandle.addEventListener("pointercancel", () => resizeHandle.classList.remove("dragging"));
    window.addEventListener("resize", () => setWidth(width));
  }

  function readPageContext() {
    const url = new URL(location.href);
    const segments = url.pathname.split("/").filter(Boolean);
    const game = detectTradeGame(url.href);
    const searchPath = url.pathname.replace(/\/live\/?$/i, "").replace(/\/$/, "");
    let searchPrefix = game === "poe2"
      ? searchPath.match(/^(.*\/search\/poe2\/)([^/]+)(\/[^/]+)$/i)
      : searchPath.match(/^(.*\/search\/)([^/]+)(\/[^/]+)$/i);
    if (game === "poe2" && !searchPrefix) {
      const alternate = searchPath.match(/^(.*\/search\/)([^/]+)\/poe2(\/[^/]+)$/i);
      if (alternate) searchPrefix = [alternate[0], `${alternate[1]}${alternate[2]}/poe2`, alternate[2], alternate[3]];
    }
    const league = searchPrefix ? decodeURIComponent(searchPrefix[2]) : "";
    const query = readTradeSearchName();
    const title = document.title.replace(/\s*[-|].*$/, "").trim();
    const usefulTitle = /path of exile|trade|search/i.test(title) ? "" : title;
    const context = {
      url: location.href,
      name: query || usefulTitle || "New Item",
      league,
      leagueMode: isPermanentLeague(league) ? "fixed" : "seasonal",
      leagueVariant: leagueVariant(league),
      game
    };
    chrome.runtime.sendMessage({
      type: "sync-trade-page",
      game: context.game,
      variant: context.leagueVariant,
      league: context.league,
      isSearch: Boolean(searchPrefix && searchPrefix[3]),
      name: context.name,
      url: context.url
    }, () => void chrome.runtime.lastError);
    return context;
  }

  function readTradeSearchName() {
    // The Trade item-name control has its own .search-select wrapper. Search
    // selectors elsewhere on the page can point to the realm or price controls.
    const itemControls = [...document.querySelectorAll(".search-select")]
      .filter((control) => control.getClientRects().length);
    for (const control of itemControls) {
      const selected = control.querySelector(".multiselect__single, .multiselect__tags-wrap .multiselect__tag span");
      const selectedName = cleanItemTitle(selected?.innerText || selected?.textContent || "").replace(/^~\s*/, "");
      if (selectedName && !/^(?:search items?|new item|trade search)$/i.test(selectedName)) return selectedName;

      const input = control.querySelector("input.multiselect__input, input[placeholder*='search items' i], input[aria-label*='item search' i]");
      const typedName = cleanItemTitle(input?.value || "").replace(/^~\s*/, "");
      if (typedName && !/^(?:search items?|new item|trade search)$/i.test(typedName)) return typedName;
    }

    // If neither Trade version exposes the selected value, use the first visible
    // result's item name and base type. Never infer the name from other dropdowns.
    const firstListing = scanListings()[0];
    const resultName = [firstListing?.title, firstListing?.baseType]
      .filter(Boolean)
      .filter((part, index, parts) => parts.findIndex((value) => value.toLocaleLowerCase() === part.toLocaleLowerCase()) === index)
      .join(" ")
      .trim();
    return resultName && !/^listing\s+\d+$/i.test(resultName) ? resultName : "";
  }

  function scanListings() {
    const nodes = RESULT_SELECTORS.flatMap((selector) => [...document.querySelectorAll(selector)]);
    const unique = [...new Set(nodes)].filter((node) => node.getBoundingClientRect().height > 0);
    return unique.slice(0, 100).map((node, index) => parseListing(node, index));
  }

  function parseListing(node, index = 0) {
      const rawText = node.innerText || node.textContent || "";
      const lines = rawText.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
      const text = lines.join(" ");
      const accountLink = node.querySelector("a[href*='account/view-profile']");
      const account = accountLink?.textContent?.trim() ||
        text.match(/(?:Account|Acc(?:ount)?):\s*([\w#-]+)/i)?.[1] ||
        text.match(/([\w-]+#\d{3,})/)?.[1] || "Seller not detected";
      const namedItem = node.querySelector(".itemName, .item-name, [class~='itemName'], [class*='item-name'], [class*='itemName']");
      const itemType = node.querySelector(".itemType, .item-type, [class~='itemType'], [class*='item-type'], [class*='itemType']");
      const itemHeader = node.querySelector(".itemHeader, h1, h2, h3");
      const itemName = cleanItemTitle(namedItem?.innerText || namedItem?.textContent || "");
      const rawBaseType = cleanItemTitle(itemType?.innerText || itemType?.textContent || "");
      const baseType = isItemClassName(rawBaseType) ? "" : rawBaseType;
      const titleElement = itemName || (itemHeader?.innerText || itemHeader?.textContent || "").trim();
      const levelLine = lines.findIndex((line) => /\bItem Level\s*:/i.test(line));
      const titleFromText = (levelLine > 0 ? lines.slice(Math.max(0, levelLine - 5), levelLine).reverse() : lines)
        .find((line) => line && !isItemClassName(line) && !/^(?:Quality\b|Item Level\b|Requires\b|Armou?r\b|Evasion\b|Energy Shield\b|Ward\b|Sockets?\b|Corrupted\b|Unidentified\b|\+?\d+\s+to\b)/i.test(line));
      const cleanedElementTitle = cleanItemTitle(titleElement || "");
      const title = isItemTitle(cleanedElementTitle) ? cleanedElementTitle : cleanItemTitle(titleFromText || "");
      const feeLineIndex = lines.findIndex((line) => /^(?:Gold\s+)?Fee\s*:/i.test(line));
      const feeMatch = text.match(/\b(?:Gold\s+)?Fee\s*:\s*([\d,.]+)/i);
      const priceElementNode = node.querySelector(".price, .priceText, [class~='price']");
      const priceElement = priceElementNode?.textContent?.trim();
      const feeElementNode = node.querySelector(".fee, [class*='fee'], [class*='gold']");
      const itemIconNode = node.querySelector(".itemImage, .item-image, .itemIcon, .item-icon, [class*='itemIcon'], [class*='item-icon']");
      const priceLine = feeLineIndex > 0 ? lines[feeLineIndex - 1] : "";
      const labeledPrice = text.match(/(?:Asking Price|Price)\s*:\s*(.*?)(?=\s+(?:Gold\s+)?Fee\s*:|$)/i)?.[1]?.trim();
      const price = cleanPrice(priceElement || priceLine || labeledPrice || "");
      const stack = text.match(/\bStack Size\s*:\s*\d+\s*\/\s*(\d+)/i);
      const quantity = stack ? Number(stack[1]) : 1;
      const id = node.getAttribute("data-id") || node.querySelector("[data-id]")?.getAttribute("data-id");
      const stableLines = lines.filter((line) => !/^(?:asking price|price|(?:gold\s+)?fee|account|acc(?:ount)?):/i.test(line) &&
        !/\b(?:listed|online|last seen|travel to hideout|ignore player|b\/o)\b/i.test(line) &&
        !/^\s*\d[\d,.]*\s*[×x]\s*[\p{L} ]+\s*$/iu.test(line));
      return {
        id: id || `visible-${index}-${hash(text)}`,
        stableId: id ? String(id) : "",
        itemFingerprint: hash(stableLines.join("\n").toLocaleLowerCase()),
        account,
        title: title || `Listing ${index + 1}`,
        baseType: baseType && baseType.toLowerCase() !== title.toLowerCase() ? baseType : "",
        quantity,
        price: price || "Price not detected",
        goldFee: feeMatch?.[1]?.replace(/,/g, "") || "",
        itemIcon: findIconSource(itemIconNode),
        currencyIcon: findIconSource(priceElementNode),
        goldIcon: findIconSource(feeElementNode),
        itemText: stableLines.slice(0, 24).join(" · "),
        url: location.href
      };
  }

  function findWatchedListing(watcher) {
    if (!watcher || !Array.isArray(watcher.identity)) return { status: "invalid" };
    const listings = scanListings();
    const [stableId, account, title, baseType, itemFingerprint] = watcher.identity;
    const byId = stableId ? listings.filter((item) => item.stableId && item.stableId === stableId) : [];
    if (byId.length === 1) return { status: "found", listing: byId[0], confidence: "id" };
    if (byId.length > 1) return { status: "ambiguous" };
    const normalize = (value) => String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    const matches = listings.filter((item) =>
      normalize(item.account) === normalize(account) &&
      normalize(item.title) === normalize(title) &&
      normalize(item.baseType) === normalize(baseType) &&
      item.itemFingerprint === itemFingerprint
    );
    if (matches.length === 1) return { status: "found", listing: matches[0], confidence: "seller-item" };
    return { status: matches.length > 1 ? "ambiguous" : "not-found" };
  }

  function installResultPinButtons() {
    const styleId = "wtc-result-actions-style";
    const icons = {
      pin: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m8 4 8 0 1 5 2 2v1H5v-1l2-2 2-5Z"/><path d="m12 12-.5 8M8 4 6.5 2.8M16 4l1.5-1.2"/></svg>`,
      live: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 9a10 10 0 0 0 0 6M9 6a14 14 0 0 0 0 12M13 9a7 7 0 0 1 0 6M17 6a11 11 0 0 1 0 12M21 9a6 6 0 0 1 0 6"/></svg>`,
      watch: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>`,
      check: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12 4 4L19 6"/></svg>`
    };
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        .wtc-action-host { position:relative !important; }
        .wtc-result-actions { position:absolute; z-index:20; top:2px; right:3px; display:flex; gap:3px; }
        .wtc-result-action { flex:0 0 25px; width:25px; height:24px; margin:0; padding:3px; display:inline-grid; place-items:center; border:1px solid #806235; border-radius:4px; background:#171410; color:#e0b44a; box-shadow:0 1px 4px #0008; cursor:pointer }
        .wtc-result-action svg { display:block; width:16px; height:16px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round }
        .wtc-result-action[data-wtc-action="pob"] { flex-basis:34px; width:34px; padding:2px; font-size:10px; font-weight:800; letter-spacing:.1px }
        .wtc-result-action:hover,.wtc-result-action:focus-visible { border-color:#ffe3a2; background:#382b16; color:#ffe08a; outline:2px solid #d4aa62 }
        .wtc-result-action[disabled] { opacity:.65; cursor:wait }
        .wtc-result-action.wtc-action-error { border-color:#a64750; background:#3a1c20; color:#ffb1b5; }
        .wtc-result-action.wtc-action-success { border-color:#4f9c69; background:#183323; color:#b8f0c8; }
      `;
      (document.head || document.documentElement).append(style);
    }
    const attach = () => {
      const candidates = [...new Set(RESULT_SELECTORS.flatMap((selector) => [...document.querySelectorAll(selector)]))];
      const nodes = candidates.filter((node) => !candidates.some((other) => other !== node && node.contains(other)));
      nodes.forEach((node, index) => {
        if (!node.getBoundingClientRect().height || node.dataset.wtcActionsBound === "true") return;
        const heading = node.querySelector(".itemHeader, .item-header, .itemName, .item-name, [class*='itemName'], [class*='item-name'], h1, h2, h3");
        const host = heading?.closest(".itemHeader, .item-header") || heading?.parentElement || node;
        host.classList.add("wtc-action-host");
        const actions = node.querySelector(".wtc-result-actions") || document.createElement("div");
        actions.className = "wtc-result-actions";
        const addButton = (action, title, callback) => {
          if (actions.querySelector(`[data-wtc-action='${action}']`)) return;
          const button = document.createElement("button");
          button.type = "button";
          button.className = "wtc-result-action";
          button.dataset.wtcAction = action;
          button.title = title;
          button.setAttribute("aria-label", title);
          button.innerHTML = action === "pob" ? "PoB" : icons[action];
          button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            try {
              Promise.resolve(callback(button, parseListing(node, index))).catch((error) => {
                flash(button, { ok: false, error: error?.message || "Action could not be completed." }, button.title, action);
              });
            } catch (error) {
              flash(button, { ok: false, error: error?.message || "Action could not be completed." }, button.title, action);
            }
          });
          actions.append(button);
        };
        const flash = (button, response, title, icon) => {
          const error = chrome.runtime.lastError;
          if (error || response?.ok === false) {
            button.classList.remove("wtc-action-success");
            button.classList.add("wtc-action-error");
            button.title = response?.error || error?.message || "Action could not be completed";
            const original = icon === "pob" ? "PoB" : icons[icon];
            button.innerHTML = "!";
            setTimeout(() => {
              if (!button.isConnected) return;
              button.innerHTML = original;
              button.classList.remove("wtc-action-error");
              button.title = title;
            }, 2200);
            return;
          }
          button.title = title;
          button.classList.remove("wtc-action-error");
          button.classList.add("wtc-action-success");
          button.innerHTML = icons.check;
          setTimeout(() => {
            if (!button.isConnected) return;
            button.innerHTML = icon === "pob" ? "PoB" : icons[icon];
            button.classList.remove("wtc-action-success");
            button.title = title;
          }, 1100);
        };
        addButton("pin", "Pin this listing", (button, listing) => {
          chrome.runtime.sendMessage({ type: "wtc-pin-trade-result", listing }, (response) => flash(button, response, "Pinned in PoE Trade Mate", "pin"));
        });
        addButton("live", "Add this search to the Multi Live queue", (button, listing) => {
          const context = readPageContext();
          const name = context.name !== "New Item" ? context.name : listing?.title || "Trade Search";
          chrome.runtime.sendMessage({ type: "wtc-add-live-search", name }, (response) => {
            flash(button, response, response?.alreadyQueued ? "Already in Multi Live queue" : "Added to Multi Live queue", "live");
            if (response?.ok && response.id) chrome.runtime.sendMessage({ type: "wtc-show-live-tab", id: response.id });
          });
        });
        addButton("watch", "Watch this listing and seller (checks every 2 hours)", (button, listing) => {
          button.disabled = true;
          chrome.runtime.sendMessage({ type: "wtc-add-watcher", listing }, (response) => {
            button.disabled = false;
            flash(button, response, "Watching this listing", "watch");
          });
        });
        if (isPoe2TradePage()) addButton("pob", "Copy item for Path of Building", async (button, listing) => {
          const title = "Copy item for Path of Building";
          button.disabled = true;
          button.title = "Loading item details from Path of Exile Trade…";
          try {
            const item = await fetchTrade2Item(node, listing);
            const text = buildPobItemText(item);
            await copyTextToClipboard(text);
            flash(button, { ok: true }, "Copied for Path of Building", "pob");
          } catch (error) {
            flash(button, { ok: false, error: error?.message || "Could not copy this item. Try again." }, title, "pob");
          } finally {
            button.disabled = false;
          }
        });
        if (actions.parentElement !== host) host.append(actions);
        node.dataset.wtcActionsBound = "true";
      });
    };
    attach();
    let attachQueued = false;
    const observer = new MutationObserver(() => {
      if (attachQueued) return;
      attachQueued = true;
      requestAnimationFrame(() => { attachQueued = false; attach(); });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function isPoe2TradePage() {
    return location.pathname.toLowerCase().startsWith("/trade2/") || location.hostname.toLowerCase().includes("pathofexile2.com");
  }

  async function fetchTrade2Item(node, listing) {
    const listingId = node.getAttribute("data-id") || node.querySelector("[data-id]")?.getAttribute("data-id") || (listing?.stableId && !listing.stableId.startsWith("visible-") ? listing.stableId : "");
    if (!listingId) throw new Error("Could not identify this Trade listing. Run the search again and retry.");
    const path = location.pathname.split("/").filter(Boolean);
    const searchIndex = path.findIndex((part) => part.toLowerCase() === "search");
    const queryId = searchIndex >= 0 && path.length > searchIndex + 3 ? path[path.length - 1] : "";
    if (!queryId) throw new Error("Could not identify the current Trade search. Open the search results and retry.");

    const url = new URL(`/api/trade2/fetch/${encodeURIComponent(listingId)}?query=${encodeURIComponent(queryId)}`, location.origin);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(url.href, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (response.status === 429) throw new Error("Trade temporarily rate-limited the item request. Wait a moment, then retry.");
      if (!response.ok) throw new Error(`Trade could not load this item (HTTP ${response.status}). Run the search again and retry.`);
      const data = await response.json();
      const entry = data?.result?.find((candidate) => candidate?.id === listingId && candidate.item);
      if (!entry?.item) throw new Error("Trade returned no matching item details. The listing may have expired. Run the search again and retry.");
      return entry.item;
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("Trade took too long to return the item details. Try again.");
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function buildPobItemText(item) {
    if (!item || typeof item !== "object") throw new Error("Trade returned invalid item details.");
    const properties = Array.isArray(item.properties) ? item.properties : [];
    const classProperty = properties.find((property) => property?.type === 109 || /^(?:item )?class$/i.test(property?.name || ""));
    const itemClass = cleanItemTitle(classProperty?.name?.replace(/^item class\s*:\s*/i, "") || item.itemClass || item.category || "");
    const rarity = String(item.rarity || (item.frameTypeId === "Gem" ? "Gem" : item.frameTypeId === "Currency" ? "Currency" : "Normal"));
    const itemName = cleanItemTitle(item.name || "");
    const baseType = cleanItemTitle(item.typeLine || item.baseType || "");
    if (!itemClass || !itemName && !baseType || !baseType) throw new Error("Trade returned incomplete item details. No item was copied.");

    const sections = [];
    const addSection = (lines) => {
      const cleanLines = (lines || []).flatMap((line) => String(line ?? "").split(/\n+/)).map((line) => line.trim()).filter(Boolean);
      if (cleanLines.length) sections.push(cleanLines);
    };
    addSection([`Item Class: ${itemClass}`, `Rarity: ${rarity}`, itemName, baseType]);
    addSection(properties.filter((property) => property !== classProperty).map(formatPobProperty));
    addSection([formatPobRequirements(item.requirements)]);
    if (Array.isArray(item.sockets) && item.sockets.length) addSection([`Sockets: ${item.sockets.map(() => "S").join(" ")}`]);
    if (Number(item.ilvl) > 0) addSection([`Item Level: ${item.ilvl}`]);

    addSection(formatPobMods(item.enchantMods, "enchant"));
    addSection(formatPobMods(item.runeMods, "rune"));
    addSection(formatPobMods(item.implicitMods, "implicit"));
    addSection((Array.isArray(item.grantedSkills) ? item.grantedSkills : []).map(formatPobProperty));
    addSection([
      ...formatPobMods(item.fracturedMods, "fractured"),
      ...formatPobMods(item.explicitMods, ""),
      ...formatPobMods(item.craftedMods, "crafted"),
      ...formatPobMods(item.desecratedMods, "desecrated"),
      ...formatPobMods(item.mutatedMods, "mutated")
    ]);
    addSection([
      item.identified === false && "Unidentified",
      item.sanctified && "Sanctified",
      item.duplicated && "Mirrored",
      item.corrupted && "Corrupted",
      (item.fractured || item.fracturedMods?.length) && "Fractured Item"
    ]);
    if (sections.length < 2) throw new Error("Trade returned no item properties to copy.");
    return sections.map((section) => section.join("\n")).join("\n--------\n");
  }

  function cleanTradeMarkup(value) {
    return String(value ?? "").replace(/\[([^\]|]*)\|([^\]]*)\]/g, "$2").replace(/\[([^\]]*)\]/g, "$1");
  }

  function formatPobProperty(property) {
    if (!property || typeof property !== "object") return "";
    const name = cleanTradeMarkup(property.name);
    const values = Array.isArray(property.values) ? property.values : [];
    if (property.displayMode === 3) return name.replace(/\{(\d+)\}/g, (_, index) => cleanTradeMarkup(values[index]?.[0] ?? ""));
    const formattedValues = values.map(([value, type]) => `${cleanTradeMarkup(value)}${Number(type) === 1 ? " (augmented)" : ""}`);
    if (!formattedValues.length) return name;
    if (property.displayMode === 1) return `${formattedValues.join(", ")} ${name}`.trim();
    return name ? `${name}: ${formattedValues.join(", ")}` : formattedValues.join(", ");
  }

  function formatPobRequirements(requirements) {
    if (!Array.isArray(requirements) || !requirements.length) return "";
    const parts = requirements.map((requirement) => {
      const name = cleanTradeMarkup(requirement?.name || "");
      const [rawValue, valueType] = requirement?.values?.[0] || [];
      const value = `${cleanTradeMarkup(rawValue ?? "")}${Number(valueType) === 1 ? " (augmented)" : ""}`;
      if (!name || !value) return "";
      return requirement.displayMode === 1 ? `${value} ${name}` : `${name} ${value}`;
    }).filter(Boolean);
    return parts.length ? `Requires: ${parts.join(", ")}` : "";
  }

  function formatPobMods(mods, defaultSuffix) {
    if (!Array.isArray(mods)) return [];
    return mods.flatMap((mod) => {
      const flags = mod && typeof mod === "object" ? mod.flags || {} : {};
      const suffixes = new Set(defaultSuffix ? [defaultSuffix] : []);
      ["fractured", "crafted", "desecrated", "mutated"].forEach((flag) => {
        if (flags[flag] || mod?.domain === flag) suffixes.add(flag);
      });
      const suffix = [...suffixes].map((flag) => ` (${flag})`).join("");
      const description = typeof mod === "string" ? mod : mod?.description || "";
      return cleanTradeMarkup(description).split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => line + suffix);
    });
  }

  function copyTextToClipboard(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.setAttribute("aria-hidden", "true");
    field.style.cssText = "position:fixed;left:-10000px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    const activeElement = document.activeElement;
    let copied = false;
    try {
      document.body.append(field);
      field.focus({ preventScroll: true });
      field.select();
      field.setSelectionRange(0, field.value.length);
      // Run this synchronously in the button's trusted click gesture. Waiting
      // for navigator.clipboard first can expire the browser's transient grant.
      copied = document.execCommand("copy");
    } catch { /* Try the asynchronous Clipboard API while still in the click task. */ }
    field.remove();
    if (activeElement?.isConnected && typeof activeElement.focus === "function") {
      try { activeElement.focus({ preventScroll: true }); } catch { /* The original focus is best-effort. */ }
    }
    if (copied) return Promise.resolve();
    if (navigator.clipboard?.writeText) {
      try { return navigator.clipboard.writeText(text); }
      catch { /* Report a single actionable error below. */ }
    }
    return Promise.reject(new Error("Could not copy the item. Allow clipboard access for the extension, then try again."));
  }

  function findIconSource(element) {
    if (!element) return "";
    const image = element.matches("img") ? element : element.querySelector("img");
    if (image?.currentSrc || image?.src) return image.currentSrc || image.src;
    const styled = [element, ...element.querySelectorAll("[style*='background-image']")]
      .find((candidate) => candidate.style?.backgroundImage);
    return styled?.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1] || "";
  }

  function cleanItemTitle(value) {
    const cleaned = (value || "")
      .split(/\s*(?:·|\n)\s*(?=(?:Quality\b|Item Level\b|Requires\b|Armou?r\b|Evasion\b|Energy Shield\b|Ward\b|Sockets?\b|Corrupted\b|Unidentified\b))/i)[0]
      .replace(/\s+/g, " ")
      .replace(/\s*[·|]\s*/g, " ")
      .replace(/\s+(?:Quality|Item Level|Requires|Armou?r|Evasion|Energy Shield|Ward|Sockets?|Corrupted|Unidentified)\b.*$/i, "")
      .trim();
    return /^(?:Quality\b|Item Level\b|Requires\b|Armou?r\b|Evasion\b|Energy Shield\b|Ward\b|Sockets?\b|Corrupted\b|Unidentified\b)/i.test(cleaned) ? "" : cleaned;
  }

  function isItemTitle(value) {
    return Boolean(value) && !isItemClassName(value) && !/^(?:Quality\b|Item Level\b|Requires\b|Armou?r\b|Evasion\b|Energy Shield\b|Ward\b|Sockets?\b|Corrupted\b|Unidentified\b|\+?\d+\s+to\b)/i.test(value);
  }

  function isItemClassName(value) {
    return /^(?:crossbows?|body armou?rs?|one-handed maces?|two-handed maces?|quarterstaff|quarterstaves|sceptres?|shields?|quivers?|helmets?|gloves?|boots?|amulets?|rings?|bows?|wands?|staff|staves|spears?|flasks?|jewels?|foci?|belts?|claws?|daggers?|currency|skill gems?|uncut gems?|sanctum relics?|talismans?|traps?)$/i.test(String(value || "").trim());
  }

  function cleanPrice(value) {
    return (value || "")
      .replace(/^(?:Asking Price|Price)\s*:\s*/i, "")
      .replace(/\s*(?:Gold\s+)?Fee\s*:.+$/i, "")
      .replace(/(\d+)\s*×\s*/i, "$1× ")
      .trim();
  }

  function activateLiveSearch() {
    const button = [...document.querySelectorAll("button, a, [role='button']")]
      .find((element) => /activate live search|live search/i.test(element.innerText || element.getAttribute("aria-label") || ""));
    if (!button) return { ok: false, error: "Could not find the Live Search control on the Trade page." };
    button.click();
    return { ok: true };
  }

  function isPermanentLeague(value) {
    return /^(standard|hardcore|ruthless|hardcore ruthless|hardcore-ruthless)$/i.test(value || "");
  }

  function leagueVariant(value) {
    const slug = (value || "").toLowerCase();
    if (slug.includes("ruthless") && slug.includes("hardcore")) return "ruthless-hardcore";
    if (slug.includes("ruthless")) return "ruthless";
    if (slug.includes("hardcore")) return "hardcore";
    return "softcore";
  }

  function hash(value) {
    let result = 0;
    for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) | 0;
    return Math.abs(result).toString(36);
  }
})();
