import { api } from "./api.js";
import { renderRadarChart, seriesColor } from "./chart.js";
import { DEFAULT_CLUSTER, dimensions, questions } from "./data.js";
import {
  average,
  computeDimensionScores,
  computeOverallScore,
  maturitySummary,
  periodLabel,
  sortAssessments,
} from "./scoring.js";

const ADMIN_TOKEN_STORAGE_KEY = "pmf.adminToken";
const INVITE_ROUTE_PREFIX = "/invite/";
const ADMIN_ROUTE = "/admin";

function resolveInviteToken() {
  const url = new URL(window.location.href);
  const queryToken = url.searchParams.get("invite") || "";
  const pathToken = url.pathname.startsWith(INVITE_ROUTE_PREFIX)
    ? decodeURIComponent(url.pathname.slice(INVITE_ROUTE_PREFIX.length))
    : "";

  return pathToken || queryToken;
}

const state = {
  mode: "auth",
  adminView: "dashboard",
  adminToken: window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || "",
  inviteToken: resolveInviteToken(),
  teams: [],
  assessments: [],
  invites: [],
  compareSelection: new Set(),
  editingTeamId: null,
  publicInvite: null,
  publicAssessment: null,
  publicError: "",
  publicSubmissionComplete: false,
  previousFocus: null,
};

const els = {
  authScreen: document.querySelector("#auth-screen"),
  publicScreen: document.querySelector("#public-screen"),
  adminScreen: document.querySelector("#admin-screen"),
  adminLoginForm: document.querySelector("#admin-login-form"),
  adminTokenInput: document.querySelector("#admin-token-input"),
  navLinks: [...document.querySelectorAll(".nav-link")],
  viewEyebrow: document.querySelector("#view-eyebrow"),
  viewTitle: document.querySelector("#view-title"),
  views: [...document.querySelectorAll(".view")],
  dimensionList: document.querySelector("#dimension-list"),
  publicDimensionList: document.querySelector("#public-dimension-list"),
  exportCsvButton: document.querySelector("#export-csv-button"),
  exportJsonButton: document.querySelector("#export-json-button"),
  signOutButton: document.querySelector("#sign-out-button"),
  toast: document.querySelector("#toast"),

  statTeamCount: document.querySelector("#stat-team-count"),
  statAssessmentCount: document.querySelector("#stat-assessment-count"),
  statOpenInvites: document.querySelector("#stat-open-invites"),
  statLatestPeriod: document.querySelector("#stat-latest-period"),
  recentAssessments: document.querySelector("#recent-assessments"),
  dashboardClusterFilter: document.querySelector("#dashboard-cluster-filter"),
  dashboardChartState: document.querySelector("#dashboard-chart-state"),
  dashboardChartWrap: document.querySelector("#dashboard-chart-wrap"),
  dashboardChartTeam: document.querySelector("#dashboard-chart-team"),
  dashboardChartPeriod: document.querySelector("#dashboard-chart-period"),
  dashboardInterpretation: document.querySelector("#dashboard-interpretation"),
  dashboardRadar: document.querySelector("#dashboard-radar"),

  inviteYear: document.querySelector("#invite-year"),
  inviteQuarter: document.querySelector("#invite-quarter"),
  generateOpenLink: document.querySelector("#generate-open-link"),
  generateCycleLinks: document.querySelector("#generate-cycle-links"),
  helpModal: document.querySelector("#help-modal"),
  helpModalTitle: document.querySelector("#help-modal-title"),
  helpModalBody: document.querySelector("#help-modal-body"),
  helpModalClose: document.querySelector("#help-modal-close"),
  helpModalOk: document.querySelector("#help-modal-ok"),
  inviteList: document.querySelector("#invite-list"),

  compareMode: document.querySelector("#compare-mode"),
  compareCluster: document.querySelector("#compare-cluster"),
  compareTeam: document.querySelector("#compare-team"),
  compareYear: document.querySelector("#compare-year"),
  compareQuarter: document.querySelector("#compare-quarter"),
  compareSeriesList: document.querySelector("#compare-series-list"),
  compareEmpty: document.querySelector("#compare-empty"),
  compareChartWrap: document.querySelector("#compare-chart-wrap"),
  compareRadar: document.querySelector("#compare-radar"),
  compareLegend: document.querySelector("#compare-legend"),

  historyClusterFilter: document.querySelector("#history-cluster-filter"),
  historyTeamFilter: document.querySelector("#history-team-filter"),
  historyYearFilter: document.querySelector("#history-year-filter"),
  historyList: document.querySelector("#history-list"),
  historyItemTemplate: document.querySelector("#history-item-template"),

  teamForm: document.querySelector("#team-form"),
  teamName: document.querySelector("#team-name"),
  teamCluster: document.querySelector("#team-cluster"),
  teamOwner: document.querySelector("#team-owner"),
  teamNotes: document.querySelector("#team-notes"),
  teamSubmitButton: document.querySelector("#team-submit-button"),
  teamCancelButton: document.querySelector("#team-cancel-button"),
  teamList: document.querySelector("#team-list"),

  publicTitle: document.querySelector("#public-title"),
  publicSummary: document.querySelector("#public-summary"),
  publicTeamName: document.querySelector("#public-team-name"),
  publicTeamCluster: document.querySelector("#public-team-cluster"),
  publicTeamOwner: document.querySelector("#public-team-owner"),
  publicPeriod: document.querySelector("#public-period"),
  publicNote: document.querySelector("#public-note"),
  publicFormWrap: document.querySelector("#public-form-wrap"),
  publicAssessmentForm: document.querySelector("#public-assessment-form"),
  publicTeamFields: document.querySelector("#public-team-fields"),
  publicTeamNameInput: document.querySelector("#public-team-name-input"),
  publicTeamClusterInput: document.querySelector("#public-team-cluster-input"),
  publicTeamOwnerInput: document.querySelector("#public-team-owner-input"),
  publicSubmitterFields: document.querySelector("#public-submitter-fields"),
  publicSections: document.querySelector("#public-sections"),
  publicSubmitterName: document.querySelector("#public-submitter-name"),
  publicSubmitterEmail: document.querySelector("#public-submitter-email"),
  publicLockedSubmitter: document.querySelector("#public-locked-submitter"),
  publicLockedSubmitterName: document.querySelector("#public-locked-submitter-name"),
  publicLockedSubmitterEmail: document.querySelector("#public-locked-submitter-email"),
  publicNotes: document.querySelector("#public-notes"),
  publicSubmitButton: document.querySelector("#public-submit-button"),
  publicStatusCard: document.querySelector("#public-status-card"),
  publicStatusTitle: document.querySelector("#public-status-title"),
  publicStatusBody: document.querySelector("#public-status-body"),
  publicThanksCard: document.querySelector("#public-thanks-card"),
  publicThanksScore: document.querySelector("#public-thanks-score"),
  publicThanksBand: document.querySelector("#public-thanks-band"),
  publicThanksAction: document.querySelector("#public-thanks-action"),
};

