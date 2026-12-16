/**
 * Resume Parser & Skill Matcher — frontend logic.
 * Vanilla JS, no frameworks. Talks to the Flask backend via fetch().
 */

(() => {
  "use strict";

  const state = {
    uploadedFilename: null,
    originalName: null,
    parsedResume: null,
    lastMatchResult: null,
  };

  // ------------------------------------------------------------------
  // Element refs
  // ------------------------------------------------------------------
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("fileInput");
  const fileChip = document.getElementById("fileChip");
  const fileChipName = document.getElementById("fileChipName");
  const fileChipRemove = document.getElementById("fileChipRemove");
  const uploadProgress = document.getElementById("uploadProgress");
  const uploadProgressBar = document.getElementById("uploadProgressBar");

  const jdTextarea = document.getElementById("jdTextarea");
  const matchBtn = document.getElementById("matchBtn");
  const matchBtnLabel = document.getElementById("matchBtnLabel");
  const matchSpinner = document.getElementById("matchSpinner");
  const errorText = document.getElementById("errorText");

  const emptyState = document.getElementById("emptyState");
  const resultsContent = document.getElementById("resultsContent");

  const overallScoreValue = document.getElementById("overallScoreValue");
  const scoreRingFill = document.getElementById("scoreRingFill");
  const matchPill = document.getElementById("matchPill");
  const matchPillLabel = document.getElementById("matchPillLabel");
  const candidateName = document.getElementById("candidateName");
  const breakdownBars = document.getElementById("breakdownBars");

  const skillBadgesEl = document.getElementById("skillBadges");
  const insightsList = document.getElementById("insightsList");

  const downloadParsedBtn = document.getElementById("downloadParsedBtn");
  const downloadReportBtn = document.getElementById("downloadReportBtn");

  const toggleHistoryBtn = document.getElementById("toggleHistoryBtn");
  const closeHistoryBtn = document.getElementById("closeHistoryBtn");
  const historyDrawer = document.getElementById("historyDrawer");
  const drawerOverlay = document.getElementById("drawerOverlay");
  const historyList = document.getElementById("historyList");

  const SCORE_RING_CIRCUMFERENCE = 440; // 2 * PI * r(70)

  const ICONS = {
    skills: '<svg viewBox="0 0 24 24" fill="none"><path d="M9 8l-4 4 4 4M15 8l4 4-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    education: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4L2 9l10 5 10-5-10-5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    experience: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" stroke-width="1.8"/></svg>',
    projects: '<svg viewBox="0 0 24 24" fill="none"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warningTriangle: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L21 19H3L12 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.5" r="0.9" fill="currentColor"/></svg>',
    crossCircle: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };

  const CATEGORY_META = {
    skills:     { chip: "indigo", icon: ICONS.skills,     color: "var(--primary)" },
    education:  { chip: "blue",   icon: ICONS.education,  color: "var(--blue)" },
    experience: { chip: "green",  icon: ICONS.experience, color: "var(--green)" },
    projects:   { chip: "orange", icon: ICONS.projects,   color: "var(--orange)" },
  };

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function showError(message) {
    errorText.textContent = message;
    errorText.hidden = false;
  }
  function clearError() {
    errorText.hidden = true;
    errorText.textContent = "";
  }
  function setMatchLoading(isLoading) {
    matchBtn.disabled = isLoading;
    matchSpinner.hidden = !isLoading;
    matchBtnLabel.textContent = isLoading ? "Matching..." : "Match Resume";
  }

  // ------------------------------------------------------------------
  // Upload handling (drag-and-drop + click-to-browse)
  // ------------------------------------------------------------------
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); }
  });
  ["dragenter", "dragover"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add("is-dragover"); });
  });
  ["dragleave", "drop"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove("is-dragover"); });
  });
  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) handleFileUpload(file);
  });
  fileChipRemove.addEventListener("click", (e) => {
    e.stopPropagation();
    state.uploadedFilename = null;
    state.originalName = null;
    state.parsedResume = null;
    fileChip.hidden = true;
    fileInput.value = "";
  });

  async function handleFileUpload(file) {
    clearError();
    const ext = file.name.split(".").pop().toLowerCase();
    if (!["pdf", "docx"].includes(ext)) {
      showError("Only PDF and DOCX files are allowed.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);

    uploadProgress.hidden = false;
    uploadProgressBar.style.width = "10%";

    try {
      const progressTimer = setInterval(() => {
        const current = parseFloat(uploadProgressBar.style.width);
        if (current < 85) uploadProgressBar.style.width = `${current + 8}%`;
      }, 120);

      const response = await fetch("/upload", { method: "POST", body: formData });
      const result = await response.json();

      clearInterval(progressTimer);
      uploadProgressBar.style.width = "100%";

      if (!response.ok || !result.success) throw new Error(result.message || "Upload failed");

      state.uploadedFilename = result.data.filename;
      state.originalName = result.data.original_name;

      fileChipName.textContent = result.data.original_name;
      fileChip.hidden = false;

      setTimeout(() => {
        uploadProgress.hidden = true;
        uploadProgressBar.style.width = "0%";
      }, 400);

    } catch (err) {
      uploadProgress.hidden = true;
      uploadProgressBar.style.width = "0%";
      showError(err.message || "Something went wrong while uploading.");
    }
  }

  // ------------------------------------------------------------------
  // Match flow: /parse then /match
  // ------------------------------------------------------------------
  matchBtn.addEventListener("click", async () => {
    clearError();

    if (!state.uploadedFilename) { showError("Please upload a resume first."); return; }
    const jdText = jdTextarea.value.trim();
    if (!jdText) { showError("Please paste a job description."); return; }

    setMatchLoading(true);

    try {
      const parseResponse = await fetch("/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: state.uploadedFilename }),
      });
      const parseResult = await parseResponse.json();
      if (!parseResponse.ok || !parseResult.success) throw new Error(parseResult.message || "Failed to parse resume");
      state.parsedResume = parseResult.data;

      const matchResponse = await fetch("/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parsed_resume: state.parsedResume,
          job_description: jdText,
          filename: state.originalName,
        }),
      });
      const matchResult = await matchResponse.json();
      if (!matchResponse.ok || !matchResult.success) throw new Error(matchResult.message || "Failed to match resume");

      state.lastMatchResult = matchResult.data;
      renderResults();

    } catch (err) {
      showError(err.message || "Something went wrong.");
    } finally {
      setMatchLoading(false);
    }
  });

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------
  function renderResults() {
    const { score_breakdown: score, suggestions } = state.lastMatchResult;

    emptyState.hidden = true;
    resultsContent.hidden = false;

    candidateName.textContent = state.parsedResume.name || "Candidate";

    const overall = Math.max(0, Math.min(100, score.overall_match));
    const offset = SCORE_RING_CIRCUMFERENCE - (overall / 100) * SCORE_RING_CIRCUMFERENCE;

    let pillClass = "", pillText = "", ringColor = "var(--primary)";
    if (overall >= 80) { pillClass = "is-excellent"; pillText = "Excellent Match"; ringColor = "var(--primary)"; }
    else if (overall >= 60) { pillClass = ""; pillText = "Good Match"; ringColor = "var(--success)"; }
    else if (overall >= 40) { pillClass = "is-fair"; pillText = "Fair Match"; ringColor = "var(--warning)"; }
    else { pillClass = "is-poor"; pillText = "Needs Improvement"; ringColor = "var(--danger)"; }

    matchPill.className = `match-pill ${pillClass}`.trim();
    matchPillLabel.textContent = pillText;

    requestAnimationFrame(() => {
      scoreRingFill.style.stroke = ringColor;
      scoreRingFill.style.strokeDashoffset = offset;
    });
    animateCounter(overallScoreValue, overall);

    // Breakdown bars
    breakdownBars.innerHTML = "";
    const rows = [
      ["skills", "Skills", score.skills],
      ["education", "Education", score.education],
      ["experience", "Experience", score.experience],
      ["projects", "Projects", score.projects],
    ];
    rows.forEach(([key, label, value]) => {
      const meta = CATEGORY_META[key];
      const row = document.createElement("div");
      row.className = "breakdown-bar__row";
      row.innerHTML = `
        <span class="breakdown-bar__label">
          <span class="icon-chip icon-chip--${meta.chip}">${meta.icon}</span>
          <span>${label}</span>
        </span>
        <span class="breakdown-bar__track">
          <span class="breakdown-bar__fill" style="width:0%; background:${meta.color}"></span>
        </span>
        <span class="breakdown-bar__value">${Math.round(value)}%</span>
      `;
      breakdownBars.appendChild(row);
      requestAnimationFrame(() => {
        row.querySelector(".breakdown-bar__fill").style.width = `${value}%`;
      });
    });

    renderSkillBadges(score);
    renderInsights(score, suggestions);
  }

  function renderSkillBadges(score) {
    skillBadgesEl.innerHTML = "";
    const groups = [
      { list: score.matched_skills, cls: "badge--matched", icon: ICONS.check },
      { list: score.extra_skills, cls: "badge--partial", icon: ICONS.check },
      { list: score.missing_skills, cls: "badge--missing", icon: ICONS.cross },
    ];

    const total = groups.reduce((sum, g) => sum + (g.list ? g.list.length : 0), 0);
    if (total === 0) {
      const span = document.createElement("span");
      span.className = "badges__empty";
      span.textContent = "No skills detected in either the resume or the job description.";
      skillBadgesEl.appendChild(span);
      return;
    }

    groups.forEach((group) => {
      (group.list || []).forEach((skill) => {
        const badge = document.createElement("span");
        badge.className = `badge ${group.cls}`;
        badge.innerHTML = `${group.icon}<span>${skill}</span>`;
        skillBadgesEl.appendChild(badge);
      });
    });
  }

  function renderInsights(score, suggestions) {
    insightsList.innerHTML = "";
    const insights = [];

    if (score.skills >= 70) insights.push({ type: "positive", text: "Strong skill overlap with the job requirements" });
    if (score.experience >= 70) insights.push({ type: "positive", text: "Solid, relevant experience for this role" });
    if (score.projects >= 70) insights.push({ type: "positive", text: "Excellent project alignment with requirements" });
    if (score.education >= 70) insights.push({ type: "positive", text: "Education background aligns well with requirements" });

    (score.extra_skills || []).slice(0, 2).forEach((skill) => {
      insights.push({ type: "warning", text: `Consider highlighting your experience with ${skill}` });
    });

    (score.missing_skills || []).slice(0, 3).forEach((skill) => {
      insights.push({ type: "negative", text: `${skill} not found in resume` });
    });

    if (insights.length === 0 && suggestions && suggestions.length) {
      suggestions.forEach((tip) => insights.push({ type: "warning", text: tip }));
    }

    const iconMap = {
      positive: ICONS.checkCircle,
      warning: ICONS.warningTriangle,
      negative: ICONS.crossCircle,
    };

    insights.forEach((item) => {
      const div = document.createElement("div");
      div.className = `insight-item insight-item--${item.type}`;
      div.innerHTML = `<span class="insight-item__icon">${iconMap[item.type]}</span><span>${item.text}</span>`;
      insightsList.appendChild(div);
    });
  }

  function animateCounter(el, target) {
    const duration = 800;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      el.textContent = Math.round(progress * target);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------
  // Downloads
  // ------------------------------------------------------------------
  downloadParsedBtn.addEventListener("click", async () => {
    if (!state.parsedResume) { showError("Nothing to download yet — run a match first."); return; }
    try {
      const response = await fetch("/save-parsed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parsed_resume: state.parsedResume }),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message);
      window.location.href = `/download/${result.data.report_filename}`;
    } catch (err) {
      showError(err.message || "Could not prepare download.");
    }
  });

  downloadReportBtn.addEventListener("click", () => {
    if (!state.lastMatchResult || !state.lastMatchResult.report_filename) {
      showError("Nothing to download yet — run a match first.");
      return;
    }
    window.location.href = `/download/${state.lastMatchResult.report_filename}`;
  });

  // ------------------------------------------------------------------
  // History drawer
  // ------------------------------------------------------------------
  function openDrawer() {
    historyDrawer.classList.add("is-open");
    drawerOverlay.hidden = false;
    loadHistory();
  }
  function closeDrawer() {
    historyDrawer.classList.remove("is-open");
    drawerOverlay.hidden = true;
  }

  toggleHistoryBtn.addEventListener("click", openDrawer);
  closeHistoryBtn.addEventListener("click", closeDrawer);
  drawerOverlay.addEventListener("click", closeDrawer);

  async function loadHistory() {
    historyList.innerHTML = `<p class="history-empty">Loading...</p>`;
    try {
      const response = await fetch("/dashboard");
      const result = await response.json();
      if (!result.success) throw new Error(result.message);

      const items = result.data;
      if (!items.length) {
        historyList.innerHTML = `<p class="history-empty">No results yet. Run your first match to see it here.</p>`;
        return;
      }

      historyList.innerHTML = "";
      items.forEach((item) => {
        const div = document.createElement("div");
        div.className = "history-item";
        const date = new Date(item.created_at).toLocaleString();
        div.innerHTML = `
          <div class="history-item__top">
            <span class="history-item__name">${item.candidate_name || "Unknown"}</span>
            <span class="history-item__score">${Math.round(item.overall_score)}%</span>
          </div>
          <div class="history-item__meta">${item.resume_filename} &middot; ${date}</div>
        `;
        historyList.appendChild(div);
      });
    } catch (err) {
      historyList.innerHTML = `<p class="history-empty">Could not load history.</p>`;
    }
  }

})();
