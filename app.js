const STORAGE_KEY = "torneo_fc_25_gironi_v2";
const FIREBASE_DB_URL = "https://torneo-fifa-27-default-rtdb.europe-west1.firebasedatabase.app";
const FIREBASE_TOURNAMENT_ENDPOINT = `${FIREBASE_DB_URL}/tournament.json`;

function formatGroupNumber(num) {
  return String(num).padStart(2, "0");
}

function createInitialData() {
  const groups = [];
  let playerNumber = 1;

  for (let g = 1; g <= 25; g++) {
    const players = [];
    for (let p = 1; p <= 4; p++) {
      players.push({
        id: `p-${playerNumber}`,
        name: `[NOME GIOCATORE ${playerNumber}]`,
        points: 0
      });
      playerNumber++;
    }
    groups.push({
      id: `g-${g}`,
      number: g,
      name: `GIRONE ${formatGroupNumber(g)}`,
      players
    });
  }
  return groups;
}

function isValidTournamentData(data) {
  return Array.isArray(data) && data.length === 25;
}

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (isValidTournamentData(parsed)) {
        return parsed;
      }
    } catch (e) {
      return createInitialData();
    }
  }
  return createInitialData();
}

function saveLocalData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tournamentData));
}

async function fetchRemoteData() {
  try {
    const response = await fetch(FIREBASE_TOURNAMENT_ENDPOINT, { cache: "no-store" });
    if (!response.ok) return null;
    const remoteData = await response.json();
    if (isValidTournamentData(remoteData)) {
      return remoteData;
    }
    return null;
  } catch (e) {
    return null;
  }
}

async function pushRemoteData(data) {
  if (!isAdminModeActive()) {
    throw new Error("Modifica consentita solo agli account admin autorizzati.");
  }

  const user = window.firebase && firebase.auth ? firebase.auth().currentUser : null;
  const idToken = user ? await user.getIdToken() : "";
  const url = idToken
    ? `${FIREBASE_TOURNAMENT_ENDPOINT}?auth=${encodeURIComponent(idToken)}`
    : FIREBASE_TOURNAMENT_ENDPOINT;

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });
  if (!response.ok) {
    throw new Error(`Errore salvataggio Firebase (${response.status})`);
  }
}

async function saveData() {
  if (!isAdminModeActive()) return;
  saveLocalData();
  await pushRemoteData(tournamentData);
}

let tournamentData = loadData();
let editingGroupId = null;

const groupsGrid = document.getElementById("groups-grid");
const searchInput = document.getElementById("search-input");
const groupJumpSelect = document.getElementById("group-jump-select");
const resetFilterBtn = document.getElementById("reset-filter-btn");
const btnAdmin = document.getElementById("btn-admin");
const adminPanel = document.getElementById("admin-panel");

const navButtons = Array.from(document.querySelectorAll(".home-nav-btn"));
const navPanels = Array.from(document.querySelectorAll(".nav-panel"));

function isAdminModeActive() {
  return Boolean(window.__isTorneoAdmin === true || window.__isAdminAuthenticated === true);
}

function openNavSection(targetId, forceOpen = false) {
  const targetPanel = document.getElementById(targetId);
  if (!targetPanel) return;

  const isAlreadyOpen = !targetPanel.classList.contains("hidden");
  const shouldOpen = forceOpen || !isAlreadyOpen;

  navPanels.forEach((panel) => {
    panel.classList.add("hidden");
  });

  navButtons.forEach((btn) => {
    const isTarget = btn.getAttribute("data-target") === targetId;
    const expanded = isTarget && shouldOpen;
    btn.classList.toggle("is-active", expanded);
    btn.setAttribute("aria-expanded", String(expanded));
    const indicator = btn.querySelector(".home-nav-indicator");
    if (indicator) {
      indicator.textContent = expanded ? "▾" : "▸";
    }
  });

  if (shouldOpen) {
    targetPanel.classList.remove("hidden");
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.getAttribute("data-target");
    if (targetId) {
      openNavSection(targetId);
    }
  });
});

