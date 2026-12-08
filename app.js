const STORAGE_KEY = "torneo_fc_25_gironi_v2";
const FIREBASE_DB_URL = "https://torneo-fifa-27-default-rtdb.europe-west1.firebasedatabase.app";
const FIREBASE_TOURNAMENT_ENDPOINT = `${FIREBASE_DB_URL}/tournament.json`;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isAdminModeActive() {
  return Boolean(window.__isTorneoAdmin === true || window.__isAdminAuthenticated === true);
}

// Notifica elegante stile app (con fallback se non presente in pagina)
let __toastTimer = null;
window.showAppToast = function showAppToast(message) {
  const toastEl = document.getElementById("app-toast");
  if (!toastEl) {
    alert(message);
    return;
  }
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(__toastTimer);
  __toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
};

// Gestione Bottom Sheets condivisa tra le pagine
window.toggleAppSheet = function toggleAppSheet(sheetId, open) {
  const el = document.getElementById(sheetId);
  if (!el) return;
  el.classList.toggle("is-open", open);
  document.body.style.overflow = open ? "hidden" : "";
};

document.querySelectorAll("[data-close-sheet]").forEach((btn) => {
  btn.addEventListener("click", () => window.toggleAppSheet(btn.dataset.closeSheet, false));
});

document.querySelectorAll(".sheet-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) window.toggleAppSheet(backdrop.id, false);
  });
});

document.getElementById("btn-open-credits-sheet")?.addEventListener("click", () => {
  window.toggleAppSheet("credits-sheet", true);
});

// Registrazione Service Worker PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

// --- NAVIGAZIONE PANNELLI A FISARMONICA ---
const navButtons = Array.from(document.querySelectorAll(".home-nav-btn"));
const navPanels = Array.from(document.querySelectorAll(".nav-panel"));

function openNavSection(targetId, forceOpen = false) {
  const targetPanel = document.getElementById(targetId);
  if (!targetPanel) return;

  const isAlreadyOpen = !targetPanel.classList.contains("hidden");
  const shouldOpen = forceOpen || !isAlreadyOpen;

  navPanels.forEach((panel) => panel.classList.add("hidden"));
  navButtons.forEach((btn) => {
    const isTarget = btn.getAttribute("data-target") === targetId;
    const expanded = isTarget && shouldOpen;
    btn.classList.toggle("is-active", expanded);
    btn.setAttribute("aria-expanded", String(expanded));
    const indicator = btn.querySelector(".home-nav-indicator");
    if (indicator) indicator.textContent = expanded ? "▾" : "▸";
  });

  if (shouldOpen) {
    targetPanel.classList.remove("hidden");
    if (targetId === "panel-admin-biglietti" && isAdminModeActive()) loadAdminTickets();
    if (targetId === "panel-dati-sensibili" && isAdminModeActive()) loadDatiSensibili();
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-target");
    if (targetId) openNavSection(targetId);
  });
});

