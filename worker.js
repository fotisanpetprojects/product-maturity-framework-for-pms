import { dimensions, guidance, questions, questionnaireVersion } from "./public/src/data.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const VALID_QUARTERS = new Set(["Q1", "Q2", "Q3", "Q4"]);
const encoder = new TextEncoder();

let inviteKeyCache = { secret: "", key: null };

export default {
  async fetch(request, env) {
    try {
      return await routeRequest(request, env);
    } catch (error) {
      console.error(error);
      return json(
        {
          error: "Unexpected server error",
          details: error instanceof Error ? error.message : String(error),
        },
        500,
      );
    }
  },
};

async function routeRequest(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === "GET" && pathname === "/api/health") {
    return json({ ok: true });
  }

  if (request.method === "GET" && pathname === "/api/public/invite") {
    const token = url.searchParams.get("token") || "";
    return handlePublicInviteLookup(request, env, token);
  }

  if (request.method === "POST" && pathname === "/api/public/submit") {
    const payload = await readJson(request);
    return handlePublicSubmit(request, env, payload);
  }

  if (pathname.startsWith("/api/admin/")) {
    const authorized = await requireAdmin(request, env);
    if (!authorized) {
      return json({ error: "Unauthorized" }, 401);
    }
  }

  if (request.method === "GET" && pathname === "/api/admin/bootstrap") {
    return handleAdminBootstrap(request, env);
  }

  if (request.method === "POST" && pathname === "/api/admin/teams") {
    const payload = await readJson(request);
    return handleAdminSaveTeam(env, payload);
  }

  if (request.method === "DELETE" && pathname.startsWith("/api/admin/teams/")) {
    const teamId = pathname.slice("/api/admin/teams/".length);
    return handleAdminDeleteTeam(env, teamId);
  }

  if (request.method === "POST" && pathname === "/api/admin/invites/generate") {
    const payload = await readJson(request);
    return handleAdminGenerateInvites(request, env, payload);
  }

  if (request.method === "POST" && pathname.startsWith("/api/admin/invites/") && pathname.endsWith("/regenerate")) {
    const inviteId = pathname.slice("/api/admin/invites/".length, -"/regenerate".length);
    return handleAdminRegenerateInvite(request, env, inviteId);
  }

  if (request.method === "POST" && pathname.startsWith("/api/admin/invites/") && pathname.endsWith("/revoke")) {
    const inviteId = pathname.slice("/api/admin/invites/".length, -"/revoke".length);
    return handleAdminRevokeInvite(request, env, inviteId);
  }

  if (request.method === "DELETE" && pathname.startsWith("/api/admin/assessments/")) {
    const assessmentId = pathname.slice("/api/admin/assessments/".length);
    return handleAdminDeleteAssessment(env, assessmentId);
  }

  if (request.method === "GET" && pathname === "/api/admin/export") {
    return handleAdminExport(request, env);
  }

  return json({ error: "Not found" }, 404);
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: JSON_HEADERS,
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function nowIso() {
  return new Date().toISOString();
}

