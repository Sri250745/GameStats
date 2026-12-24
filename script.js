
const STORAGE_KEY = "gamestats_matches_v1";
const SETTINGS_KEY = "gamestats_settings_v1";

const modeNames = {
    "1v1": "1v1 Duel",
    "2v2": "2v2 Doubles",
    "3v3": "3v3 Standard",
    "4v4": "4v4 Chaos"
};

const $ = selector => document.querySelector(selector);

let matches = loadMatches();

function loadMatches() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return [];

        const data = JSON.parse(saved);
        if (!Array.isArray(data)) return [];

        return data
            .filter(match => {
                return match &&
                    (typeof match.id === "string" || typeof match.id === "number") &&
                    Object.prototype.hasOwnProperty.call(modeNames, match.mode) &&
                    ["win", "loss"].includes(match.result);
            })
            .map(match => ({
                id: String(match.id),
                game: "Rocket League",
                mode: match.mode,
                result: match.result,
                goals: safeNumber(match.goals),
                assists: safeNumber(match.assists),
                saves: safeNumber(match.saves),
                shots: safeNumber(match.shots),
                date: validDate(match.date),
                queueType: match.queueType === "Ranked" || match.queueType === "Casual"
                    ? match.queueType
                    : null,
                overtime: typeof match.overtime === "boolean"
                    ? match.overtime
                    : null
            }));
    } catch (error) {
        console.error("Could not load saved matches:", error);
        return [];
    }
}

function safeNumber(value) {
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 && number <= 99
        ? number
        : 0;
}

function validDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? new Date().toISOString()
        : date.toISOString();
}

function saveMatches() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
        return true;
    } catch (error) {
        console.error("Could not save matches:", error);
        alert("GameStats could not save your matches. Check your browser storage.");
        return false;
    }
}

function formatDate(value) {
    return new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };
        return replacements[character];
    });
}

function getWins(list = matches) {
    return list.filter(match => match.result === "win").length;
}

function getLosses(list = matches) {
    return list.filter(match => match.result === "loss").length;
}

function getWinRate(list = matches) {
    if (list.length === 0) return 0;
    return Math.round((getWins(list) / list.length) * 100);
}

function getStreak() {
    const ordered = [...matches].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (ordered.length === 0) return "0W";

    const latestResult = ordered[0].result;
    let count = 0;

    for (const match of ordered) {
        if (match.result !== latestResult) break;
        count++;
    }

    return count + (latestResult === "win" ? "W" : "L");
}

function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = value;
}

function showPage(pageName) {
    const page = $("#page-" + pageName);
    if (!page) return;

    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    page.classList.add("active");

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.toggle("active", button.dataset.page === pageName);
    });

    const titles = {
        dashboard: "Dashboard",
        history: "Match History",
        statistics: "Statistics",
        settings: "Settings"
    };

    setText("#page-title", titles[pageName]);

    if (pageName === "history") renderHistory();
    if (pageName === "statistics") renderStatistics();

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.go));
});

function recordMatch(event) {
    event.preventDefault();

    const mode = $("#match-mode").value;
    const result = $("#match-result").value;
    const queueType = $("#match-queue").value;
    const overtime = $("#match-overtime").checked;
    const goals = Number($("#match-goals").value);
    const assists = Number($("#match-assists").value);
    const saves = Number($("#match-saves").value);
    const shots = Number($("#match-shots").value);
    const statValues = [goals, assists, saves, shots];

    const validStats = statValues.every(value =>
        Number.isInteger(value) && value >= 0 && value <= 99
    );

    if (
        !Object.prototype.hasOwnProperty.call(modeNames, mode) ||
        !["win", "loss"].includes(result) ||
        !["Ranked", "Casual"].includes(queueType) ||
        !validStats
    ) {
        alert("Check the match details and enter whole numbers from 0 to 99.");
        return;
    }

    const match = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
        game: "Rocket League",
        mode,
        result,
        goals,
        assists,
        saves,
        shots,
        queueType,
        overtime,
        date: new Date().toISOString()
    };

    matches.push(match);

    if (!saveMatches()) {
        matches.pop();
        return;
    }

    $("#match-goals").value = 0;
    $("#match-assists").value = 0;
    $("#match-saves").value = 0;
    $("#match-shots").value = 0;
    $("#match-overtime").checked = false;
    setText("#form-feedback", "Match saved.");

    renderAll();
}

$("#match-form").addEventListener("submit", recordMatch);

function queueLabel(match) {
    return match.queueType || "Not recorded";
}

function overtimeLabel(match) {
    if (match.overtime === true) return "Yes";
    if (match.overtime === false) return "No";
    return "Not recorded";
}

function createMatchRow(match, showDelete = false) {
    const resultClass = match.result === "win" ? "result-win" : "result-loss";
    const resultText = match.result === "win" ? "Victory" : "Defeat";
    const deleteCell = showDelete
        ? `<td><button class="table-action" type="button" data-delete="${escapeHTML(match.id)}">Delete</button></td>`
        : "";

    return `
        <tr>
            <td>${formatDate(match.date)}</td>
            <td>${modeNames[match.mode]}</td>
            <td>${queueLabel(match)}</td>
            <td>${overtimeLabel(match)}</td>
            <td class="${resultClass}">${resultText}</td>
            <td>${match.goals}</td>
            <td>${match.assists}</td>
            <td>${match.saves}</td>
            <td>${match.shots}</td>
            ${deleteCell}
        </tr>
    `;
}

