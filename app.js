(() => {
  "use strict";

  const STORAGE_KEYS = {
    theme: "att_theme_v1",
    history: "att_history_v1",
    customBank: "att_custom_bank_v1",
  };

  const LETTERS = ["A", "B", "C", "D", "E", "F"];
  const EXAM_SECONDS_PER_QUESTION = 90;

  const state = {
    baseSubjects: [],
    subjects: [],
    session: null,
    timerId: null,
    reviewFilter: "all",
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function slugify(text) {
    return String(text || "fan")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "fan";
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors gracefully.
    }
  }

  // Theme
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const theme = saved === "dark" || saved === "light"
      ? saved
      : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
    const icon = $("theme-icon");
    if (icon) icon.textContent = theme === "dark" ? "☀" : "◐";
  }

  // Data loading & merging
  function mergeBanks(baseSubjects, customSubjects) {
    const map = new Map();
    for (const subj of baseSubjects) {
      map.set(subj.id, {
        ...subj,
        questions: (subj.questions || []).slice(),
      });
    }
    for (const custom of customSubjects || []) {
      const id = custom.id || slugify(custom.name);
      if (map.has(id)) {
        const existing = map.get(id);
        const seen = new Set(existing.questions.map((q) => q.question.trim().toLowerCase()));
        for (const q of custom.questions || []) {
          const key = (q.question || "").trim().toLowerCase();
          if (key && !seen.has(key)) {
            existing.questions.push(q);
            seen.add(key);
          }
        }
      } else {
        map.set(id, {
          id,
          name: custom.name || "Yangi fan",
          description: custom.description || "Foydalanuvchi yuklagan savollar",
          questions: (custom.questions || []).slice(),
        });
      }
    }
    return Array.from(map.values());
  }

  async function loadBank() {
    try {
      const res = await fetch("data/questions.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.baseSubjects = Array.isArray(data.subjects) ? data.subjects : [];
    } catch {
      state.baseSubjects = [];
    }
    const custom = readJsonStorage(STORAGE_KEYS.customBank, []);
    state.subjects = mergeBanks(state.baseSubjects, custom);
    renderHome();
  }

  // Views
  function showView(name) {
    $("view-home").hidden = name !== "home";
    $("view-quiz").hidden = name !== "quiz";
    $("view-result").hidden = name !== "result";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Home rendering
  function renderHome() {
    const totalQuestions = state.subjects.reduce((acc, s) => acc + s.questions.length, 0);
    const history = readJsonStorage(STORAGE_KEYS.history, []);
    const best = history.length ? Math.max(...history.map((h) => h.percent)) : null;

    $("stat-subjects").textContent = String(state.subjects.length);
    $("stat-questions").textContent = String(totalQuestions);
    $("stat-attempts").textContent = String(history.length);
    $("stat-best").textContent = best !== null ? `${best}%` : "—";
    $("history-count").textContent = String(history.length);

    renderSubjectCards($("subject-search").value.trim().toLowerCase());
  }

  function renderSubjectCards(query) {
    const grid = $("subjects-grid");
    const list = state.subjects.filter((s) => {
      if (!query) return true;
      return s.name.toLowerCase().includes(query) || (s.description || "").toLowerCase().includes(query);
    });

    if (!list.length) {
      grid.innerHTML = `<p class="empty-state">Mos keladigan fan topilmadi.</p>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (subj) => `
      <article class="subject-card">
        <div>
          <h3>${escapeHtml(subj.name)}</h3>
          <p>${escapeHtml(subj.description || "Attestatsiya uchun mashq testlari")}</p>
        </div>
        <div class="subject-foot">
          <span class="subject-count">${subj.questions.length} ta savol</span>
          <button type="button" class="btn btn-primary btn-sm" data-start-subject="${escapeHtml(subj.id)}">
            Boshlash
          </button>
        </div>
      </article>`
      )
      .join("");
  }

  // Quiz session
  function getSelectedSettings() {
    const mode = $("select-mode").value;
    const limitRaw = $("select-limit").value;
    const shouldShuffle = $("check-shuffle").checked;
    return {
      mode,
      limit: limitRaw === "all" ? Infinity : Number(limitRaw),
      shouldShuffle,
    };
  }

  function startQuiz({ title, questions, subjectId, modeOverride }) {
    if (!questions.length) {
      alert("Ushbu bo'limda hozircha savollar yo'q.");
      return;
    }

    const settings = getSelectedSettings();
    const mode = modeOverride || settings.mode;
    let prepared = settings.shouldShuffle ? shuffle(questions) : questions.slice();
    if (Number.isFinite(settings.limit) && !modeOverride) {
      prepared = prepared.slice(0, settings.limit);
    }

    stopTimer();
    state.session = {
      title,
      subjectId: subjectId || "mixed",
      mode,
      questions: prepared,
      answers: new Array(prepared.length).fill(null),
      flagged: new Set(),
      currentIndex: 0,
      startedAt: Date.now(),
      elapsedSeconds: 0,
      examLimitSeconds: mode === "exam" ? prepared.length * EXAM_SECONDS_PER_QUESTION : 0,
    };

    $("quiz-subject-title").textContent = title;
    $("quiz-mode-label").textContent = mode === "exam"
      ? "Imtihon rejimi (yakunda tekshiriladi)"
      : "Mashq rejimi (darhol izoh bilan)";

    showView("quiz");
    renderQuestion();
    startTimer();
  }

  function startSubjectQuiz(subjectId) {
    const subj = state.subjects.find((s) => s.id === subjectId);
    if (!subj) return;
    startQuiz({
      title: subj.name,
      subjectId: subj.id,
      questions: subj.questions.map((q) => ({ ...q, subjectName: subj.name })),
    });
  }

  function startMixedQuiz() {
    const all = state.subjects.flatMap((s) =>
      s.questions.map((q) => ({ ...q, subjectName: s.name }))
    );
    startQuiz({
      title: "Aralash test (barcha fanlar)",
      subjectId: "mixed",
      questions: all,
    });
  }

  function startTimer() {
    updateTimerDisplay();
    state.timerId = window.setInterval(() => {
      if (!state.session) return;
      state.session.elapsedSeconds = Math.floor((Date.now() - state.session.startedAt) / 1000);
      updateTimerDisplay();
      if (
        state.session.mode === "exam" &&
        state.session.elapsedSeconds >= state.session.examLimitSeconds
      ) {
        finishQuiz();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateTimerDisplay() {
    if (!state.session) return;
    const el = $("quiz-timer");
    if (state.session.mode === "exam") {
      const remaining = Math.max(0, state.session.examLimitSeconds - state.session.elapsedSeconds);
      el.textContent = formatTime(remaining);
      el.classList.toggle("warning", remaining <= 60);
    } else {
      el.textContent = formatTime(state.session.elapsedSeconds);
      el.classList.remove("warning");
    }
  }

  function renderQuestion() {
    const s = state.session;
    if (!s) return;

    const idx = s.currentIndex;
    const q = s.questions[idx];
    const total = s.questions.length;
    const chosen = s.answers[idx];
    const isPracticeLocked = s.mode === "practice" && chosen !== null;

    $("question-counter").textContent = `${idx + 1} / ${total}`;
    $("quiz-progress-fill").style.width = `${Math.round(((idx + 1) / total) * 100)}%`;
    $("question-text").textContent = q.question;

    const flagBtn = $("btn-flag-question");
    const isFlagged = s.flagged.has(idx);
    flagBtn.setAttribute("aria-pressed", String(isFlagged));
    flagBtn.textContent = isFlagged ? "Belgilangan" : "Belgilab qo'yish";

    const list = $("options-list");
    list.innerHTML = (q.options || [])
      .map((opt, optIdx) => {
        let cls = "option-btn";
        if (isPracticeLocked) {
          if (optIdx === q.correctIndex) cls += " correct";
          else if (optIdx === chosen && chosen !== q.correctIndex) cls += " wrong";
        } else if (chosen === optIdx) {
          cls += " selected";
        }
        return `
          <button
            type="button"
            class="${cls}"
            data-option-index="${optIdx}"
            ${isPracticeLocked ? "disabled" : ""}
            role="radio"
            aria-checked="${chosen === optIdx}"
          >
            <span class="option-letter">${LETTERS[optIdx] || optIdx + 1}</span>
            <span>${escapeHtml(opt)}</span>
          </button>`;
      })
      .join("");

    const expBox = $("explanation-box");
    if (isPracticeLocked) {
      const isRight = chosen === q.correctIndex;
      $("explanation-title").textContent = isRight ? "To'g'ri javob!" : "Noto'g'ri javob";
      $("explanation-text").textContent =
        q.explanation || `To'g'ri javob: ${LETTERS[q.correctIndex]} — ${q.options[q.correctIndex]}`;
      expBox.hidden = false;
    } else {
      expBox.hidden = true;
    }

    $("btn-prev-question").disabled = idx === 0;
    const nextBtn = $("btn-next-question");
    nextBtn.textContent = idx === total - 1 ? "Yakunlash" : "Keyingi →";

    renderNavigator();
  }

  function renderNavigator() {
    const s = state.session;
    const grid = $("navigator-grid");
    grid.innerHTML = s.questions
      .map((_, i) => {
        const classes = ["nav-pill"];
        if (i === s.currentIndex) classes.push("current");
        else if (s.flagged.has(i)) classes.push("flagged");
        else if (s.answers[i] !== null) classes.push("answered");
        return `<button type="button" class="${classes.join(" ")}" data-jump-index="${i}">${i + 1}</button>`;
      })
      .join("");
  }

  function selectOption(optIdx) {
    const s = state.session;
    if (!s) return;
    if (s.mode === "practice" && s.answers[s.currentIndex] !== null) return;
    s.answers[s.currentIndex] = optIdx;
    renderQuestion();
  }

  function finishQuiz() {
    const s = state.session;
    if (!s) return;
    stopTimer();
    s.elapsedSeconds = Math.floor((Date.now() - s.startedAt) / 1000);

    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    s.questions.forEach((q, i) => {
      if (s.answers[i] === null) skipped++;
      else if (s.answers[i] === q.correctIndex) correct++;
      else wrong++;
    });

    const total = s.questions.length;
    const percent = Math.round((correct / total) * 100);

    // Save history
    const history = readJsonStorage(STORAGE_KEYS.history, []);
    history.unshift({
      id: Date.now(),
      title: s.title,
      correct,
      wrong,
      skipped,
      total,
      percent,
      timeSeconds: s.elapsedSeconds,
      date: new Date().toLocaleString("uz-UZ"),
    });
    writeJsonStorage(STORAGE_KEYS.history, history.slice(0, 30));

    // Render result summary
    $("result-subject-label").textContent = s.title;
    $("result-percent").textContent = `${percent}%`;
    const ring = $("result-score-ring");
    ring.classList.remove("good", "low");
    if (percent >= 80) ring.classList.add("good");
    else if (percent < 60) ring.classList.add("low");

    let tier = "Qo'shimcha mashq qilish tavsiya etiladi.";
    if (percent >= 80) tier = "A'lo natija! (Oliy toifa darajasiga yaqin ko'rsatkich)";
    else if (percent >= 70) tier = "Yaxshi natija! (Birinchi toifa darajasiga yaqin ko'rsatkich)";
    else if (percent >= 60) tier = "Qoniqarli natija! (Ikkinchi toifa darajasiga yaqin ko'rsatkich)";
    $("result-tier").textContent = tier;

    $("res-correct").textContent = String(correct);
    $("res-wrong").textContent = String(wrong);
    $("res-skipped").textContent = String(skipped);
    $("res-time").textContent = formatTime(s.elapsedSeconds);

    const retryWrongBtn = $("btn-retry-wrong");
    retryWrongBtn.hidden = wrong === 0;

    state.reviewFilter = "all";
    document.querySelectorAll(".filter-tabs .tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.filter === "all");
    });

    renderReview();
    renderHome();
    showView("result");
  }

  function renderReview() {
    const s = state.session;
    if (!s) return;
    const container = $("review-list");

    const items = s.questions
      .map((q, i) => ({ q, i, chosen: s.answers[i], flagged: s.flagged.has(i) }))
      .filter((item) => {
        if (state.reviewFilter === "wrong") {
          return item.chosen !== item.q.correctIndex;
        }
        if (state.reviewFilter === "flagged") {
          return item.flagged;
        }
        return true;
      });

    if (!items.length) {
      container.innerHTML = `<p class="empty-state">Bu filtr bo'yicha savollar yo'q.</p>`;
      return;
    }

    container.innerHTML = items
      .map(({ q, i, chosen }) => {
        const isCorrect = chosen === q.correctIndex;
        const isSkipped = chosen === null;
        const statusClass = isSkipped ? "skipped" : isCorrect ? "correct" : "wrong";
        const statusLabel = isSkipped ? "Javobsiz" : isCorrect ? "To'g'ri" : "Xato";
        const chosenText = isSkipped
          ? "—"
          : `${LETTERS[chosen]} — ${escapeHtml(q.options[chosen])}`;
        const correctText = `${LETTERS[q.correctIndex]} — ${escapeHtml(q.options[q.correctIndex])}`;

        return `
          <article class="review-item">
            <div class="review-item-head">
              <span>${i + 1}-savol${q.subjectName ? ` · ${escapeHtml(q.subjectName)}` : ""}</span>
              <span class="status-tag ${statusClass}">${statusLabel}</span>
            </div>
            <p class="review-question">${escapeHtml(q.question)}</p>
            <div class="review-answers">
              <div><strong>Sizning javobingiz:</strong> ${chosenText}</div>
              <div><strong>To'g'ri javob:</strong> ${correctText}</div>
            </div>
            ${q.explanation ? `<p class="review-explanation">${escapeHtml(q.explanation)}</p>` : ""}
          </article>`;
      })
      .join("");
  }

  // History modal
  function openHistoryModal() {
    const history = readJsonStorage(STORAGE_KEYS.history, []);
    const list = $("history-list");
    if (!history.length) {
      list.innerHTML = `<p class="empty-state">Hozircha yechilgan testlar yo'q.</p>`;
    } else {
      list.innerHTML = history
        .map(
          (h) => `
          <div class="history-row">
            <div>
              <strong>${escapeHtml(h.title)}</strong>
              <span>${escapeHtml(h.date)} · ${h.correct}/${h.total} to'g'ri · ${formatTime(h.timeSeconds)}</span>
            </div>
            <div class="history-score">${h.percent}%</div>
          </div>`
        )
        .join("");
    }
    $("modal-history").showModal();
  }

  // CSV parsing (handles quoted fields cleanly)
  function parseCsvLine(line) {
    const result = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function parseCsvBank(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) throw new Error("CSV faylda yetarli ma'lumot yo'q.");

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (name) => headers.indexOf(name);
    const subjMap = new Map();

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const subjectName = cols[idx("subject")] || "Yuklangan savollar";
      const question = cols[idx("question")];
      const options = [
        cols[idx("optiona")],
        cols[idx("optionb")],
        cols[idx("optionc")],
        cols[idx("optiond")],
      ].filter((v) => v !== undefined && v !== "");
      const correctRaw = (cols[idx("correct")] || "A").trim().toUpperCase();
      let correctIndex = LETTERS.indexOf(correctRaw);
      if (correctIndex === -1) {
        const parsedNum = Number(correctRaw);
        correctIndex = Number.isInteger(parsedNum) ? parsedNum : 0;
      }
      const explanation = idx("explanation") >= 0 ? cols[idx("explanation")] : "";

      if (!question || options.length < 2) continue;

      const id = slugify(subjectName);
      if (!subjMap.has(id)) {
        subjMap.set(id, {
          id,
          name: subjectName,
          description: "Foydalanuvchi yuklagan savollar",
          questions: [],
        });
      }
      subjMap.get(id).questions.push({
        id: `csv-${Date.now()}-${i}`,
        question,
        options,
        correctIndex: Math.min(Math.max(0, correctIndex), options.length - 1),
        explanation,
      });
    }

    const subjects = Array.from(subjMap.values());
    if (!subjects.length) throw new Error("CSV dan birorta ham yaroqli savol topilmadi.");
    return subjects;
  }

  function showImportFeedback(message, isError = false) {
    const el = $("import-feedback");
    el.textContent = message;
    el.classList.toggle("error", isError);
    el.hidden = false;
  }

  async function handleImportFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      let incoming = [];
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(text);
        incoming = Array.isArray(parsed.subjects) ? parsed.subjects : (Array.isArray(parsed) ? parsed : []);
        if (!incoming.length) throw new Error("JSON ichida 'subjects' ro'yxati topilmadi.");
      } else {
        incoming = parseCsvBank(text);
      }

      const existingCustom = readJsonStorage(STORAGE_KEYS.customBank, []);
      const mergedCustom = mergeBanks(existingCustom, incoming);
      writeJsonStorage(STORAGE_KEYS.customBank, mergedCustom);

      state.subjects = mergeBanks(state.baseSubjects, mergedCustom);
      renderHome();

      const addedCount = incoming.reduce((acc, s) => acc + (s.questions?.length || 0), 0);
      showImportFeedback(`${addedCount} ta savol muvaffaqiyatli yuklandi va saqlandi.`);
    } catch (err) {
      showImportFeedback(`Xatolik: ${err.message}`, true);
    } finally {
      $("input-import-file").value = "";
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Event bindings
  function bindEvents() {
    $("btn-toggle-theme").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    $("brand-home-link").addEventListener("click", (e) => {
      e.preventDefault();
      stopTimer();
      showView("home");
    });

    $("btn-start-mixed").addEventListener("click", startMixedQuiz);

    $("subject-search").addEventListener("input", (e) => {
      renderSubjectCards(e.target.value.trim().toLowerCase());
    });

    $("subjects-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-start-subject]");
      if (btn) startSubjectQuiz(btn.dataset.startSubject);
    });

    $("options-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-option-index]");
      if (btn) selectOption(Number(btn.dataset.optionIndex));
    });

    $("navigator-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-index]");
      if (!btn || !state.session) return;
      state.session.currentIndex = Number(btn.dataset.jumpIndex);
      renderQuestion();
    });

    $("btn-flag-question").addEventListener("click", () => {
      if (!state.session) return;
      const idx = state.session.currentIndex;
      if (state.session.flagged.has(idx)) state.session.flagged.delete(idx);
      else state.session.flagged.add(idx);
      renderQuestion();
    });

    $("btn-prev-question").addEventListener("click", () => {
      if (!state.session || state.session.currentIndex === 0) return;
      state.session.currentIndex--;
      renderQuestion();
    });

    $("btn-next-question").addEventListener("click", () => {
      if (!state.session) return;
      if (state.session.currentIndex < state.session.questions.length - 1) {
        state.session.currentIndex++;
        renderQuestion();
      } else {
        finishQuiz();
      }
    });

    $("btn-finish-quiz").addEventListener("click", finishQuiz);

    $("btn-quit-quiz").addEventListener("click", () => {
      stopTimer();
      showView("home");
    });

    $("btn-back-home").addEventListener("click", () => showView("home"));

    $("btn-retry-all").addEventListener("click", () => {
      if (!state.session) return;
      startQuiz({
        title: state.session.title,
        subjectId: state.session.subjectId,
        questions: state.session.questions,
        modeOverride: state.session.mode,
      });
    });

    $("btn-retry-wrong").addEventListener("click", () => {
      if (!state.session) return;
      const wrongQs = state.session.questions.filter(
        (q, i) => state.session.answers[i] !== q.correctIndex
      );
      startQuiz({
        title: `${state.session.title} (xatolar)`,
        subjectId: state.session.subjectId,
        questions: wrongQs,
        modeOverride: "practice",
      });
    });

    document.querySelectorAll(".filter-tabs .tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.reviewFilter = tab.dataset.filter;
        document.querySelectorAll(".filter-tabs .tab").forEach((t) => {
          t.classList.toggle("active", t === tab);
        });
        renderReview();
      });
    });

    // Modals
    $("btn-open-history").addEventListener("click", openHistoryModal);
    $("btn-open-import").addEventListener("click", () => {
      $("import-feedback").hidden = true;
      $("modal-import").showModal();
    });

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => $(btn.dataset.close).close());
    });

    $("btn-clear-history").addEventListener("click", () => {
      writeJsonStorage(STORAGE_KEYS.history, []);
      renderHome();
      openHistoryModal();
    });

    $("input-import-file").addEventListener("change", (e) => {
      handleImportFile(e.target.files[0]);
    });

    $("btn-reset-bank").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.customBank);
      state.subjects = mergeBanks(state.baseSubjects, []);
      renderHome();
      showImportFeedback("Boshlang'ich savollar bazasi tiklandi.");
    });

    $("btn-download-json-tpl").addEventListener("click", () => {
      const sample = {
        subjects: [
          {
            id: "fizika",
            name: "Fizika",
            description: "Mexanika, elektr va optika",
            questions: [
              {
                id: "fiz-1",
                question: "SI tizimida kuch birligi qaysi?",
                options: ["Joul", "Nyuton", "Vatt", "Paskal"],
                correctIndex: 1,
                explanation: "Kuch birligi Isaak Nyuton sharafiga Nyuton (N) deb ataladi.",
              },
            ],
          },
        ],
      };
      downloadFile("savollar-shablon.json", JSON.stringify(sample, null, 2), "application/json");
    });

    $("btn-download-csv-tpl").addEventListener("click", () => {
      const csv = [
        "subject,question,optionA,optionB,optionC,optionD,correct,explanation",
        'Fizika,"SI tizimida kuch birligi qaysi?","Joul","Nyuton","Vatt","Paskal","B","Kuch birligi Nyuton (N)."',
      ].join("\n");
      downloadFile("savollar-shablon.csv", csv, "text/csv;charset=utf-8");
    });

    // Keyboard shortcuts during quiz
    document.addEventListener("keydown", (e) => {
      if ($("view-quiz").hidden || !state.session) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      const key = e.key.toLowerCase();
      if (["1", "2", "3", "4"].includes(key)) {
        selectOption(Number(key) - 1);
      } else if (["a", "b", "c", "d"].includes(key)) {
        selectOption(LETTERS.indexOf(key.toUpperCase()));
      } else if (e.key === "ArrowLeft" && state.session.currentIndex > 0) {
        state.session.currentIndex--;
        renderQuestion();
      } else if (e.key === "ArrowRight" && state.session.currentIndex < state.session.questions.length - 1) {
        state.session.currentIndex++;
        renderQuestion();
      }
    });
  }

  initTheme();
  bindEvents();
  loadBank();
})();