function nowYear() {
  return new Date().getFullYear();
}

function currentQuarter() {
  const month = new Date().getMonth() + 1;
  if (month <= 3) return "Q1";
  if (month <= 6) return "Q2";
  if (month <= 9) return "Q3";
  return "Q4";
}

function uid() {
  return crypto.randomUUID();
}

function isInviteRoute() {
  return Boolean(state.inviteToken);
}

function normalizeAdminRoute() {
  const url = new URL(window.location.href);
  if (url.searchParams.get("invite")) {
    window.history.replaceState({}, "", `${INVITE_ROUTE_PREFIX}${encodeURIComponent(state.inviteToken)}`);
    return;
  }

  if (window.location.pathname === "/" && !isInviteRoute()) {
    window.history.replaceState({}, "", ADMIN_ROUTE);
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    els.toast.classList.add("hidden");
  }, 2800);
}

async function runAdminAction(action, successMessage) {
  try {
    const result = await action();
    if (result === false) {
      return;
    }
    if (successMessage) {
      showToast(successMessage);
    }
  } catch (error) {
    console.error(error);
    showToast(error.message || "Action failed");
  }
}

function setScreen(mode) {
  state.mode = mode;
  els.authScreen.classList.toggle("hidden", mode !== "auth");
  els.publicScreen.classList.toggle("hidden", mode !== "public");
  els.adminScreen.classList.toggle("hidden", mode !== "admin");
}

function switchAdminView(viewName) {
  state.adminView = viewName;

  els.navLinks.forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewName);
  });

  els.views.forEach((section) => {
    section.classList.toggle("active", section.id === `view-${viewName}`);
  });

  const titles = {
    dashboard: ["Overview", "Dashboard"],
    invites: ["Distribution", "Invites"],
    compare: ["Overlay view", "Compare"],
    history: ["Archive", "History"],
    teams: ["Configuration", "Teams"],
  };

  els.viewEyebrow.textContent = titles[viewName][0];
  els.viewTitle.textContent = titles[viewName][1];
}

function renderDimensionList() {
  els.dimensionList.innerHTML = "";
  dimensions.forEach((dimension) => {
    const li = document.createElement("li");
    li.textContent = dimension.name;
    els.dimensionList.appendChild(li);
  });
}

function renderPublicDimensionList() {
  if (!els.publicDimensionList) return;
  els.publicDimensionList.innerHTML = "";
  dimensions.forEach((dimension) => {
    const li = document.createElement("li");
    li.textContent = dimension.name;
    els.publicDimensionList.appendChild(li);
  });
}

function renderQuestionnaireSections(container) {
  container.innerHTML = "";

  dimensions.forEach((dimension) => {
    const section = document.createElement("section");
    section.className = "assessment-section";

    const title = document.createElement("p");
    title.className = "panel-label";
    title.textContent = dimension.name;

    const heading = document.createElement("h4");
    heading.textContent = dimension.guidingQuestion;

    const goal = document.createElement("p");
    goal.className = "section-copy";
    goal.textContent = dimension.goal;

    section.append(title, heading, goal);

    questions
      .filter((question) => question.dimensionId === dimension.id)
      .forEach((question) => {
        const questionCard = document.createElement("div");
        questionCard.className = "question-card";

        const questionLabel = document.createElement("h5");
        questionLabel.textContent = question.label;

        const options = document.createElement("div");
        options.className = "score-options";

        for (let score = 1; score <= 5; score += 1) {
          const label = document.createElement("label");
          label.className = "score-chip";

          const input = document.createElement("input");
          input.type = "radio";
          input.name = question.id;
          input.value = String(score);
          input.required = true;

          const span = document.createElement("span");
          span.textContent = String(score);

          label.append(input, span);
          options.appendChild(label);
        }

        questionCard.append(questionLabel, options);
        section.appendChild(questionCard);
      });

    container.appendChild(section);
  });
}

function teamById(teamId) {
  return state.teams.find((team) => team.id === teamId);
}

function inviteByTeamPeriod(teamId, year, quarter) {
  return state.invites.find((invite) => invite.teamId === teamId && invite.year === year && invite.quarter === quarter);
}

function clusters() {
  return [...new Set(state.teams.map((team) => team.cluster || DEFAULT_CLUSTER))].sort();
}

function assessmentLabel(assessment) {
  const team = teamById(assessment.teamId);
  return `${team ? team.name : "Unknown team"} - ${periodLabel(assessment)}`;
}

function answersFromForm(formData) {
  return questions.map((question) => ({
    questionId: question.id,
    score: Number(formData.get(question.id)),
  }));
}