async function requireAdmin(request, env) {
  const headerToken =
    request.headers.get("x-admin-token") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";

  if (env.ADMIN_TOKEN && headerToken && timingSafeEqual(headerToken, env.ADMIN_TOKEN)) {
    return true;
  }

  const allowedEmails = String(env.ADMIN_EMAILS || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  if (!allowedEmails.length) {
    return false;
  }

  const accessEmail = String(request.headers.get("cf-access-authenticated-user-email") || "")
    .trim()
    .toLowerCase();

  return Boolean(accessEmail) && allowedEmails.includes(accessEmail);
}

function timingSafeEqual(left, right) {
  if (!left || !right || left.length !== right.length) {
    return false;
  }

  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function validateQuarter(quarter) {
  return VALID_QUARTERS.has(quarter);
}

function validateAssessmentAnswers(candidateAnswers) {
  if (!Array.isArray(candidateAnswers)) {
    return "Answers payload must be an array.";
  }

  const answerMap = new Map();
  for (const item of candidateAnswers) {
    if (!item || typeof item.questionId !== "string") {
      return "Every answer must include a questionId.";
    }
    const score = Number(item.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      return "Scores must be integers from 1 to 5.";
    }
    answerMap.set(item.questionId, score);
  }

  for (const question of questions) {
    if (!answerMap.has(question.id)) {
      return `Missing answer for ${question.label}.`;
    }
  }

  return null;
}

function normalizeTeam(row) {
  return {
    id: row.id,
    name: row.name,
    cluster: row.cluster,
    owner: row.owner || "",
    notes: row.notes || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeAssessment(row) {
  return {
    id: row.id,
    inviteId: row.invite_id || null,
    teamId: row.team_id,
    cluster: row.cluster,
    year: Number(row.year),
    quarter: row.quarter,
    questionnaireVersion: row.questionnaire_version,
    notes: row.notes || "",
    answers: JSON.parse(row.answers_json),
    guidance: JSON.parse(row.guidance_json),
    submittedByName: row.submitted_by_name || "",
    submittedByEmail: row.submitted_by_email || "",
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function inviteDisplayTeam(row) {
  return {
    teamName: row.team_name || row.prefill_team_name || "",
    cluster: row.team_cluster || row.prefill_cluster || "",
    owner: row.team_owner || row.prefill_owner || "",
  };
}

async function normalizeInvite(request, env, row) {
  const token = await buildInviteToken(env, row.id, Number(row.token_version));
  const displayTeam = inviteDisplayTeam(row);
  return {
    id: row.id,
    teamId: row.team_id || null,
    year: Number(row.year),
    quarter: row.quarter,
    status: row.status,
    tokenVersion: Number(row.token_version),
    allowResubmit: Boolean(row.allow_resubmit),
    recipientName: row.recipient_name || "",
    recipientEmail: row.recipient_email || "",
    note: row.note || "",
    prefillTeamName: row.prefill_team_name || "",
    prefillCluster: row.prefill_cluster || "",
    prefillOwner: row.prefill_owner || "",
    selfServe: Boolean(row.self_serve),
    teamName: displayTeam.teamName,
    cluster: displayTeam.cluster,
    owner: displayTeam.owner,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    submittedAt: row.submitted_at || null,
    lastOpenedAt: row.last_opened_at || null,
    assessmentId: row.assessment_id || null,
    inviteUrl: `${new URL(request.url).origin}/invite/${token}`,
  };
}

async function getInviteKey(secret) {
  if (!secret) {
    throw new Error("Missing INVITE_SECRET secret");
  }

  if (inviteKeyCache.secret === secret && inviteKeyCache.key) {
    return inviteKeyCache.key;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  inviteKeyCache = { secret, key };
  return key;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signInviteToken(env, inviteId, tokenVersion) {
  const key = await getInviteKey(env.INVITE_SECRET);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${inviteId}:${tokenVersion}`));
  return toBase64Url(new Uint8Array(signature));
}

async function buildInviteToken(env, inviteId, tokenVersion) {
  const signature = await signInviteToken(env, inviteId, tokenVersion);
  return `${inviteId}.${tokenVersion}.${signature}`;
}

async function verifyInviteToken(env, token) {
  const [inviteId, tokenVersionRaw, signature] = (token || "").split(".");
  const tokenVersion = Number(tokenVersionRaw);
  if (!inviteId || !signature || !Number.isInteger(tokenVersion) || tokenVersion < 1) {
    return null;
  }

  const expected = await signInviteToken(env, inviteId, tokenVersion);
  if (!timingSafeEqual(signature, expected)) {
    return null;
  }

  return { inviteId, tokenVersion };
}

async function queryAll(env, sql, ...params) {
  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return results || [];
}

async function queryFirst(env, sql, ...params) {
  return env.DB.prepare(sql).bind(...params).first();
}

async function execute(env, sql, ...params) {
  return env.DB.prepare(sql).bind(...params).run();
}

async function fetchJoinedInvite(env, inviteId) {
  return queryFirst(
    env,
    `
      SELECT
        invites.*,
        teams.name AS team_name,
        teams.cluster AS team_cluster,
        teams.owner AS team_owner,
        teams.notes AS team_notes
      FROM invites
      LEFT JOIN teams ON teams.id = invites.team_id
      WHERE invites.id = ?
    `,
    inviteId,
  );
}

async function findAssessmentForPeriod(env, teamId, year, quarter) {
  return queryFirst(
    env,
    `
      SELECT *
      FROM assessments
      WHERE team_id = ? AND year = ? AND quarter = ?
    `,
    teamId,
    year,
    quarter,
  );
}

async function findTeamByName(env, teamName) {
  return queryFirst(env, "SELECT * FROM teams WHERE lower(name) = lower(?)", teamName);
}

async function handlePublicInviteLookup(request, env, token) {
  const resolved = await verifyInviteToken(env, token);
  if (!resolved) {
    return json({ error: "Invalid assessment link." }, 404);
  }

  const inviteRow = await fetchJoinedInvite(env, resolved.inviteId);
  if (!inviteRow) {
    return json({ error: "Invite was not found." }, 404);
  }

  if (Number(inviteRow.token_version) !== resolved.tokenVersion) {
    return json({ error: "This invite link has been replaced with a newer one." }, 410);
  }

  if (inviteRow.status === "revoked") {
    return json({ error: "This invite link has been revoked." }, 410);
  }

  const openedAt = nowIso();
  await execute(
    env,
    "UPDATE invites SET last_opened_at = ?, updated_at = ? WHERE id = ?",
    openedAt,
    openedAt,
    inviteRow.id,
  );

  const assessment = inviteRow.assessment_id
    ? await queryFirst(env, "SELECT * FROM assessments WHERE id = ?", inviteRow.assessment_id)
    : null;
  const displayTeam = inviteDisplayTeam(inviteRow);
  const requiresTeamDetails = !(displayTeam.teamName && displayTeam.cluster);
  const requiresRespondentDetails = !String(inviteRow.recipient_name || "").trim();

  return json({
    questionnaireVersion,
    dimensions,
    questions,
    guidance,
    invite: {
      id: inviteRow.id,
      teamId: inviteRow.team_id || null,
      teamName: displayTeam.teamName,
      cluster: displayTeam.cluster,
      owner: displayTeam.owner,
      recipientName: inviteRow.recipient_name || "",
      recipientEmail: inviteRow.recipient_email || "",
      requiresTeamDetails,
      requiresRespondentDetails,
      selfServe: Boolean(inviteRow.self_serve),
      year: Number(inviteRow.year),
      quarter: inviteRow.quarter,
      status: inviteRow.status,
      note: inviteRow.note || "",
      submittedAt: inviteRow.submitted_at || null,
      assessmentId: inviteRow.assessment_id || null,
    },
    assessment: assessment ? normalizeAssessment(assessment) : null,
  });
}

async function handlePublicSubmit(_request, env, payload) {
  const inviteToken = String(payload.inviteToken || "");
  const resolved = await verifyInviteToken(env, inviteToken);
  if (!resolved) {
    return json({ error: "Invalid assessment link." }, 404);
  }

  const inviteRow = await fetchJoinedInvite(env, resolved.inviteId);
  if (!inviteRow) {
    return json({ error: "Invite was not found." }, 404);
  }

  if (Number(inviteRow.token_version) !== resolved.tokenVersion) {
    return json({ error: "This invite link has been replaced with a newer one." }, 410);
  }

  if (inviteRow.status === "revoked") {
    return json({ error: "This invite link has been revoked." }, 410);
  }

  if (inviteRow.status === "submitted" && !Number(inviteRow.allow_resubmit)) {
    return json({ error: "This assessment has already been submitted." }, 409);
  }

  const submitterName = String(payload.submitterName || inviteRow.recipient_name || "").trim();
  const submitterEmail = String(payload.submitterEmail || inviteRow.recipient_email || "").trim();
  const notes = String(payload.notes || "").trim();
  const answers = Array.isArray(payload.answers) ? payload.answers : [];
  const validationError = validateAssessmentAnswers(answers);

  if (!submitterName) {
    return json({ error: "Please enter your name before submitting." }, 400);
  }

  if (validationError) {
    return json({ error: validationError }, 400);
  }

  let team = inviteRow.team_id ? await queryFirst(env, "SELECT * FROM teams WHERE id = ?", inviteRow.team_id) : null;
  const requestedTeamName = String(payload.teamName || inviteRow.prefill_team_name || "").trim();
  const requestedTeamCluster = String(payload.teamCluster || inviteRow.prefill_cluster || "").trim();
  const requestedTeamOwner = String(payload.teamOwner || inviteRow.prefill_owner || "").trim();

  if (!team) {
    if (!requestedTeamName || !requestedTeamCluster) {
      return json({ error: "Please enter the team name and cluster before submitting." }, 400);
    }

    const existingTeam = await findTeamByName(env, requestedTeamName);
    if (existingTeam) {
      team = existingTeam;
    } else {
      const createdAt = nowIso();
      const newTeamId = crypto.randomUUID();
      await execute(
        env,
        `
          INSERT INTO teams (id, name, cluster, owner, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        newTeamId,
        requestedTeamName,
        requestedTeamCluster,
        requestedTeamOwner,
        "Created from a self-serve invite.",
        createdAt,
        createdAt,
      );
      team = await queryFirst(env, "SELECT * FROM teams WHERE id = ?", newTeamId);
    }
  }

  if (!team) {
    return json({ error: "The team for this invite could not be resolved." }, 404);
  }

  const submittedAt = nowIso();
  const existingAssessment = await findAssessmentForPeriod(
    env,
    team.id,
    Number(inviteRow.year),
    inviteRow.quarter,
  );

  let assessmentId = existingAssessment?.id || crypto.randomUUID();

  if (existingAssessment && !Number(inviteRow.allow_resubmit)) {
    return json({ error: "An assessment already exists for this team and quarter." }, 409);
  }

  if (existingAssessment) {
    await execute(
      env,
      `
        UPDATE assessments
        SET
          invite_id = ?,
          cluster = ?,
          questionnaire_version = ?,
          notes = ?,
          answers_json = ?,
          guidance_json = ?,
          submitted_by_name = ?,
          submitted_by_email = ?,
          submitted_at = ?,
          updated_at = ?
        WHERE id = ?
      `,
      inviteRow.id,
      team.cluster,
      questionnaireVersion,
      notes,
      JSON.stringify(answers),
      JSON.stringify(guidance),
      submitterName,
      submitterEmail,
      submittedAt,
      submittedAt,
      existingAssessment.id,
    );
  } else {
    await execute(
      env,
      `
        INSERT INTO assessments (
          id,
          invite_id,
          team_id,
          cluster,
          year,
          quarter,
          questionnaire_version,
          notes,
          answers_json,
          guidance_json,
          submitted_by_name,
          submitted_by_email,
          submitted_at,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      assessmentId,
      inviteRow.id,
      team.id,
      team.cluster,
      Number(inviteRow.year),
      inviteRow.quarter,
      questionnaireVersion,
      notes,
      JSON.stringify(answers),
      JSON.stringify(guidance),
      submitterName,
      submitterEmail,
      submittedAt,
      submittedAt,
      submittedAt,
    );
  }

  await execute(
    env,
    `
      UPDATE invites
      SET
        team_id = ?,
        prefill_team_name = ?,
        prefill_cluster = ?,
        prefill_owner = ?,
        status = 'submitted',
        assessment_id = ?,
        submitted_at = ?,
        updated_at = ?
      WHERE id = ?
    `,
    team.id,
    team.name,
    team.cluster,
    team.owner || "",
    assessmentId,
    submittedAt,
    submittedAt,
    inviteRow.id,
  );

  const assessment = await queryFirst(env, "SELECT * FROM assessments WHERE id = ?", assessmentId);
  return json({
    ok: true,
    assessment: normalizeAssessment(assessment),
  });
}

async function handleAdminBootstrap(request, env) {
  const [teamsRaw, assessmentsRaw, invitesRaw] = await Promise.all([
    queryAll(env, "SELECT * FROM teams ORDER BY lower(name)"),
    queryAll(env, "SELECT * FROM assessments ORDER BY year DESC, quarter DESC, submitted_at DESC"),
    queryAll(env, "SELECT * FROM invites ORDER BY year DESC, quarter DESC, created_at DESC"),
  ]);

  const teams = teamsRaw.map(normalizeTeam);
  const assessments = assessmentsRaw.map(normalizeAssessment);
  const invites = await Promise.all(invitesRaw.map((row) => normalizeInvite(request, env, row)));

  return json({
    questionnaireVersion,
    dimensions,
    questions,
    guidance,
    teams,
    assessments,
    invites,
  });
}

async function handleAdminSaveTeam(env, payload) {
  const existingTeam = payload.id ? await queryFirst(env, "SELECT * FROM teams WHERE id = ?", payload.id) : null;
  const id = existingTeam?.id || crypto.randomUUID();
  const name = String(payload.name || "").trim();
  const cluster = String(payload.cluster || "").trim();
  const owner = String(payload.owner || "").trim();
  const notes = String(payload.notes || "").trim();

  if (!name || !cluster) {
    return json({ error: "Team name and cluster are required." }, 400);
  }

  const duplicate = await queryFirst(
    env,
    "SELECT id FROM teams WHERE lower(name) = lower(?) AND id != ?",
    name,
    id,
  );

  if (duplicate) {
    return json({ error: "A team with that name already exists." }, 409);
  }

  const createdAt = existingTeam?.created_at || nowIso();
  const updatedAt = nowIso();

  await execute(
    env,
    `
      INSERT INTO teams (id, name, cluster, owner, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        cluster = excluded.cluster,
        owner = excluded.owner,
        notes = excluded.notes,
        updated_at = excluded.updated_at
    `,
    id,
    name,
    cluster,
    owner,
    notes,
    createdAt,
    updatedAt,
  );

  const team = await queryFirst(env, "SELECT * FROM teams WHERE id = ?", id);
  return json({ ok: true, team: normalizeTeam(team) });
}

async function handleAdminDeleteTeam(env, teamId) {
  const team = await queryFirst(env, "SELECT * FROM teams WHERE id = ?", teamId);
  if (!team) {
    return json({ error: "Team not found." }, 404);
  }

  await execute(env, "DELETE FROM assessments WHERE team_id = ?", teamId);
  await execute(env, "DELETE FROM invites WHERE team_id = ?", teamId);
  await execute(env, "DELETE FROM teams WHERE id = ?", teamId);

  return json({ ok: true });
}

async function handleAdminGenerateInvites(request, env, payload) {
  const year = Number(payload.year);
  const quarter = String(payload.quarter || "");
  const teamIds = Array.isArray(payload.teamIds) ? payload.teamIds.filter(Boolean) : [];
  const recipientName = String(payload.recipientName || "").trim();
  const recipientEmail = String(payload.recipientEmail || "").trim();
  const note = String(payload.note || "").trim();
  const selfServe = Boolean(payload.selfServe);
  const prefillTeamName = String(payload.prefillTeamName || "").trim();
  const prefillCluster = String(payload.prefillCluster || "").trim();
  const prefillOwner = String(payload.prefillOwner || "").trim();

  if (!Number.isInteger(year) || year < 2024 || year > 2100 || !validateQuarter(quarter)) {
    return json({ error: "A valid year and quarter are required." }, 400);
  }

  if (!teamIds.length && !selfServe) {
    return json({ error: "Select at least one team." }, 400);
  }

  const invites = [];
  const skipped = [];

  if (selfServe) {
    const timestamp = nowIso();
    const inviteId = crypto.randomUUID();

    await execute(
      env,
      `
        INSERT INTO invites (
          id,
          team_id,
          year,
          quarter,
          status,
          token_version,
          allow_resubmit,
          recipient_name,
          recipient_email,
          note,
          prefill_team_name,
          prefill_cluster,
          prefill_owner,
          self_serve,
          created_at,
          updated_at
        )
        VALUES (?, NULL, ?, ?, 'open', 1, 0, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      `,
      inviteId,
      year,
      quarter,
      recipientName,
      recipientEmail,
      note,
      prefillTeamName,
      prefillCluster,
      prefillOwner,
      timestamp,
      timestamp,
    );

    const invite = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
    invites.push(await normalizeInvite(request, env, invite));
  }

  for (const teamId of teamIds) {
    const team = await queryFirst(env, "SELECT * FROM teams WHERE id = ?", teamId);
    if (!team) {
      skipped.push({ teamId, reason: "missing-team" });
      continue;
    }

    const assessment = await findAssessmentForPeriod(env, teamId, year, quarter);
    if (assessment) {
      skipped.push({ teamId, reason: "already-submitted", assessmentId: assessment.id });
      continue;
    }

    const existingInvite = await queryFirst(
      env,
      "SELECT * FROM invites WHERE team_id = ? AND year = ? AND quarter = ?",
      teamId,
      year,
      quarter,
    );

    const timestamp = nowIso();

    if (existingInvite) {
      const tokenVersion =
        existingInvite.status === "revoked" ? Number(existingInvite.token_version) + 1 : Number(existingInvite.token_version);

      await execute(
        env,
        `
          UPDATE invites
          SET
            status = 'open',
            token_version = ?,
            recipient_name = ?,
            recipient_email = ?,
            note = ?,
            updated_at = ?,
            submitted_at = NULL,
            assessment_id = NULL
          WHERE id = ?
        `,
        tokenVersion,
        recipientName || existingInvite.recipient_name || "",
        recipientEmail || existingInvite.recipient_email || "",
        note || existingInvite.note || "",
        timestamp,
        existingInvite.id,
      );

      const refreshed = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", existingInvite.id);
      invites.push(await normalizeInvite(request, env, refreshed));
      continue;
    }

    const inviteId = crypto.randomUUID();
    await execute(
      env,
      `
        INSERT INTO invites (
          id,
          team_id,
          year,
          quarter,
          status,
          token_version,
          allow_resubmit,
          recipient_name,
          recipient_email,
          note,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, 'open', 1, 0, ?, ?, ?, ?, ?)
      `,
      inviteId,
      teamId,
      year,
      quarter,
      recipientName,
      recipientEmail,
      note,
      timestamp,
      timestamp,
    );

    const invite = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
    invites.push(await normalizeInvite(request, env, invite));
  }

  return json({ ok: true, invites, skipped });
}

async function handleAdminRegenerateInvite(request, env, inviteId) {
  const invite = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
  if (!invite) {
    return json({ error: "Invite not found." }, 404);
  }

  if (invite.status === "submitted") {
    return json({ error: "Submitted invites cannot be regenerated." }, 409);
  }

  const updatedAt = nowIso();
  await execute(
    env,
    `
      UPDATE invites
      SET
        status = 'open',
        token_version = ?,
        updated_at = ?
      WHERE id = ?
    `,
    Number(invite.token_version) + 1,
    updatedAt,
    inviteId,
  );

  const refreshed = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
  return json({ ok: true, invite: await normalizeInvite(request, env, refreshed) });
}

async function handleAdminRevokeInvite(request, env, inviteId) {
  const invite = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
  if (!invite) {
    return json({ error: "Invite not found." }, 404);
  }

  if (invite.status === "submitted") {
    return json({ error: "Submitted invites cannot be revoked." }, 409);
  }

  const updatedAt = nowIso();
  await execute(
    env,
    "UPDATE invites SET status = 'revoked', updated_at = ? WHERE id = ?",
    updatedAt,
    inviteId,
  );

  const refreshed = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", inviteId);
  return json({ ok: true, invite: await normalizeInvite(request, env, refreshed) });
}

async function handleAdminDeleteAssessment(env, assessmentId) {
  const assessment = await queryFirst(env, "SELECT * FROM assessments WHERE id = ?", assessmentId);
  if (!assessment) {
    return json({ error: "Assessment not found." }, 404);
  }

  await execute(env, "DELETE FROM assessments WHERE id = ?", assessmentId);

  if (assessment.invite_id) {
    const invite = await queryFirst(env, "SELECT * FROM invites WHERE id = ?", assessment.invite_id);
    if (invite) {
      const updatedAt = nowIso();
      await execute(
        env,
        `
          UPDATE invites
          SET
            status = 'open',
            token_version = ?,
            assessment_id = NULL,
            submitted_at = NULL,
            updated_at = ?
          WHERE id = ?
        `,
        Number(invite.token_version) + 1,
        updatedAt,
        invite.id,
      );
    }
  }

  return json({ ok: true });
}

async function handleAdminExport(request, env) {
  const [teamsRaw, assessmentsRaw, invitesRaw] = await Promise.all([
    queryAll(env, "SELECT * FROM teams ORDER BY lower(name)"),
    queryAll(env, "SELECT * FROM assessments ORDER BY year DESC, quarter DESC, submitted_at DESC"),
    queryAll(env, "SELECT * FROM invites ORDER BY year DESC, quarter DESC, created_at DESC"),
  ]);

  return json({
    exportedAt: nowIso(),
    questionnaireVersion,
    dimensions,
    questions,
    guidance,
    teams: teamsRaw.map(normalizeTeam),
    assessments: assessmentsRaw.map(normalizeAssessment),
    invites: await Promise.all(invitesRaw.map((row) => normalizeInvite(request, env, row))),
  });
}
