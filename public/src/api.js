async function request(path, options = {}) {
  const response = await fetch(path, {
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

function adminHeaders(token) {
  return token
    ? {
        "x-admin-token": token,
      }
    : {};
}

export const api = {
  getPublicInvite(token) {
    return request(`/api/public/invite?token=${encodeURIComponent(token)}`, { method: "GET" });
  },

  submitPublicAssessment(payload) {
    return request("/api/public/submit", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getAdminBootstrap(token) {
    return request("/api/admin/bootstrap", {
      method: "GET",
      headers: adminHeaders(token),
    });
  },

  saveTeam(token, team) {
    return request("/api/admin/teams", {
      method: "POST",
      headers: adminHeaders(token),
      body: JSON.stringify(team),
    });
  },

  deleteTeam(token, teamId) {
    return request(`/api/admin/teams/${encodeURIComponent(teamId)}`, {
      method: "DELETE",
      headers: adminHeaders(token),
    });
  },

  generateInvites(token, payload) {
    return request("/api/admin/invites/generate", {
      method: "POST",
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
    });
  },

  regenerateInvite(token, inviteId) {
    return request(`/api/admin/invites/${encodeURIComponent(inviteId)}/regenerate`, {
      method: "POST",
      headers: adminHeaders(token),
      body: JSON.stringify({}),
    });
  },

  revokeInvite(token, inviteId) {
    return request(`/api/admin/invites/${encodeURIComponent(inviteId)}/revoke`, {
      method: "POST",
      headers: adminHeaders(token),
      body: JSON.stringify({}),
    });
  },

  deleteAssessment(token, assessmentId) {
    return request(`/api/admin/assessments/${encodeURIComponent(assessmentId)}`, {
      method: "DELETE",
      headers: adminHeaders(token),
    });
  },

  exportData(token) {
    return request("/api/admin/export", {
      method: "GET",
      headers: adminHeaders(token),
    });
  },
};