function setSelectValue(select, value) {
  const exists = [...select.options].some((option) => option.value === value);
  select.value = exists ? value : "";
}

function resetTeamForm() {
  state.editingTeamId = null;
  els.teamForm.reset();
  els.teamCluster.value = DEFAULT_CLUSTER;
  els.teamSubmitButton.textContent = "Add team";
  els.teamCancelButton.classList.add("hidden");
}

function lockPublicSubmitterFields(locked) {
  els.publicSubmitterFields.classList.toggle("hidden", locked);
  els.publicLockedSubmitter.classList.toggle("hidden", !locked);
  els.publicSubmitterName.required = !locked;
}

function publicShowStatus(title, body) {
  els.publicStatusCard.classList.remove("hidden");
  els.publicStatusTitle.textContent = title;
  els.publicStatusBody.textContent = body;
}

function publicHideStatus() {
  els.publicStatusCard.classList.add("hidden");
}

function renderPublicState() {
  const invite = state.publicInvite;

  if (!invite) {
    els.publicFormWrap.classList.add("hidden");
    els.publicThanksCard.classList.add("hidden");
    publicShowStatus("Link unavailable", state.publicError || "This assessment link could not be loaded.");
    return;
  }

  const teamName = invite.teamName || "To be provided in the form";
  const cluster = invite.cluster || "To be provided in the form";
  const owner = invite.owner || "Optional";
  const respondentLocked = !invite.requiresRespondentDetails && Boolean(invite.recipientName);

  els.publicTeamName.textContent = teamName;
  els.publicTeamCluster.textContent = cluster;
  els.publicTeamOwner.textContent = owner;
  els.publicPeriod.textContent = `${invite.quarter} ${invite.year}`;
  els.publicTitle.textContent = `${invite.quarter} ${invite.year} product maturity assessment`;
  els.publicSummary.textContent = invite.requiresTeamDetails
    ? "Complete the PMF questionnaire and add the team details before submitting. Your answers will be saved centrally for comparison and reporting."
    : `Complete the PMF questionnaire once for ${invite.teamName}. Your answers will be saved centrally for comparison and reporting.`;
  els.publicNote.textContent = invite.note || "";
  els.publicNote.classList.toggle("hidden", !invite.note);

  els.publicTeamFields.classList.toggle("hidden", !invite.requiresTeamDetails);
  els.publicTeamNameInput.required = invite.requiresTeamDetails;
  els.publicTeamClusterInput.required = invite.requiresTeamDetails;
  els.publicTeamNameInput.value = invite.requiresTeamDetails ? invite.teamName || "" : invite.teamName || "";
  els.publicTeamClusterInput.value = invite.requiresTeamDetails ? invite.cluster || "" : invite.cluster || "";
  els.publicTeamOwnerInput.value = invite.requiresTeamDetails ? invite.owner || "" : invite.owner || "";

  lockPublicSubmitterFields(respondentLocked);
  els.publicLockedSubmitterName.textContent = invite.recipientName || "Prefilled respondent";
  els.publicLockedSubmitterEmail.textContent = invite.recipientEmail || "";
  if (respondentLocked) {
    els.publicSubmitterName.value = invite.recipientName || "";
    els.publicSubmitterEmail.value = invite.recipientEmail || "";
  }

  if (state.publicSubmissionComplete && state.publicAssessment) {
    const score = computeOverallScore(state.publicAssessment);
    const summary = maturitySummary(score);
    els.publicFormWrap.classList.add("hidden");
    publicHideStatus();
    els.publicThanksCard.classList.remove("hidden");
    els.publicThanksScore.textContent = score.toFixed(2);
    els.publicThanksBand.textContent = summary.label;
    els.publicThanksAction.textContent = summary.action;
    return;
  }

  if (state.publicAssessment) {
    els.publicFormWrap.classList.add("hidden");
    els.publicThanksCard.classList.add("hidden");
    publicShowStatus(
      "Already submitted",
      `This link already has a saved assessment for ${invite.teamName || "this team"} in ${invite.quarter} ${invite.year}.`,
    );
    return;
  }

  els.publicThanksCard.classList.add("hidden");
  publicHideStatus();
  els.publicFormWrap.classList.remove("hidden");
}

async function loadPublicInvite() {
  setScreen("public");
  els.publicFormWrap.classList.add("hidden");
  els.publicThanksCard.classList.add("hidden");
  publicShowStatus("Loading assessment", "Checking the invite link and team details.");

  try {
    const payload = await api.getPublicInvite(state.inviteToken);
    state.publicInvite = payload.invite;
    state.publicAssessment = payload.assessment;
    state.publicError = "";
  } catch (error) {
    state.publicInvite = null;
    state.publicAssessment = null;
    state.publicError = error.message;
  }

  renderPublicState();
}

async function enterAdmin(token) {
  const payload = await api.getAdminBootstrap(token);
  state.adminToken = token;
  state.teams = payload.teams;
  state.assessments = payload.assessments;
  state.invites = payload.invites;
  if (token) {
    window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  }
  setScreen("admin");
  renderAdmin();
}

async function refreshAdminData() {
  const payload = await api.getAdminBootstrap(state.adminToken);
  state.teams = payload.teams;
  state.assessments = payload.assessments;
  state.invites = payload.invites;
  renderAdmin();
}

