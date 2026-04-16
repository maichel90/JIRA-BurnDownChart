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

export async function getActiveSprint(projectKey) {
  // Get boards for this project
  const boardsRes = await axios.get(
    `${host}/rest/agile/1.0/board?projectKeyOrId=${projectKey}&maxResults=10`,
    { auth }
  );
  const boards = boardsRes.data.values;
  if (!boards.length) return null;

  const boardId = boards[0].id;
  const sprintsRes = await axios.get(
    `${host}/rest/agile/1.0/board/${boardId}/sprint?state=active`,
    { auth }
  );
  const sprints = sprintsRes.data.values;
  if (!sprints.length) return null;

  const s = sprints[0];
  return { id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate };
}

export async function getSprintIssues(sprintId) {
  let startAt = 0;
  const pageSize = 50;
  const issues = [];

  const MAX_PAGES = 20;
  let pages = 0;

  while (pages < MAX_PAGES) {
    const res = await axios.get(
      `${host}/rest/agile/1.0/sprint/${sprintId}/issue?fields=subtasks&startAt=${startAt}&maxResults=${pageSize}`,
      { auth }
    );
    if (!res.data.issues?.length) break;
    issues.push(...res.data.issues);
    pages++;
    if (issues.length >= (res.data.total ?? 0)) break;
    startAt += pageSize;
  }
  return issues;
}

export async function getSprintById(sprintId) {
  const res = await axios.get(`${host}/rest/agile/1.0/sprint/${sprintId}`, { auth });
  return res.data;
}

export async function getIssueDetails(issueKey) {
  const res = await axios.get(
    `${host}/rest/api/3/issue/${issueKey}?fields=status,resolutiondate`,
    { auth }
  );
  const f = res.data.fields;
  return {
    key: issueKey,
    status: f?.status?.statusCategory?.key ?? 'new',
    resolutiondate: f.resolutiondate ?? null,
  };
}
