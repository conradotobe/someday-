(() => {
  "use strict";

  const cfg = window.SOMEDAY_CONFIG;
  const app = document.getElementById("app");
  const connectButton = document.getElementById("connectButton");
  const networkDot = document.getElementById("networkDot");
  const toastEl = document.getElementById("toast");
  const state = { account: null, route: 0 };
  const configured = !cfg.realmPath.includes("YOUR_G1_ADDRESS");

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[ch]);
  }

  function shortAddress(address) {
    if (!address || address.length < 16) return address || "—";
    return `${address.slice(0, 8)}…${address.slice(-5)}`;
  }

  function formatGnot(ugnot) {
    let value;
    try { value = BigInt(ugnot || "0"); } catch { return "0"; }
    const whole = value / 1_000_000n;
    const fraction = (value % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
    return fraction ? `${whole}.${fraction}` : whole.toString();
  }

  function parseGnot(input) {
    const text = String(input || "").trim();
    if (!text) return 0n;
    if (!/^\d+(\.\d{1,6})?$/.test(text)) throw new Error("Use a GNOT amount with at most 6 decimals.");
    const [whole, fraction = ""] = text.split(".");
    return BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0") || "0");
  }

  function formatDate(timestamp) {
    if (!timestamp) return "—";
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(new Date(timestamp * 1000));
  }

  function timeUntil(timestamp) {
    const seconds = Math.max(0, timestamp - Math.floor(Date.now() / 1000));
    if (seconds === 0) return "Ready to open";
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
    return `${minutes}m ${secs}s`;
  }

  function statusOf(capsule) {
    if (capsule.status === "canceled") return { label: "Canceled", className: "canceled" };
    if (capsule.status === "opened") return { label: "Opened", className: "opened" };
    if (capsule.unlockAt <= Date.now() / 1000) return { label: "Ready to open", className: "ready" };
    return { label: `Opens ${formatDate(capsule.unlockAt)}`, className: "sealed" };
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => toastEl.classList.remove("show"), 3500);
  }

  // ---- Gno RPC --------------------------------------------------------------

  function base64Encode(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function base64Decode(value) {
    const binary = atob(value || "");
    const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function parseGnoString(raw) {
    const text = raw.trim();
    if (!text) return "";
    if (text.startsWith('"')) return JSON.parse(text);
    if (text.startsWith("(")) {
      const match = text.match(/^\(\s*("(?:\\.|[^"\\])*")/);
      if (match) return JSON.parse(match[1]);
    }
    // Some RPC versions return the Data field without the Gno type wrapper.
    return text;
  }

  async function query(expression) {
    if (!configured) throw new Error("The realm is not configured yet.");
    const body = {
      jsonrpc: "2.0",
      id: 1,
      method: "abci_query",
      params: {
        path: "vm/qeval",
        data: base64Encode(`${cfg.realmPath}.${expression}`),
      },
    };
    const response = await fetch(cfg.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`RPC returned HTTP ${response.status}.`);
    const json = await response.json();
    if (json.error) throw new Error(json.error.message || "RPC query failed.");
    const result = json.result?.response;
    if (!result) throw new Error("The RPC returned an unexpected response.");
    const base = result.ResponseBase || result;
    if (base.Error || result.Error) throw new Error("The realm query failed.");
    const raw = base64Decode(base.Data || base.data || "");
    return parseGnoString(raw);
  }

  async function fetchJSON(expression) {
    const raw = await query(expression);
    return raw ? JSON.parse(raw) : null;
  }

  async function loadStats() {
    return fetchJSON("StatsJSON()");
  }

  async function loadRecent(limit = 24) {
    return (await fetchJSON(`RecentJSON(${limit})`)) || [];
  }

  async function loadCapsule(id) {
    return fetchJSON(`CapsuleJSON(${id})`);
  }

  async function loadMailbox(kind, address, limit = 50) {
    const fn = kind === "inbox" ? "InboxJSON" : "OutboxJSON";
    return (await fetchJSON(`${fn}(address("${address}"),${limit})`)) || [];
  }

  // ---- Wallet ---------------------------------------------------------------

  async function connectWallet() {
    if (!window.adena) {
      toast(`Install Adena to use Someday on ${cfg.networkName}.`);
      window.open("https://adena.app/", "_blank", "noopener");
      return null;
    }
    try {
      connectButton.disabled = true;
      connectButton.textContent = "Connecting…";
      const established = await window.adena.AddEstablish("Someday", cfg.chainId);
      const alreadyConnected = established?.type === "ALREADY_CONNECTED" || established?.code === 4001;
      if (established?.status && established.status !== "success" && !alreadyConnected) {
        throw new Error(established.message || "Connection was not approved.");
      }
      const account = await window.adena.GetAccount();
      if (account?.status && account.status !== "success") {
        throw new Error(account.message || "Could not read the Adena account.");
      }
      const address = account?.data?.address;
      if (!address) throw new Error("Adena did not return an account.");
      if (account.data.chainId && account.data.chainId !== cfg.chainId) {
        throw new Error(`Switch Adena to ${cfg.chainId} and try again.`);
      }
      state.account = address;
      updateWalletButton();
      toast(alreadyConnected ? "Wallet reconnected." : "Wallet connected.");
      renderRoute();
      return address;
    } catch (error) {
      toast(error.message || "Could not connect the wallet.");
      return null;
    } finally {
      connectButton.disabled = false;
      updateWalletButton();
    }
  }

  async function restoreWallet() {
    if (!window.adena) return;
    try {
      const account = await window.adena.GetAccount();
      const address = account?.data?.address;
      if (!address) return;
      if (account.data.chainId && account.data.chainId !== cfg.chainId) return;
      state.account = address;
      updateWalletButton();
      renderRoute();
    } catch {
      // A locked wallet or a site that has not connected yet needs no prompt.
    }
  }

  function updateWalletButton() {
    connectButton.textContent = state.account ? shortAddress(state.account) : "Connect wallet";
    connectButton.title = state.account || "Connect Adena";
  }

  async function callRealm(func, args, gift = 0n) {
    if (!state.account) {
      const account = await connectWallet();
      if (!account) throw new Error("Connect your wallet first.");
    }
    if (!configured) throw new Error("The realm has not been deployed yet.");
    const account = await window.adena.GetAccount();
    if (account?.data?.chainId && account.data.chainId !== cfg.chainId) {
      throw new Error(`Switch Adena to ${cfg.chainId} before approving this transaction.`);
    }
    const response = await window.adena.DoContract({
      messages: [{
        type: "/vm.m_call",
        value: {
          caller: state.account,
          send: gift > 0n ? `${gift}ugnot` : "",
          pkg_path: cfg.realmPath,
          func,
          args,
        },
      }],
      gasFee: cfg.gasFee,
      gasWanted: cfg.gasWanted,
    });
    if (response?.status && response.status !== "success" && response.code !== 0) {
      throw new Error(response.message || "The transaction was rejected.");
    }
    return response;
  }

  // ---- Browser encryption ---------------------------------------------------

  function bytesToBase64Url(bytes) {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(value) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    return Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
  }

  async function encryptionKey(passphrase, salt) {
    const material = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"],
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }

  async function encryptLetter(letter, passphrase) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await encryptionKey(passphrase, salt);
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv }, key, new TextEncoder().encode(letter),
    );
    return `sd1.${bytesToBase64Url(salt)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(encrypted))}`;
  }

  async function decryptLetter(payload, passphrase) {
    const parts = payload.split(".");
    if (parts.length !== 4 || parts[0] !== "sd1") throw new Error("This does not look like a Someday encrypted letter.");
    const salt = base64UrlToBytes(parts[1]);
    const iv = base64UrlToBytes(parts[2]);
    const ciphertext = base64UrlToBytes(parts[3]);
    const key = await encryptionKey(passphrase, salt);
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
      return new TextDecoder().decode(plain);
    } catch {
      throw new Error("That passphrase did not open the letter.");
    }
  }

  // ---- Generative postmarks -------------------------------------------------

  function artSVG(capsule) {
    const palettes = [
      ["#253b35", "#e6d7b9", "#d29558"],
      ["#382d2a", "#efdcb9", "#d48164"],
      ["#273449", "#e6d9bd", "#9db6c6"],
      ["#453623", "#f0dfba", "#e4b45f"],
      ["#333126", "#e8ddc5", "#b7b493"],
    ];
    const seedText = `${capsule.id}:${capsule.sender}:${capsule.unlockAt}`;
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const palette = palettes[Math.abs(hash) % palettes.length];
    const tilt = (Math.abs(hash >> 4) % 17) - 8;
    const id = String(capsule.id).padStart(3, "0");
    const stars = Array.from({ length: 5 }, (_, i) => {
      const x = 42 + ((Math.abs(hash >> (i + 3)) * 37) % 315);
      const y = 34 + ((Math.abs(hash >> (i + 7)) * 19) % 185);
      return `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.5 : 2.2}" fill="${palette[2]}" opacity=".65"/>`;
    }).join("");
    return `<svg viewBox="0 0 400 260" role="img" aria-label="Postmark for capsule ${esc(id)}" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="260" fill="${palette[0]}"/>
      <rect x="14" y="14" width="372" height="232" rx="2" fill="none" stroke="${palette[1]}" stroke-opacity=".3"/>
      ${stars}
      <g transform="rotate(${tilt} 200 130)">
        <circle cx="200" cy="130" r="71" fill="none" stroke="${palette[2]}" stroke-width="1.5" stroke-dasharray="3 4"/>
        <circle cx="200" cy="130" r="58" fill="none" stroke="${palette[2]}" stroke-width="1"/>
        <path d="M160 141h80M160 126h80M160 111h48" stroke="${palette[1]}" stroke-width="2" stroke-linecap="round"/>
        <path d="M156 153c23-9 64-9 89 0" fill="none" stroke="${palette[1]}" stroke-width="1.4"/>
      </g>
      <text x="28" y="42" fill="${palette[1]}" font-family="Georgia,serif" font-size="15" letter-spacing="4">SOMEDAY</text>
      <text x="372" y="232" text-anchor="end" fill="${palette[1]}" font-family="monospace" font-size="14">NO. ${esc(id)}</text>
    </svg>`;
  }

  // ---- Views ----------------------------------------------------------------

  function renderRoute() {
    state.route++;
    const route = state.route;
    const hash = location.hash || "#/";
    window.scrollTo(0, 0);
    if (hash === "#/" || hash === "#") renderHome(route);
    else if (hash === "#/write") renderCompose(route);
    else if (hash === "#/how") renderHow();
    else if (hash === "#/my") renderMy(route);
    else if (hash.startsWith("#/c/")) renderDetail(route, hash.slice(4));
    else renderNotFound();
  }

  async function renderHome(route) {
    app.innerHTML = `
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">A small corner of the permanent web</p>
          <h1>Some things are<br>worth <em>waiting for.</em></h1>
          <p>Write a letter today. Choose the day it can be opened. Add a little GNOT if you like. Someday keeps both until then — no company, inbox, or server in between.</p>
          <div class="hero-actions">
            <a class="primary-button" href="#/write">Write a letter <span aria-hidden="true">→</span></a>
            <a class="secondary-button" href="#/how">How it works</a>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="envelope-card">
            <div class="stamp">S</div>
            <div class="to">To be opened</div>
            <div class="name">on a someday</div>
            <div class="line"></div>
            <div class="line short"></div>
            <div class="postmark"><div><strong>21</strong>DEC<br>2026</div></div>
          </div>
          <div class="floating-note">“Dear future me…”<span>sealed on gno.land</span></div>
        </div>
      </section>
      <section class="stats" aria-label="Someday statistics">
        <div class="stat"><strong id="statCapsules">—</strong><span>capsules sealed</span></div>
        <div class="stat"><strong id="statLocked">—</strong><span>GNOT waiting</span></div>
        <div class="stat"><strong id="statOpened">—</strong><span>opened so far</span></div>
      </section>
      <section>
        <div class="section-head">
          <h2>Recently sealed</h2>
          <a class="text-button" href="#/write">Seal your own →</a>
        </div>
        <div id="recentGrid" class="capsule-grid"><p class="loading">Looking for capsules…</p></div>
      </section>`;

    if (!configured) {
      $("#recentGrid").innerHTML = emptyState("The realm is being prepared", `Once deployed to ${cfg.networkName}, newly sealed capsules will appear here.`);
      return;
    }
    try {
      const [stats, capsules] = await Promise.all([loadStats(), loadRecent(24)]);
      if (route !== state.route) return;
      $("#statCapsules").textContent = stats?.capsules ?? "0";
      $("#statLocked").textContent = formatGnot(stats?.lockedUgnot ?? 0);
      $("#statOpened").textContent = stats?.opened ?? "0";
      $("#recentGrid").innerHTML = capsules.length
        ? capsules.map(capsuleCard).join("")
        : emptyState("No capsules yet", "The first letter is yours to write.");
    } catch (error) {
      if (route !== state.route) return;
      $("#recentGrid").innerHTML = emptyState("Couldn’t reach the realm", error.message, true);
    }
  }

  function emptyState(title, body, retry = false) {
    return `<div class="empty" style="grid-column:1/-1"><strong>${esc(title)}</strong>${esc(body)}${retry ? '<br><button class="text-button" data-action="retry">Try again</button>' : ""}</div>`;
  }

  function capsuleCard(capsule) {
    const status = statusOf(capsule);
    return `<a class="capsule-card" href="#/c/${encodeURIComponent(capsule.id)}">
      <div class="capsule-art">${artSVG(capsule)}</div>
      <div class="capsule-card-body">
        <h3>${esc(capsule.title)}</h3>
        <div class="capsule-meta">
          <span class="status ${status.className}">${esc(status.label)}</span>
          <span>${capsule.gift !== "0" ? `${formatGnot(capsule.gift)} GNOT` : "Letter"}</span>
        </div>
      </div>
    </a>`;
  }

  function renderCompose(route) {
    const defaultDate = new Date(Date.now() + 86400000);
    app.innerHTML = `
      <section class="page-heading">
        <p class="eyebrow">A note across time</p>
        <h1>Write something worth keeping.</h1>
        <p>It takes about a minute. Someday stores the letter on Gno.land and the unlock rule next to it.</p>
      </section>
      <div class="compose-layout">
        <form class="form-card" id="composeForm">
          <fieldset class="form-section">
            <legend>Who is it for?</legend>
            <div class="field">
              <label for="recipient">Recipient address <span>g1…</span></label>
              <div class="input-action">
                <input id="recipient" name="recipient" type="text" placeholder="g1…" autocomplete="off" required>
                <button class="small-button" type="button" id="selfButton">Send to myself</button>
              </div>
            </div>
            <div class="field">
              <label for="unlock">It can be opened on <span>your local time</span></label>
              <input id="unlock" name="unlock" type="datetime-local" value="${toLocalInput(defaultDate)}" required>
              <div class="quick-dates">
                <button type="button" data-minutes="5">5 min · demo</button>
                <button type="button" data-minutes="1440">Tomorrow</button>
                <button type="button" data-minutes="43200">One month</button>
                <button type="button" data-minutes="525600">One year</button>
              </div>
            </div>
          </fieldset>
          <fieldset class="form-section">
            <legend>The letter</legend>
            <div class="field">
              <label for="title">Title <span id="titleCount">0 / 120</span></label>
              <input id="title" type="text" maxlength="120" placeholder="For the morning everything changes" required>
            </div>
            <div class="field">
              <span class="field-label">Visibility</span>
              <div class="segmented" id="visibility">
                <button type="button" data-mode="public" class="active">Public after unlock</button>
                <button type="button" data-mode="private">Private · encrypted</button>
              </div>
              <p class="help" id="visibilityHelp">Anyone can read it after the unlock time. It is not secret on-chain.</p>
            </div>
            <div class="field" id="passphraseField" hidden>
              <label for="passphrase">Passphrase <span>share this separately</span></label>
              <input id="passphrase" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters">
              <p class="help warning">The passphrase never leaves your browser. If it is lost, the letter cannot be recovered.</p>
            </div>
            <div class="field">
              <label for="letter">Your words <span id="letterCount">0 / 1500</span></label>
              <textarea id="letter" maxlength="1500" placeholder="Dear future me,\n\nI hope you still remember…" required></textarea>
            </div>
          </fieldset>
          <fieldset class="form-section">
            <legend>Add a small gift <span style="font:12px var(--sans);color:var(--muted)">optional</span></legend>
            <div class="field">
              <label for="gift">Amount <span>GNOT</span></label>
              <input id="gift" type="text" inputmode="decimal" placeholder="0.0" autocomplete="off">
              <p class="help">Only the recipient can collect it, after the unlock time. You may cancel and reclaim it before then.</p>
            </div>
          </fieldset>
          <div class="error-text" id="composeError" role="alert"></div>
        </form>
        <aside class="side-card">
          <h3>Before you seal it</h3>
          <div class="summary-row"><span>To</span><strong id="summaryTo">Not chosen</strong></div>
          <div class="summary-row"><span>Opens</span><strong id="summaryDate">${esc(formatDate(Math.floor(defaultDate.getTime() / 1000)))}</strong></div>
          <div class="summary-row"><span>Visibility</span><strong id="summaryMode">Public</strong></div>
          <div class="summary-row"><span>Gift</span><strong id="summaryGift">None</strong></div>
          <button class="primary-button" id="sealButton" type="submit" form="composeForm">Seal this capsule</button>
          <p class="postage">Network fee applies · ${esc(cfg.networkName)}</p>
          <div id="composeSuccess"></div>
        </aside>
      </div>`;

    const form = $("#composeForm");
    const title = $("#title");
    const letter = $("#letter");
    const gift = $("#gift");
    const unlock = $("#unlock");
    const recipient = $("#recipient");
    const passphrase = $("#passphrase");
    let mode = "public";

    const updateSummary = () => {
      $("#titleCount").textContent = `${title.value.length} / 120`;
      $("#letterCount").textContent = `${letter.value.length} / 1500`;
      $("#summaryTo").textContent = recipient.value ? shortAddress(recipient.value.trim()) : "Not chosen";
      const timestamp = Math.floor(new Date(unlock.value).getTime() / 1000);
      $("#summaryDate").textContent = Number.isFinite(timestamp) ? formatDate(timestamp) : "Choose a date";
      $("#summaryGift").textContent = gift.value.trim() ? `${gift.value.trim()} GNOT` : "None";
    };
    form.addEventListener("input", updateSummary);
    $("#selfButton").addEventListener("click", async () => {
      const account = state.account || await connectWallet();
      if (account) { recipient.value = account; updateSummary(); }
    });
    $$("[data-minutes]", form).forEach(button => button.addEventListener("click", () => {
      const date = new Date(Date.now() + Number(button.dataset.minutes) * 60000);
      unlock.value = toLocalInput(date);
      updateSummary();
    }));
    $$("#visibility button").forEach(button => button.addEventListener("click", () => {
      mode = button.dataset.mode;
      $$("#visibility button").forEach(b => b.classList.toggle("active", b === button));
      $("#passphraseField").hidden = mode !== "private";
      $("#summaryMode").textContent = mode === "private" ? "Encrypted" : "Public";
      $("#visibilityHelp").textContent = mode === "private"
        ? "Your browser encrypts the words before they are sent to the chain. Metadata is still public."
        : "Anyone can read it after the unlock time. It is not secret on-chain.";
    }));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const errorBox = $("#composeError");
      const sealButton = $("#sealButton");
      errorBox.textContent = "";
      $("#composeSuccess").innerHTML = "";
      try {
        if (!state.account) await connectWallet();
        if (!state.account) throw new Error("Connect an Adena wallet to seal this capsule.");
        const recipientValue = recipient.value.trim();
        if (!/^g1[0-9a-z]{38}$/.test(recipientValue)) throw new Error("Enter a valid g1 recipient address.");
        const unlockAt = Math.floor(new Date(unlock.value).getTime() / 1000);
        const now = Math.floor(Date.now() / 1000);
        if (!Number.isFinite(unlockAt) || unlockAt < now + 300) throw new Error("Choose an unlock time at least 5 minutes from now.");
        if (unlockAt > now + 100 * 365 * 24 * 60 * 60) throw new Error("Choose an unlock time within 100 years.");
        if (!title.value.trim()) throw new Error("Give the letter a title.");
        if (!letter.value.trim()) throw new Error("Write something before sealing it.");
        const giftAmount = parseGnot(gift.value);
        if (giftAmount > 1_000_000_000_000n) throw new Error("The gift is larger than this realm allows.");
        let payload = letter.value.trim();
        if (new TextEncoder().encode(payload).length > 4096) throw new Error("The letter is too long for one capsule.");
        if (mode === "private") {
          if (passphrase.value.length < 8) throw new Error("Use a passphrase of at least 8 characters.");
          sealButton.textContent = "Encrypting…";
          payload = await encryptLetter(payload, passphrase.value);
          if (payload.length > 4096) throw new Error("The encrypted letter is too large. Shorten it a little.");
        }
        sealButton.disabled = true;
        sealButton.textContent = "Approve in Adena…";
        const result = await callRealm("Seal", [
          recipientValue,
          String(unlockAt),
          title.value.trim(),
          payload,
          mode === "private" ? "true" : "false",
        ], giftAmount);
        const hash = result?.data?.hash || result?.data?.txhash || "";
        $("#composeSuccess").innerHTML = `<div class="success-box">
          <h3>Sealed.</h3>
          <p>Your capsule is on its way. It will be ready on ${esc(formatDate(unlockAt))}.</p>
          ${hash ? `<code>${esc(hash)}</code>` : ""}
          <a class="text-button" href="#/my">View your capsules →</a>
        </div>`;
        form.reset();
        updateSummary();
      } catch (error) {
        errorBox.textContent = error.message || "Something went wrong.";
        errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
      } finally {
        sealButton.disabled = false;
        sealButton.textContent = "Seal this capsule";
      }
    });
    updateSummary();
  }

  function toLocalInput(date) {
    // datetime-local has minute precision. Round up so a "5 min" shortcut
    // never lands a few seconds inside the realm's five-minute minimum.
    const rounded = new Date(date);
    if (rounded.getSeconds() > 0 || rounded.getMilliseconds() > 0) {
      rounded.setMinutes(rounded.getMinutes() + 1);
    }
    rounded.setSeconds(0, 0);
    const local = new Date(rounded.getTime() - rounded.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  async function renderMy(route) {
    app.innerHTML = `
      <section class="page-heading">
        <p class="eyebrow">Your correspondence</p>
        <h1>My capsules</h1>
        <p>Letters waiting for you, and the ones you sent into the future.</p>
      </section>
      <div class="segmented" style="max-width:320px;margin-bottom:28px">
        <button type="button" data-tab="inbox" class="active">Received</button>
        <button type="button" data-tab="sent">Sent</button>
      </div>
      <div id="mailbox" class="capsule-grid"><p class="loading">Loading…</p></div>`;

    if (!state.account) {
      $("#mailbox").innerHTML = `<div class="empty" style="grid-column:1/-1"><strong>Connect to see your capsules</strong>Your received and sent letters are tied to your wallet address.<br><button class="primary-button" data-action="connect" style="margin-top:20px">Connect Adena</button></div>`;
      return;
    }
    let kind = "inbox";
    const load = async () => {
      $("#mailbox").innerHTML = '<p class="loading">Reading the realm…</p>';
      try {
        const capsules = await loadMailbox(kind, state.account);
        if (route !== state.route) return;
        $("#mailbox").innerHTML = capsules.length
          ? capsules.map(capsuleCard).join("")
          : emptyState(kind === "inbox" ? "Nothing waiting for you" : "No letters sent yet", kind === "inbox" ? "When someone sends you a capsule, it will appear here." : "Your future self is only one letter away.");
      } catch (error) {
        if (route === state.route) $("#mailbox").innerHTML = emptyState("Couldn’t load capsules", error.message, true);
      }
    };
    $$("[data-tab]").forEach(button => button.addEventListener("click", () => {
      kind = button.dataset.tab;
      $$("[data-tab]").forEach(b => b.classList.toggle("active", b === button));
      load();
    }));
    load();
  }

  async function renderDetail(route, rawID) {
    const id = Number(rawID);
    if (!Number.isSafeInteger(id) || id < 1) return renderNotFound();
    app.innerHTML = '<p class="loading" style="margin-top:60px">Opening the envelope…</p>';
    if (!configured) {
      app.innerHTML = emptyState("Realm not configured", "Deploy the realm and update web/config.js to view capsules.");
      return;
    }
    let capsule;
    try {
      capsule = await loadCapsule(id);
    } catch (error) {
      if (route === state.route) app.innerHTML = emptyState("Couldn’t load this capsule", error.message, true);
      return;
    }
    if (route !== state.route) return;
    if (!capsule) {
      app.innerHTML = emptyState("No such capsule", "This capsule does not exist on the realm.");
      return;
    }

    const status = statusOf(capsule);
    const now = Date.now() / 1000;
    const unlocked = now >= capsule.unlockAt;
    const isRecipient = state.account && state.account === capsule.recipient;
    const isSender = state.account && state.account === capsule.sender;
    const canOpen = isRecipient && capsule.status === "sealed" && unlocked;
    const canCancel = isSender && capsule.status === "sealed" && !unlocked;
    let content;
    if (capsule.status === "canceled") {
      content = `<div class="sealed-box"><h3>This capsule was canceled</h3><p>The sender reclaimed the gift before the unlock time.</p></div>`;
    } else if (capsule.encrypted) {
      content = unlocked
        ? `<div class="sealed-box"><div class="lock">✦</div><h3>The seal is ready to break</h3><p>Enter the passphrase shared by the sender. Decryption happens in your browser.</p><div class="decrypt-form"><input id="decryptPassphrase" type="password" placeholder="Passphrase" autocomplete="off"><button class="primary-button" id="decryptButton">Read letter</button></div><p class="error-text" id="decryptError"></p><div id="decryptedLetter"></div></div>`
        : `<div class="sealed-box"><div class="lock">✦</div><h3>An encrypted letter is waiting</h3><p>This letter is locked until ${esc(formatDate(capsule.unlockAt))}. The words were encrypted before they reached the chain.</p><div class="countdown" data-countdown="${capsule.unlockAt}">${esc(timeUntil(capsule.unlockAt))}</div></div>`;
    } else if (!unlocked) {
      content = `<div class="sealed-box"><div class="lock">✦</div><h3>This letter is still sealed</h3><p>Come back on ${esc(formatDate(capsule.unlockAt))}. Until then, the words stay out of sight.</p><div class="countdown" data-countdown="${capsule.unlockAt}">${esc(timeUntil(capsule.unlockAt))}</div></div>`;
    } else {
      content = `<div class="letter-paper">${esc(capsule.payload)}</div>`;
    }

    app.innerHTML = `
      <div class="detail-layout">
        <div>
          <div class="detail-art">${artSVG(capsule)}</div>
          <a class="back-link" href="#/my">← My capsules</a>
        </div>
        <article class="detail-card">
          <span class="status ${status.className}">${esc(status.label)}</span>
          <h1 class="detail-title">${esc(capsule.title)}</h1>
          <div class="detail-meta">
            <div><span>From</span><strong>${esc(shortAddress(capsule.sender))}</strong></div>
            <div><span>To</span><strong>${esc(shortAddress(capsule.recipient))}</strong></div>
            <div><span>Sealed</span><strong>${esc(formatDate(capsule.createdAt))}</strong></div>
            <div><span>Opens</span><strong>${esc(formatDate(capsule.unlockAt))}</strong></div>
            <div><span>Attached gift</span><strong>${capsule.gift !== "0" ? `${esc(formatGnot(capsule.gift))} GNOT` : "No gift"}</strong></div>
            <div><span>Capsule</span><strong>#${esc(capsule.id)}</strong></div>
          </div>
          ${content}
          <div class="detail-actions">
            ${canOpen ? `<button class="primary-button" id="openButton">${capsule.gift !== "0" ? `Open & collect ${esc(formatGnot(capsule.gift))} GNOT` : "Open capsule"}</button>` : ""}
            ${canCancel ? '<button class="secondary-button" id="cancelButton">Cancel & reclaim gift</button>' : ""}
            <button class="secondary-button" id="shareButton">Copy link</button>
          </div>
          ${capsule.status === "sealed" && unlocked && !isRecipient ? '<p class="help">Only the recipient wallet can open this capsule and collect its gift.</p>' : ""}
          ${canCancel ? '<p class="help">Canceling is only possible before the unlock time. After that, the gift belongs to the recipient.</p>' : ""}
          <div class="error-text" id="detailError" role="alert"></div>
        </article>
      </div>`;

    $("#shareButton").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); toast("Capsule link copied."); }
      catch { toast("Copy the URL from your browser’s address bar."); }
    });
    $("#decryptButton")?.addEventListener("click", async () => {
      const button = $("#decryptButton");
      const errorBox = $("#decryptError");
      errorBox.textContent = "";
      button.disabled = true;
      button.textContent = "Decrypting…";
      try {
        const plain = await decryptLetter(capsule.payload, $("#decryptPassphrase").value);
        $("#decryptedLetter").innerHTML = `<div class="letter-paper" style="margin-top:22px;text-align:left">${esc(plain)}</div>`;
        $("#decryptPassphrase").value = "";
      } catch (error) {
        errorBox.textContent = error.message;
      } finally {
        button.disabled = false;
        button.textContent = "Read letter";
      }
    });
    $("#openButton")?.addEventListener("click", async () => {
      const button = $("#openButton");
      button.disabled = true;
      button.textContent = "Approve in Adena…";
      try {
        await callRealm("Open", [String(capsule.id)]);
        toast("Capsule opened. Waiting for the next block…");
        setTimeout(() => renderRoute(), 3500);
      } catch (error) {
        $("#detailError").textContent = error.message;
        button.disabled = false;
        button.textContent = "Try again";
      }
    });
    $("#cancelButton")?.addEventListener("click", async () => {
      if (!confirm("Cancel this capsule and reclaim its gift? The letter cannot be reopened.")) return;
      const button = $("#cancelButton");
      button.disabled = true;
      button.textContent = "Approve in Adena…";
      try {
        await callRealm("Cancel", [String(capsule.id)]);
        toast("Capsule canceled. Waiting for the next block…");
        setTimeout(() => renderRoute(), 3500);
      } catch (error) {
        $("#detailError").textContent = error.message;
        button.disabled = false;
        button.textContent = "Cancel & reclaim gift";
      }
    });
  }

  function renderHow() {
    app.innerHTML = `
      <section class="page-heading">
        <p class="eyebrow">No magic, just a few good rules</p>
        <h1>A letter, a date,<br>and a little patience.</h1>
        <p>Someday is a small realm on Gno.land. It does not have an admin key, a subscription, or a database to disappear.</p>
      </section>
      <div class="how-grid">
        <div class="how-card"><span class="number">01</span><h3>Write &amp; seal</h3><p>Choose a recipient and an unlock time. Add a GNOT gift if you want. Public letters are readable by anyone after that time; private letters are encrypted in your browser first.</p></div>
        <div class="how-card"><span class="number">02</span><h3>Let time do its thing</h3><p>The capsule sits on-chain. Before the unlock date, you can cancel it and reclaim the gift. After that, the gift belongs to the recipient.</p></div>
        <div class="how-card"><span class="number">03</span><h3>Open it</h3><p>At the unlock time, the recipient opens the capsule with their wallet. The realm releases the attached GNOT. No one else can collect it.</p></div>
      </div>
      <section class="rules">
        <h2>The honest fine print</h2>
        <ul>
          <li><strong>Public letters are public on-chain from day one.</strong> The app waits to display them, but anyone inspecting chain state can read them early. Public means a shared reveal, not secrecy.</li>
          <li><strong>Private letters use AES-256-GCM.</strong> Your browser derives a key from the passphrase with PBKDF2 and stores only ciphertext. Use a strong passphrase and share it through a different channel.</li>
          <li><strong>Metadata is not encrypted.</strong> Sender, recipient, title, unlock time, and gift amount are public in both modes.</li>
          <li><strong>Someday cannot recover a passphrase.</strong> There is no backdoor and no support desk with a master key.</li>
          <li><strong>The recipient must use the right wallet.</strong> Only their address can open the capsule and collect the gift. If they never do, the gift stays in the realm.</li>
          <li><strong>${cfg.network === "mainnet" ? "This is mainnet software." : "This is testnet software."}</strong> ${cfg.network === "mainnet" ? "GNOT gifts and network fees have real value." : "Onyx GNOT has no monetary value."} The realm has no admin, fee, pause switch, or upgrade key.</li>
        </ul>
      </section>`;
  }

  function renderNotFound() {
    app.innerHTML = emptyState("This page drifted away", "The link may be old, or the capsule may not exist.");
  }

  // ---- Events & boot --------------------------------------------------------

  document.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "retry") renderRoute();
    if (action === "connect") connectWallet();
  });
  connectButton.addEventListener("click", connectWallet);
  window.addEventListener("hashchange", renderRoute);

  let unlockRefreshPending = false;
  setInterval(() => {
    let reachedUnlock = false;
    $$("[data-countdown]").forEach(el => {
      const unlockAt = Number(el.dataset.countdown);
      el.textContent = timeUntil(unlockAt);
      if (unlockAt <= Date.now() / 1000) reachedUnlock = true;
    });
    if (reachedUnlock && !unlockRefreshPending) {
      unlockRefreshPending = true;
      renderRoute();
      setTimeout(() => { unlockRefreshPending = false; }, 2000);
    }
  }, 1000);

$("#realmLink").href = configured ? `${cfg.gnowebUrl}/r/${cfg.realmPath.replace("gno.land/r/", "")}` : "#/how";
$("#networkName").textContent = cfg.networkName;
$("#faucetLink").hidden = cfg.network !== "onyx";
const otherNetwork = cfg.network === "mainnet" ? "onyx" : "mainnet";
const switchURL = new URL(window.location.href);
if (otherNetwork === "onyx") switchURL.searchParams.set("network", "onyx");
else switchURL.searchParams.delete("network");
switchURL.hash = "#/";
$("#networkSwitch").href = switchURL.toString();
$("#networkSwitch").textContent = otherNetwork === "onyx" ? "Onyx demo" : "Mainnet app";
networkDot.classList.toggle("live", configured);
networkDot.title = configured ? `${cfg.networkName} · ${cfg.chainId}` : "Realm not configured";
renderRoute();
restoreWallet();
})();