function renderTeamFilters() {
  const selected = {
    compareTeam: els.compareTeam.value,
    historyTeam: els.historyTeamFilter.value,
    dashboardCluster: els.dashboardClusterFilter.value,
    compareCluster: els.compareCluster.value,
    historyCluster: els.historyClusterFilter.value,
  };

  const selectors = [
    els.compareTeam,
    els.historyTeamFilter,
    els.dashboardClusterFilter,
    els.compareCluster,
    els.historyClusterFilter,
  ];
  selectors.forEach((select) => {
    select.innerHTML = "";
  });

  const blankOption = (label) => {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = label;
    return option;
  };

  els.compareTeam.appendChild(blankOption("All teams"));
  els.historyTeamFilter.appendChild(blankOption("All teams"));
  els.dashboardClusterFilter.appendChild(blankOption("All clusters"));
  els.compareCluster.appendChild(blankOption("All clusters"));
  els.historyClusterFilter.appendChild(blankOption("All clusters"));

  [...state.teams]
    .sort((left, right) => left.name.localeCompare(right.name))
    .forEach((team) => {
      const option = document.createElement("option");
      option.value = team.id;
      option.textContent = team.name;
      els.compareTeam.appendChild(option.cloneNode(true));
      els.historyTeamFilter.appendChild(option.cloneNode(true));
    });

  clusters().forEach((cluster) => {
    const option = document.createElement("option");
    option.value = cluster;
    option.textContent = cluster;
    els.dashboardClusterFilter.appendChild(option.cloneNode(true));
    els.compareCluster.appendChild(option.cloneNode(true));
    els.historyClusterFilter.appendChild(option.cloneNode(true));
  });

  setSelectValue(els.compareTeam, selected.compareTeam);
  setSelectValue(els.historyTeamFilter, selected.historyTeam);
  setSelectValue(els.dashboardClusterFilter, selected.dashboardCluster);
  setSelectValue(els.compareCluster, selected.compareCluster);
  setSelectValue(els.historyClusterFilter, selected.historyCluster);
}

function renderYearFilters() {
  const compareYear = els.compareYear.value;
  const historyYear = els.historyYearFilter.value;
  const years = [...new Set(state.assessments.map((assessment) => assessment.year))].sort((a, b) => b - a);

  els.compareYear.innerHTML = "";
  els.historyYearFilter.innerHTML = "";

  const allCompare = document.createElement("option");
  allCompare.value = "";
  allCompare.textContent = "All years";
  els.compareYear.appendChild(allCompare);

  const allHistory = document.createElement("option");
  allHistory.value = "";
  allHistory.textContent = "All years";
  els.historyYearFilter.appendChild(allHistory);

  years.forEach((year) => {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    els.compareYear.appendChild(option.cloneNode(true));
    els.historyYearFilter.appendChild(option.cloneNode(true));
  });

  setSelectValue(els.compareYear, compareYear);
  setSelectValue(els.historyYearFilter, historyYear);
}

function renderDashboard() {
  const sorted = sortAssessments(state.assessments);
  const openInvites = state.invites.filter((invite) => invite.status === "open");

  els.statTeamCount.textContent = String(state.teams.length);
  els.statAssessmentCount.textContent = String(state.assessments.length);
  els.statOpenInvites.textContent = String(openInvites.length);
  els.statLatestPeriod.textContent = sorted[0] ? periodLabel(sorted[0]) : "-";

  els.recentAssessments.innerHTML = "";
  if (!sorted.length) {
    els.recentAssessments.innerHTML = `<div class="empty-state">No assessments yet. Generate invite links and wait for the first submission.</div>`;
  } else {
    sorted.slice(0, 5).forEach((assessment) => {
      const item = document.createElement("article");
      item.className = "recent-item";

      const team = teamById(assessment.teamId);
      const overall = computeOverallScore(assessment);

      const copy = document.createElement("div");
      copy.innerHTML = `
        <p class="history-meta">${periodLabel(assessment)}</p>
        <h4>${team ? team.name : "Unknown team"}</h4>
        <div class="mini-score-row">
          <span class="mini-pill">Overall ${overall.toFixed(2)}</span>
        </div>
      `;

      const button = document.createElement("button");
      button.className = "ghost-button";
      button.textContent = "Open";
      button.addEventListener("click", () => {
        state.compareSelection = new Set([assessment.id]);
        switchAdminView("compare");
        renderCompare();
      });

      item.append(copy, button);
      els.recentAssessments.appendChild(item);
    });
  }

  const selectedCluster = els.dashboardClusterFilter.value;
  const filteredAssessments = selectedCluster
    ? sorted.filter((assessment) => assessment.cluster === selectedCluster)
    : sorted;

  if (!filteredAssessments.length) {
    els.dashboardChartState.classList.remove("hidden");
    els.dashboardChartWrap.classList.add("hidden");
    els.dashboardChartState.textContent = "No submitted assessments exist for the selected cluster yet.";
    return;
  }

  const latestPerTeam = [];
  const seenTeams = new Set();
  filteredAssessments.forEach((assessment) => {
    if (!seenTeams.has(assessment.teamId)) {
      seenTeams.add(assessment.teamId);
      latestPerTeam.push(assessment);
    }
  });

  els.dashboardChartState.classList.add("hidden");
  els.dashboardChartWrap.classList.remove("hidden");
  els.dashboardChartTeam.textContent = selectedCluster || "All clusters";
  els.dashboardChartPeriod.textContent = `${latestPerTeam.length} submitted team snapshot${latestPerTeam.length === 1 ? "" : "s"}`;

  const series = latestPerTeam.slice(0, 6).map((assessment, index) => ({
    label: assessmentLabel(assessment),
    values: computeDimensionScores(assessment),
    color: seriesColor(index),
  }));

  renderRadarChart(els.dashboardRadar, dimensions, series, {
    levels: 5,
    outerRadius: 118,
    cy: 225,
    cx: 250,
  });

  const avgScore = average(latestPerTeam.map((assessment) => computeOverallScore(assessment)));
  const summary = maturitySummary(avgScore);
  els.dashboardInterpretation.innerHTML = `
    <p class="panel-label">Interpretation</p>
    <h4>${summary.label}</h4>
    <p>${summary.action}</p>
  `;
}

function inviteTeamName(invite) {
  return teamById(invite.teamId)?.name || invite.teamName || invite.prefillTeamName || "Self-serve link";
}

