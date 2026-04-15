import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { questions } from "../public/src/data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const defaultBaseUrl = "http://127.0.0.1:8787";

function readDevVars() {
  const filePath = path.join(repoRoot, ".dev.vars");
  if (!fs.existsSync(filePath)) {
    return {};
  }

  return Object.fromEntries(
    fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const [key, ...rest] = line.split("=");
        return [key.trim(), rest.join("=").trim().replace(/^["']|["']$/g, "")];
      }),
  );
}

const devVars = readDevVars();
const baseUrl = process.env.PMF_BASE_URL || defaultBaseUrl;
const adminToken = process.env.ADMIN_TOKEN || devVars.ADMIN_TOKEN || "";

if (!adminToken) {
  console.error("ADMIN_TOKEN is required. Set it in .dev.vars or export it before running this script.");
  process.exit(1);
}

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const payload = isJson ? await response.json() : null;
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed with status ${response.status}`);
  }
  return payload;
}

function adminHeaders() {
  return { "x-admin-token": adminToken };
}

function demoTeams() {
  const clusters = ["Acquisition", "Platform", "Core Product", "Operations", "Customer Experience"];
  return Array.from({ length: 10 }, (_, index) => {
    const number = index + 1;
    return {
      name: `Team ${number}`,
      cluster: clusters[index % clusters.length],
      owner: `PM ${number}`,
      notes: "Demo data for testing dashboard, compare, and history views.",
    };
  });
}

const periods = [
  { year: 2024, quarter: "Q4" },
  { year: 2025, quarter: "Q2" },
  { year: 2025, quarter: "Q4" },
  { year: 2026, quarter: "Q2" },
];

function scoreFor(teamIndex, questionIndex, periodIndex) {
  const base = ((teamIndex * 7 + questionIndex * 3 + periodIndex * 5) % 5) + 1;
  const trend = periodIndex > 1 && (teamIndex + questionIndex) % 4 === 0 ? 1 : 0;
  return Math.min(5, base + trend);
}

function answersFor(teamIndex, periodIndex) {
  return questions.map((question, questionIndex) => ({
    questionId: question.id,
    score: scoreFor(teamIndex, questionIndex, periodIndex),
  }));
}

function inviteToken(inviteUrl) {
  const url = new URL(inviteUrl);
  return decodeURIComponent(url.pathname.slice("/invite/".length));
}

async function ensureTeams() {
  const bootstrap = await request("/api/admin/bootstrap", {
    method: "GET",
    headers: adminHeaders(),
  });
  const existingByName = new Map(bootstrap.teams.map((team) => [team.name.toLowerCase(), team]));
  const savedTeams = [];

  for (const team of demoTeams()) {
    const existing = existingByName.get(team.name.toLowerCase());
    const response = await request("/api/admin/teams", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        id: existing?.id,
        ...team,
      }),
    });
    savedTeams.push(response.team);
  }

  return savedTeams;
}

async function seedAssessments(teams) {
  let submitted = 0;
  let skipped = 0;

  for (const [periodIndex, period] of periods.entries()) {
    const generated = await request("/api/admin/invites/generate", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        ...period,
        teamIds: teams.map((team) => team.id),
      }),
    });

    const teamIndexById = new Map(teams.map((team, index) => [team.id, index]));

    for (const invite of generated.invites) {
      if (invite.status !== "open") {
        skipped += 1;
        continue;
      }

      const teamIndex = teamIndexById.get(invite.teamId) ?? 0;
      await request("/api/public/submit", {
        method: "POST",
        body: JSON.stringify({
          inviteToken: inviteToken(invite.inviteUrl),
          submitterName: `Demo PM ${teamIndex + 1}`,
          submitterEmail: `demo.pm${teamIndex + 1}@example.com`,
          notes: `Demo assessment for ${invite.quarter} ${invite.year}.`,
          answers: answersFor(teamIndex, periodIndex),
        }),
      });
      submitted += 1;
    }

    skipped += generated.skipped.length;
  }

  return { submitted, skipped };
}

try {
  const teams = await ensureTeams();
  const result = await seedAssessments(teams);
  console.log(`Seeded ${teams.length} demo teams.`);
  console.log(`Submitted ${result.submitted} demo assessments. Skipped ${result.skipped} existing records.`);
  console.log(`Open ${baseUrl}/admin to view the dashboard, compare, and history pages.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
