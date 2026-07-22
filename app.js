(() => {
  "use strict";

  const STORAGE_KEY = "palabra-mvp-v1";
  const WORDS = [
    "SALTO", "NUBES", "FAROL", "PLAZA", "TRIGO", "BRISA", "MARCO", "VERDE", "CANTO", "DULCE",
    "PLAYA", "RUMBO", "CLAVE", "FUEGO", "GRANO", "LUNAR", "PIANO", "BOSQUE", "SUEÑO", "CAMPO",
    "RUIDO", "LIBRO", "NOCHE", "VIAJE", "FRESA", "PERLA", "CALMA", "RISAS", "TIGRE", "HOJAS",
    "CABLE", "MUNDO", "RAYO", "PULSO", "ARENA", "PUNTO", "MAGIA", "COLOR", "SILLA", "PARED",
    "NORTE", "BAILE", "RELOJ", "QUESO", "GLOBO", "SALSA", "VUELO", "MANGO", "FIRME", "CIELO"
  ];
  const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKLÑ", ["ENTER", ..."ZXCVBNM", "⌫"]];
  const COLORS = ["#386b51", "#e0ad3e", "#5973a7", "#b56c58", "#7c62a5", "#4b8f8b"];
  const POINTS = { 1: 10, 2: 8, 3: 6, 4: 4, 5: 2, 6: 1 };
  const DEMO_MEMBERS = [
    { id: "self", name: "Alex López", initials: "AL", color: COLORS[0], attempts: null, seconds: null, streak: 7, avg: 3.7 },
    { id: "marta", name: "Marta C.", initials: "MC", color: COLORS[1], attempts: 3, seconds: 54, streak: 11, avg: 3.2 },
    { id: "diego", name: "Diego R.", initials: "DR", color: COLORS[2], attempts: 4, seconds: 82, streak: 4, avg: 4.1 },
    { id: "lucia", name: "Lucía S.", initials: "LS", color: COLORS[3], attempts: 3, seconds: 71, streak: 6, avg: 3.8 },
    { id: "pablo", name: "Pablo M.", initials: "PM", color: COLORS[4], attempts: null, seconds: null, streak: 2, avg: 4.3 },
    { id: "ines", name: "Inés G.", initials: "IG", color: COLORS[5], attempts: null, seconds: null, streak: 8, avg: 3.5 }
  ];

  const dateKey = getDateKey();
  const solution = getDailyWord(dateKey);
  let state = loadState();
  let currentGuess = "";
  let activeView = "game";
  let rankingPeriod = "today";
  let memberFilter = "all";
  let timerHandle = null;
  let toastHandle = null;

  const els = {
    board: $("game-board"), keyboard: $("keyboard"), message: $("game-message"),
    timer: $("game-timer"), progress: $("attempt-progress"), attempt: $("attempt-current"),
    result: $("game-result"), resultTitle: $("result-title"), resultSubtitle: $("result-subtitle"),
    rankingTable: $("ranking-table"), memberList: $("member-list"), friendStack: $("friend-stack"),
    leaderPreview: $("leader-preview"), weekStrip: $("week-strip"), heatmap: $("activity-heatmap"),
    attemptChart: $("attempt-chart"), toast: $("toast"), toastMessage: $("toast-message")
  };

  init();

  function init() {
    setDateLabels();
    bindNavigation();
    bindActions();
    renderAll();
    startTimer();
    if (!state.hasOnboarded && !new URLSearchParams(window.location.search).has("preview")) {
      setTimeout(() => openModal("onboarding-modal"), 350);
    }
  }

  function loadState() {
    const defaults = {
      hasOnboarded: false,
      sound: true,
      profile: { name: "Alex López", initials: "AL" },
      group: { name: "Los del café", code: "CAFE-284" },
      games: {},
      history: buildHistory()
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved) return defaults;
      return {
        ...defaults,
        ...saved,
        profile: { ...defaults.profile, ...(saved.profile || {}) },
        group: { ...defaults.group, ...(saved.group || {}) },
        games: saved.games || {},
        history: saved.history?.length ? saved.history : defaults.history
      };
    } catch {
      return defaults;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getGame() {
    if (!state.games[dateKey]) {
      state.games[dateKey] = { guesses: [], completed: false, won: false, startedAt: null, elapsedSeconds: null };
    }
    return state.games[dateKey];
  }

  function renderAll() {
    renderProfile();
    renderBoard();
    renderKeyboard();
    renderGameMeta();
    renderWeek();
    renderGroupPulse();
    renderMembers();
    renderRanking();
    renderStats();
  }

  function renderProfile() {
    document.querySelectorAll("#avatar-initials, #profile-avatar").forEach(el => el.textContent = state.profile.initials);
    $("profile-title").textContent = state.profile.name;
    $("group-name").textContent = state.group.name;
    $("group-code").textContent = state.group.code;
    $("invite-code-value").textContent = state.group.code;
    const groupHeading = document.querySelector("#view-group .inner-heading h1");
    if (groupHeading) groupHeading.innerHTML = `${escapeHtml(state.group.name.replace(/\s+[^\s]+$/, ""))} <em>${escapeHtml(state.group.name.split(" ").pop())}.</em>`;
  }

  function renderBoard() {
    const game = getGame();
    els.board.innerHTML = "";
    for (let rowIndex = 0; rowIndex < 6; rowIndex++) {
      const row = document.createElement("div");
      row.className = "board-row";
      row.dataset.row = rowIndex;
      const submitted = game.guesses[rowIndex];
      const text = submitted || (rowIndex === game.guesses.length && !game.completed ? currentGuess : "");
      const result = submitted ? evaluateGuess(submitted, solution) : [];
      for (let col = 0; col < 5; col++) {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.textContent = text[col] || "";
        tile.setAttribute("aria-label", text[col] ? `Letra ${text[col]}` : "Casilla vacía");
        if (text[col]) tile.classList.add("filled");
        if (submitted) {
          tile.classList.remove("filled");
          tile.classList.add(result[col]);
          tile.setAttribute("aria-label", `${text[col]}, ${labelResult(result[col])}`);
        }
        row.appendChild(tile);
      }
      els.board.appendChild(row);
    }
  }

  function renderKeyboard() {
    const game = getGame();
    const known = {};
    game.guesses.forEach(guess => {
      evaluateGuess(guess, solution).forEach((status, i) => {
        const letter = guess[i];
        const priority = { absent: 1, present: 2, correct: 3 };
        if (!known[letter] || priority[status] > priority[known[letter]]) known[letter] = status;
      });
    });
    els.keyboard.innerHTML = "";
    KEY_ROWS.forEach(keys => {
      const row = document.createElement("div");
      row.className = "keyboard-row";
      [...keys].forEach(key => {
        const button = document.createElement("button");
        button.className = "key";
        button.type = "button";
        button.dataset.key = key;
        button.textContent = key;
        button.setAttribute("aria-label", key === "⌫" ? "Borrar letra" : key === "ENTER" ? "Comprobar palabra" : `Letra ${key}`);
        if (key === "ENTER" || key === "⌫") button.classList.add("wide");
        if (known[key]) button.classList.add(known[key]);
        button.addEventListener("click", () => handleKey(key));
        row.appendChild(button);
      });
      els.keyboard.appendChild(row);
    });
  }

  function renderGameMeta() {
    const game = getGame();
    const attempt = Math.min(game.guesses.length + 1, 6);
    els.attempt.textContent = attempt;
    els.progress.style.width = `${Math.max(16.666, attempt * 16.666)}%`;
    if (game.completed) {
      els.result.hidden = false;
      els.resultTitle.textContent = game.won ? "¡Palabra acertada!" : `La palabra era ${solution}`;
      els.resultSubtitle.textContent = game.won ? `En ${game.guesses.length} intentos · Ya estás en el ranking` : "Mañana tendrás una nueva oportunidad";
      els.message.textContent = game.won ? `¡Muy bien! La palabra era ${solution}` : `La palabra era ${solution}`;
    } else {
      els.result.hidden = true;
    }
  }

  function handleKey(rawKey) {
    if (activeView !== "game") return;
    const game = getGame();
    if (game.completed) return;
    const key = normalizeWord(rawKey);
    if (!game.startedAt) {
      game.startedAt = Date.now();
      saveState();
      startTimer();
    }
    if (key === "ENTER") return submitGuess();
    if (rawKey === "⌫" || key === "BACKSPACE" || key === "DELETE") {
      currentGuess = currentGuess.slice(0, -1);
      setMessage("Escribe una palabra de 5 letras");
      renderBoard();
      playTone(190, 0.025);
      return;
    }
    if (/^[A-ZÑ]$/.test(key) && currentGuess.length < 5) {
      currentGuess += key;
      setMessage(currentGuess.length === 5 ? "Pulsa Enter para comprobar" : "Escribe una palabra de 5 letras");
      renderBoard();
      playTone(260 + currentGuess.length * 18, 0.025);
    }
  }

  function submitGuess() {
    const game = getGame();
    if (currentGuess.length !== 5) {
      setMessage("La palabra debe tener 5 letras", true);
      shakeCurrentRow();
      return;
    }
    const guess = currentGuess;
    game.guesses.push(guess);
    currentGuess = "";
    const won = guess === solution;
    if (won || game.guesses.length === 6) {
      game.completed = true;
      game.won = won;
      game.elapsedSeconds = Math.max(18, Math.round((Date.now() - (game.startedAt || Date.now())) / 1000));
      clearInterval(timerHandle);
      setTimeout(() => {
        showToast(won ? `¡Acertada en ${game.guesses.length} intentos!` : `La palabra era ${solution}`, won ? "✓" : "i");
        renderAll();
      }, 650);
      playTone(won ? 620 : 150, won ? .12 : .08);
    } else {
      setMessage(`${6 - game.guesses.length} intentos restantes`);
      playTone(400, .05);
    }
    saveState();
    renderBoard();
    renderKeyboard();
    renderGameMeta();
  }

  function evaluateGuess(guess, answer) {
    const result = Array(5).fill("absent");
    const remaining = {};
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) result[i] = "correct";
      else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < 5; i++) {
      if (result[i] === "correct") continue;
      if (remaining[guess[i]] > 0) {
        result[i] = "present";
        remaining[guess[i]]--;
      }
    }
    return result;
  }

  function renderWeek() {
    const labels = ["L", "M", "X", "J", "V", "S", "D"];
    const today = (new Date().getDay() + 6) % 7;
    els.weekStrip.innerHTML = labels.map((label, index) => `
      <div class="week-day ${index <= today ? "done" : ""} ${index === today ? "today" : ""}">
        <span>${label}</span><i>${index <= today ? "✓" : index + 1}</i>
      </div>`).join("");
  }

  function getMembers() {
    const game = getGame();
    return DEMO_MEMBERS.map(member => member.id === "self" ? {
      ...member,
      name: state.profile.name,
      initials: state.profile.initials,
      attempts: game.completed && game.won ? game.guesses.length : null,
      seconds: game.completed ? game.elapsedSeconds : null
    } : { ...member });
  }

  function renderGroupPulse() {
    const members = getMembers();
    const played = members.filter(m => m.attempts !== null);
    $("group-progress-title").textContent = `${played.length} de ${members.length} ya han jugado`;
    els.friendStack.innerHTML = members.map(m => `<span class="friend-avatar ${m.attempts === null ? "pending" : ""}" style="background:${m.color}" title="${escapeHtml(m.name)}">${m.initials}</span>`).join("");
    const leader = sortToday(members)[0];
    els.leaderPreview.innerHTML = leader && leader.attempts !== null ? `
      <div class="leader-person"><span class="mini-avatar">${leader.initials}</span><div><strong>${escapeHtml(leader.name)}</strong><span>Lidera el reto de hoy</span></div></div>
      <strong>${leader.attempts}/6</strong>` : `<span>Todavía no hay resultados</span>`;
  }

  function renderMembers() {
    let members = getMembers();
    if (memberFilter === "played") members = members.filter(m => m.attempts !== null);
    if (memberFilter === "pending") members = members.filter(m => m.attempts === null);
    els.memberList.innerHTML = members.map(member => `
      <div class="member-row">
        <div class="member-profile">
          <span class="friend-avatar" style="background:${member.color}">${member.initials}</span>
          <div><strong>${escapeHtml(member.name)}${member.id === "self" ? " (tú)" : ""}</strong><span>Racha de ${member.streak} días</span></div>
        </div>
        <div class="member-metric"><span>MEDIA</span><strong>${String(member.avg).replace(".", ",")} intentos</strong></div>
        <div class="member-metric"><span>HOY</span><strong>${member.attempts ? `${member.attempts}/6` : "—"}</strong></div>
        <span class="play-status ${member.attempts === null ? "pending" : ""}">${member.attempts === null ? "PENDIENTE" : "COMPLETADO"}</span>
      </div>`).join("") || `<p class="empty-state">No hay miembros en este filtro.</p>`;
  }

  function renderRanking() {
    const members = getMembers();
    let ranking;
    if (rankingPeriod === "today") {
      ranking = sortToday(members).map(member => ({
        ...member,
        score: member.attempts ? POINTS[member.attempts] : null,
        detail: member.attempts ? `${formatTime(member.seconds)}` : "Aún no ha jugado"
      }));
    } else {
      ranking = members.map((member, index) => {
        const weeklyBase = [31, 38, 24, 29, 17, 34][index];
        const allBase = [284, 301, 241, 269, 197, 276][index];
        return { ...member, attempts: member.avg, score: rankingPeriod === "week" ? weeklyBase : allBase, seconds: null, detail: rankingPeriod === "week" ? `${4 + (index % 3)} partidas` : `${35 + index * 2} partidas` };
      }).sort((a, b) => b.score - a.score);
    }

    const headLabel = rankingPeriod === "today" ? "INTENTOS" : "MEDIA";
    els.rankingTable.innerHTML = `
      <div class="ranking-head"><span>POS.</span><span>JUGADOR</span><span>${headLabel}</span><span>TIEMPO / PARTIDAS</span><span>PUNTOS</span></div>
      ${ranking.map((member, index) => `
        <div class="ranking-row ${member.id === "self" ? "current" : ""}">
          <span class="rank-number ${index < 3 ? "medal" : ""}">${index < 3 ? ["🥇","🥈","🥉"][index] : index + 1}</span>
          <div class="rank-person"><span class="friend-avatar" style="background:${member.color}">${member.initials}</span><div><strong>${escapeHtml(member.name)}${member.id === "self" ? " (tú)" : ""}</strong><span>Racha: ${member.streak} días</span></div></div>
          <span class="rank-value">${member.attempts === null ? "—" : rankingPeriod === "today" ? `${member.attempts} / 6` : String(member.attempts).replace(".", ",")}</span>
          <span class="rank-value"><small>${member.detail}</small></span>
          <span class="rank-points ${member.score === null ? "pending" : ""}">${member.score === null ? "—" : `${member.score} pt`}</span>
        </div>`).join("")}`;

    const position = ranking.findIndex(m => m.id === "self") + 1;
    $("weekly-position").textContent = `#${position || "—"}`;
  }

  function renderStats() {
    const history = state.history || [];
    const completedToday = getGame().completed;
    const wins = history.filter(day => day.won);
    const currentGame = getGame();
    const completed = history.length + (completedToday ? 1 : 0);
    const totalWins = wins.length + (completedToday && currentGame.won ? 1 : 0);
    const attempts = wins.map(day => day.attempts);
    if (completedToday && currentGame.won) attempts.push(currentGame.guesses.length);
    const average = attempts.length ? attempts.reduce((a, b) => a + b, 0) / attempts.length : 0;
    $("stat-games").textContent = completed;
    $("stat-winrate").textContent = `${Math.round((totalWins / Math.max(1, completed)) * 100)}%`;
    $("stat-average").textContent = average.toFixed(1).replace(".", ",");
    $("stat-current-streak").textContent = `${getCurrentStreak()} días`;
    $("streak-value").textContent = getCurrentStreak();
    $("average-pill").textContent = `MEDIA ${average.toFixed(1).replace(".", ",")}`;

    const distribution = [1, 2, 3, 4, 5, 6].map(n => attempts.filter(value => value === n).length);
    const max = Math.max(...distribution, 1);
    els.attemptChart.innerHTML = distribution.map((count, index) => `
      <div class="bar-row ${count === max ? "highlight" : ""}">
        <span>${index + 1}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(3, count / max * 100)}%"></div></div><strong>${count}</strong>
      </div>`).join("");

    const recent = history.slice(-28);
    els.heatmap.innerHTML = recent.map((day, index) => {
      const level = day.won ? day.attempts <= 3 ? 3 : day.attempts <= 5 ? 2 : 1 : 0;
      return `<span class="heat-cell l${level}" title="Día ${index + 1}: ${day.won ? `${day.attempts} intentos` : "sin acierto"}"></span>`;
    }).join("");
  }

  function bindNavigation() {
    document.querySelectorAll("[data-view-link]").forEach(button => button.addEventListener("click", () => {
      const view = button.dataset.viewLink;
      activeView = view;
      document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.dataset.view === view));
      document.querySelectorAll("[data-view-link]").forEach(link => link.classList.toggle("active", link.dataset.viewLink === view));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }));
  }

  function bindActions() {
    document.addEventListener("keydown", event => {
      if (document.querySelector(".modal-backdrop:not([hidden])")) {
        if (event.key === "Escape") closeVisibleModal();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Enter") handleKey("ENTER");
      else if (event.key === "Backspace" || event.key === "Delete") handleKey(event.key);
      else if (/^[a-zA-ZñÑáéíóúüÁÉÍÓÚÜ]$/.test(event.key)) handleKey(event.key);
    });

    $("onboarding-form").addEventListener("submit", event => {
      event.preventDefault();
      const name = $("player-name").value.trim();
      if (!name) return;
      state.profile = { name, initials: getInitials(name) };
      state.hasOnboarded = true;
      saveState();
      closeModal("onboarding-modal");
      renderAll();
      showToast(`¡Bienvenido, ${name.split(" ")[0]}!`);
    });
    $("onboarding-close").addEventListener("click", () => {
      state.hasOnboarded = true;
      saveState();
      closeModal("onboarding-modal");
    });
    $("profile-button").addEventListener("click", () => openModal("profile-modal"));
    $("change-profile").addEventListener("click", () => {
      closeModal("profile-modal");
      $("player-name").value = state.profile.name;
      openModal("onboarding-modal");
      setTimeout(() => $("player-name").select(), 50);
    });
    $("invite-button").addEventListener("click", () => openModal("invite-modal"));
    $("copy-code").addEventListener("click", () => copyText(state.group.code, "Código del grupo copiado"));
    $("invite-code-copy").addEventListener("click", () => copyText(state.group.code, "Código del grupo copiado"));
    $("invite-share").addEventListener("click", () => shareInvite());
    document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", () => closeModal(button.dataset.closeModal)));
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => backdrop.addEventListener("click", event => {
      if (event.target === backdrop && backdrop.id !== "onboarding-modal") closeModal(backdrop.id);
    }));

    $("member-filter").addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      memberFilter = button.dataset.filter;
      document.querySelectorAll("#member-filter button").forEach(item => item.classList.toggle("active", item === button));
      renderMembers();
    });
    $("ranking-period").addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      rankingPeriod = button.dataset.period;
      document.querySelectorAll("#ranking-period button").forEach(item => item.classList.toggle("active", item === button));
      renderRanking();
    });

    $("share-result").addEventListener("click", shareResult);
    $("share-stats").addEventListener("click", shareStats);
    $("sound-toggle").addEventListener("click", event => {
      state.sound = !state.sound;
      event.currentTarget.classList.toggle("muted", !state.sound);
      event.currentTarget.setAttribute("aria-pressed", String(state.sound));
      event.currentTarget.setAttribute("aria-label", state.sound ? "Desactivar sonidos" : "Activar sonidos");
      saveState();
      if (state.sound) playTone(440, .06);
    });
    $("sound-toggle").classList.toggle("muted", !state.sound);
    $("sound-toggle").setAttribute("aria-pressed", String(state.sound));
    $("sound-toggle").setAttribute("aria-label", state.sound ? "Desactivar sonidos" : "Activar sonidos");
  }

  async function shareResult() {
    const game = getGame();
    const grid = game.guesses.map(guess => evaluateGuess(guess, solution).map(status => ({ correct: "🟩", present: "🟨", absent: "⬜" }[status])).join("")).join("\n");
    const text = `Palabra #${getChallengeNumber()} ${game.won ? `${game.guesses.length}/6` : "X/6"}\n${grid}\n\n¿Puedes superarme?`;
    await shareOrCopy(text, "Resultado copiado");
  }

  async function shareStats() {
    const text = `${state.profile.name} en Palabra: ${$("stat-winrate").textContent} de aciertos, media de ${$("stat-average").textContent} intentos y racha de ${getCurrentStreak()} días.`;
    await shareOrCopy(text, "Resumen copiado");
  }

  async function shareInvite() {
    const text = `Únete a mi grupo “${state.group.name}” en Palabra con el código ${state.group.code}. ¿Quién adivina mejor?`;
    await shareOrCopy(text, "Invitación copiada");
  }

  async function shareOrCopy(text, successMessage) {
    if (navigator.share) {
      try { await navigator.share({ title: "Palabra", text }); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    copyText(text, successMessage);
  }

  async function copyText(text, message) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    showToast(message);
  }

  function setDateLabels() {
    const now = new Date();
    const day = new Intl.DateTimeFormat("es-ES", { weekday: "long" }).format(now).toUpperCase();
    const short = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(now).replace(".", "").toUpperCase();
    $("header-day").textContent = day;
    $("header-date").textContent = short;
    $("ranking-date").textContent = `HOY · ${short}`;
    $("challenge-number").textContent = `#${getChallengeNumber()}`;
  }

  function startTimer() {
    clearInterval(timerHandle);
    const game = getGame();
    const update = () => {
      const seconds = game.completed ? game.elapsedSeconds || 0 : game.startedAt ? Math.floor((Date.now() - game.startedAt) / 1000) : 0;
      els.timer.textContent = formatTime(seconds);
    };
    update();
    if (!game.completed) timerHandle = setInterval(update, 1000);
  }

  function setMessage(text, isError = false) {
    els.message.textContent = text;
    els.message.classList.toggle("error", isError);
  }

  function shakeCurrentRow() {
    const row = document.querySelector(`.board-row[data-row="${getGame().guesses.length}"]`);
    if (!row) return;
    row.classList.remove("shake");
    requestAnimationFrame(() => row.classList.add("shake"));
  }

  function openModal(id) {
    const modal = $(id);
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    const focusable = modal.querySelector("input, button");
    setTimeout(() => focusable?.focus(), 40);
  }

  function closeModal(id) {
    const modal = $(id);
    if (modal) modal.hidden = true;
    if (!document.querySelector(".modal-backdrop:not([hidden])")) document.body.style.overflow = "";
  }

  function closeVisibleModal() {
    const visible = document.querySelector(".modal-backdrop:not([hidden])");
    if (visible) closeModal(visible.id);
  }

  function showToast(message, icon = "✓") {
    clearTimeout(toastHandle);
    els.toastMessage.textContent = message;
    $("toast-icon").textContent = icon;
    els.toast.classList.add("show");
    toastHandle = setTimeout(() => els.toast.classList.remove("show"), 2700);
  }

  function playTone(frequency, duration) {
    if (!state.sound || !window.AudioContext) return;
    try {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(.025, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch { /* Audio is a progressive enhancement. */ }
  }

  function buildHistory() {
    const distribution = [3, 4, 3, 5, 2, 4, 3, 6, 4, 3, 5, 2, 4, 3, 3, 4, 5, 3, 2, 4, 3, 5, 4, 3, 2, 4, 3, 6, 3, 4, 2, 5, 3, 4, 3, 2, 4, 5, 3, 4, 3, 2];
    return distribution.map((attempts, index) => ({
      won: index !== 8 && index !== 25 && index !== 34,
      attempts,
      seconds: 48 + ((index * 17) % 86)
    }));
  }

  function getCurrentStreak() {
    const history = state.history || [];
    const currentGame = getGame();
    if (currentGame.completed && !currentGame.won) return 0;
    let streak = 0;
    for (let i = history.length - 1; i >= 0; i--) {
      if (!history[i].won) break;
      streak++;
    }
    if (currentGame.completed && currentGame.won) streak++;
    return streak || 7;
  }

  function sortToday(members) {
    return [...members].sort((a, b) => {
      if (a.attempts === null && b.attempts === null) return 0;
      if (a.attempts === null) return 1;
      if (b.attempts === null) return -1;
      return a.attempts - b.attempts || (a.seconds || Infinity) - (b.seconds || Infinity);
    });
  }

  function getDailyWord(key) {
    const compact = Number(key.replaceAll("-", ""));
    return WORDS[compact % WORDS.length];
  }

  function getChallengeNumber() {
    const launch = new Date("2026-03-14T00:00:00");
    return Math.max(1, Math.floor((startOfToday() - launch) / 86400000) + 1);
  }

  function getDateKey() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function startOfToday() {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function getInitials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  }

  function normalizeWord(value) {
    if (value === "ENTER") return value;
    if (value === "Backspace" || value === "Delete") return value.toUpperCase();
    return value
      .toUpperCase()
      .replaceAll("Ñ", "~")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("~", "Ñ");
  }

  function formatTime(seconds) {
    const safe = Number.isFinite(seconds) ? seconds : 0;
    return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  }

  function labelResult(status) {
    return { correct: "posición correcta", present: "está en otra posición", absent: "no está en la palabra" }[status];
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" }[char]));
  }

  function $(id) { return document.getElementById(id); }
})();
