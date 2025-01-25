/**
 * Resume Parser & Skill Matcher — frontend logic.
 * Vanilla JS, no frameworks. Talks to the Flask backend via fetch().
 */

(() => {
  "use strict";

  // ------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------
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
  const candidateName = document.getElementById("candidateName");
  const breakdownBars = document.getElementById("breakdownBars");

  const matchedSkillsEl = document.getElementById("matchedSkills");
  const missingSkillsEl = document.getElementById("missingSkills");
  const extraSkillsEl = document.getElementById("extraSkills");
  const suggestionsList = document.getElementById("suggestionsList");

  const downloadParsedBtn = document.getElementById("downloadParsedBtn");
  const downloadReportBtn = document.getElementById("downloadReportBtn");

  const toggleHistoryBtn = document.getElementById("toggleHistoryBtn");
  const closeHistoryBtn = document.getElementById("closeHistoryBtn");
  const historyDrawer = document.getElementById("historyDrawer");
  const drawerOverlay = document.getElementById("drawerOverlay");
  const historyList = document.getElementById("historyList");

  const SCORE_RING_CIRCUMFERENCE = 440; // 2 * PI * r(70)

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

  function renderBadges(container, items, emptyMessage) {
    container.innerHTML = "";
    if (!items || items.length === 0) {
      const span = document.createElement("span");
      span.className = "badges__empty";
      span.textContent = emptyMessage;
      container.appendChild(span);
      return;
    }
    items.forEach((skill) => {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = skill;
      container.appendChild(badge);
    });
  }

  function scoreColor(score) {
    if (score >= 75) return "var(--success)";
    if (score >= 50) return "var(--primary)";
    return "var(--danger)";
  }

  // ------------------------------------------------------------------
  // Upload handling (drag-and-drop + click-to-browse)
  // ------------------------------------------------------------------
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  ["dragenter", "dragover"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
    });
  });

  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) handleFileUpload(file);
  });

  fileChipRemove.addEventListener("click", () => {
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
      // Simulated progress bump while the request is in flight, since
      // fetch() doesn't expose upload progress without XHR.
      const progressTimer = setInterval(() => {
        const current = parseFloat(uploadProgressBar.style.width);
        if (current < 85) uploadProgressBar.style.width = `${current + 8}%`;
      }, 120);

      const response = await fetch("/upload", { method: "POST", body: formData });
      const result = await response.json();

      clearInterval(progressTimer);
      uploadProgressBar.style.width = "100%";

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Upload failed");
      }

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

    if (!state.uploadedFilename) {
      showError("Please upload a resume first.");
      return;
    }

    const jdText = jdTextarea.value.trim();
    if (!jdText) {
      showError("Please paste a job description.");
      return;
    }

    setMatchLoading(true);

    try {
      // Step 1: parse the uploaded resume
      const parseResponse = await fetch("/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: state.uploadedFilename }),
      });
      const parseResult = await parseResponse.json();

      if (!parseResponse.ok || !parseResult.success) {
        throw new Error(parseResult.message || "Failed to parse resume");
      }

      state.parsedResume = parseResult.data;

      // Step 2: match against the job description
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

      if (!matchResponse.ok || !matchResult.success) {
        throw new Error(matchResult.message || "Failed to match resume");
      }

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

    // Animate the score ring
    const overall = Math.max(0, Math.min(100, score.overall_match));
    const offset = SCORE_RING_CIRCUMFERENCE - (overall / 100) * SCORE_RING_CIRCUMFERENCE;
    requestAnimationFrame(() => {
      scoreRingFill.style.stroke = scoreColor(overall);
      scoreRingFill.style.strokeDashoffset = offset;
    });
    animateCounter(overallScoreValue, overall);

    // Breakdown bars
    breakdownBars.innerHTML = "";
    const rows = [
      ["Skills", score.skills],
      ["Education", score.education],
      ["Experience", score.experience],
      ["Projects", score.projects],
    ];
    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "breakdown-bar__row";
      row.innerHTML = `
        <span class="breakdown-bar__label">${label}</span>
        <span class="breakdown-bar__track">
          <span class="breakdown-bar__fill" style="width:0%; background:${scoreColor(value)}"></span>
        </span>
        <span class="breakdown-bar__value">${Math.round(value)}%</span>
      `;
      breakdownBars.appendChild(row);
      requestAnimationFrame(() => {
        row.querySelector(".breakdown-bar__fill").style.width = `${value}%`;
      });
    });

    renderBadges(matchedSkillsEl, score.matched_skills, "No matched skills found.");
    renderBadges(missingSkillsEl, score.missing_skills, "No missing skills — full coverage!");
    renderBadges(extraSkillsEl, score.extra_skills, "No extra skills detected.");

    suggestionsList.innerHTML = "";
    (suggestions || []).forEach((tip) => {
      const li = document.createElement("li");
      li.textContent = tip;
      suggestionsList.appendChild(li);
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
    if (!state.parsedResume) {
      showError("Nothing to download yet — run a match first.");
      return;
    }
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