function populateJumpSelect() {
  if (!groupJumpSelect) return;
  const optionsHtml = tournamentData
    .map((g) => `<option value="${g.id}">${g.name}</option>`)
    .join("");
  groupJumpSelect.innerHTML = `<option value="all">Tutti i 25 gironi</option>${optionsHtml}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&')
    .replace(/"/g, '"')
    .replace(/</g, '<')
    .replace(/>/g, '>');
}
function startEditingGroup(groupId, focusFirstInput = true) {
  if (!isAdminModeActive()) return;
  editingGroupId = groupId;
  renderGroups(
    searchInput ? searchInput.value : "",
    groupJumpSelect ? groupJumpSelect.value : "all"
  );
  if (focusFirstInput) {
    const firstInput = document.getElementById(`inline-name-${groupId}-0`);
    if (firstInput) {
      firstInput.focus();
    }
  }
}

function renderGroups(filterText = "", selectedGroupId = "all") {
  if (!groupsGrid) return;

  const query = filterText.trim().toLowerCase();
  groupsGrid.innerHTML = "";

  const adminActive = isAdminModeActive();
  if (!adminActive) {
    editingGroupId = null;
  }

  tournamentData.forEach((group, idx) => {
    if (selectedGroupId !== "all" && group.id !== selectedGroupId) return;

    const hasPoints = group.players.some((pl) => Number(pl.points) > 0);
    const ordered = hasPoints
      ? [...group.players].sort((a, b) => b.points - a.points)
      : group.players;

    const matchesGroup = group.name.toLowerCase().includes(query);
    const matchesPlayer = ordered.some((pl) => pl.name.toLowerCase().includes(query));

    if (query && !matchesGroup && !matchesPlayer) return;

    const isOrangeTheme = idx % 2 === 1;
    const isEditingThis = adminActive && editingGroupId === group.id;

    const card = document.createElement("div");
    card.id = group.id;
    card.className = `group-card ${isOrangeTheme ? "theme-orange" : ""} ${isEditingThis ? "is-editing" : ""}`;
    if (adminActive && !isEditingThis) {
      card.style.cursor = "pointer";
    }

    const rowsHtml = ordered
      .map((pl, rowIdx) => {
        const isQualified = hasPoints && rowIdx < 2;
        return `
          <div class="player-row ${isQualified ? "qual" : ""}">
            <span class="player-name-wrap">${rowIdx + 1}. ${escapeHtml(pl.name)}</span>
            <span class="player-pts">${pl.points} pt</span>
          </div>
        `;
      })
      .join("");

    const editorHtml = isEditingThis
      ? `
        <div class="inline-group-editor" style="margin-top: 12px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.2); display: flex; flex-direction: column; gap: 10px;">
          <div style="font-size: 13px; opacity: 0.9;">
            Modifica giocatori di <strong>${escapeHtml(group.name)}</strong> (nome girone fisso)
          </div>
          ${group.players
            .map(
              (pl, pIdx) => `
              <div class="inline-player-edit-row" style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
                <label for="inline-name-${group.id}-${pIdx}" style="width: 100%; font-size: 12px; font-weight: 600;">
                  Giocatore ${pIdx + 1}
                </label>
                <input
                  type="text"
                  id="inline-name-${group.id}-${pIdx}"
                  data-player-name-idx="${pIdx}"
                  value="${escapeHtml(pl.name)}"
                  autocomplete="off"
                  autocorrect="off"
                  autocapitalize="words"
                  enterkeyhint="next"
                  style="flex: 1 1 180px; min-width: 0; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.3); background: rgba(17,24,39,0.85); color: #fff; font-size: 15px;"
                />
                <input
                  type="number"
                  id="inline-pts-${group.id}-${pIdx}"
                  data-player-pts-idx="${pIdx}"
                  inputmode="numeric"
                  min="0"
                  max="99"
                  value="${pl.points}"
                  enterkeyhint="done"
                  aria-label="Punti Giocatore ${pIdx + 1}"
                  style="width: 76px; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.3); background: rgba(17,24,39,0.85); color: #fff; font-size: 15px;"
                />
              </div>
            `
            )
            .join("")}
          <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px;">
            <button
              type="button"
              class="btn-cancel-inline"
              style="padding: 8px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.35); background: transparent; color: #fff; font-weight: 600; cursor: pointer;"
            >
              Annulla
            </button>
            <button
              type="button"
              class="btn-save btn-save-inline"
              style="padding: 8px 16px; border-radius: 8px; border: none; background: #22c55e; color: #052e16; font-weight: 700; cursor: pointer;"
            >
              Salva
            </button>
          </div>
        </div>
      `
      : "";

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
          startEditingGroup(group.id, true);
        });
      } else {
        const saveInlineBtn = card.querySelector(".btn-save-inline");
        const cancelInlineBtn = card.querySelector(".btn-cancel-inline");

        if (saveInlineBtn) {
          saveInlineBtn.addEventListener("click", async (event) => {
            event.stopPropagation();
            if (!isAdminModeActive()) return;

            group.players.forEach((pl, pIdx) => {
              const nameEl = card.querySelector(`[data-player-name-idx="${pIdx}"]`);
              const ptsEl = card.querySelector(`[data-player-pts-idx="${pIdx}"]`);

              if (nameEl) {
                const updatedName = nameEl.value.trim();
                pl.name = updatedName || `[NOME GIOCATORE ${pIdx + 1}]`;
              }
              if (ptsEl) {
                const parsedPts = Number(ptsEl.value);
                pl.points = Number.isNaN(parsedPts) ? 0 : parsedPts;
              }
            });

            try {
              await saveData();
              editingGroupId = null;
              renderGroups(
                searchInput ? searchInput.value : "",
                groupJumpSelect ? groupJumpSelect.value : "all"
              );
              alert(`${group.name} salvato online!`);
            } catch (err) {
              editingGroupId = null;
              renderGroups(
                searchInput ? searchInput.value : "",
                groupJumpSelect ? groupJumpSelect.value : "all"
              );
              alert(`${group.name} salvato in locale, ma errore di rete verso Firebase.`);
            }
          });
        }

        if (cancelInlineBtn) {
          cancelInlineBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            editingGroupId = null;
            renderGroups(
              searchInput ? searchInput.value : "",
              groupJumpSelect ? groupJumpSelect.value : "all"
            );
          });
        }
      }
    }

    groupsGrid.appendChild(card);
  });
}

if (adminPanel) {
  adminPanel.classList.add("hidden");
  adminPanel.style.display = "none";
}

function handleAdminStateUpdate(active) {
  if (!active) {
    editingGroupId = null;
  }
  renderGroups(
    searchInput ? searchInput.value : "",
    groupJumpSelect ? groupJumpSelect.value : "all"
  );
}

if (btnAdmin) {
  btnAdmin.addEventListener("admin-auth-changed", (event) => {
    const active = Boolean(event.detail && event.detail.active);
    if (active) {
      openNavSection("panel-gironi", true);
    }
    handleAdminStateUpdate(active);
  });
}

window.addEventListener("torneo-admin-auth-change", (event) => {
  const active = Boolean(event.detail && event.detail.isAdmin);
  handleAdminStateUpdate(active);
});

if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    renderGroups(e.target.value, groupJumpSelect ? groupJumpSelect.value : "all");
  });
}

if (groupJumpSelect) {
  groupJumpSelect.addEventListener("change", (e) => {
    const val = e.target.value;
    renderGroups(searchInput ? searchInput.value : "", val);
    if (isAdminModeActive() && val && val !== "all") {
      startEditingGroup(val, false);
    }
  });
}

if (resetFilterBtn) {
  resetFilterBtn.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    if (groupJumpSelect) groupJumpSelect.value = "all";
    editingGroupId = null;
    renderGroups("", "all");
  });
}

populateJumpSelect();
renderGroups();

fetchRemoteData().then((remoteData) => {
  if (remoteData && JSON.stringify(remoteData) !== JSON.stringify(tournamentData)) {
    tournamentData = remoteData;
    saveLocalData();
    populateJumpSelect();
    renderGroups(
      searchInput ? searchInput.value : "",
      groupJumpSelect ? groupJumpSelect.value : "all"
    );
  }
});

// --- GESTIONE GENERAZIONE BIGLIETTI VIRTUALI ---
const inlineTicketForm = document.getElementById("inline-ticket-form");
const btnGenerateTicket = document.getElementById("btn-generate-ticket");
const ticketStatusMsg = document.getElementById("ticket-status-msg");
const virtualTicketCard = document.getElementById("virtual-ticket-card");

if (inlineTicketForm) {
  inlineTicketForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nameInput = document.getElementById("ticket-buyer-name");
    const emailInput = document.getElementById("ticket-buyer-email");
    const name = nameInput.value.trim();
    const email = emailInput.value.trim();

    if (!name || !email) return;

    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    const ticketCode = `TCK-${randomDigits}`;

    const ticketPayload = {
      code: ticketCode,
      name: name,
      email: email,
      checkedIn: false,
      checkedInAt: null,
      createdAt: new Date().toISOString()
    };

    btnGenerateTicket.disabled = true;
    ticketStatusMsg.textContent = "Creazione biglietto su Firebase in corso...";

    try {
      const response = await fetch(`${FIREBASE_DB_URL}/tickets/${encodeURIComponent(ticketCode)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ticketPayload)
      });

      if (!response.ok) {
        throw new Error(`Errore HTTP ${response.status}`);
      }

      document.getElementById("vt-name").textContent = name;
      document.getElementById("vt-code").textContent = `Codice: ${ticketCode}`;
      document.getElementById("vt-qr").src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticketCode)}`;

      virtualTicketCard.classList.remove("hidden");
      ticketStatusMsg.textContent = "Biglietto registrato con successo!";
      inlineTicketForm.reset();
    } catch (err) {
      ticketStatusMsg.textContent = `Errore durante il salvataggio: ${err.message}`;
    } finally {
      btnGenerateTicket.disabled = false;
    }
  });
}