// --- MODIFICA LIVE TESTI PAGINA TORNEO (torneo-fc27.html · SOLO ADMIN) ---
(() => {
  const btnToggleEdit = document.getElementById("btn-toggle-home-edit");
  const btnSaveEdit = document.getElementById("btn-save-home-texts");
  const btnLogoutBar = document.getElementById("btn-admin-logout-bar");
  const editableEls = Array.from(document.querySelectorAll("[data-editable-key]"));

  if (btnLogoutBar) {
    btnLogoutBar.addEventListener("click", async () => {
      if (window.firebase && firebase.auth) {
        await firebase.auth().signOut();
        window.showAppToast("Uscito dalla Modalità Admin.");
      }
    });
  }

  if (editableEls.length) {
    fetch(`${FIREBASE_DB_URL}/home_texts.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || typeof data !== "object") return;
        editableEls.forEach((el) => {
          const key = el.getAttribute("data-editable-key");
          if (data[key]) el.innerHTML = data[key];
        });
      })
      .catch(() => {});
  }

  let isEditingHome = false;
  if (btnToggleEdit && btnSaveEdit) {
    btnToggleEdit.addEventListener("click", () => {
      if (!isAdminModeActive()) return;
      isEditingHome = !isEditingHome;
      btnToggleEdit.textContent = isEditingHome ? "Modifica Testi: ON" : "Modifica Testi: OFF";
      btnSaveEdit.classList.toggle("hidden", !isEditingHome);
      editableEls.forEach((el) => {
        el.setAttribute("contenteditable", isEditingHome ? "true" : "false");
        el.classList.toggle("admin-editable-active", isEditingHome);
      });
    });

    btnSaveEdit.addEventListener("click", async () => {
      if (!isAdminModeActive()) return;
      const token = window.getAdminAuthToken ? await window.getAdminAuthToken() : "";
      if (!token) return;

      const payload = {};
      editableEls.forEach((el) => {
        payload[el.getAttribute("data-editable-key")] = el.innerHTML;
      });

      btnSaveEdit.disabled = true;
      btnSaveEdit.textContent = "Salvo...";
      try {
const res = await fetch(`${FIREBASE_DB_URL}/home_texts.json?auth=${encodeURIComponent(token)}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload)
});
        if (!res.ok) throw new Error("Errore HTTP");
        window.showAppToast("Testi del torneo salvati online!");
      } catch (_) {
        window.showAppToast("Errore durante il salvataggio su Firebase.");
      } finally {
        btnSaveEdit.disabled = false;
        btnSaveEdit.textContent = "Salva Testi";
      }
    });
  }
})();