function quarterSort(quarter) {
  return { Q1: 1, Q2: 2, Q3: 3, Q4: 4 }[quarter] || 0;
}

async function copyInviteLink(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const probe = document.createElement("textarea");
      probe.value = text;
      document.body.appendChild(probe);
      probe.select();
      document.execCommand("copy");
      probe.remove();
    }
    showToast("Invite link copied");
  } catch (error) {
    console.error(error);
    showToast("Could not copy the invite link");
  }
}

function openHelpModal(title, body, trigger) {
  state.previousFocus = trigger || document.activeElement;
  els.helpModalTitle.textContent = title;
  els.helpModalBody.textContent = body;
  els.helpModal.classList.remove("hidden");
  els.helpModalClose.focus();
}

function closeHelpModal() {
  els.helpModal.classList.add("hidden");
  if (state.previousFocus?.focus) {
    state.previousFocus.focus();
  }
}

function renderInvites() {
  const year = Number(els.inviteYear.value);
  const quarter = els.inviteQuarter.value;
  const selfServeInvites = state.invites.filter(
    (invite) => !invite.teamId && invite.year === year && invite.quarter === quarter,
  );

  els.inviteList.innerHTML = "";

  selfServeInvites.forEach((invite) => {
    const row = document.createElement("article");
    row.className = "invite-row";

    const main = document.createElement("div");
    main.className = "invite-main";
    main.innerHTML = `
      <div class="copy-row">
        <span class="status-pill ${invite.status === "revoked" ? "status-revoked" : "status-open"}">
          ${invite.status === "revoked" ? "Revoked" : "Self-serve link"}
        </span>
        <span class="history-meta">${quarter} ${year}</span>
      </div>
      <h4>${invite.prefillTeamName || "Team details completed by recipient"}</h4>
      <p class="invite-meta">${invite.inviteUrl}</p>
    `;

    const actions = document.createElement("div");
    actions.className = "history-actions";

    if (invite.status === "open") {
      const copyButton = document.createElement("button");
      copyButton.className = "ghost-button";
      copyButton.textContent = "Copy link";
      copyButton.addEventListener("click", () => copyInviteLink(invite.inviteUrl));

      const regenerateButton = document.createElement("button");
      regenerateButton.className = "ghost-button";
      regenerateButton.textContent = "Regenerate";
      regenerateButton.addEventListener("click", () =>
        runAdminAction(async () => {
          await api.regenerateInvite(state.adminToken, invite.id);
          await refreshAdminData();
        }, "Invite link regenerated"),
      );

      const revokeButton = document.createElement("button");
      revokeButton.className = "ghost-button danger";
      revokeButton.textContent = "Revoke";
      revokeButton.addEventListener("click", () =>
        runAdminAction(async () => {
          await api.revokeInvite(state.adminToken, invite.id);
          await refreshAdminData();
        }, "Invite revoked"),
      );

      actions.append(copyButton, regenerateButton, revokeButton);
    }

    row.append(main, actions);
    els.inviteList.appendChild(row);
  });

  if (!state.teams.length) {
    if (!selfServeInvites.length) {
      els.inviteList.innerHTML = `<div class="empty-state">Add teams or generate a self-serve link to start collecting assessments.</div>`;
    }
    return;
  }

  [...state.teams]
    .sort((left, right) => left.name.localeCompare(right.name))
    .forEach((team) => {
      const assessment = state.assessments.find(
        (item) => item.teamId === team.id && item.year === year && item.quarter === quarter,
      );
      const invite = inviteByTeamPeriod(team.id, year, quarter);

      const row = document.createElement("article");
      row.className = "invite-row";

      const main = document.createElement("div");
      main.className = "invite-main";

      const statusClass = assessment
        ? "status-submitted"
        : invite?.status === "revoked"
          ? "status-revoked"
          : invite
            ? "status-open"
            : "status-open";

      const statusLabel = assessment
        ? "Submitted"
        : invite?.status === "revoked"
          ? "Revoked"
          : invite
            ? "Open link"
            : "No link yet";

      main.innerHTML = `
        <div class="copy-row">
          <span class="status-pill ${statusClass}">${statusLabel}</span>
          <span class="history-meta">${team.cluster || DEFAULT_CLUSTER}</span>
          <span class="history-meta">${quarter} ${year}</span>
        </div>
        <h4>${team.name}</h4>
        <p class="invite-meta">${team.owner || "No owner set"}</p>
      `;

      if (assessment) {
        const meta = document.createElement("p");
        meta.className = "invite-meta";
        meta.textContent = `Submitted ${new Date(assessment.submittedAt).toLocaleString()}`;
        main.appendChild(meta);
      } else if (invite?.status === "open") {
        const meta = document.createElement("p");
        meta.className = "invite-meta";
        meta.textContent = invite.inviteUrl;
        main.appendChild(meta);
      } else if (invite?.status === "revoked") {
        const meta = document.createElement("p");
        meta.className = "invite-meta";
        meta.textContent = "This link was revoked and can be replaced.";
        main.appendChild(meta);
      }

      const actions = document.createElement("div");
      actions.className = "history-actions";

      if (assessment) {
        const viewButton = document.createElement("button");
        viewButton.className = "ghost-button";
        viewButton.textContent = "View result";
        viewButton.addEventListener("click", () => {
          state.compareSelection = new Set([assessment.id]);
          switchAdminView("compare");
          renderCompare();
        });
        actions.appendChild(viewButton);
      } else if (invite?.status === "open") {
        const copyButton = document.createElement("button");
        copyButton.className = "ghost-button";
        copyButton.textContent = "Copy link";
        copyButton.addEventListener("click", () => copyInviteLink(invite.inviteUrl));

        const emailButton = document.createElement("button");
        emailButton.className = "ghost-button";
        emailButton.textContent = "Copy email";
        emailButton.addEventListener("click", async () => {
          const message = buildInviteMessage(invite);
          try {
            if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(message.fullText);
              showToast("Invite email copied");
              return;
            }
          } catch (error) {
            console.error(error);
          }
          showToast("Could not copy the invite email");
        });

        const regenerateButton = document.createElement("button");
        regenerateButton.className = "ghost-button";
        regenerateButton.textContent = "Regenerate";
        regenerateButton.addEventListener("click", () =>
          runAdminAction(async () => {
            await api.regenerateInvite(state.adminToken, invite.id);
            await refreshAdminData();
          }, "Invite link regenerated"),
        );

        const revokeButton = document.createElement("button");
        revokeButton.className = "ghost-button danger";
        revokeButton.textContent = "Revoke";
        revokeButton.addEventListener("click", () =>
          runAdminAction(async () => {
            await api.revokeInvite(state.adminToken, invite.id);
            await refreshAdminData();
          }, "Invite revoked"),
        );

        actions.append(copyButton, emailButton, regenerateButton, revokeButton);
      } else {
        const generateButton = document.createElement("button");
        generateButton.className = "primary-button";
        generateButton.textContent = "Create link";
        generateButton.addEventListener("click", () =>
          runAdminAction(async () => {
            await api.generateInvites(state.adminToken, {
              year,
              quarter,
              teamIds: [team.id],
            });
            await refreshAdminData();
          }, "Invite link created"),
        );
        actions.appendChild(generateButton);
      }

      row.append(main, actions);
      els.inviteList.appendChild(row);
    });
}

