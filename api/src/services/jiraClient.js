import axios from 'axios';

const host = process.env.JIRA_HOST;
const email = process.env.JIRA_EMAIL;
const token = process.env.JIRA_API_TOKEN;

const auth = {
  username: email,
  password: token,
};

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

  while (true) {
    const res = await axios.get(
      `${host}/rest/agile/1.0/sprint/${sprintId}/issue?fields=subtasks&startAt=${startAt}&maxResults=${pageSize}`,
      { auth }
    );
    issues.push(...res.data.issues);
    if (issues.length >= res.data.total) break;
    startAt += pageSize;
  }
  return issues;
}

export async function getIssueDetails(issueKey) {
  const res = await axios.get(
    `${host}/rest/api/3/issue/${issueKey}?fields=summary,status,resolutiondate`,
    { auth }
  );
  const f = res.data.fields;
  return {
    key: issueKey,
    status: f.status.statusCategory.key, // 'done' | 'indeterminate' | 'new'
    resolutiondate: f.resolutiondate,
  };
}