// --- GESTIONE 25 GIRONI (STRUTTURA-TORNEO.HTML) ---
const groupsGrid = document.getElementById("groups-grid");
if (groupsGrid) {
  function formatGroupNumber(num) {
    return String(num).padStart(2, "0");
  }

  function createInitialData() {
    const groups = [];
    let playerNumber = 1;
    for (let g = 1; g <= 25; g++) {
      const players = [];
      for (let p = 1; p <= 4; p++) {
        players.push({ id: `p-${playerNumber}`, name: `[NOME GIOCATORE ${playerNumber}]`, points: 0 });
        playerNumber++;
      }
      groups.push({ id: `g-${g}`, number: g, name: `GIRONE ${formatGroupNumber(g)}`, players });
    }
    return groups;
  }

  function isValidTournamentData(data) {
    return Array.isArray(data) && data.length === 25;
  }

  let tournamentData = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (isValidTournamentData(parsed)) return parsed;
    } catch (_) {}
    return createInitialData();
  })();

  let editingGroupId = null;
  const searchInput = document.getElementById("search-input");
  const groupJumpSelect = document.getElementById("group-jump-select");
  const resetFilterBtn = document.getElementById("reset-filter-btn");

  async function saveData() {
    if (!isAdminModeActive()) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tournamentData));
    const token = window.getAdminAuthToken ? await window.getAdminAuthToken() : "";
    const url = token ? `${FIREBASE_TOURNAMENT_ENDPOINT}?auth=${encodeURIComponent(token)}` : FIREBASE_TOURNAMENT_ENDPOINT;
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tournamentData)
    });
    if (!res.ok) throw new Error(`Errore Firebase (${res.status})`);
  }

  function populateJumpSelect() {
    if (!groupJumpSelect) return;
    const optionsHtml = tournamentData.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");
    groupJumpSelect.innerHTML = `<option value="all">Tutti i 25 gironi</option>${optionsHtml}`;
  }

  function renderGroups(filterText = "", selectedGroupId = "all") {
    const query = filterText.trim().toLowerCase();
    groupsGrid.innerHTML = "";
    const adminActive = isAdminModeActive();
    if (!adminActive) editingGroupId = null;

    tournamentData.forEach((group, idx) => {
      if (selectedGroupId !== "all" && group.id !== selectedGroupId) return;
      const hasPoints = group.players.some((pl) => Number(pl.points) > 0);
      const ordered = hasPoints ? [...group.players].sort((a, b) => b.points - a.points) : group.players;
      if (query && !group.name.toLowerCase().includes(query) && !ordered.some((pl) => pl.name.toLowerCase().includes(query))) return;

      const isEditingThis = adminActive && editingGroupId === group.id;
      const card = document.createElement("div");
      card.id = group.id;
      card.className = `group-card ${idx % 2 === 1 ? "theme-orange" : ""} ${isEditingThis ? "is-editing" : ""}`;
      if (adminActive && !isEditingThis) card.style.cursor = "pointer";

      const rowsHtml = ordered
        .map((pl, rowIdx) => `
          <div class="player-row ${hasPoints && rowIdx < 2 ? "qual" : ""}">
            <span class="player-name-wrap">${rowIdx + 1}. ${escapeHtml(pl.name)}</span>
            <span class="player-pts">${pl.points} pt</span>
          </div>
        `).join("");

      const editorHtml = isEditingThis ? `
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(56,189,248,0.25);display:flex;flex-direction:column;gap:8px;">
          ${group.players.map((pl, pIdx) => `
            <div style="display:flex;gap:8px;">
              <input type="text" data-player-name-idx="${pIdx}" value="${escapeHtml(pl.name)}" class="modern-input" style="flex:1;" />
              <input type="number" data-player-pts-idx="${pIdx}" min="0" max="99" value="${pl.points}" class="modern-input" style="width:74px;" />
            </div>
          `).join("")}
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
            <button type="button" class="btn-cancel-inline btn-reset">Annulla</button>
            <button type="button" class="btn-save-inline btn-save" style="width:auto;">Salva</button>
          </div>
        </div>
      ` : "";

      card.innerHTML = `
        <div class="group-header">
          <span class="group-title">${escapeHtml(group.name)}</span>
          <span class="group-meta">${isEditingThis ? "Modifica attiva" : adminActive ? "Tocca per modificare" : "Sola lettura"}</span>
        </div>
        ${rowsHtml}
        ${editorHtml}
      `;

      if (adminActive) {
        if (!isEditingThis) {
          card.addEventListener("click", () => {
            editingGroupId = group.id;
            renderGroups(searchInput ? searchInput.value : "", groupJumpSelect ? groupJumpSelect.value : "all");
          });
        } else {
          card.querySelector(".btn-save-inline").addEventListener("click", async (e) => {
            e.stopPropagation();
            group.players.forEach((pl, pIdx) => {
              const n = card.querySelector(`[data-player-name-idx="${pIdx}"]`).value.trim();
              const p = Number(card.querySelector(`[data-player-pts-idx="${pIdx}"]`).value);
              pl.name = n || `[NOME GIOCATORE ${pIdx + 1}]`;
              pl.points = Number.isNaN(p) ? 0 : p;
            });
            try {
              await saveData();
              editingGroupId = null;
              renderGroups(searchInput ? searchInput.value : "", groupJumpSelect ? groupJumpSelect.value : "all");
              window.showAppToast(`${group.name} salvato online!`);
            } catch (_) {
              window.showAppToast("Errore salvataggio Firebase.");
            }
          });
          card.querySelector(".btn-cancel-inline").addEventListener("click", (e) => {
            e.stopPropagation();
            editingGroupId = null;
            renderGroups(searchInput ? searchInput.value : "", groupJumpSelect ? groupJumpSelect.value : "all");
          });
        }
      }
      groupsGrid.appendChild(card);
    });
  }

  window.addEventListener("torneo-admin-auth-change", () => {
    editingGroupId = null;
    renderGroups(searchInput ? searchInput.value : "", groupJumpSelect ? groupJumpSelect.value : "all");
  });

  if (searchInput) searchInput.addEventListener("input", (e) => renderGroups(e.target.value, groupJumpSelect ? groupJumpSelect.value : "all"));
  if (groupJumpSelect) groupJumpSelect.addEventListener("change", (e) => renderGroups(searchInput ? searchInput.value : "", e.target.value));
  if (resetFilterBtn) resetFilterBtn.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    if (groupJumpSelect) groupJumpSelect.value = "all";
    renderGroups("", "all");
  });

  populateJumpSelect();
  renderGroups();

  fetch(FIREBASE_TOURNAMENT_ENDPOINT, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((remoteData) => {
      if (isValidTournamentData(remoteData)) {
        tournamentData = remoteData;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tournamentData));
        populateJumpSelect();
        renderGroups();
      }
    })
    .catch(() => {});
}

