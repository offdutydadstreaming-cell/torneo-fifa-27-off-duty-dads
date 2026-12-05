const STORAGE_KEY = "torneo_fc_25_gironi_v2";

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

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length === 25) {
        return parsed;
      }
    } catch (e) {
      return createInitialData();
    }
  }
  return createInitialData();
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tournamentData));
}

let tournamentData = loadData();

const groupsGrid = document.getElementById("groups-grid");
const searchInput = document.getElementById("search-input");
const groupJumpSelect = document.getElementById("group-jump-select");
const resetFilterBtn = document.getElementById("reset-filter-btn");
const btnAdmin = document.getElementById("btn-admin");
const adminPanel = document.getElementById("admin-panel");
const adminGroupSelect = document.getElementById("admin-group-select");
const adminPlayersInputs = document.getElementById("admin-players-inputs");
const saveGroupBtn = document.getElementById("save-group-btn");

const navButtons = Array.from(document.querySelectorAll(".home-nav-btn"));
const navPanels = Array.from(document.querySelectorAll(".nav-panel"));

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
  const optionsHtml = tournamentData
    .map((g) => `<option value="${g.id}">${g.name}</option>`)
    .join("");
  groupJumpSelect.innerHTML = `<option value="all">Tutti i 25 gironi</option>${optionsHtml}`;
}

function renderGroups(filterText = "", selectedGroupId = "all") {
  const query = filterText.trim().toLowerCase();
  groupsGrid.innerHTML = "";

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
    const card = document.createElement("div");
    card.id = group.id;
    card.className = `group-card ${isOrangeTheme ? "theme-orange" : ""}`;

    const rowsHtml = ordered
      .map((pl, rowIdx) => {
        const isQualified = hasPoints && rowIdx < 2;
        return `
          <div class="player-row ${isQualified ? "qual" : ""}">
            <span class="player-name-wrap">${rowIdx + 1}. ${pl.name}</span>
            <span class="player-pts">${pl.points} pt</span>
          </div>
        `;
      })
      .join("");

    card.innerHTML = `
      <div class="group-header">
        <span class="group-title">${group.name}</span>
        <span class="group-meta">Top 2</span>
      </div>
      ${rowsHtml}
    `;

    groupsGrid.appendChild(card);
  });
}

function populateAdminSelect() {
  adminGroupSelect.innerHTML = tournamentData
    .map((g, index) => `<option value="${index}">${g.name}</option>`)
    .join("");
  renderAdminInputs();
}

function renderAdminInputs() {
  const groupIndex = Number(adminGroupSelect.value || 0);
  const group = tournamentData[groupIndex];

  adminPlayersInputs.innerHTML = group.players
    .map(
      (pl, idx) => `
      <div class="admin-player-box">
        <label for="name-${idx}">Giocatore ${idx + 1} (Nome / Tag)</label>
        <input
          type="text"
          id="name-${idx}"
          value="${pl.name.replace(/"/g, "&quot;")}"
        />
        <label for="pts-${idx}">Punti</label>
        <input
          type="number"
          id="pts-${idx}"
          inputmode="numeric"
          min="0"
          max="99"
          value="${pl.points}"
        />
      </div>
    `
    )
    .join("");
}

saveGroupBtn.addEventListener("click", () => {
  const groupIndex = Number(adminGroupSelect.value || 0);
  const group = tournamentData[groupIndex];

  group.players.forEach((pl, idx) => {
    const newName = document.getElementById(`name-${idx}`).value.trim();
    const val = Number(document.getElementById(`pts-${idx}`).value);
    pl.name = newName || `[NOME GIOCATORE ${idx + 1}]`;
    pl.points = Number.isNaN(val) ? 0 : val;
  });

  saveData();
  renderGroups(searchInput.value, groupJumpSelect.value);
  alert(`${group.name} salvato!`);
});

btnAdmin.addEventListener("click", () => {
  openNavSection("panel-gironi", true);
  adminPanel.classList.toggle("hidden");
  if (!adminPanel.classList.contains("hidden")) {
    populateAdminSelect();
  }
});

adminGroupSelect.addEventListener("change", renderAdminInputs);

searchInput.addEventListener("input", (e) => {
  renderGroups(e.target.value, groupJumpSelect.value);
});

groupJumpSelect.addEventListener("change", (e) => {
  renderGroups(searchInput.value, e.target.value);
});

resetFilterBtn.addEventListener("click", () => {
  searchInput.value = "";
  groupJumpSelect.value = "all";
  renderGroups("", "all");
});

populateJumpSelect();
renderGroups();