function renderCompare() {
  const mode = els.compareMode.value;
  const selectedCluster = els.compareCluster.value;
  const selectedTeamId = els.compareTeam.value;
  const selectedYear = els.compareYear.value ? Number(els.compareYear.value) : null;
  const selectedQuarter = els.compareQuarter.value || null;

  let candidates = sortAssessments(state.assessments);

  if (selectedCluster) {
    candidates = candidates.filter((assessment) => assessment.cluster === selectedCluster);
  }

  if (mode === "team-over-time") {
    els.compareTeam.parentElement.style.display = "";
    if (selectedTeamId) {
      candidates = candidates.filter((assessment) => assessment.teamId === selectedTeamId);
    }
    if (selectedYear) {
      candidates = candidates.filter((assessment) => assessment.year === selectedYear);
    }
    if (selectedQuarter) {
      candidates = candidates.filter((assessment) => assessment.quarter === selectedQuarter);
    }
  } else {
    els.compareTeam.parentElement.style.display = "none";
    if (selectedYear) {
      candidates = candidates.filter((assessment) => assessment.year === selectedYear);
    }
    if (selectedQuarter) {
      candidates = candidates.filter((assessment) => assessment.quarter === selectedQuarter);
    }
  }

  const candidateIds = new Set(candidates.map((assessment) => assessment.id));
  state.compareSelection = new Set([...state.compareSelection].filter((id) => candidateIds.has(id)));
  if (!state.compareSelection.size && candidates.length) {
    state.compareSelection = new Set(candidates.map((assessment) => assessment.id));
  }

  els.compareSeriesList.innerHTML = "";

  candidates.forEach((assessment) => {
    const row = document.createElement("label");
    row.className = "series-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = state.compareSelection.has(assessment.id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        state.compareSelection.add(assessment.id);
      } else {
        state.compareSelection.delete(assessment.id);
      }
      renderCompareChart();
    });

    const team = teamById(assessment.teamId);
    const copy = document.createElement("div");
    copy.innerHTML = `
      <strong>${team ? team.name : "Unknown team"}</strong>
      <div class="history-meta">${periodLabel(assessment)}</div>
    `;

    row.append(checkbox, copy);
    els.compareSeriesList.appendChild(row);
  });

  renderCompareChart();
}

function renderCompareChart() {
  const selected = sortAssessments(state.assessments).filter((assessment) =>
    state.compareSelection.has(assessment.id),
  );

  if (!selected.length) {
    els.compareEmpty.classList.remove("hidden");
    els.compareChartWrap.classList.add("hidden");
    els.compareLegend.innerHTML = "";
    return;
  }

  els.compareEmpty.classList.add("hidden");
  els.compareChartWrap.classList.remove("hidden");

  const series = selected.map((assessment, index) => ({
    label: assessmentLabel(assessment),
    color: seriesColor(index),
    values: computeDimensionScores(assessment),
  }));

  renderRadarChart(els.compareRadar, dimensions, series, { levels: 5 });
  els.compareLegend.innerHTML = "";

  series.forEach((entry) => {
    const row = document.createElement("div");
    row.className = "legend-row";
    const score = average(Object.values(entry.values));
    row.innerHTML = `
      <div class="legend-chip">
        <span class="legend-swatch" style="background:${entry.color}"></span>
        <span>${entry.label}</span>
      </div>
      <strong>${score.toFixed(2)}</strong>
    `;
    els.compareLegend.appendChild(row);
  });
}