// --- GENERAZIONE BIGLIETTO UTENTE & DOWNLOAD PNG ---
const inlineTicketForm = document.getElementById("inline-ticket-form");
if (inlineTicketForm) {
  let currentTicketCode = "";
  let currentTicketName = "";

  inlineTicketForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("ticket-buyer-name").value.trim();
    const email = document.getElementById("ticket-buyer-email").value.trim();
    const statusMsg = document.getElementById("ticket-status-msg");
    const btn = document.getElementById("btn-generate-ticket");
    if (!name || !email) return;

    const ticketCode = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
    const payload = { code: ticketCode, name, email, checkedIn: false, checkedInAt: null, createdAt: new Date().toISOString() };

    btn.disabled = true;
    statusMsg.textContent = "Registrazione biglietto...";
    try {
      const res = await fetch(`${FIREBASE_DB_URL}/tickets/${encodeURIComponent(ticketCode)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      currentTicketCode = ticketCode;
      currentTicketName = name;
      document.getElementById("vt-name").textContent = name;
      document.getElementById("vt-code").textContent = `Codice: ${ticketCode}`;
      document.getElementById("vt-qr").src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticketCode)}`;
      document.getElementById("virtual-ticket-card").classList.remove("hidden");
      statusMsg.textContent = "Biglietto generato! Scaricalo ora.";
      inlineTicketForm.reset();
    } catch (err) {
      statusMsg.textContent = `Errore: ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  });

  const btnDownload = document.getElementById("btn-download-ticket");
  if (btnDownload) {
    btnDownload.addEventListener("click", () => {
      const qrImg = document.getElementById("vt-qr");
      if (!qrImg || !currentTicketCode) return;

      const canvas = document.createElement("canvas");
      canvas.width = 420;
      canvas.height = 520;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#061226";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

      ctx.fillStyle = "#22c55e";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("BIGLIETTO UFFICIALE · TORNEO FC 27", 210, 55);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(currentTicketName, 210, 105);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 20px monospace";
      ctx.fillText(currentTicketCode, 210, 145);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(100, 175, 220, 220);
      try {
        ctx.drawImage(qrImg, 110, 185, 200, 200);
      } catch (_) {}

      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px sans-serif";
      ctx.fillText("Mostra questo QR Code all'ingresso", 210, 445);

      const link = document.createElement("a");
      link.download = `Biglietto_${currentTicketCode}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    });
  }
}

// --- CARTELLA ADMIN 1: GESTIONE BIGLIETTI & QR ---
let adminTicketsCache = [];
let html5QrScanner = null;

