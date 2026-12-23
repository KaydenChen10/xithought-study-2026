(() => {
  "use strict";

  const QUESTIONS = Array.isArray(window.QUESTION_BANK) ? window.QUESTION_BANK : [];
  const STORAGE = {
    active: "xinsixiang27.activeQuestion.v1",
    favorites: "xinsixiang27.favorites.v1",
    results: "xinsixiang27.results.v1",
    attempts: "xinsixiang27.attempts.v1",
    drafts: "xinsixiang27.drafts.v1",
    exams: "xinsixiang27.exams.v1",
    examSession: "xinsixiang27.examSession.v1",
    apiKey: "xinsixiang27.deepseekKey.v1"
  };
  const DEEPSEEK_ENDPOINT = "https://api.deepseek.com/chat/completions";
  const DEEPSEEK_MODELS_ENDPOINT = "https://api.deepseek.com/models";
  const EXAM_SIZE = 5;
  const EXAM_PLAN = [["term", 2], ["short", 2], ["essay", 1]];
  const MAX_EXAM_RECORDS = 50;
  const GRADING_TIMEOUT_MS = 90000;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function readText(key, fallback = "") {
    try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; }
  }

  function writeText(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (_) { return false; }
  }

  const savedActive = readText(STORAGE.active, QUESTIONS[0]?.id || "");
  const initialQuestion = QUESTIONS.find((q) => q.id === savedActive) || QUESTIONS[0];

  // Reuse the API key from the previous edition on the same fixed site, without carrying over old question history.
  if (!readText(STORAGE.apiKey, "")) {
    const legacyApiKey = readText("xigai26.deepseekKey.v1", "") || readText("xi2627.deepseekKey.v1", "");
    if (legacyApiKey) {
      writeText(STORAGE.apiKey, legacyApiKey);
      try { localStorage.removeItem("xigai26.deepseekKey.v1"); localStorage.removeItem("xi2627.deepseekKey.v1"); } catch (_) { /* noop */ }
    }
  }

  const state = {
    activeId: initialQuestion?.id || "",
    category: initialQuestion?.type || "term",
    search: "",
    favoritesOnly: false,
    favorites: new Set(readJSON(STORAGE.favorites, [])),
    results: readJSON(STORAGE.results, {}),
    attempts: readJSON(STORAGE.attempts, {}),
    drafts: readJSON(STORAGE.drafts, {}),
    exams: readJSON(STORAGE.exams, []),
    examSession: readJSON(STORAGE.examSession, null),
    apiKey: readText(STORAGE.apiKey, ""),
    answerVisible: true,
    historyScope: "current",
    deferredInstallPrompt: null,
    grading: false,
    examGrading: false,
    syncInFlight: false,
    syncTimer: null,
    lastSyncAt: 0,
    toastTimer: null,
    keySaveTimer: null
  };

  const dom = {
    brandButton: $("#brandButton"),
    apiStatusButton: $("#apiStatusButton"),
    apiStatusText: $("#apiStatusText"),
    historyButton: $("#historyButton"),
    historyBadge: $("#historyBadge"),
    settingsButton: $("#settingsButton"),
    typeBadge: $("#typeBadge"),
    numberBadge: $("#numberBadge"),
    scoreBadge: $("#scoreBadge"),
    questionPrompt: $("#questionPrompt"),
    questionNote: $("#questionNote"),
    favoriteButton: $("#favoriteButton"),
    favoriteText: $("#favoriteText"),
    answerContent: $("#answerContent"),
    answerMask: $("#answerMask"),
    toggleAnswerButton: $("#toggleAnswerButton"),
    showAnswerButton: $("#showAnswerButton"),
    practiceQuestionPrompt: $("#practiceQuestionPrompt"),
    writePanel: $("#writePanel"),
    writeInput: $("#writeInput"),
    writeCount: $("#writeCount"),
    gradeWriteButton: $("#gradeWriteButton"),
    feedbackCard: $("#feedbackCard"),
    feedbackLoading: $("#feedbackLoading"),
    feedbackContent: $("#feedbackContent"),
    historyInlineButton: $("#historyInlineButton"),
    historyInlineCount: $("#historyInlineCount"),
    prevQuestionButton: $("#prevQuestionButton"),
    nextQuestionButton: $("#nextQuestionButton"),
    bankSidebar: $("#bankSidebar"),
    closeDrawerButton: $("#closeDrawerButton"),
    openBankButton: $("#openBankButton"),
    drawerBackdrop: $("#drawerBackdrop"),
    categoryTabs: $$(".category-tab"),
    questionSearch: $("#questionSearch"),
    favoriteFilter: $("#favoriteFilter"),
    questionList: $("#questionList"),
    bankEmpty: $("#bankEmpty"),
    settingsDialog: $("#settingsDialog"),
    closeSettingsButton: $("#closeSettingsButton"),
    apiKeyInput: $("#apiKeyInput"),
    toggleKeyVisibility: $("#toggleKeyVisibility"),
    keySaveState: $("#keySaveState"),
    clearKeyButton: $("#clearKeyButton"),
    testKeyButton: $("#testKeyButton"),
    saveKeyButton: $("#saveKeyButton"),
    connectionResult: $("#connectionResult"),
    installAppButton: $("#installAppButton"),
    examButton: $("#examButton"),
    examDialog: $("#examDialog"),
    examDialogTitle: $("#examDialogTitle"),
    closeExamButton: $("#closeExamButton"),
    examHome: $("#examHome"),
    startExamButton: $("#startExamButton"),
    resumeExamCard: $("#resumeExamCard"),
    resumeExamText: $("#resumeExamText"),
    resumeExamButton: $("#resumeExamButton"),
    examCoverageStat: $("#examCoverageStat"),
    examHistoryCount: $("#examHistoryCount"),
    examHistoryList: $("#examHistoryList"),
    examSession: $("#examSession"),
    examProgressText: $("#examProgressText"),
    examProgressPercent: $("#examProgressPercent"),
    examProgressBar: $("#examProgressBar"),
    abandonExamButton: $("#abandonExamButton"),
    examQuestionType: $("#examQuestionType"),
    examQuestionNumber: $("#examQuestionNumber"),
    examQuestionPrompt: $("#examQuestionPrompt"),
    examAnswerArea: $("#examAnswerArea"),
    examAnswerInput: $("#examAnswerInput"),
    examAnswerCount: $("#examAnswerCount"),
    examSubmitButton: $("#examSubmitButton"),
    examLoading: $("#examLoading"),
    examAnalysis: $("#examAnalysis"),
    examNextRow: $("#examNextRow"),
    examNextButton: $("#examNextButton"),
    examSummary: $("#examSummary"),
    historyDialog: $("#historyDialog"),
    historyDialogTitle: $("#historyDialogTitle"),
    closeHistoryButton: $("#closeHistoryButton"),
    historyTabs: $$(".history-tab"),
    currentHistoryTabCount: $("#currentHistoryTabCount"),
    allHistoryTabCount: $("#allHistoryTabCount"),
    historySummary: $("#historySummary"),
    historyList: $("#historyList"),
    exportBackupButton: $("#exportBackupButton"),
    importBackupButton: $("#importBackupButton"),
    importBackupInput: $("#importBackupInput"),
    syncState: $("#syncState"),
    syncStateText: $("#syncStateText"),
    clearCurrentHistoryButton: $("#clearCurrentHistoryButton"),
    clearAllHistoryButton: $("#clearAllHistoryButton"),
    toast: $("#toast")
  };

  function getQuestion(id = state.activeId) {
    return QUESTIONS.find((q) => q.id === id) || null;
  }

  function getCategoryQuestions(category = state.category) {
    return QUESTIONS.filter((q) => q.type === category);
  }

  function getVisibleQuestions() {
    const term = state.search.trim().toLowerCase();
    return getCategoryQuestions().filter((q) => {
      if (state.favoritesOnly && !state.favorites.has(q.id)) return false;
      if (!term) return true;
      return q.prompt.toLowerCase().includes(term) || q.answer.join("").toLowerCase().includes(term);
    });
  }

  function setText(node, value) {
    if (node) node.textContent = value;
  }

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showToast(message, duration = 2200) {
    setText(dom.toast, message);
    dom.toast.classList.add("show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.toast.classList.remove("show"), duration);
  }

  function closeDrawer() {
    document.body.classList.remove("drawer-open");
    dom.drawerBackdrop.hidden = true;
  }

  function openDrawer() {
    document.body.classList.add("drawer-open");
    dom.drawerBackdrop.hidden = false;
  }

  function persistActive() {
    writeText(STORAGE.active, state.activeId);
  }

  function persistDraft() {
    const q = getQuestion();
    if (!q) return;
    const text = dom.writeInput.value;
    if (text.trim()) state.drafts[q.id] = text;
    else delete state.drafts[q.id];
    writeJSON(STORAGE.drafts, state.drafts);
  }

  function updateApiStatus() {
    const configured = Boolean(state.apiKey.trim());
    dom.apiStatusButton.classList.toggle("online", configured);
    setText(dom.apiStatusText, configured ? "DeepSeek 已配置" : "AI 未配置");
    dom.apiStatusButton.title = configured ? "DeepSeek API Key 已保存" : "点击配置 DeepSeek API Key";
  }

  function setAnswerVisible(visible) {
    state.answerVisible = visible;
    dom.answerContent.hidden = !visible;
    dom.answerMask.hidden = visible;
    setText(dom.toggleAnswerButton, visible ? "遮住" : "显示答案");
  }


  function renderQuestion() {
    const q = getQuestion();
    if (!q) return;
    setText(dom.typeBadge, q.typeLabel);
    setText(dom.numberBadge, `第 ${q.number} 题`);
    setText(dom.scoreBadge, `${q.fullScore} 分`);
    setText(dom.questionPrompt, q.prompt);
    setText(dom.practiceQuestionPrompt, q.prompt);
    setText(dom.questionNote, `${q.typeLabel} · 原资料题号 ${q.originalNumber} · 建议按要点完整复述`);

    const activeFavorite = state.favorites.has(q.id);
    dom.favoriteButton.classList.toggle("active", activeFavorite);
    dom.favoriteButton.setAttribute("aria-pressed", String(activeFavorite));
    setText(dom.favoriteText, activeFavorite ? "已收藏" : "收藏");

    dom.answerContent.replaceChildren();
    q.answer.forEach((paragraph) => dom.answerContent.append(createEl("p", "", paragraph)));
    setAnswerVisible(true);

    dom.writeInput.value = state.drafts[q.id] || "";
    updateWriteCount();

    renderQuestionList();
    renderPager();
    renderSavedResultIfAny();
    updateHistoryIndicators();
    persistActive();
  }

  function renderQuestionList() {
    const visible = getVisibleQuestions();
    dom.questionList.replaceChildren();
    visible.forEach((q) => {
      const button = createEl("button", "question-item");
      button.type = "button";
      button.dataset.questionId = q.id;
      button.classList.toggle("active", q.id === state.activeId);
      button.setAttribute("aria-current", q.id === state.activeId ? "true" : "false");

      const number = createEl("span", "question-number", String(q.number));
      const copy = createEl("span", "question-item-copy");
      copy.append(createEl("strong", "", q.prompt));
      copy.append(createEl("small", "", `${q.typeLabel} · ${q.fullScore} 分`));

      const markers = createEl("span", "question-item-markers");
      if (state.favorites.has(q.id)) markers.append(createEl("span", "mini-star", "★"));
      const result = state.results[q.id];
      if (result && Number.isFinite(Number(result.score))) {
        markers.append(createEl("span", "mini-score", `${Math.round(Number(result.score))}`));
      }

      button.append(number, copy, markers);
      button.addEventListener("click", () => {
        selectQuestion(q.id);
        closeDrawer();
      });
      dom.questionList.append(button);
    });
    dom.bankEmpty.hidden = visible.length > 0;
  }

  function renderPager() {
    const list = getCategoryQuestions();
    const index = list.findIndex((q) => q.id === state.activeId);
    dom.prevQuestionButton.disabled = index <= 0;
    dom.nextQuestionButton.disabled = index < 0 || index >= list.length - 1;
    dom.prevQuestionButton.style.opacity = dom.prevQuestionButton.disabled ? ".45" : "1";
    dom.nextQuestionButton.style.opacity = dom.nextQuestionButton.disabled ? ".45" : "1";
  }

  function renderSavedResultIfAny() {
    const saved = state.results[state.activeId];
    if (!saved) {
      dom.feedbackCard.hidden = true;
      dom.feedbackContent.replaceChildren();
      return;
    }
    dom.feedbackCard.hidden = false;
    dom.feedbackLoading.hidden = true;
    renderResult(saved, { fromHistory: true });
  }

  function selectQuestion(id) {
    if (!id || id === state.activeId) {
      closeDrawer();
      return;
    }
    state.activeId = id;
    const q = getQuestion();
    if (q) state.category = q.type;
    syncCategoryTabs();
    renderQuestion();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncCategoryTabs() {
    dom.categoryTabs.forEach((tab) => {
      const active = tab.dataset.category === state.category;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function moveQuestion(direction) {
    const list = getCategoryQuestions();
    const index = list.findIndex((q) => q.id === state.activeId);
    const next = list[index + direction];
    if (next) selectQuestion(next.id);
  }

  dom.toggleAnswerButton.addEventListener("click", () => setAnswerVisible(!state.answerVisible));
  dom.showAnswerButton.addEventListener("click", () => setAnswerVisible(true));


  dom.favoriteButton.addEventListener("click", () => {
    const q = getQuestion();
    if (!q) return;
    if (state.favorites.has(q.id)) {
      state.favorites.delete(q.id);
      showToast("已取消收藏");
    } else {
      state.favorites.add(q.id);
      showToast("已收藏本题");
    }
    writeJSON(STORAGE.favorites, Array.from(state.favorites));
    scheduleLearningSync();
    renderQuestion();
  });

  dom.favoriteFilter.addEventListener("click", () => {
    state.favoritesOnly = !state.favoritesOnly;
    dom.favoriteFilter.classList.toggle("active", state.favoritesOnly);
    dom.favoriteFilter.setAttribute("aria-pressed", String(state.favoritesOnly));
    renderQuestionList();
  });

  dom.categoryTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.category = tab.dataset.category;
      state.search = "";
      dom.questionSearch.value = "";
      syncCategoryTabs();
      const list = getCategoryQuestions();
      if (!list.some((q) => q.id === state.activeId) && list[0]) {
        state.activeId = list[0].id;
        renderQuestion();
      } else {
        renderQuestionList();
        renderPager();
      }
    });
  });

  dom.questionSearch.addEventListener("input", () => {
    state.search = dom.questionSearch.value;
    renderQuestionList();
  });

  dom.openBankButton.addEventListener("click", openDrawer);
  dom.closeDrawerButton.addEventListener("click", closeDrawer);
  dom.drawerBackdrop.addEventListener("click", closeDrawer);
  dom.prevQuestionButton.addEventListener("click", () => moveQuestion(-1));
  dom.nextQuestionButton.addEventListener("click", () => moveQuestion(1));
  dom.brandButton.addEventListener("click", () => {
    if (QUESTIONS[0]) selectQuestion(QUESTIONS[0].id);
  });

  function updateWriteCount() {
    setText(dom.writeCount, `${dom.writeInput.value.length} 字`);
  }
  dom.writeInput.addEventListener("input", () => {
    updateWriteCount();
    persistDraft();
  });

  dom.gradeWriteButton.addEventListener("click", () => {
    const text = dom.writeInput.value.trim();
    if (!text) {
      showToast("先写下你的答案，再提交批改");
      dom.writeInput.focus();
      return;
    }
    gradeAnswer(text, "write");
  });


  function shuffleArray(items) {
    const copy = items.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  }

  function examQuestionSnapshot(question) {
    return {
      id: question.id,
      type: question.type,
      typeLabel: question.typeLabel,
      number: question.number,
      originalNumber: question.originalNumber,
      prompt: question.prompt,
      fullScore: question.fullScore
    };
  }

  function saveExamSession() {
    if (state.examSession) writeJSON(STORAGE.examSession, state.examSession);
    else {
      try { localStorage.removeItem(STORAGE.examSession); } catch (_) { /* noop */ }
    }
  }

  function saveExamRecords() {
    writeJSON(STORAGE.exams, state.exams.slice(0, MAX_EXAM_RECORDS));
    scheduleLearningSync();
  }

  function setExamView(view) {
    dom.examHome.hidden = view !== "home";
    dom.examSession.hidden = view !== "session";
    dom.examSummary.hidden = view !== "summary";
    setText(dom.examDialogTitle,
      view === "session" ? "5 题模拟考试" : view === "summary" ? "本轮考试结果" : "模拟考试"
    );
  }

  function openExam() {
    renderExamHome();
    if (typeof dom.examDialog.showModal === "function") {
      if (!dom.examDialog.open) dom.examDialog.showModal();
    } else {
      dom.examDialog.setAttribute("open", "");
    }
  }

  function closeExam() {
    if (state.examSession) saveExamSession();
    if (dom.examDialog.open && typeof dom.examDialog.close === "function") dom.examDialog.close();
    else dom.examDialog.removeAttribute("open");
  }

  function renderExamHome() {
    setExamView("home");
    const stats = getExamQuestionStats();
    const covered = Array.from(stats.values()).filter((item) => item.count > 0).length;
    setText(dom.examCoverageStat, '已覆盖 ' + covered + ' / ' + QUESTIONS.length + ' · 低分优先');
    const hasResume = Boolean(state.examSession && state.examSession.status === "in_progress");
    dom.resumeExamCard.hidden = !hasResume;
    if (hasResume) {
      const answered = Array.isArray(state.examSession.results)
        ? state.examSession.results.filter(Boolean).length
        : 0;
      setText(dom.resumeExamText, `已完成 ${answered} / ${EXAM_SIZE} 题，将从第 ${state.examSession.index + 1} 题继续。`);
    }
    renderExamHistory();
  }

  function renderExamHistory() {
    const records = Array.isArray(state.exams) ? state.exams : [];
    dom.examHistoryList.replaceChildren();
    setText(dom.examHistoryCount, `${records.length} 轮`);
    if (!records.length) {
      const empty = createEl("div", "exam-history-empty");
      empty.append(createEl("strong", "", "还没有考试记录"));
      empty.append(createEl("p", "", "完成一轮 5 题模拟考试后，成绩和每题得分会保存在这里。"));
      dom.examHistoryList.append(empty);
      return;
    }

    records.forEach((record) => {
      const details = createEl("details", "exam-record");
      const summary = createEl("summary");
      const left = createEl("div", "exam-record-summary-left");
      left.append(createEl("strong", "", `${formatHistoryDate(record.completedAt)} 完成`));
      left.append(createEl("span", "", `${record.questions.length} 题 · 平均 ${formatNumber(record.percentage)}%`));
      const right = createEl("div", "exam-record-summary-right");
      right.append(createEl("strong", "", `${formatNumber(record.totalScore)} / ${record.fullScore}`));
      right.append(createEl("span", "", "总分"));
      summary.append(left, right);
      details.append(summary);

      const body = createEl("div", "exam-record-body");
      record.questions.forEach((snapshot, index) => {
        const result = record.results[index];
        const row = createEl("div", "exam-record-row");
        const title = createEl("div");
        title.append(createEl("strong", "", `${snapshot.typeLabel}${snapshot.number} · ${snapshot.prompt}`));
        const missing = Array.isArray(result?.missingPoints) ? result.missingPoints : [];
        title.append(createEl("span", "", missing.length ? `错误/遗漏：${missing.map((item) => item.referencePoint).join("；")}` : "无明显遗漏"));
        const score = createEl("div", "exam-record-score");
        score.append(createEl("strong", "", `${formatNumber(result?.estimatedExamScore || 0)} / ${snapshot.fullScore}`));
        score.append(createEl("span", "", `${Math.round(Number(result?.score) || 0)} 分`));
        row.append(title, score);
        body.append(row);
      });
      details.append(body);
      dom.examHistoryList.append(details);
    });
  }

  function getExamQuestionStats() {
    const stats = new Map(QUESTIONS.map((question) => [question.id, {
      count: 0,
      lastScore: null,
      scoreSum: 0,
      averageScore: null
    }]));
    const records = Array.isArray(state.exams) ? state.exams : [];
    records.forEach((record) => {
      (Array.isArray(record.questions) ? record.questions : []).forEach((question, index) => {
        const item = stats.get(question.id);
        if (!item) return;
        const score = Number(record.results?.[index]?.score);
        item.count += 1;
        if (Number.isFinite(score)) {
          if (item.lastScore === null) item.lastScore = score;
          item.scoreSum += score;
        }
      });
    });
    stats.forEach((item) => {
      if (item.count > 0 && Number.isFinite(item.lastScore)) item.averageScore = item.scoreSum / item.count;
    });
    return stats;
  }

  function examQuestionPriority(question, stats) {
    const item = stats.get(question.id) || { count: 0, lastScore: null, averageScore: null };
    if (!item.count || !Number.isFinite(item.lastScore)) return 75 + Math.random() * 4;
    const scorePriority = item.lastScore * 0.65 + (item.averageScore ?? item.lastScore) * 0.35;
    return scorePriority + item.count * 25 + Math.random() * 3;
  }

  function pickPriorityQuestions(type, count, excludedIds) {
    const stats = getExamQuestionStats();
    const available = QUESTIONS.filter((question) => question.type === type && !excludedIds.has(question.id));
    return available.slice().sort((a, b) => examQuestionPriority(a, stats) - examQuestionPriority(b, stats)).slice(0, count);
  }

  function createExamRound() {
    const selected = [];
    const usedIds = new Set();
    EXAM_PLAN.forEach(([type, count]) => {
      const picked = pickPriorityQuestions(type, count, usedIds);
      picked.forEach((question) => {
        selected.push(question);
        usedIds.add(question.id);
      });
    });
    const ordered = shuffleArray(selected).slice(0, EXAM_SIZE);
    return {
      id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      status: "in_progress",
      startedAt: Date.now(),
      index: 0,
      questions: ordered.map(examQuestionSnapshot),
      answers: Array(ordered.length).fill(""),
      results: Array(ordered.length).fill(null)
    };
  }

  function startExam({ force = false } = {}) {
    if (!state.apiKey.trim()) {
      showToast("请先配置 DeepSeek API Key，再开始模拟考试");
      return;
    }
    if (state.examSession && !force) {
      if (!window.confirm("还有一轮考试未完成。开始新考试会放弃上次进度，确定继续吗？")) return;
    }
    state.examSession = createExamRound();
    state.examGrading = false;
    saveExamSession();
    renderExamCurrent();
    showToast("模拟考试已开始");
  }

  function resumeExam() {
    if (!state.examSession) {
      renderExamHome();
      return;
    }
    renderExamCurrent();
  }

  function updateExamProgress(index) {
    const current = index + 1;
    const percent = Math.round((current / EXAM_SIZE) * 100);
    setText(dom.examProgressText, `第 ${current} / ${EXAM_SIZE} 题`);
    setText(dom.examProgressPercent, `${percent}%`);
    dom.examProgressBar.style.width = `${percent}%`;
  }

  function renderExamCurrent() {
    if (!state.examSession) {
      renderExamHome();
      return;
    }
    const session = state.examSession;
    const index = Math.max(0, Math.min(EXAM_SIZE - 1, Number(session.index) || 0));
    session.index = index;
    const snapshot = session.questions[index];
    const question = getQuestion(snapshot.id);
    if (!snapshot || !question) {
      showToast("题目加载失败，请重新开始一轮考试");
      renderExamHome();
      return;
    }

    setExamView("session");
    updateExamProgress(index);
    setText(dom.examQuestionType, snapshot.typeLabel);
    setText(dom.examQuestionNumber, `第 ${snapshot.number} 题 · ${snapshot.fullScore} 分`);
    setText(dom.examQuestionPrompt, snapshot.prompt);
    dom.examAnalysis.replaceChildren();
    dom.examLoading.hidden = true;
    dom.examNextRow.hidden = true;
    dom.examNextButton.textContent = index === EXAM_SIZE - 1 ? "完成本轮并查看成绩" : "进入下一题";

    const result = session.results[index];
    if (result) {
      renderExamAnalysis(question, result, index);
    } else {
      dom.examAnswerArea.hidden = false;
      dom.examAnalysis.hidden = true;
      dom.examAnswerInput.value = session.answers[index] || "";
      setText(dom.examAnswerCount, `${dom.examAnswerInput.value.length} 字`);
      dom.examSubmitButton.disabled = false;
    }
    const shell = dom.examDialog.querySelector(".exam-shell");
    if (shell) shell.scrollTop = 0;
  }

  function buildExamWrongSection(result) {
    const section = createEl("section", "result-section");
    const heading = createEl("div", "result-section-heading wrong-heading");
    heading.append(createEl("span", "", "!"), createEl("h3", "", "错误的地方"));
    section.append(heading);
    if (!result.missingPoints.length) {
      section.append(createEl("div", "point-card ok", "没有发现明显错误或遗漏。"));
      return section;
    }
    const list = createEl("div", "point-list");
    result.missingPoints.forEach((item) => {
      const card = createEl("div", "point-card bad");
      card.append(createEl("span", "problem-label", item.problem));
      card.append(createEl("strong", "", item.referencePoint));
      if (item.missingTerms?.length) {
        const terms = createEl("p", "missing-terms-line");
        terms.append(document.createTextNode("漏掉或答错的关键词："));
        item.missingTerms.forEach((term) => terms.append(createEl("span", "missing-term", `“${term}”`)));
        card.append(terms);
      }
      if (item.correction) card.append(createEl("p", "", `改正：${item.correction}`));
      list.append(card);
    });
    section.append(list);
    return section;
  }

  function buildExamCommentSection(result) {
    const section = createEl("section", "result-section comment-section");
    const heading = createEl("div", "result-section-heading tip-heading");
    heading.append(createEl("span", "", "记"), createEl("h3", "", "针对性点评与口诀"));
    section.append(heading);
    if (result.tips.length) {
      const tips = createEl("ul", "tip-list");
      result.tips.forEach((tip) => tips.append(createEl("li", "", tip)));
      section.append(tips);
    }
    if (result.memoryHook) section.append(createEl("div", "memory-hook", `口诀 / 记忆抓手：${result.memoryHook}`));
    if (!result.tips.length && !result.memoryHook) {
      section.append(createEl("div", "point-card", "继续按参考答案逐句核对，重点补齐标红部分。"));
    }
    return section;
  }

  function renderExamAnalysis(question, result, index) {
    dom.examAnswerArea.hidden = true;
    dom.examLoading.hidden = true;
    dom.examAnalysis.hidden = false;
    dom.examNextRow.hidden = false;
    dom.examAnalysis.replaceChildren();

    const head = createEl("div", "exam-result-head");
    const score = createEl("div", "exam-result-score");
    score.append(createEl("strong", "", String(result.score)));
    score.append(createEl("span", "", " / 100"));
    const copy = createEl("div", "exam-result-copy");
    copy.append(createEl("strong", "", `本题估分 ${formatNumber(result.estimatedExamScore)} / ${result.fullScore}`));
    copy.append(createEl("span", "", result.score >= 85 ? "本题掌握较好" : result.score >= 60 ? "还有明显漏点" : "需要重新背诵"));
    head.append(score, copy);
    dom.examAnalysis.append(head);
    dom.examAnalysis.append(renderReferenceComparison(question, result));
    dom.examAnalysis.append(buildExamWrongSection(result));
    dom.examAnalysis.append(buildExamCommentSection(result));
    dom.examNextButton.textContent = index === EXAM_SIZE - 1 ? "完成本轮并查看成绩" : "进入下一题";
  }

  function renderExamError(message) {
    dom.examLoading.hidden = true;
    dom.examAnswerArea.hidden = false;
    dom.examAnalysis.hidden = false;
    dom.examNextRow.hidden = true;
    dom.examAnalysis.replaceChildren();
    const box = createEl("div", "error-box");
    box.append(createEl("strong", "", "本题批改失败"));
    box.append(createEl("p", "", message));
    const retry = createEl("button", "secondary-button compact", "重新提交批改");
    retry.type = "button";
    retry.addEventListener("click", submitExamAnswer);
    box.append(retry);
    dom.examAnalysis.append(box);
  }


  async function submitExamAnswer() {
    if (state.examGrading || !state.examSession) return;
    const session = state.examSession;
    const index = session.index;
    const snapshot = session.questions[index];
    const question = getQuestion(snapshot.id);
    const text = dom.examAnswerInput.value.trim();
    if (!question) return;
    if (!state.apiKey.trim()) {
      showToast("请先配置 DeepSeek API Key");
      return;
    }
    if (!text) {
      showToast("请先完成本题作答");
      dom.examAnswerInput.focus();
      return;
    }

    state.examGrading = true;
    dom.examSubmitButton.disabled = true;
    setText(dom.examSubmitButton, "正在批改…");
    dom.examLoading.hidden = false;
    dom.examAnswerArea.hidden = true;
    dom.examAnalysis.hidden = true;
    dom.examNextRow.hidden = true;

    try {
      const result = await requestGrading(question, text, "exam");
      session.answers[index] = text;
      session.results[index] = result;
      saveExamSession();
      state.results[question.id] = result;
      writeJSON(STORAGE.results, state.results);
      recordAttempt(question, result);
      renderExamAnalysis(question, result, index);
    } catch (error) {
      renderExamError(friendlyApiError(error));
    } finally {
      state.examGrading = false;
      dom.examSubmitButton.disabled = false;
      setText(dom.examSubmitButton, "提交本题并批改");
    }
  }

  function moveToNextExamQuestion() {
    if (!state.examSession) return;
    if (!state.examSession.results[state.examSession.index]) {
      showToast("请先提交并完成本题批改");
      return;
    }
    if (state.examSession.index < EXAM_SIZE - 1) {
      state.examSession.index += 1;
      saveExamSession();
      renderExamCurrent();
      return;
    }
    finishExam();
  }

  function finishExam() {
    const session = state.examSession;
    if (!session) return;
    if (session.results.some((result) => !result)) {
      showToast("还有题目没有完成批改");
      return;
    }
    const totalScore = session.results.reduce((sum, result) => sum + (Number(result.estimatedExamScore) || 0), 0);
    const fullScore = session.questions.reduce((sum, question) => sum + (Number(question.fullScore) || 0), 0);
    const record = {
      ...session,
      status: "completed",
      completedAt: Date.now(),
      totalScore: Math.round(totalScore * 10) / 10,
      fullScore,
      percentage: fullScore ? Math.round((totalScore / fullScore) * 100) : 0
    };
    state.exams = [record, ...(Array.isArray(state.exams) ? state.exams : [])].slice(0, MAX_EXAM_RECORDS);
    saveExamRecords();
    state.examSession = null;
    saveExamSession();
    renderExamSummary(record);
  }

  function renderExamSummary(record) {
    setExamView("summary");
    dom.examSummary.replaceChildren();
    const hero = createEl("div", "exam-finish-hero");
    hero.append(createEl("div", "exam-seal", "完"));
    const copy = createEl("div", "exam-finish-copy");
    copy.append(createEl("span", "section-kicker", "ROUND COMPLETE"));
    copy.append(createEl("h3", "", "本轮考试完成"));
    copy.append(createEl("p", "", `${formatHistoryDate(record.completedAt)} · 平均得分率 ${record.percentage}%`));
    const total = createEl("div", "exam-finish-total");
    total.append(createEl("strong", "", formatNumber(record.totalScore)));
    total.append(createEl("span", "", ` / ${record.fullScore} 分`));
    copy.append(total);
    hero.append(copy);
    dom.examSummary.append(hero);

    const breakdown = createEl("div", "exam-finish-breakdown");
    record.questions.forEach((snapshot, index) => {
      const result = record.results[index];
      const row = createEl("div", "exam-finish-row");
      const info = createEl("div");
      info.append(createEl("strong", "", `${snapshot.typeLabel}${snapshot.number} · ${snapshot.prompt}`));
      const missing = Array.isArray(result.missingPoints) ? result.missingPoints : [];
      info.append(createEl("span", "", missing.length ? `主要问题：${missing.map((item) => item.referencePoint).join("；")}` : "本题无明显遗漏"));
      const score = createEl("div", "exam-finish-row-score");
      score.append(createEl("strong", "", `${formatNumber(result.estimatedExamScore)} / ${snapshot.fullScore}`));
      score.append(createEl("span", "", `${result.score} 分`));
      row.append(info, score);
      breakdown.append(row);
    });
    dom.examSummary.append(breakdown);

    const actions = createEl("div", "exam-finish-actions");
    const again = createEl("button", "primary-button", "再考一轮");
    again.type = "button";
    again.addEventListener("click", () => startExam({ force: true }));
    const home = createEl("button", "secondary-button", "返回考试记录");
    home.type = "button";
    home.addEventListener("click", renderExamHome);
    actions.append(again, home);
    dom.examSummary.append(actions);
  }


  dom.examButton.addEventListener("click", openExam);
  dom.closeExamButton.addEventListener("click", closeExam);
  dom.startExamButton.addEventListener("click", () => startExam());
  dom.resumeExamButton.addEventListener("click", resumeExam);
  dom.examSubmitButton.addEventListener("click", submitExamAnswer);
  dom.examNextButton.addEventListener("click", moveToNextExamQuestion);
  dom.examAnswerInput.addEventListener("input", () => {
    if (!state.examSession) return;
    const index = state.examSession.index;
    state.examSession.answers[index] = dom.examAnswerInput.value;
    setText(dom.examAnswerCount, `${dom.examAnswerInput.value.length} 字`);
    saveExamSession();
  });
  dom.abandonExamButton.addEventListener("click", () => {
    if (!state.examSession) return;
    if (!window.confirm("退出本轮考试？当前进度会保存，可在考试首页继续。")) return;
    saveExamSession();
    closeExam();
    showToast("考试进度已保存");
  });
  dom.examDialog.addEventListener("click", (event) => {
    if (event.target === dom.examDialog) closeExam();
  });
  dom.examDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeExam();
  });

  function openSettings() {
    dom.apiKeyInput.value = state.apiKey;
    setText(dom.connectionResult, "");
    dom.connectionResult.className = "connection-result";
    setText(dom.keySaveState, state.apiKey ? "Key 已保存在这台设备的浏览器中" : "Key 仅保存在这台设备的浏览器中");
    if (typeof dom.settingsDialog.showModal === "function") {
      if (!dom.settingsDialog.open) dom.settingsDialog.showModal();
    } else {
      dom.settingsDialog.setAttribute("open", "");
    }
  }

  function closeSettings() {
    if (dom.settingsDialog.open && typeof dom.settingsDialog.close === "function") dom.settingsDialog.close();
    else dom.settingsDialog.removeAttribute("open");
  }

  function saveApiKey(value, { quiet = false } = {}) {
    state.apiKey = value.trim();
    if (state.apiKey) writeText(STORAGE.apiKey, state.apiKey);
    else {
      try { localStorage.removeItem(STORAGE.apiKey); } catch (_) { /* noop */ }
    }
    updateApiStatus();
    if (!quiet) showToast(state.apiKey ? "API Key 已保存" : "API Key 已清除");
  }

  dom.settingsButton.addEventListener("click", openSettings);
  dom.apiStatusButton.addEventListener("click", openSettings);
  dom.closeSettingsButton.addEventListener("click", closeSettings);
  dom.settingsDialog.addEventListener("click", (event) => {
    if (event.target === dom.settingsDialog) closeSettings();
  });

  dom.apiKeyInput.addEventListener("input", () => {
    clearTimeout(state.keySaveTimer);
    setText(dom.keySaveState, "正在自动保存…");
    state.keySaveTimer = setTimeout(() => {
      saveApiKey(dom.apiKeyInput.value, { quiet: true });
      if (dom.apiKeyInput.value.trim()) setText(dom.keySaveState, "已自动保存到本机浏览器");
    }, 500);
  });

  dom.saveKeyButton.addEventListener("click", () => {
    const value = dom.apiKeyInput.value.trim();
    if (!value) {
      showToast("请输入 DeepSeek API Key");
      dom.apiKeyInput.focus();
      return;
    }
    saveApiKey(value);
    setText(dom.keySaveState, "已自动保存到本机浏览器");
    closeSettings();
  });

  dom.clearKeyButton.addEventListener("click", () => {
    dom.apiKeyInput.value = "";
    saveApiKey("");
    setText(dom.keySaveState, "Key 已从本机浏览器清除");
    setText(dom.connectionResult, "");
    dom.connectionResult.className = "connection-result";
  });

  dom.toggleKeyVisibility.addEventListener("click", () => {
    dom.apiKeyInput.type = dom.apiKeyInput.type === "password" ? "text" : "password";
  });

  async function parseApiError(response) {
    let detail = "";
    try {
      const data = await response.json();
      detail = data?.error?.message || data?.message || "";
    } catch (_) { /* noop */ }
    if (response.status === 401) return "API Key 无效或已过期（401）";
    if (response.status === 402) return "DeepSeek 账户余额不足（402）";
    if (response.status === 429) return "请求太频繁，请稍后再试（429）";
    return detail || `DeepSeek 请求失败（${response.status}）`;
  }

  function friendlyApiError(error) {
    const message = error?.message || String(error || "未知错误");
    if (error?.name === "AbortError" || /aborted|timeout|超时/i.test(message)) {
      return "批改请求超过 90 秒，已自动停止。请检查网络或稍后重试。";
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(message)) {
      return "网络连接失败。请检查网络，或确认浏览器没有拦截 api.deepseek.com。";
    }
    return message;
  }

  async function testApiConnection() {
    const key = dom.apiKeyInput.value.trim();
    if (!key) {
      showToast("请先输入 DeepSeek API Key");
      return;
    }
    dom.testKeyButton.disabled = true;
    setText(dom.testKeyButton, "测试中…");
    setText(dom.connectionResult, "正在连接 DeepSeek…");
    dom.connectionResult.className = "connection-result";
    try {
      const response = await fetch(DEEPSEEK_MODELS_ENDPOINT, {
        method: "GET",
        headers: { Authorization: `Bearer ${key}` }
      });
      if (!response.ok) throw new Error(await parseApiError(response));
      saveApiKey(key, { quiet: true });
      dom.connectionResult.className = "connection-result success";
      setText(dom.connectionResult, "连接成功，Key 已自动保存");
    } catch (error) {
      dom.connectionResult.className = "connection-result error";
      setText(dom.connectionResult, friendlyApiError(error));
    } finally {
      dom.testKeyButton.disabled = false;
      setText(dom.testKeyButton, "测试连接");
    }
  }
  dom.testKeyButton.addEventListener("click", testApiConnection);

  function buildGradingMessages(question, studentText, mode) {
    const reference = question.answer.map((paragraph, index) => `${index + 1}. ${paragraph}`).join("\n");
    const system = [
      "你是一名严谨、耐心的“习概”期末背诵批改老师。",
      "你的唯一任务是依据给定参考答案，检查学生默写或模拟考试作答的准确度。不要扩展材料分析，不要引入参考答案之外的新论点。",
      "学生文字输入可能包含错别字、重复、语气词或口语化表达。请先做忠实整理：删除无意义重复，修正明显错别字，但不得替学生补写未说出的观点。",
      "本次必须使用严格逐点评分，不得因为学生大意接近就放过。把参考答案拆成最小的独立语义单元，逐字、逐词、逐分句核对。",
      "以下情况必须单独列出：少一个核心词、少一个限定词或修饰语、少一个并列项、少一个分句、概念颠倒、主体或对象错误、因果错误、张冠李戴。即使只少一个关键词，也必须明确指出，不能只写笼统的“内容不完整”。",
      "学生必须表达出与参考答案相同的关键含义；只有措辞不同但语义完全一致才算正确。不要替学生补写观点，也不要把漏掉的内容判成已答。",
      "reference_highlights 中的 text 必须逐字复制参考答案里对应的一段连续原文，不能改写、概括或只写关键词。每个漏答/答错片段单独一项；如果参考答案某一句、某个并列项或某个核心词没答出，就把那一小段原文作为 text。完整无误时该数组为空。",
      "必须只输出一个合法 JSON 对象，不要输出 Markdown 代码块，不要输出 JSON 之外的说明。",
      "JSON 字段必须为：cleaned_answer（整理后的学生答案字符串）、score（0-100整数）、level（优秀/良好/合格/需加强之一）、estimated_exam_score（按本题满分折算的数字）、wrong_or_missing_points（数组，每项含reference_point、problem、correction、missing_terms；missing_terms 为漏掉或答错的关键词/短语数组）、tips（2-4条针对性背诵建议）、memory_hook（一句简短记忆提示）。",
      "评分校准：只有完全准确且无遗漏才可给100；90-99仅允许极轻微措辞差异，不能有语义单元遗漏；漏掉核心词或分句必须明显扣分；核心内容大面积缺失时给0-59。宁可严格，不要虚高。不要输出多余字段，尽量简洁。"
    ].join("\n");

    const user = [
      `题型：${question.typeLabel}`,
      `题目：${question.prompt}`,
      `本题满分：${question.fullScore}分`,
      `作答方式：${mode === "exam" ? "模拟考试作答" : "文字默写"}`,
      "",
      "【参考答案】",
      reference,
      "",
      "【学生作答】",
      studentText,
      "",
      "请严格对照参考答案逐点批改，并按要求输出 JSON。"
    ].join("\n");

    return [
      { role: "system", content: system },
      { role: "user", content: user }
    ];
  }

  function extractJson(text) {
    if (!text) throw new Error("AI 没有返回内容");
    let cleaned = String(text).trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    try { return JSON.parse(cleaned); } catch (_) { /* continue */ }
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("AI 返回格式无法解析，请重试");
  }

  function normalizeResult(raw, question, mode, studentText) {
    const score = Math.max(0, Math.min(100, Math.round(Number(raw.score) || 0)));
    const fullScore = Number(question.fullScore) || 100;
    const examScore = Number(raw.estimated_exam_score);
    const correct = Array.isArray(raw.correct_points) ? raw.correct_points : [];
    const missing = Array.isArray(raw.wrong_or_missing_points) ? raw.wrong_or_missing_points : [];
    const tips = Array.isArray(raw.tips) ? raw.tips : [];
    const referenceText = question.answer.join("\n");

    const normalizedMissing = missing.map((item) => {
      if (typeof item === "string") {
        return { referencePoint: item, problem: "漏答", correction: "", missingTerms: [] };
      }
      const missingTerms = Array.isArray(item.missing_terms)
        ? item.missing_terms
        : Array.isArray(item.missingTerms)
          ? item.missingTerms
          : [];
      return {
        referencePoint: item.reference_point || item.point || "",
        problem: item.problem || "漏答",
        correction: item.correction || item.suggestion || "",
        missingTerms: missingTerms.map((term) => String(term || "").trim()).filter(Boolean)
      };
    }).filter((item) => item.referencePoint);

    const rawHighlights = Array.isArray(raw.reference_highlights) ? raw.reference_highlights : [];
    let normalizedHighlights = rawHighlights.map((item) => {
      if (typeof item === "string") return { text: item.trim(), problem: "漏答/错误", note: "" };
      return {
        text: String(item.text || item.excerpt || "").trim(),
        problem: item.problem || "漏答/错误",
        note: item.note || item.reason || ""
      };
    }).filter((item) => item.text);

    // Fallback for older model replies: use exact reference points or missing terms.
    if (!normalizedHighlights.length) {
      normalizedMissing.forEach((item) => {
        if (referenceText.includes(item.referencePoint)) {
          normalizedHighlights.push({ text: item.referencePoint, problem: item.problem, note: item.correction });
        }
        item.missingTerms.forEach((term) => {
          if (referenceText.includes(term)) {
            normalizedHighlights.push({ text: term, problem: item.problem || "漏答", note: item.correction });
          }
        });
      });
    }

    // Always surface explicit missing terms as red spans, even when the model supplied highlights.
    normalizedMissing.forEach((item) => {
      item.missingTerms.forEach((term) => {
        if (referenceText.includes(term)) {
          normalizedHighlights.push({ text: term, problem: item.problem || "漏答", note: item.correction });
        }
      });
    });

    // Remove duplicate spans.
    normalizedHighlights = normalizedHighlights.filter((item, index, list) =>
      list.findIndex((other) => other.text === item.text && other.problem === item.problem) === index
    );

    return {
      score,
      level: raw.level || (score >= 85 ? "优秀" : score >= 70 ? "良好" : score >= 60 ? "合格" : "需加强"),
      estimatedExamScore: Number.isFinite(examScore) ? Math.max(0, Math.min(fullScore, examScore)) : Math.round((score / 100) * fullScore * 10) / 10,
      fullScore,
      summary: raw.summary || "已完成逐点核对。",
      correctPoints: correct.map((item) => typeof item === "string" ? { point: item, studentEvidence: "" } : { point: item.point || item.title || "", studentEvidence: item.student_evidence || item.evidence || "" }).filter((item) => item.point),
      missingPoints: normalizedMissing,
      referenceHighlights: normalizedHighlights,
      tips: tips.map((item) => typeof item === "string" ? item : item.tip || item.text || "").filter(Boolean),
      memoryHook: raw.memory_hook || "",
      cleanedAnswer: raw.cleaned_answer || studentText,
      strictMode: true,
      mode,
      timestamp: Date.now(),
      questionId: question.id
    };
  }

  async function requestGrading(question, studentText, mode) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GRADING_TIMEOUT_MS);
    try {
      const response = await fetch(DEEPSEEK_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${state.apiKey.trim()}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: buildGradingMessages(question, studentText, mode),
          response_format: { type: "json_object" },
          temperature: 0.15,
          max_tokens: 1800
        })
      });
      if (!response.ok) throw new Error(await parseApiError(response));
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      return normalizeResult(extractJson(content), question, mode, studentText);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function gradeAnswer(studentText, mode) {
    if (state.grading) return;
    const q = getQuestion();
    if (!q) return;
    if (!state.apiKey.trim()) {
      openSettings();
      showToast("请先配置 DeepSeek API Key");
      return;
    }

    state.grading = true;
    dom.gradeWriteButton.disabled = true;
    setText(dom.gradeWriteButton.querySelector("span"), "正在批改…");
    dom.feedbackCard.hidden = false;
    dom.feedbackLoading.hidden = false;
    dom.feedbackContent.replaceChildren();
    dom.feedbackCard.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const result = await requestGrading(q, studentText, mode);
      state.results[q.id] = result;
      writeJSON(STORAGE.results, state.results);
      const historySaved = recordAttempt(q, result);
      dom.feedbackLoading.hidden = true;
      renderResult(result);
      renderQuestionList();
      updateHistoryIndicators();
      showToast(historySaved ? `批改完成：${result.score} 分，已记入历史` : "批改完成，但历史记录保存失败", historySaved ? 2200 : 3600);
    } catch (error) {
      dom.feedbackLoading.hidden = true;
      renderError(friendlyApiError(error), q);
    } finally {
      state.grading = false;
      dom.gradeWriteButton.disabled = false;
      setText(dom.gradeWriteButton.querySelector("span"), "提交 AI 批改");
    }
  }

  function renderError(message, question) {
    dom.feedbackContent.replaceChildren();
    const box = createEl("div", "error-box");
    box.append(createEl("strong", "", "批改没有完成"));
    box.append(createEl("p", "", message));
    const actions = createEl("div", "result-actions");
    const retry = createEl("button", "secondary-button compact", "打开 AI 设置");
    retry.type = "button";
    retry.addEventListener("click", openSettings);
    actions.append(retry);
    if (!state.apiKey.trim()) {
      const prompt = createEl("p", "", "请先在设置中填入 DeepSeek API Key。");
      box.insertBefore(prompt, actions);
    }
    box.append(actions);
    dom.feedbackContent.append(box);
    dom.feedbackCard.hidden = false;
    dom.feedbackCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderReferenceComparison(question, result) {
    const box = createEl("div", "reference-compare");
    const head = createEl("div", "reference-compare-head");
    const titleWrap = createEl("div");
    titleWrap.append(createEl("strong", "", "参考答案对照"));
    const legend = createEl("span", "reference-compare-legend");
    legend.append(createEl("i"));
    legend.append(document.createTextNode("红色为漏答或答错"));
    titleWrap.append(legend);
    head.append(titleWrap);
    box.append(head);

    let highlights = Array.isArray(result.referenceHighlights) ? result.referenceHighlights.slice() : [];
    const referenceText = question.answer.join("\n");
    (Array.isArray(result.missingPoints) ? result.missingPoints : []).forEach((item) => {
      if (item.referencePoint && referenceText.includes(item.referencePoint)) {
        highlights.push({ text: item.referencePoint, problem: item.problem || "漏答", note: item.correction || "" });
      }
      (Array.isArray(item.missingTerms) ? item.missingTerms : []).forEach((term) => {
        if (term && referenceText.includes(term)) {
          highlights.push({ text: term, problem: item.problem || "漏答", note: item.correction || "" });
        }
      });
    });

    // Deterministic local fallback: mark every reference character not covered by the student's answer.
    if (result.score < 100 || (Array.isArray(result.missingPoints) && result.missingPoints.length)) {
      highlights.push(...buildLocalMissingHighlights(question, result));
    }

    const unique = [];
    highlights.forEach((item) => {
      const text = String(item.text || "").trim();
      if (!text) return;
      if (!unique.some((other) => other.text === text && other.problem === item.problem)) {
        unique.push({ ...item, text });
      }
    });

    question.answer.forEach((paragraph) => {
      const p = createEl("p");
      appendHighlightedText(p, paragraph, unique);
      box.append(p);
    });
    return box;
  }

  function normalizeForDiff(text) {
    return String(text || "").replace(/[\s，。！？；：、,.!?;:()（）\[\]【】《》“”"'‘’…—\-·]/g, "");
  }

  function normalizedCharsWithMap(text) {
    const value = String(text || "");
    const chars = [];
    const map = [];
    for (let index = 0; index < value.length; index += 1) {
      const char = value[index];
      if (normalizeForDiff(char)) {
        chars.push(char);
        map.push(index);
      }
    }
    return { chars, map };
  }

  function lcsMatchedReferenceIndices(reference, student) {
    const n = reference.length;
    const m = student.length;
    if (!n || !m) return new Set();
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = reference[i] === student[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const matched = new Set();
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (reference[i] === student[j]) {
        matched.add(i);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }
    return matched;
  }

  function buildLocalMissingHighlights(question, result) {
    const student = normalizeForDiff(result.cleanedAnswer || "");
    const output = [];
    question.answer.forEach((paragraph) => {
      const { chars, map } = normalizedCharsWithMap(paragraph);
      if (!chars.length) return;
      const matched = lcsMatchedReferenceIndices(chars.join(""), student);
      let rangeStart = null;
      for (let index = 0; index <= chars.length; index += 1) {
        const isMissing = index < chars.length && !matched.has(index);
        if (isMissing && rangeStart === null) rangeStart = index;
        if (!isMissing && rangeStart !== null) {
          const originalStart = map[rangeStart];
          const originalEnd = map[index - 1] + 1;
          const text = paragraph.slice(originalStart, originalEnd).trim();
          if (text) {
            output.push({
              text,
              problem: "漏答/不完整",
              note: "本地逐字比对：参考答案此处未在你的作答中完整出现"
            });
          }
          rangeStart = null;
        }
      }
    });
    return output;
  }

  function appendHighlightedText(container, text, highlights) {
    const ranges = [];
    highlights.forEach((highlight) => {
      const target = String(highlight.text || "").trim();
      if (!target) return;
      let start = text.indexOf(target);
      while (start !== -1) {
        ranges.push({
          start,
          end: start + target.length,
          problem: highlight.problem || "漏答/错误",
          note: highlight.note || ""
        });
        start = text.indexOf(target, start + Math.max(1, target.length));
      }
    });

    ranges.sort((a, b) => a.start - b.start || b.end - a.end);
    let cursor = 0;
    ranges.forEach((range) => {
      if (range.start < cursor) return;
      if (range.start > cursor) container.append(document.createTextNode(text.slice(cursor, range.start)));
      const mark = createEl("mark", "reference-wrong-span", text.slice(range.start, range.end));
      mark.title = `${range.problem}${range.note ? `：${range.note}` : ""}`;
      mark.setAttribute("aria-label", `${range.problem}：${text.slice(range.start, range.end)}`);
      container.append(mark);
      cursor = range.end;
    });
    if (cursor < text.length) container.append(document.createTextNode(text.slice(cursor)));
  }

  function renderResult(result, options = {}) {
    dom.feedbackCard.hidden = false;
    dom.feedbackLoading.hidden = true;
    dom.feedbackContent.replaceChildren();

    // 1. Score
    const overview = createEl("div", "score-overview");
    const ring = createEl("div", "score-ring");
    ring.style.setProperty("--pct", String(result.score));
    const ringContent = createEl("div", "score-ring-content");
    const scoreNumber = createEl("div", "score-number", String(result.score));
    scoreNumber.append(createEl("small", "", " / 100"));
    ringContent.append(scoreNumber, createEl("div", "score-level", result.level));
    ring.append(ringContent);
    const copy = createEl("div", "score-copy");
    copy.append(createEl("h3", "", options.fromHistory ? "上次得分" : "本次得分"));
    const meta = createEl("div", "score-meta");
    meta.append(createEl("span", "", `本题估分 ${formatNumber(result.estimatedExamScore)} / ${result.fullScore}`));
    meta.append(createEl("span", "", result.mode === "exam" ? "模拟考试" : result.mode === "speak" ? "旧记录" : "文字默写"));
    meta.append(createEl("span", "", "严格逐点模式"));
    if (result.timestamp) meta.append(createEl("span", "", formatRelativeTime(result.timestamp)));
    copy.append(meta);
    overview.append(ring, copy);
    dom.feedbackContent.append(overview);

    // 2. Reference answer with omitted/wrong spans marked red.
    const comparisonQuestion = getQuestion(result.questionId) || getQuestion();
    if (comparisonQuestion) {
      const referenceSection = createEl("section", "result-section reference-section");
      referenceSection.append(renderReferenceComparison(comparisonQuestion, result));
      dom.feedbackContent.append(referenceSection);
    }

    // 3. Concrete mistakes and omissions.
    const wrongSection = createEl("section", "result-section");
    const wrongHeading = createEl("div", "result-section-heading wrong-heading");
    wrongHeading.append(createEl("span", "", "!"), createEl("h3", "", "错误的地方"));
    wrongSection.append(wrongHeading);
    if (result.missingPoints.length) {
      const list = createEl("div", "point-list");
      result.missingPoints.forEach((item) => {
        const card = createEl("div", "point-card bad");
        card.append(createEl("span", "problem-label", item.problem));
        card.append(createEl("strong", "", item.referencePoint));
        if (item.missingTerms?.length) {
          const termLine = createEl("p", "missing-terms-line");
          termLine.append(document.createTextNode("漏掉或答错的关键词："));
          item.missingTerms.forEach((term) => termLine.append(createEl("span", "missing-term", `“${term}”`)));
          card.append(termLine);
        }
        if (item.correction) card.append(createEl("p", "", `改正：${item.correction}`));
        list.append(card);
      });
      wrongSection.append(list);
    } else {
      wrongSection.append(createEl("div", "point-card ok", "没有发现明显错误或遗漏。"));
    }
    dom.feedbackContent.append(wrongSection);

    // 4. Targeted comments and mnemonic.
    const commentSection = createEl("section", "result-section comment-section");
    const commentHeading = createEl("div", "result-section-heading tip-heading");
    commentHeading.append(createEl("span", "", "记"), createEl("h3", "", "针对性点评与口诀"));
    commentSection.append(commentHeading);
    if (result.tips.length) {
      const tips = createEl("ul", "tip-list");
      result.tips.forEach((tip) => tips.append(createEl("li", "", tip)));
      commentSection.append(tips);
    }
    if (result.memoryHook) {
      commentSection.append(createEl("div", "memory-hook", `口诀 / 记忆抓手：${result.memoryHook}`));
    }
    if (!result.tips.length && !result.memoryHook) {
      commentSection.append(createEl("div", "point-card", "继续按参考答案逐句核对，重点补齐标红部分。"));
    }
    dom.feedbackContent.append(commentSection);

    const actions = createEl("div", "result-actions");
    const retry = createEl("button", "secondary-button compact", "再练一次");
    retry.type = "button";
    retry.addEventListener("click", () => {
      dom.feedbackCard.hidden = true;
      dom.feedbackContent.replaceChildren();
      dom.writeInput.value = "";
      updateWriteCount();
      persistDraft();
      dom.writeInput.focus();
      dom.feedbackCard.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    const openHistoryAction = createEl("button", "secondary-button compact", "查看错题历史");
    openHistoryAction.type = "button";
    openHistoryAction.addEventListener("click", () => openHistory("current"));
    const showReference = createEl("button", "secondary-button compact", "对照参考答案");
    showReference.type = "button";
    showReference.addEventListener("click", () => {
      setAnswerVisible(true);
      $("#answerCard").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    actions.append(retry, openHistoryAction, showReference);
    dom.feedbackContent.append(actions);
  }

  function formatNumber(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "0";
    return Number.isInteger(num) ? String(num) : num.toFixed(1);
  }

  function formatRelativeTime(timestamp) {
    const delta = Date.now() - timestamp;
    if (delta < 60_000) return "刚刚";
    if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} 分钟前`;
    if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} 小时前`;
    return `${Math.floor(delta / 86_400_000)} 天前`;
  }

  const MAX_ATTEMPTS_PER_QUESTION = 60;

  function getQuestionAttempts(questionId) {
    const list = state.attempts[questionId];
    if (!Array.isArray(list)) return [];
    return list.slice().sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
  }

  function getAllAttempts() {
    return Object.values(state.attempts)
      .flatMap((list) => Array.isArray(list) ? list : [])
      .filter((attempt) => attempt && attempt.questionId)
      .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
  }

  function migrateLegacyResults() {
    if (getAllAttempts().length) return;
    let migrated = 0;
    Object.entries(state.results).forEach(([questionId, result]) => {
      const question = getQuestion(questionId);
      if (!question || !result) return;
      state.attempts[questionId] = [{
        ...result,
        historyId: `legacy-${questionId}-${result.timestamp || Date.now()}`,
        questionId,
        questionPrompt: question.prompt,
        typeLabel: question.typeLabel,
        number: question.number,
        originalNumber: question.originalNumber,
        timestamp: result.timestamp || Date.now()
      }];
      migrated += 1;
    });
    if (migrated) writeJSON(STORAGE.attempts, state.attempts);
  }

  function recordAttempt(question, result) {
    const attempt = {
      ...result,
      historyId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      questionId: question.id,
      questionPrompt: question.prompt,
      typeLabel: question.typeLabel,
      number: question.number,
      originalNumber: question.originalNumber,
      timestamp: result.timestamp || Date.now()
    };
    state.attempts[question.id] = [attempt, ...getQuestionAttempts(question.id)].slice(0, MAX_ATTEMPTS_PER_QUESTION);
    const saved = writeJSON(STORAGE.attempts, state.attempts);
    updateHistoryIndicators();
    if (dom.historyDialog.open) renderHistory();
    scheduleLearningSync();
    return saved;
  }

  function updateHistoryIndicators() {
    const total = getAllAttempts().length;
    const current = getQuestionAttempts(state.activeId).length;
    dom.historyBadge.hidden = total === 0;
    setText(dom.historyBadge, total > 99 ? "99+" : String(total));
    setText(dom.historyInlineCount, String(current));
    dom.historyButton.title = total ? `错题历史（共 ${total} 次）` : "错题历史";
    dom.historyInlineButton.title = current ? `本题已有 ${current} 次历史记录` : "本题暂无历史记录";
  }

  function formatHistoryDate(timestamp) {
    const date = new Date(Number(timestamp) || Date.now());
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date);
  }

  function syncHistoryTabs() {
    const currentCount = getQuestionAttempts(state.activeId).length;
    const allCount = getAllAttempts().length;
    setText(dom.currentHistoryTabCount, String(currentCount));
    setText(dom.allHistoryTabCount, String(allCount));
    dom.historyTabs.forEach((tab) => {
      const active = tab.dataset.historyScope === state.historyScope;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function renderHistory() {
    syncHistoryTabs();
    const currentQuestion = getQuestion();
    const isCurrent = state.historyScope === "current";
    const attempts = isCurrent ? getQuestionAttempts(state.activeId) : getAllAttempts();
    const mistakeCount = attempts.reduce((sum, attempt) => sum + (Array.isArray(attempt.missingPoints) ? attempt.missingPoints.length : 0), 0);

    setText(dom.historyDialogTitle, isCurrent ? "本题错题历史" : "全部背诵记录");
    if (isCurrent) {
      setText(dom.historySummary, attempts.length
        ? `${currentQuestion?.typeLabel || ""}${currentQuestion?.number || ""} · 共练习 ${attempts.length} 次 · 最近 ${attempts[0]?.score ?? 0} 分 · 累计记录 ${mistakeCount} 个错误/遗漏点`
        : "还没有本题的历史记录。完成一次默写或背诵批改后，这里会保留每次错在哪里。");
    } else {
      const questionCount = new Set(attempts.map((attempt) => attempt.questionId)).size;
      setText(dom.historySummary, attempts.length
        ? `共 ${attempts.length} 次练习 · 涉及 ${questionCount} 道题 · 累计记录 ${mistakeCount} 个错误/遗漏点`
        : "还没有任何背诵记录。每次批改都会自动保存在这里。");
    }

    dom.historyList.replaceChildren();
    if (!attempts.length) {
      const empty = createEl("div", "history-empty");
      empty.append(createEl("strong", "", isCurrent ? "本题暂无历史" : "暂无背诵记录"));
      empty.append(createEl("p", "", "完成一次练习或模拟考试，错误点和得分会自动留在这里。"));
      dom.historyList.append(empty);
    } else {
      attempts.forEach((attempt) => {
        const question = getQuestion(attempt.questionId);
        const entry = createEl("article", "history-entry");
        const head = createEl("div", "history-entry-head");
        const meta = createEl("div", "history-entry-meta");
        meta.append(createEl("span", "history-date", formatHistoryDate(attempt.timestamp)));
        meta.append(createEl("span", "history-mode-chip", attempt.mode === "exam" ? "模拟考试" : attempt.mode === "speak" ? "旧记录" : "文字默写"));

        const scoreValue = Math.max(0, Math.min(100, Math.round(Number(attempt.score) || 0)));
        const scoreClass = scoreValue >= 85 ? "high" : scoreValue >= 60 ? "mid" : "low";
        const score = createEl("span", `history-score ${scoreClass}`, String(scoreValue));
        score.append(createEl("small", "", "分"));
        head.append(meta, score);
        entry.append(head);

        if (!isCurrent) {
          const questionLink = createEl("button", "history-question-link", `${attempt.typeLabel || question?.typeLabel || ""}${attempt.number || question?.number || ""} · ${attempt.questionPrompt || question?.prompt || "题目"}`);
          questionLink.type = "button";
          questionLink.addEventListener("click", () => {
            closeHistory();
            selectQuestion(attempt.questionId);
          });
          entry.append(questionLink);
        }

        const missing = Array.isArray(attempt.missingPoints) ? attempt.missingPoints : [];
        if (missing.length) {
          const errorList = createEl("div", "history-error-list");
          missing.forEach((item) => {
            const error = createEl("div", "history-error-item");
            error.append(createEl("span", "problem-label", item.problem || "错误/遗漏"));
            error.append(createEl("strong", "", item.referencePoint || "未返回错误点"));
            if (item.missingTerms?.length) error.append(createEl("p", "", `漏掉/答错关键词：${item.missingTerms.join("、")}`));
            if (item.correction) error.append(createEl("p", "", `改正：${item.correction}`));
            errorList.append(error);
          });
          entry.append(errorList);
        } else {
          entry.append(createEl("div", "history-clean-note", "本次没有明显错误或遗漏。"));
        }

        const details = createEl("details", "history-details");
        details.append(createEl("summary", "", "查看参考答案对照与本次建议"));
        const body = createEl("div", "history-detail-body");
        if (question) body.append(renderReferenceComparison(question, attempt));
        const tips = Array.isArray(attempt.tips) ? attempt.tips : [];
        if (tips.length) {
          body.append(createEl("p", "", "针对性点评"));
          const tipList = createEl("ul");
          tips.forEach((tip) => tipList.append(createEl("li", "", tip)));
          body.append(tipList);
        }
        if (attempt.memoryHook) body.append(createEl("p", "", `口诀 / 记忆抓手：${attempt.memoryHook}`));
        if (!body.childNodes.length) body.append(createEl("p", "", "本次没有额外记录。"));
        details.append(body);
        entry.append(details);
        dom.historyList.append(entry);
      });
    }

    dom.clearCurrentHistoryButton.disabled = getQuestionAttempts(state.activeId).length === 0;
    dom.clearAllHistoryButton.disabled = getAllAttempts().length === 0;
  }

  function openHistory(scope = "current") {
    state.historyScope = scope === "all" ? "all" : "current";
    renderHistory();
    if (typeof dom.historyDialog.showModal === "function") {
      if (!dom.historyDialog.open) dom.historyDialog.showModal();
    } else {
      dom.historyDialog.setAttribute("open", "");
    }
  }

  function closeHistory() {
    if (dom.historyDialog.open && typeof dom.historyDialog.close === "function") dom.historyDialog.close();
    else dom.historyDialog.removeAttribute("open");
  }

  function buildLearningBackup() {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        attempts: state.attempts,
        results: state.results,
        favorites: Array.from(state.favorites),
        exams: state.exams,
        drafts: state.drafts
      }
    };
  }

  function exportLearningBackup() {
    const backup = buildLearningBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `习概学习记录-2026-2027-1-${date}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("学习记录已导出，不包含 API Key");
  }

  async function importLearningBackup(file) {
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const incoming = parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
      const incomingAttempts = incoming.attempts && typeof incoming.attempts === "object" ? incoming.attempts : {};
      const incomingResults = incoming.results && typeof incoming.results === "object" ? incoming.results : {};
      const incomingExams = Array.isArray(incoming.exams) ? incoming.exams : [];
      const incomingFavorites = Array.isArray(incoming.favorites) ? incoming.favorites : [];
      const incomingDrafts = incoming.drafts && typeof incoming.drafts === "object" ? incoming.drafts : {};

      Object.entries(incomingAttempts).forEach(([questionId, list]) => {
        if (!Array.isArray(list)) return;
        const existing = Array.isArray(state.attempts[questionId]) ? state.attempts[questionId] : [];
        const merged = new Map();
        [...existing, ...list].forEach((attempt) => {
          if (!attempt || typeof attempt !== "object") return;
          const normalizedAttempt = {
            ...attempt,
            missingPoints: Array.isArray(attempt.missingPoints) ? attempt.missingPoints : [],
            correctPoints: Array.isArray(attempt.correctPoints) ? attempt.correctPoints : [],
            referenceHighlights: Array.isArray(attempt.referenceHighlights) ? attempt.referenceHighlights : [],
            tips: Array.isArray(attempt.tips) ? attempt.tips : []
          };
          const key = normalizedAttempt.historyId || `${normalizedAttempt.timestamp || 0}-${normalizedAttempt.score || 0}-${normalizedAttempt.cleanedAnswer || ""}`;
          const previous = merged.get(key);
          if (!previous || Number(normalizedAttempt.timestamp) > Number(previous.timestamp)) merged.set(key, normalizedAttempt);
        });
        state.attempts[questionId] = Array.from(merged.values())
          .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
          .slice(0, MAX_ATTEMPTS_PER_QUESTION);
      });

      Object.entries(incomingResults).forEach(([questionId, result]) => {
        if (!result || typeof result !== "object" || !Array.isArray(result.missingPoints)) return;
        const normalizedResult = {
          ...result,
          correctPoints: Array.isArray(result.correctPoints) ? result.correctPoints : [],
          referenceHighlights: Array.isArray(result.referenceHighlights) ? result.referenceHighlights : [],
          tips: Array.isArray(result.tips) ? result.tips : []
        };
        const existing = state.results[questionId];
        if (!existing || (Number(normalizedResult.timestamp) || 0) >= (Number(existing.timestamp) || 0)) {
          state.results[questionId] = normalizedResult;
        }
      });
      incomingFavorites.forEach((id) => { if (typeof id === "string") state.favorites.add(id); });
      if (incomingExams.length) {
        const examMap = new Map();
        [...state.exams, ...incomingExams].forEach((exam) => {
          if (exam && exam.id) examMap.set(exam.id, exam);
        });
        state.exams = Array.from(examMap.values())
          .sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0))
          .slice(0, MAX_EXAM_RECORDS);
      }
      Object.entries(incomingDrafts).forEach(([questionId, text]) => {
        if (!state.drafts[questionId] && typeof text === "string") state.drafts[questionId] = text;
      });

      writeJSON(STORAGE.attempts, state.attempts);
      writeJSON(STORAGE.results, state.results);
      writeJSON(STORAGE.favorites, Array.from(state.favorites));
      writeJSON(STORAGE.exams, state.exams);
      writeJSON(STORAGE.drafts, state.drafts);
      renderQuestion();
      renderHistory();
      updateHistoryIndicators();
      scheduleLearningSync();
      showToast("学习记录导入成功");
    } catch (error) {
      showToast("导入失败：文件格式不正确");
    } finally {
      dom.importBackupInput.value = "";
    }
  }

  dom.exportBackupButton.addEventListener("click", exportLearningBackup);
  dom.importBackupButton.addEventListener("click", () => dom.importBackupInput.click());
  dom.importBackupInput.addEventListener("change", () => importLearningBackup(dom.importBackupInput.files?.[0]));

  function buildSyncPayload() {
    return {
      version: 1,
      updatedAt: Date.now(),
      attempts: state.attempts,
      results: state.results,
      favorites: Array.from(state.favorites),
      exams: state.exams
    };
  }

  function mergeAttemptsFromSync(incomingAttempts) {
    if (!incomingAttempts || typeof incomingAttempts !== "object") return false;
    let changed = false;
    Object.entries(incomingAttempts).forEach(([questionId, list]) => {
      if (!Array.isArray(list)) return;
      const existing = Array.isArray(state.attempts[questionId]) ? state.attempts[questionId] : [];
      const merged = new Map();
      [...existing, ...list].forEach((attempt) => {
        if (!attempt || typeof attempt !== "object") return;
        const normalized = {
          ...attempt,
          missingPoints: Array.isArray(attempt.missingPoints) ? attempt.missingPoints : [],
          correctPoints: Array.isArray(attempt.correctPoints) ? attempt.correctPoints : [],
          referenceHighlights: Array.isArray(attempt.referenceHighlights) ? attempt.referenceHighlights : [],
          tips: Array.isArray(attempt.tips) ? attempt.tips : []
        };
        const key = normalized.historyId || `${normalized.timestamp || 0}-${normalized.score || 0}-${normalized.cleanedAnswer || ""}`;
        const previous = merged.get(key);
        if (!previous || (Number(normalized.timestamp) || 0) > (Number(previous.timestamp) || 0)) {
          merged.set(key, normalized);
        }
      });
      const next = Array.from(merged.values())
        .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
        .slice(0, MAX_ATTEMPTS_PER_QUESTION);
      if (next.length !== existing.length || JSON.stringify(next) !== JSON.stringify(existing)) changed = true;
      state.attempts[questionId] = next;
    });
    if (changed) writeJSON(STORAGE.attempts, state.attempts);
    return changed;
  }

  function mergeSyncData(remote) {
    if (!remote || typeof remote !== "object") return false;
    let changed = mergeAttemptsFromSync(remote.attempts);
    const incomingResults = remote.results && typeof remote.results === "object" ? remote.results : {};
    Object.entries(incomingResults).forEach(([questionId, result]) => {
      if (!result || typeof result !== "object" || !Array.isArray(result.missingPoints)) return;
      const existing = state.results[questionId];
      if (!existing || (Number(result.timestamp) || 0) >= (Number(existing.timestamp) || 0)) {
        state.results[questionId] = result;
        changed = true;
      }
    });
    (Array.isArray(remote.favorites) ? remote.favorites : []).forEach((id) => {
      if (typeof id === "string" && !state.favorites.has(id)) {
        state.favorites.add(id);
        changed = true;
      }
    });
    if (Array.isArray(remote.exams) && remote.exams.length) {
      const map = new Map();
      [...state.exams, ...remote.exams].forEach((exam) => {
        if (exam && exam.id) {
          const previous = map.get(exam.id);
          if (!previous || (Number(exam.completedAt) || 0) >= (Number(previous.completedAt) || 0)) map.set(exam.id, exam);
        }
      });
      const next = Array.from(map.values())
        .sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0))
        .slice(0, MAX_EXAM_RECORDS);
      if (next.length !== state.exams.length || JSON.stringify(next) !== JSON.stringify(state.exams)) changed = true;
      state.exams = next;
    }
    if (changed) {
      writeJSON(STORAGE.results, state.results);
      writeJSON(STORAGE.favorites, Array.from(state.favorites));
      writeJSON(STORAGE.exams, state.exams);
    }
    return changed;
  }

  function updateSyncStatus(status, text) {
    if (!dom.syncState) return;
    dom.syncState.className = `sync-state ${status}`;
    setText(dom.syncStateText, text);
  }

  async function syncLearningData() {
    if (state.syncInFlight || !location.protocol.startsWith("http")) return;
    if (location.hostname.endsWith("github.io")) {
      updateSyncStatus("offline", "固定云端版：记录保存在当前浏览器");
      return;
    }
    state.syncInFlight = true;
    updateSyncStatus("syncing", "电脑同步：正在合并…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const getResponse = await fetch("./__sync", { cache: "no-store", signal: controller.signal });
      if (!getResponse.ok || !String(getResponse.headers.get("content-type") || "").includes("application/json")) {
        throw new Error("sync unavailable");
      }
      const remote = await getResponse.json();
      mergeSyncData(remote);
      const postResponse = await fetch("./__sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(buildSyncPayload())
      });
      if (!postResponse.ok) throw new Error("sync write failed");
      const merged = await postResponse.json();
      mergeSyncData(merged);
      state.lastSyncAt = Date.now();
      updateSyncStatus("connected", `电脑同步：已连接 · ${new Date(state.lastSyncAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`);
      renderQuestionList();
      updateHistoryIndicators();
      if (dom.historyDialog.open) renderHistory();
    } catch (_) {
      updateSyncStatus("offline", "电脑同步：当前不是局域网同步入口");
    } finally {
      clearTimeout(timeout);
      state.syncInFlight = false;
    }
  }

  function scheduleLearningSync() {
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(() => syncLearningData(), 900);
  }

  window.addEventListener("online", () => syncLearningData());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncLearningData();
  });

  function clearCurrentHistory() {
    const question = getQuestion();
    if (!question || getQuestionAttempts(question.id).length === 0) return;
    if (!window.confirm(`确定清空「${question.typeLabel}${question.number}」的全部历史记录吗？`)) return;
    delete state.attempts[question.id];
    delete state.results[question.id];
    writeJSON(STORAGE.attempts, state.attempts);
    writeJSON(STORAGE.results, state.results);
    dom.feedbackCard.hidden = true;
    dom.feedbackContent.replaceChildren();
    renderQuestionList();
    updateHistoryIndicators();
    renderHistory();
    showToast("本题历史已清空");
  }

  function clearAllHistory() {
    if (getAllAttempts().length === 0) return;
    if (!window.confirm("确定清空全部题目的背诵历史吗？此操作无法撤销。")) return;
    state.attempts = {};
    state.results = {};
    writeJSON(STORAGE.attempts, state.attempts);
    writeJSON(STORAGE.results, state.results);
    dom.feedbackCard.hidden = true;
    dom.feedbackContent.replaceChildren();
    renderQuestionList();
    updateHistoryIndicators();
    renderHistory();
    showToast("全部历史记录已清空");
  }

  dom.historyButton.addEventListener("click", () => openHistory("current"));
  dom.historyInlineButton.addEventListener("click", () => openHistory("current"));
  dom.closeHistoryButton.addEventListener("click", closeHistory);
  dom.historyDialog.addEventListener("click", (event) => {
    if (event.target === dom.historyDialog) closeHistory();
  });
  dom.historyTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.historyScope = tab.dataset.historyScope === "all" ? "all" : "current";
      renderHistory();
    });
  });
  dom.clearCurrentHistoryButton.addEventListener("click", clearCurrentHistory);
  dom.clearAllHistoryButton.addEventListener("click", clearAllHistory);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    dom.installAppButton.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    state.deferredInstallPrompt = null;
    dom.installAppButton.hidden = true;
    showToast("已安装到桌面");
  });

  dom.installAppButton.addEventListener("click", async () => {
    if (!state.deferredInstallPrompt) {
      showToast("请使用浏览器菜单中的“添加到主屏幕”");
      return;
    }
    state.deferredInstallPrompt.prompt();
    const choice = await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    if (choice?.outcome === "accepted") dom.installAppButton.hidden = true;
  });

  function init() {
    if (!QUESTIONS.length) {
      document.body.textContent = "题库加载失败，请刷新页面。";
      return;
    }
    migrateLegacyResults();
    updateApiStatus();
    syncCategoryTabs();
    renderQuestion();
    setTimeout(() => syncLearningData(), 700);
    setInterval(() => syncLearningData(), 30000);

    if (!state.apiKey.trim()) {
      setTimeout(() => {
        if (!state.apiKey.trim()) openSettings();
      }, 450);
    }

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => { /* optional */ });
      });
    }
  }

  init();
})();