function renderHistory() {
  const selectedCluster = els.historyClusterFilter.value;
  const selectedTeamId = els.historyTeamFilter.value;
  const selectedYear = els.historyYearFilter.value ? Number(els.historyYearFilter.value) : null;

  let items = sortAssessments(state.assessments);
  if (selectedCluster) {
    items = items.filter((assessment) => assessment.cluster === selectedCluster);
  }
  if (selectedTeamId) {
    items = items.filter((assessment) => assessment.teamId === selectedTeamId);
  }
  if (selectedYear) {
    items = items.filter((assessment) => assessment.year === selectedYear);
  }

  els.historyList.innerHTML = "";

  if (!items.length) {
    els.historyList.innerHTML = `<div class="empty-state">No assessments match the current filters.</div>`;
    return;
  }

  items.forEach((assessment) => {
    const node = els.historyItemTemplate.content.firstElementChild.cloneNode(true);
    const team = teamById(assessment.teamId);
    const scores = computeDimensionScores(assessment);

    node.querySelector(".history-meta").textContent = periodLabel(assessment);
    node.querySelector(".history-title").textContent = `${team ? team.name : "Unknown team"} · ${assessment.cluster || DEFAULT_CLUSTER}`;

    const scoreRow = node.querySelector(".mini-score-row");
    dimensions.forEach((dimension) => {
      const pill = document.createElement("span");
      pill.className = "mini-pill";
      pill.textContent = `${dimension.name}: ${(scores[dimension.id] || 0).toFixed(2)}`;
      scoreRow.appendChild(pill);
    });

    node.querySelector(".history-view-button").addEventListener("click", () => {
      state.compareSelection = new Set([assessment.id]);
      switchAdminView("compare");
      renderCompare();
    });

    node.querySelector(".history-delete-button").addEventListener("click", () => runAdminAction(async () => {
      const confirmed = window.confirm("Delete this assessment? The invite link will be reopened.");
      if (!confirmed) return false;
      await api.deleteAssessment(state.adminToken, assessment.id);
      await refreshAdminData();
    }, "Assessment deleted and invite reopened"));

    els.historyList.appendChild(node);
  });
}

function renderTeams() {
  els.teamList.innerHTML = "";

  if (!state.teams.length) {
    els.teamList.innerHTML = `<div class="empty-state">No teams yet. Add your first team to begin creating invite links.</div>`;
    return;
  }

  [...state.teams]
    .sort((left, right) => left.name.localeCompare(right.name))
    .forEach((team) => {
      const item = document.createElement("article");
      item.className = "team-item";

      const copy = document.createElement("div");
      copy.innerHTML = `
        <div>
          <h4 class="team-title">${team.name}</h4>
          <p class="team-meta">${team.cluster || DEFAULT_CLUSTER} · ${team.owner || "No owner set"}</p>
        </div>
        <p class="team-meta">${team.notes || "No notes"}</p>
      `;

      const actions = document.createElement("div");
      actions.className = "history-actions";

      const editButton = document.createElement("button");
      editButton.className = "ghost-button";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", () => {
        state.editingTeamId = team.id;
        els.teamName.value = team.name;
        els.teamCluster.value = team.cluster || DEFAULT_CLUSTER;
        els.teamOwner.value = team.owner || "";
        els.teamNotes.value = team.notes || "";
        els.teamSubmitButton.textContent = "Save";
        els.teamCancelButton.classList.remove("hidden");
        switchAdminView("teams");
        els.teamName.focus();
      });

      const deleteButton = document.createElement("button");
      deleteButton.className = "ghost-button danger";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => runAdminAction(async () => {
        const confirmed = window.confirm("Delete this team and all linked invites and assessments?");
        if (!confirmed) return false;
        await api.deleteTeam(state.adminToken, team.id);
        await refreshAdminData();
      }, "Team deleted"));

      actions.append(editButton, deleteButton);
      item.append(copy, actions);
      els.teamList.appendChild(item);
    });
}

function renderAdmin() {
  renderDimensionList();
  renderTeamFilters();
  renderYearFilters();
  renderDashboard();
  renderInvites();
  renderCompare();
  renderHistory();
  renderTeams();
  switchAdminView(state.adminView);
}

function downloadJson(payload, filename) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const normalized = value == null ? "" : String(value);
  if (!/[",\n]/.test(normalized)) {
    return normalized;
  }
  return `"${normalized.replace(/"/g, '""')}"`;
}