async function loadAdminTickets() {
  if (!isAdminModeActive()) return;
  const tbody = document.getElementById("admin-tickets-tbody");
  const stats = document.getElementById("admin-tickets-stats");
  if (!tbody) return;

  try {
    const token = await window.getAdminAuthToken();
    const res = await fetch(`${FIREBASE_DB_URL}/tickets.json?auth=${encodeURIComponent(token)}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    adminTicketsCache = data && typeof data === "object"
      ? Object.values(data).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      : [];
    renderAdminTickets();
  } catch (err) {
    if (stats) stats.textContent = `Errore caricamento: ${err.message}`;
  }
}

function renderAdminTickets() {
  const tbody = document.getElementById("admin-tickets-tbody");
  const stats = document.getElementById("admin-tickets-stats");
  const searchEl = document.getElementById("admin-ticket-search");
  if (!tbody) return;

  const total = adminTicketsCache.length;
  const entrati = adminTicketsCache.filter((t) => t.checkedIn).length;
  if (stats) stats.textContent = `Acquistati: ${total} · Entrati: ${entrati} · Da entrare: ${total - entrati}`;

  const q = (searchEl ? searchEl.value : "").trim().toLowerCase();
  const filtered = adminTicketsCache.filter((t) =>
    String(t.name || "").toLowerCase().includes(q) ||
    String(t.code || "").toLowerCase().includes(q) ||
    String(t.email || "").toLowerCase().includes(q)
  );

  tbody.innerHTML = filtered.map((t) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #1e293b;">
        <strong>${escapeHtml(t.name)}</strong><br/>
        <span style="font-size:12px;color:#94a3b8;">${escapeHtml(t.email || "")} ${escapeHtml(t.note || "")}</span>
      </td>
      <td style="padding:8px;border-bottom:1px solid #1e293b;">${escapeHtml(t.code)}</td>
      <td style="padding:8px;border-bottom:1px solid #1e293b;">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(t.code)}" style="width:44px;height:44px;background:#fff;padding:2px;border-radius:4px;" />
      </td>
      <td style="padding:8px;border-bottom:1px solid #1e293b;font-weight:800;color:${t.checkedIn ? "#22c55e" : "#fb923c"};">
        ${t.checkedIn ? "ENTRATO" : "IN ATTESA"}
      </td>
      <td style="padding:8px;border-bottom:1px solid #1e293b;">
        <button type="button" data-toggle-ticket="${escapeHtml(t.code)}" style="padding:6px 10px;border-radius:6px;border:none;font-weight:700;cursor:pointer;background:${t.checkedIn ? "#f59e0b" : "#22c55e"};color:#052e16;">
          ${t.checkedIn ? "Annulla" : "Segna Entrato"}
        </button>
      </td>
    </tr>
  `).join("");

  tbody.querySelectorAll("[data-toggle-ticket]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.getAttribute("data-toggle-ticket");
      const ticket = adminTicketsCache.find((x) => x.code === code);
      if (!ticket || !isAdminModeActive()) return;
      const nextState = !ticket.checkedIn;
      const token = await window.getAdminAuthToken();
      await fetch(`${FIREBASE_DB_URL}/tickets/${encodeURIComponent(code)}.json?auth=${encodeURIComponent(token)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkedIn: nextState, checkedInAt: nextState ? new Date().toISOString() : null })
      });
      loadAdminTickets();
    });
  });
}

(() => {
  const searchEl = document.getElementById("admin-ticket-search");
  const refreshBtn = document.getElementById("btn-refresh-tickets");
  const addForm = document.getElementById("admin-add-ticket-form");
  const btnStartQr = document.getElementById("btn-start-qr");
  const btnStopQr = document.getElementById("btn-stop-qr");

  if (searchEl) searchEl.addEventListener("input", renderAdminTickets);
  if (refreshBtn) refreshBtn.addEventListener("click", loadAdminTickets);

  if (addForm) {
    addForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isAdminModeActive()) return;
      const name = document.getElementById("admin-buyer-name").value.trim();
      const email = document.getElementById("admin-buyer-email").value.trim();
      const note = document.getElementById("admin-buyer-note").value.trim();
      const code = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
      const token = await window.getAdminAuthToken();

      await fetch(`${FIREBASE_DB_URL}/tickets/${encodeURIComponent(code)}.json?auth=${encodeURIComponent(token)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, email, note, checkedIn: false, createdAt: new Date().toISOString() })
      });
      addForm.reset();
      document.getElementById("admin-form-status").textContent = `Aggiunto: ${code}`;
      loadAdminTickets();
    });
  }

  if (btnStartQr && btnStopQr) {
    btnStartQr.addEventListener("click", async () => {
      if (!isAdminModeActive() || typeof Html5Qrcode === "undefined") return;
      const box = document.getElementById("qr-reader-box");
      const status = document.getElementById("qr-scan-status");
      box.classList.remove("hidden");
      btnStartQr.classList.add("hidden");
      btnStopQr.classList.remove("hidden");

      if (!html5QrScanner) html5QrScanner = new Html5Qrcode("qr-reader");
      await html5QrScanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 200 }, async (decodedText) => {
        const clean = decodedText.trim().toUpperCase();
        const found = adminTicketsCache.find((t) => String(t.code).toUpperCase() === clean);
        if (!found) {
          status.style.color = "#f87171";
          status.textContent = `QR non trovato: ${clean}`;
          return;
        }
        if (found.checkedIn) {
          status.style.color = "#fb923c";
          status.textContent = `${found.name} (${clean}) GIÀ ENTRATO.`;
          return;
        }
        const token = await window.getAdminAuthToken();
        await fetch(`${FIREBASE_DB_URL}/tickets/${encodeURIComponent(found.code)}.json?auth=${encodeURIComponent(token)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ checkedIn: true, checkedInAt: new Date().toISOString() })
        });
        status.style.color = "#22c55e";
        status.textContent = `INGRESSO OK: ${found.name} (${clean})`;
        loadAdminTickets();
      });
    });

    btnStopQr.addEventListener("click", async () => {
      if (html5QrScanner) {
        try { await html5QrScanner.stop(); } catch (_) {}
      }
      document.getElementById("qr-reader-box").classList.add("hidden");
      btnStopQr.classList.add("hidden");
      btnStartQr.classList.remove("hidden");
    });
  }
})();

// --- CARTELLA ADMIN 2: DATI SENSIBILI ISCRITTI (10 COLONNE ALLINEATE) ---
let sensibiliCache = [];
async function loadDatiSensibili() {
  if (!isAdminModeActive()) return;
  const tbody = document.getElementById("sensibili-tbody");
  if (!tbody) return;

  try {
    const token = await window.getAdminAuthToken();
    const res = await fetch(`${FIREBASE_DB_URL}/dati_sensibili.json?auth=${encodeURIComponent(token)}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    sensibiliCache = data ? (Array.isArray(data) ? data.filter(Boolean) : Object.values(data)) : [];
    renderDatiSensibili();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="10">Errore caricamento: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderDatiSensibili() {
  const tbody = document.getElementById("sensibili-tbody");
  const stats = document.getElementById("sensibili-stats");
  const q = (document.getElementById("sensibili-search")?.value || "").trim().toLowerCase();
  if (!tbody) return;

  if (stats) {
    stats.textContent = `Totale iscritti registrati: ${sensibiliCache.length} (Posti: ${Math.min(100, sensibiliCache.length)}/100 · Riserve: ${Math.max(0, sensibiliCache.length - 100)})`;
  }

  const rows = sensibiliCache
    .map((r, i) => ({ ...r, _idx: i + 1 }))
    .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="10">Nessun iscritto trovato nel nodo /dati_sensibili di Firebase.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td>${r._idx}</td>
      <td>${escapeHtml(r.timestamp || "-")}</td>
      <td><strong>${escapeHtml(r.nomeCognome || "-")}</strong></td>
      <td>${escapeHtml(r.dataNascita || "-")}</td>
      <td>${r.maggiorenne18 ? "Sì" : "No"}</td>
      <td>${escapeHtml(r.psnId || "-")}</td>
      <td>${escapeHtml(r.twitchNick || "-")}</td>
      <td>${escapeHtml(r.discordContact || "-")}</td>
      <td>${escapeHtml(r.recapitoEmail || "-")}</td>
      <td>${r.confermaPresenza ?? r.impegnoQuota10 ? "Sì" : "No"}</td>
    </tr>
  `).join("");
}

document.getElementById("sensibili-search")?.addEventListener("input", renderDatiSensibili);
document.getElementById("btn-reload-sensibili")?.addEventListener("click", loadDatiSensibili);