function renderRecentMatches() {
    const body = $("#recent-body");
    const recent = [...matches]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

    if (recent.length === 0) {
        body.innerHTML = '<tr><td class="empty-state" colspan="9">No matches yet. Record your first match above.</td></tr>';
        return;
    }

    body.innerHTML = recent.map(match => createMatchRow(match)).join("");
}

function renderSummary() {
    setText(
        "#summary-line",
        `${getWins()}W · ${getLosses()}L · ${getWinRate()}% · ${getStreak()} streak`
    );
}

function renderHistory() {
    const body = $("#history-body");
    if (!body) return;

    const search = $("#history-search").value.trim().toLowerCase();
    const selectedMode = $("#history-mode").value;
    const selectedQueue = $("#history-queue").value;
    const selectedResult = $("#history-result").value;
    const selectedOvertime = $("#history-overtime").value;

    const filtered = [...matches]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .filter(match => {
            const matchesMode = selectedMode === "all" || match.mode === selectedMode;
            const matchesQueue = selectedQueue === "all" ||
                (selectedQueue === "unknown" ? !match.queueType : match.queueType === selectedQueue);
            const matchesResult = selectedResult === "all" || match.result === selectedResult;
            const matchesOvertime = selectedOvertime === "all" ||
                (selectedOvertime === "unknown" ? match.overtime === null :
                    selectedOvertime === "yes" ? match.overtime === true : match.overtime === false);
            const searchable = `${modeNames[match.mode]} ${match.result} ${formatDate(match.date)} ${queueLabel(match)} ${overtimeLabel(match)}`.toLowerCase();

            return matchesMode && matchesQueue && matchesResult && matchesOvertime && searchable.includes(search);
        });

    setText("#history-count", `${filtered.length} of ${matches.length} matches`);

    if (filtered.length === 0) {
        body.innerHTML = '<tr><td class="empty-state" colspan="10">No matches found.</td></tr>';
        return;
    }

    body.innerHTML = filtered.map(match => createMatchRow(match, true)).join("");
}

["#history-search", "#history-mode", "#history-queue", "#history-result", "#history-overtime"].forEach(selector => {
    const control = $(selector);
    control.addEventListener(selector === "#history-search" ? "input" : "change", renderHistory);
});

$("#history-body").addEventListener("click", event => {
    const button = event.target.closest("[data-delete]");
    if (!button) return;

    const id = button.dataset.delete;
    if (!confirm("Delete this match?")) return;

    const previousMatches = matches;
    matches = matches.filter(match => match.id !== id);

    if (!saveMatches()) {
        matches = previousMatches;
        return;
    }

    renderAll();
});

function average(list, property) {
    if (list.length === 0) return "0.0";
    const total = list.reduce((sum, match) => sum + match[property], 0);
    return (total / list.length).toFixed(1);
}

function renderStatistics() {
    setText("#statistics-summary", `${matches.length} matches · ${getWins()} wins · ${getLosses()} losses · ${getWinRate()}% win rate`);

    const rows = Object.keys(modeNames).map(mode => {
        const group = matches.filter(match => match.mode === mode);

        if (group.length === 0) {
            return `<tr><td>${modeNames[mode]}</td><td>0</td><td>0</td><td>0</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;
        }

        return `
            <tr>
                <td>${modeNames[mode]}</td>
                <td>${group.length}</td>
                <td>${getWins(group)}</td>
                <td>${getLosses(group)}</td>
                <td>${getWinRate(group)}%</td>
                <td>${average(group, "goals")}</td>
                <td>${average(group, "assists")}</td>
                <td>${average(group, "saves")}</td>
                <td>${average(group, "shots")}</td>
            </tr>
        `;
    });

    $("#statistics-body").innerHTML = rows.join("");
}

function exportMatches() {
    if (matches.length === 0) {
        alert("There are no matches to export yet.");
        return;
    }

    const headers = [
        "Date", "Game", "Mode", "Queue", "Overtime", "Result",
        "Goals", "Assists", "Saves", "Shots"
    ];

    const rows = matches.map(match => [
        formatDate(match.date),
        match.game,
        modeNames[match.mode],
        queueLabel(match),
        overtimeLabel(match),
        match.result,
        match.goals,
        match.assists,
        match.saves,
        match.shots
    ]);

    const csv = [headers, ...rows]
        .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");

    const file = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = "GameStats-Match-History.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("#export-button").addEventListener("click", exportMatches);

$("#clear-data-button").addEventListener("click", () => {
    if (matches.length === 0) {
        alert("There are no matches to delete.");
        return;
    }

    if (!confirm("Delete all saved matches? This cannot be undone.")) return;

    const previousMatches = matches;
    matches = [];

    if (!saveMatches()) {
        matches = previousMatches;
        return;
    }

    renderAll();
});

function renderAll() {
    renderSummary();
    renderRecentMatches();
    renderHistory();
    renderStatistics();
}

function initializeApp() {
    setText("#today-label", new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    }));

    renderAll();
}

initializeApp();