function downloadCsv(rows, filename) {
  const text = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function buildAssessmentsCsv() {
  const header = [
    "team_name",
    "cluster",
    "year",
    "quarter",
    "submitted_by_name",
    "submitted_by_email",
    "submitted_at",
    "overall_score",
    "maturity_band",
    "clarity_score",
    "innovation_capacity_score",
    "operational_efficiency_score",
    "customer_support_score",
    "notes",
  ];

  const rows = sortAssessments(state.assessments).map((assessment) => {
    const team = teamById(assessment.teamId);
    const dimensionScores = computeDimensionScores(assessment);
    const overall = computeOverallScore(assessment);
    const summary = maturitySummary(overall);
    return [
      team?.name || "Unknown team",
      assessment.cluster || DEFAULT_CLUSTER,
      assessment.year,
      assessment.quarter,
      assessment.submittedByName || "",
      assessment.submittedByEmail || "",
      assessment.submittedAt || "",
      overall.toFixed(2),
      summary.label,
      (dimensionScores.clarity || 0).toFixed(2),
      (dimensionScores["innovation-capacity"] || 0).toFixed(2),
      (dimensionScores["operational-efficiency"] || 0).toFixed(2),
      (dimensionScores["customer-support"] || 0).toFixed(2),
      assessment.notes || "",
    ];
  });

  return [header, ...rows];
}

function buildInviteMessage(invite) {
  const teamName = inviteTeamName(invite) || "your team";
  const subject = `Product maturity assessment: ${teamName} ${invite.quarter} ${invite.year}`;
  const body = [
    "Hi,",
    "",
    `Please complete the product maturity assessment for ${teamName} for ${invite.quarter} ${invite.year}.`,
    "",
    "Use this link:",
    invite.inviteUrl,
    "",
    "The questionnaire should be completed once for the team and submitted when ready.",
    invite.note ? "" : null,
    invite.note ? `Context: ${invite.note}` : null,
    "",
    "Thanks,",
  ]
    .filter((line) => line != null)
    .join("\n");

  return {
    subject,
    body,
    fullText: `Subject: ${subject}\n\n${body}`,
  };
}

function bindEvents() {
  els.adminLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await enterAdmin(els.adminTokenInput.value.trim());
      showToast("Dashboard unlocked");
    } catch (error) {
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      showToast(error.message || "Could not open the dashboard");
      setScreen("auth");
    }
  });

  els.navLinks.forEach((button) => {
    button.addEventListener("click", () => switchAdminView(button.dataset.view));
  });

  document.querySelectorAll("[data-view-target]").forEach((button) => {
    button.addEventListener("click", () => switchAdminView(button.dataset.viewTarget));
  });

  els.signOutButton.addEventListener("click", () => {
    const hadToken = Boolean(state.adminToken);
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    state.adminToken = "";
    if (!hadToken && window.location.pathname.startsWith(ADMIN_ROUTE)) {
      window.location.href = "/cdn-cgi/access/logout";
      return;
    }
    setScreen("auth");
    els.adminTokenInput.value = "";
    els.adminTokenInput.focus();
  });

  els.exportCsvButton.addEventListener("click", () => {
    downloadCsv(
      buildAssessmentsCsv(),
      `product-maturity-assessments-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    showToast("CSV export created");
  });

  els.exportJsonButton.addEventListener("click", async () => {
    await runAdminAction(async () => {
      const payload = await api.exportData(state.adminToken);
      downloadJson(payload, `product-maturity-framework-${new Date().toISOString().slice(0, 10)}.json`);
    }, "JSON export created");
  });

  els.dashboardClusterFilter.addEventListener("change", renderDashboard);

  [els.compareMode, els.compareCluster, els.compareTeam, els.compareYear, els.compareQuarter].forEach((control) => {
    control.addEventListener("change", () => {
      state.compareSelection = new Set();
      renderCompare();
    });
  });

  [els.historyClusterFilter, els.historyTeamFilter, els.historyYearFilter].forEach((control) => {
    control.addEventListener("change", renderHistory);
  });

  [els.inviteYear, els.inviteQuarter].forEach((control) => {
    control.addEventListener("change", renderInvites);
  });

  els.generateOpenLink.addEventListener("click", () => runAdminAction(async () => {
    await api.generateInvites(state.adminToken, {
      year: Number(els.inviteYear.value),
      quarter: els.inviteQuarter.value,
      teamIds: [],
      selfServe: true,
    });
    await refreshAdminData();
  }, "Self-serve invite link created"));

  els.generateCycleLinks.addEventListener("click", () => runAdminAction(async () => {
    if (!state.teams.length) {
      showToast("Add teams before generating invite links");
      return false;
    }

    await api.generateInvites(state.adminToken, {
      year: Number(els.inviteYear.value),
      quarter: els.inviteQuarter.value,
      teamIds: state.teams.map((team) => team.id),
    });
    await refreshAdminData();
  }, "Cycle links generated for all eligible teams"));

  document.querySelectorAll("[data-help-title]").forEach((button) => {
    button.addEventListener("click", () => {
      openHelpModal(button.dataset.helpTitle, button.dataset.helpBody, button);
    });
  });

  [els.helpModalClose, els.helpModalOk].forEach((button) => {
    button.addEventListener("click", closeHelpModal);
  });

  els.helpModal.addEventListener("click", (event) => {
    if (event.target === els.helpModal) {
      closeHelpModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.helpModal.classList.contains("hidden")) {
      closeHelpModal();
    }
  });

  els.teamForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const isEditing = Boolean(state.editingTeamId);

    const payload = {
      id: state.editingTeamId || uid(),
      name: els.teamName.value.trim(),
      cluster: els.teamCluster.value.trim(),
      owner: els.teamOwner.value.trim(),
      notes: els.teamNotes.value.trim(),
    };

    await runAdminAction(async () => {
      await api.saveTeam(state.adminToken, payload);
      await refreshAdminData();
      resetTeamForm();
    }, isEditing ? "Team updated" : "Team added");
  });

  els.teamCancelButton.addEventListener("click", () => resetTeamForm());

  els.publicAssessmentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(els.publicAssessmentForm);
    const payload = {
      inviteToken: state.inviteToken,
      teamName: els.publicTeamNameInput.value.trim(),
      teamCluster: els.publicTeamClusterInput.value.trim(),
      teamOwner: els.publicTeamOwnerInput.value.trim(),
      submitterName: els.publicSubmitterName.value.trim(),
      submitterEmail: els.publicSubmitterEmail.value.trim(),
      notes: els.publicNotes.value.trim(),
      answers: answersFromForm(formData),
    };

    els.publicSubmitButton.disabled = true;
    try {
      const response = await api.submitPublicAssessment(payload);
      state.publicAssessment = response.assessment;
      state.publicSubmissionComplete = true;
      renderPublicState();
    } catch (error) {
      publicShowStatus("Submission failed", error.message);
    } finally {
      els.publicSubmitButton.disabled = false;
    }
  });
}

async function bootstrap() {
  normalizeAdminRoute();
  renderPublicDimensionList();
  renderQuestionnaireSections(els.publicSections);
  bindEvents();

  els.inviteYear.value = String(nowYear());
  els.inviteQuarter.value = currentQuarter();
  resetTeamForm();

  if (isInviteRoute()) {
    await loadPublicInvite();
    return;
  }

  if (window.location.pathname.startsWith(ADMIN_ROUTE) && state.adminToken) {
    try {
      await enterAdmin(state.adminToken);
      return;
    } catch (error) {
      console.error(error);
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      state.adminToken = "";
    }
  }

  if (window.location.pathname.startsWith(ADMIN_ROUTE)) {
    try {
      await enterAdmin("");
      return;
    } catch (error) {
      console.error(error);
    }
  }

  setScreen("auth");
  els.adminTokenInput.focus();
}

bootstrap().catch((error) => {
  console.error(error);
  showToast("The app could not start correctly");
  if (state.inviteToken) {
    setScreen("public");
    publicShowStatus("Application error", "The questionnaire could not start correctly.");
  } else {
    setScreen("auth");
  }
});
