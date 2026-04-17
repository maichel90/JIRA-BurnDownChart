import axios from 'axios';

const host = process.env.JIRA_HOST;
const email = process.env.JIRA_EMAIL;
const token = process.env.JIRA_API_TOKEN;

const auth = {
  username: email,
  password: token,
};

if (!host || !email || !token) {
  throw new Error(
    'Missing required env vars: JIRA_HOST, JIRA_EMAIL, JIRA_API_TOKEN must all be set'
  );
}

export async function getProjects() {
  const res = await axios.get(`${host}/rest/api/3/project/search?maxResults=100`, { auth });
  return res.data.values.map((p) => ({ key: p.key, name: p.name }));
}

export async function getBoards(projectKey) {
  const res = await axios.get(
    `${host}/rest/agile/1.0/board?projectKeyOrId=${projectKey}&maxResults=50`,
    { auth }
  );
  return res.data.values.map((b) => ({ id: b.id, name: b.name, type: b.type }));
}

export async function getActiveSprint(boardId) {
  const sprintsRes = await axios.get(
    `${host}/rest/agile/1.0/board/${boardId}/sprint?state=active`,
    { auth }
  );
  const sprints = sprintsRes.data.values;
  if (!sprints.length) return null;

  const s = sprints[0];
  return { id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate, state: 'active' };
}

export async function getSprints(boardId) {
  const map = (s) => ({
    id: s.id,
    name: s.name,
    startDate: s.startDate,
    endDate: s.endDate,
    state: s.state,
  });

  // Active sprint
  const activeRes = await axios.get(
    `${host}/rest/agile/1.0/board/${boardId}/sprint?state=active`,
    { auth }
  );
  const active = activeRes.data.values.map(map);

  // Get total closed sprints, then jump to the last page to get the 20 most recent
  const countRes = await axios.get(
    `${host}/rest/agile/1.0/board/${boardId}/sprint?state=closed&maxResults=1`,
    { auth }
  );
  const total = countRes.data.total ?? 0;
  const startAt = Math.max(0, total - 20);

  const closedRes = await axios.get(
    `${host}/rest/agile/1.0/board/${boardId}/sprint?state=closed&startAt=${startAt}&maxResults=20`,
    { auth }
  );
  // Jira returns them ascending — reverse so most recent is first
  const closed = closedRes.data.values.map(map).reverse();

  return [...active, ...closed];
}

export async function getSprintIssues(sprintId) {
  let startAt = 0;
  const pageSize = 50;
  const issues = [];

  const MAX_PAGES = 20;
  let pages = 0;

  while (pages < MAX_PAGES) {
    const res = await axios.get(
      `${host}/rest/agile/1.0/sprint/${sprintId}/issue?fields=summary,issuetype,status,subtasks,created&startAt=${startAt}&maxResults=${pageSize}`,
      { auth }
    );
    if (!res.data.issues?.length) break;
    // Only keep stories/tasks (not subtasks themselves)
    const stories = res.data.issues.filter((i) => !i.fields.issuetype?.subtask);
    issues.push(...stories);
    pages++;
    if (issues.length >= (res.data.total ?? 0)) break;
    startAt += pageSize;
  }
  return issues;
}

export async function getSubtaskDetails(issueKey) {
  const res = await axios.get(
    `${host}/rest/api/3/issue/${issueKey}?fields=summary,status,resolutiondate,issuetype,created`,
    { auth }
  );
  const f = res.data.fields;
  return {
    key: issueKey,
    summary: f.summary,
    status: f.status?.name ?? 'Unknown',
    statusCategory: f?.status?.statusCategory?.key ?? 'new',
    resolutiondate: f.resolutiondate ?? null,
    created: f.created ?? null,
  };
}

export async function getSprintById(sprintId) {
  const res = await axios.get(`${host}/rest/agile/1.0/sprint/${sprintId}`, { auth });
  return res.data;
}

export async function getIssueDetails(issueKey) {
  const res = await axios.get(
    `${host}/rest/api/3/issue/${issueKey}?fields=status,resolutiondate,created`,
    { auth }
  );
  const f = res.data.fields;
  return {
    key: issueKey,
    status: f?.status?.statusCategory?.key ?? 'new',
    resolutiondate: f.resolutiondate ?? null,
    created: f.created ?? null,
  };
}
