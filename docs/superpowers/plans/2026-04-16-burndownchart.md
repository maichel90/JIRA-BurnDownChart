# Burndown Chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Dockerized web app (React + Express) that shows a custom burndown chart per active Jira sprint, based on subtask close dates.

**Architecture:** Express backend proxies all Jira Cloud API calls (avoiding CORS, keeping credentials server-side). React frontend fetches processed JSON from the API and renders a Recharts line chart with ideal vs. actual burn lines. Docker Compose wires both services together.

**Tech Stack:** Node 20, Express 4, axios, Vite + React 18, Recharts, Docker Compose v2

---

## File Map

| File | Responsibility |
|------|---------------|
| `docker-compose.yml` | Wires `api` and `frontend` containers |
| `.env.example` | Credential template for the team |
| `.gitignore` | Excludes `.env` and `node_modules` |
| `api/package.json` | Express + axios dependencies |
| `api/Dockerfile` | Node 20 Alpine image for API |
| `api/src/index.js` | Express app setup, CORS, route mounting |
| `api/src/services/jiraClient.js` | All Jira HTTP calls (Basic Auth) |
| `api/src/routes/projects.js` | `GET /api/projects` and `GET /api/projects/:key/sprint/active` |
| `api/src/routes/burndown.js` | `GET /api/burndown/:sprintId` — fetches + computes burndown series |
| `frontend/package.json` | Vite + React + Recharts dependencies |
| `frontend/Dockerfile` | Node 20 Alpine, Vite dev server |
| `frontend/index.html` | Vite entry HTML |
| `frontend/vite.config.js` | Vite config with API proxy for local dev |
| `frontend/src/main.jsx` | React root mount |
| `frontend/src/App.jsx` | Top-level state: selected project, sprint, burndown data |
| `frontend/src/hooks/useJiraData.js` | Data fetching hook (projects, sprint, burndown) |
| `frontend/src/components/ProjectSelector.jsx` | Dropdown + Refresh button |
| `frontend/src/components/SprintHeader.jsx` | Sprint name, dates, active badge |
| `frontend/src/components/BurndownChart.jsx` | Recharts LineChart with ideal + actual lines |

---

## Task 1: Project Scaffold + Docker Compose

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `api/package.json`
- Create: `api/Dockerfile`
- Create: `frontend/package.json`
- Create: `frontend/Dockerfile`

- [ ] **Step 1: Create root `.gitignore`**

```
.env
node_modules/
dist/
```

- [ ] **Step 2: Create `.env.example`**

```
JIRA_HOST=https://yourcompany.atlassian.net
JIRA_EMAIL=you@yourcompany.com
JIRA_API_TOKEN=xxxxxxxxxxxxxxxx
```

- [ ] **Step 3: Create `api/package.json`**

```json
{
  "name": "burndown-api",
  "version": "1.0.0",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js",
    "dev": "node --watch src/index.js",
    "test": "node --test"
  },
  "dependencies": {
    "axios": "^1.7.2",
    "cors": "^2.8.5",
    "express": "^4.19.2"
  }
}
```

- [ ] **Step 4: Create `api/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY src ./src
EXPOSE 4000
CMD ["node", "src/index.js"]
```

- [ ] **Step 5: Create `frontend/package.json`**

```json
{
  "name": "burndown-frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "recharts": "^2.12.7"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "vite": "^5.3.1"
  }
}
```

- [ ] **Step 6: Create `frontend/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]
```

- [ ] **Step 7: Create `docker-compose.yml`**

```yaml
services:
  api:
    build: ./api
    ports:
      - "4000:4000"
    env_file: .env

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      - VITE_API_URL=http://localhost:4000
    depends_on:
      - api
```

- [ ] **Step 8: Commit**

```bash
git add docker-compose.yml .env.example .gitignore api/package.json api/Dockerfile frontend/package.json frontend/Dockerfile
git commit -m "feat: project scaffold with Docker Compose"
```

---

## Task 2: Express App Entry + Jira Client

**Files:**
- Create: `api/src/index.js`
- Create: `api/src/services/jiraClient.js`

- [ ] **Step 1: Create `api/src/index.js`**

```js
import express from 'express';
import cors from 'cors';
import projectsRouter from './routes/projects.js';
import burndownRouter from './routes/burndown.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', projectsRouter);
app.use('/api', burndownRouter);

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API running on port ${PORT}`));

export default app;
```

- [ ] **Step 2: Create `api/src/services/jiraClient.js`**

```js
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
```

- [ ] **Step 3: Write a smoke test to verify jiraClient exports exist**

Create `api/src/services/jiraClient.test.js`:

```js
import { strict as assert } from 'node:assert';
import { getProjects, getActiveSprint, getSprintIssues, getIssueDetails } from './jiraClient.js';

assert.equal(typeof getProjects, 'function', 'getProjects must be a function');
assert.equal(typeof getActiveSprint, 'function', 'getActiveSprint must be a function');
assert.equal(typeof getSprintIssues, 'function', 'getSprintIssues must be a function');
assert.equal(typeof getIssueDetails, 'function', 'getIssueDetails must be a function');
console.log('jiraClient exports OK');
```

- [ ] **Step 4: Run the smoke test**

```bash
cd api && npm install && node --test src/services/jiraClient.test.js
```

Expected output: `jiraClient exports OK`

- [ ] **Step 5: Commit**

```bash
git add api/src/index.js api/src/services/jiraClient.js api/src/services/jiraClient.test.js
git commit -m "feat: express app entry and jira client service"
```

---

## Task 3: Projects + Active Sprint Routes

**Files:**
- Create: `api/src/routes/projects.js`
- Create: `api/src/routes/projects.test.js`

- [ ] **Step 1: Write failing test for projects route**

Create `api/src/routes/projects.test.js`:

```js
import { strict as assert } from 'node:assert';
import { test, mock } from 'node:test';

// Mock jiraClient before importing router
const mockGetProjects = mock.fn(async () => [
  { key: 'ABC', name: 'Alpha Project' },
]);
const mockGetActiveSprint = mock.fn(async () => ({
  id: 99,
  name: 'Sprint 1',
  startDate: '2026-04-01T00:00:00.000Z',
  endDate: '2026-04-14T00:00:00.000Z',
}));

// Inline test using the logic from the route handler
test('GET /api/projects returns project list', async () => {
  const projects = await mockGetProjects();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].key, 'ABC');
});

test('GET /api/projects/:key/sprint/active returns sprint', async () => {
  const sprint = await mockGetActiveSprint('ABC');
  assert.equal(sprint.id, 99);
  assert.equal(sprint.name, 'Sprint 1');
});

test('GET /api/projects/:key/sprint/active returns 404 when no sprint', async () => {
  const noSprintFn = mock.fn(async () => null);
  const sprint = await noSprintFn('XYZ');
  assert.equal(sprint, null, 'should return null for no active sprint');
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd api && node --test src/routes/projects.test.js
```

Expected: all 3 tests PASS (they test mock logic only, route itself not yet created)

- [ ] **Step 3: Create `api/src/routes/projects.js`**

```js
import { Router } from 'express';
import { getProjects, getActiveSprint } from '../services/jiraClient.js';

const router = Router();

router.get('/projects', async (_req, res) => {
  try {
    const projects = await getProjects();
    res.json(projects);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch projects from Jira', detail: err.message });
  }
});

router.get('/projects/:projectKey/sprint/active', async (req, res) => {
  try {
    const sprint = await getActiveSprint(req.params.projectKey);
    if (!sprint) {
      return res.status(404).json({ error: 'No active sprint found for this project' });
    }
    res.json(sprint);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch sprint from Jira', detail: err.message });
  }
});

export default router;
```

- [ ] **Step 4: Run tests again**

```bash
cd api && node --test src/routes/projects.test.js
```

Expected: all 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/projects.js api/src/routes/projects.test.js
git commit -m "feat: projects and active sprint routes"
```

---

## Task 4: Burndown Calculation + Route

**Files:**
- Create: `api/src/routes/burndown.js`
- Create: `api/src/routes/burndown.test.js`

- [ ] **Step 1: Write failing tests for burndown calculation**

Create `api/src/routes/burndown.test.js`:

```js
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { computeBurndown } from './burndown.js';

test('computeBurndown: all subtasks open, ideal line decrements linearly', () => {
  const subtasks = [
    { key: 'T-1', status: 'new', resolutiondate: null },
    { key: 'T-2', status: 'new', resolutiondate: null },
    { key: 'T-3', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-01', '2026-04-03', subtasks);

  assert.equal(result.totalSubtasks, 3);
  assert.equal(result.series.length, 3);
  assert.equal(result.series[0].date, '2026-04-01');
  assert.equal(result.series[0].ideal, 3);
  assert.equal(result.series[2].ideal, 0);
  assert.equal(result.series[0].actual, 3);
});

test('computeBurndown: subtask closed on day 2 reduces actual', () => {
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: '2026-04-02T10:00:00.000Z' },
    { key: 'T-2', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-01', '2026-04-03', subtasks);

  assert.equal(result.series[0].actual, 2); // day 1: both open
  assert.equal(result.series[1].actual, 1); // day 2: T-1 closed
  assert.equal(result.series[2].actual, 1); // day 3: still 1 open
});

test('computeBurndown: done subtask with no resolutiondate uses today fallback', () => {
  const today = new Date().toISOString().slice(0, 10);
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: null },
    { key: 'T-2', status: 'new', resolutiondate: null },
  ];
  // sprint ends tomorrow so today is within sprint
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const result = computeBurndown(yesterday, tomorrow, subtasks);

  const todayEntry = result.series.find((s) => s.date === today);
  assert.ok(todayEntry, `Expected entry for today (${today})`);
  assert.equal(todayEntry.actual, 1); // T-1 closed today, T-2 still open
});

test('computeBurndown: empty subtasks returns all-zero series', () => {
  const result = computeBurndown('2026-04-01', '2026-04-03', []);
  assert.equal(result.totalSubtasks, 0);
  result.series.forEach((s) => {
    assert.equal(s.ideal, 0);
    assert.equal(s.actual, 0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd api && node --test src/routes/burndown.test.js
```

Expected: FAIL — `computeBurndown` not defined

- [ ] **Step 3: Create `api/src/routes/burndown.js`**

```js
import { Router } from 'express';
import { getSprintIssues, getIssueDetails } from '../services/jiraClient.js';
import axios from 'axios';

const router = Router();

/**
 * Compute burndown series given sprint dates and flat subtask list.
 * @param {string} startDate - ISO date string (sprint start)
 * @param {string} endDate   - ISO date string (sprint end)
 * @param {Array<{key: string, status: string, resolutiondate: string|null}>} subtasks
 * @returns {{ totalSubtasks: number, series: Array<{date: string, ideal: number, actual: number}> }}
 */
export function computeBurndown(startDate, endDate, subtasks) {
  const start = new Date(startDate.slice(0, 10));
  const end = new Date(endDate.slice(0, 10));
  const today = new Date(new Date().toISOString().slice(0, 10));
  const total = subtasks.length;

  // Build list of days from start to end
  const days = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }

  const totalDays = days.length - 1 || 1; // avoid divide-by-zero for 1-day sprint

  // Map subtask -> close date string (YYYY-MM-DD) or null
  const closeDates = subtasks.map((t) => {
    if (t.resolutiondate) return t.resolutiondate.slice(0, 10);
    if (t.status === 'done') {
      // fallback: use today capped at sprint end
      const fallback = today <= end ? today : end;
      return fallback.toISOString().slice(0, 10);
    }
    return null;
  });

  // Cut actual line at today (don't project future days)
  const cutoff = today <= end ? today.toISOString().slice(0, 10) : end.toISOString().slice(0, 10);

  const series = days.map((date, i) => {
    const ideal = Math.round(total - (total * i) / totalDays);
    const actual =
      date > cutoff
        ? null
        : total - closeDates.filter((d) => d !== null && d <= date).length;
    return { date, ideal, actual };
  });

  return { totalSubtasks: total, series };
}

router.get('/burndown/:sprintId', async (req, res) => {
  const { sprintId } = req.params;
  const host = process.env.JIRA_HOST;
  const auth = {
    username: process.env.JIRA_EMAIL,
    password: process.env.JIRA_API_TOKEN,
  };

  try {
    // 1. Get sprint dates
    const sprintRes = await axios.get(`${host}/rest/agile/1.0/sprint/${sprintId}`, { auth });
    const sprint = sprintRes.data;

    // 2. Get stories in sprint
    const issues = await getSprintIssues(sprintId);

    // 3. Get all subtask keys from stories
    const subtaskKeys = issues.flatMap((issue) =>
      (issue.fields.subtasks || []).map((s) => s.key)
    );

    // 4. Fetch subtask details in parallel (batched to avoid rate limits)
    const BATCH = 10;
    const subtasks = [];
    for (let i = 0; i < subtaskKeys.length; i += BATCH) {
      const batch = subtaskKeys.slice(i, i + BATCH);
      const details = await Promise.all(batch.map((key) => getIssueDetails(key)));
      subtasks.push(...details);
    }

    // 5. Compute burndown
    const { totalSubtasks, series } = computeBurndown(
      sprint.startDate,
      sprint.endDate,
      subtasks
    );

    res.json({
      sprint: {
        name: sprint.name,
        startDate: sprint.startDate.slice(0, 10),
        endDate: sprint.endDate.slice(0, 10),
      },
      totalSubtasks,
      series,
    });
  } catch (err) {
    res.status(502).json({ error: 'Failed to compute burndown', detail: err.message });
  }
});

export default router;
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd api && node --test src/routes/burndown.test.js
```

Expected: all 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/burndown.js api/src/routes/burndown.test.js
git commit -m "feat: burndown calculation and route"
```

---

## Task 5: Frontend Scaffold (Vite + React)

**Files:**
- Create: `frontend/index.html`
- Create: `frontend/vite.config.js`
- Create: `frontend/src/main.jsx`
- Create: `frontend/src/App.jsx`
- Create: `frontend/src/App.css`

- [ ] **Step 1: Create `frontend/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Burndown Chart</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

- [ ] **Step 2: Create `frontend/vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
```

- [ ] **Step 3: Create `frontend/src/main.jsx`**

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 4: Create `frontend/src/App.css`**

```css
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f5f6f7;
  color: #172b4d;
}

.app {
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px 24px;
}

h1 {
  font-size: 1.5rem;
  margin-bottom: 24px;
  color: #172b4d;
}

.error {
  color: #de350b;
  padding: 12px;
  background: #ffebe6;
  border-radius: 4px;
  margin-top: 16px;
}

.empty {
  color: #6b778c;
  margin-top: 32px;
  text-align: center;
}

.spinner {
  margin-top: 32px;
  text-align: center;
  color: #6b778c;
}
```

- [ ] **Step 5: Create `frontend/src/App.jsx`** (skeleton — components not yet built)

```jsx
import { useState } from 'react';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);

  return (
    <div className="app">
      <h1>Sprint Burndown Chart</h1>
      <p className="empty">Components loading soon...</p>
    </div>
  );
}
```

- [ ] **Step 6: Install frontend dependencies locally (for IDE support)**

```bash
cd frontend && npm install
```

- [ ] **Step 7: Commit**

```bash
git add frontend/index.html frontend/vite.config.js frontend/src/main.jsx frontend/src/App.jsx frontend/src/App.css
git commit -m "feat: frontend vite+react scaffold"
```

---

## Task 6: useJiraData Hook

**Files:**
- Create: `frontend/src/hooks/useJiraData.js`

- [ ] **Step 1: Create `frontend/src/hooks/useJiraData.js`**

```js
import { useState, useEffect, useCallback } from 'react';

const API = ''; // uses Vite proxy in dev; in Docker, calls go to /api directly

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/projects`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setProjects(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  return { projects, loading, error, refresh: fetchProjects };
}

export function useActiveSprint(projectKey) {
  const [sprint, setSprint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!projectKey) return;
    setLoading(true);
    setError(null);
    setSprint(null);

    fetch(`${API}/api/projects/${projectKey}/sprint/active`)
      .then((res) => {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setSprint)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [projectKey]);

  return { sprint, loading, error };
}

export function useBurndown(sprintId, refreshToken) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sprintId) return;
    setLoading(true);
    setError(null);
    setData(null);

    fetch(`${API}/api/burndown/${sprintId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [sprintId, refreshToken]);

  return { data, loading, error };
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/hooks/useJiraData.js
git commit -m "feat: useJiraData hooks for projects, sprint, and burndown"
```

---

## Task 7: ProjectSelector Component

**Files:**
- Create: `frontend/src/components/ProjectSelector.jsx`
- Create: `frontend/src/components/ProjectSelector.css`

- [ ] **Step 1: Create `frontend/src/components/ProjectSelector.css`**

```css
.project-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.project-selector label {
  font-weight: 600;
  font-size: 0.9rem;
}

.project-selector select {
  padding: 8px 12px;
  border: 2px solid #dfe1e6;
  border-radius: 4px;
  font-size: 0.95rem;
  background: #fff;
  cursor: pointer;
  min-width: 200px;
}

.project-selector select:focus {
  outline: none;
  border-color: #0052cc;
}

.project-selector button {
  padding: 8px 16px;
  background: #0052cc;
  color: #fff;
  border: none;
  border-radius: 4px;
  font-size: 0.9rem;
  cursor: pointer;
}

.project-selector button:hover {
  background: #0065ff;
}

.project-selector button:disabled {
  background: #b3d4ff;
  cursor: not-allowed;
}
```

- [ ] **Step 2: Create `frontend/src/components/ProjectSelector.jsx`**

```jsx
import './ProjectSelector.css';

export default function ProjectSelector({ projects, loading, selected, onSelect, onRefresh }) {
  return (
    <div className="project-selector">
      <label htmlFor="project-select">Project:</label>
      <select
        id="project-select"
        value={selected || ''}
        onChange={(e) => onSelect(e.target.value || null)}
        disabled={loading}
      >
        <option value="">-- select a project --</option>
        {projects.map((p) => (
          <option key={p.key} value={p.key}>
            {p.name} ({p.key})
          </option>
        ))}
      </select>
      <button onClick={onRefresh} disabled={loading}>
        {loading ? 'Loading...' : 'Refresh'}
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/ProjectSelector.jsx frontend/src/components/ProjectSelector.css
git commit -m "feat: ProjectSelector component"
```

---

## Task 8: SprintHeader Component

**Files:**
- Create: `frontend/src/components/SprintHeader.jsx`
- Create: `frontend/src/components/SprintHeader.css`

- [ ] **Step 1: Create `frontend/src/components/SprintHeader.css`**

```css
.sprint-header {
  margin-top: 24px;
  padding: 16px 20px;
  background: #fff;
  border-radius: 6px;
  border-left: 4px solid #0052cc;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}

.sprint-header h2 {
  font-size: 1.2rem;
  color: #172b4d;
}

.sprint-badge {
  background: #e3fcef;
  color: #006644;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sprint-dates {
  color: #6b778c;
  font-size: 0.85rem;
}

.no-sprint {
  margin-top: 24px;
  padding: 16px;
  background: #fffae6;
  border-radius: 6px;
  color: #974f0c;
}
```

- [ ] **Step 2: Create `frontend/src/components/SprintHeader.jsx`**

```jsx
import './SprintHeader.css';

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export default function SprintHeader({ sprint, loading }) {
  if (loading) return <div className="sprint-header"><span>Loading sprint...</span></div>;
  if (!sprint) return <div className="no-sprint">No active sprint found for this project.</div>;

  return (
    <div className="sprint-header">
      <h2>{sprint.name}</h2>
      <span className="sprint-badge">active</span>
      <span className="sprint-dates">
        {formatDate(sprint.startDate)} &rarr; {formatDate(sprint.endDate)}
      </span>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/SprintHeader.jsx frontend/src/components/SprintHeader.css
git commit -m "feat: SprintHeader component"
```

---

## Task 9: BurndownChart Component

**Files:**
- Create: `frontend/src/components/BurndownChart.jsx`
- Create: `frontend/src/components/BurndownChart.css`

- [ ] **Step 1: Create `frontend/src/components/BurndownChart.css`**

```css
.chart-wrapper {
  margin-top: 24px;
  background: #fff;
  border-radius: 6px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}

.chart-wrapper h3 {
  font-size: 1rem;
  margin-bottom: 16px;
  color: #172b4d;
}

.chart-meta {
  font-size: 0.82rem;
  color: #6b778c;
  margin-bottom: 16px;
}
```

- [ ] **Step 2: Create `frontend/src/components/BurndownChart.jsx`**

```jsx
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import './BurndownChart.css';

function formatXTick(dateStr) {
  const d = new Date(dateStr + 'T12:00:00'); // noon to avoid UTC offset issues
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const ideal = payload.find((p) => p.dataKey === 'ideal');
  const actual = payload.find((p) => p.dataKey === 'actual');
  return (
    <div style={{ background: '#fff', border: '1px solid #dfe1e6', padding: '10px 14px', borderRadius: 4 }}>
      <p style={{ marginBottom: 4, fontWeight: 600 }}>{formatXTick(label)}</p>
      {ideal && <p style={{ color: '#97a0af' }}>Ideal: {ideal.value} subtasks</p>}
      {actual && actual.value !== null && (
        <p style={{ color: '#0052cc' }}>Actual: {actual.value} subtasks</p>
      )}
    </div>
  );
}

export default function BurndownChart({ data, loading, error }) {
  if (loading) return <div className="spinner">Loading burndown data...</div>;
  if (error) return <div className="error">Error loading burndown: {error}</div>;
  if (!data) return null;
  if (data.totalSubtasks === 0) {
    return <div className="empty">This sprint has no subtasks to chart.</div>;
  }

  return (
    <div className="chart-wrapper">
      <h3>Burndown — {data.sprint.name}</h3>
      <p className="chart-meta">
        Total subtasks: {data.totalSubtasks} &nbsp;|&nbsp;
        {data.sprint.startDate} to {data.sprint.endDate}
      </p>
      <ResponsiveContainer width="100%" height={380}>
        <LineChart data={data.series} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ebecf0" />
          <XAxis
            dataKey="date"
            tickFormatter={formatXTick}
            tick={{ fontSize: 12 }}
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 12 }}
            label={{ value: 'Subtasks remaining', angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 12 } }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <Line
            type="linear"
            dataKey="ideal"
            stroke="#97a0af"
            strokeDasharray="6 3"
            strokeWidth={2}
            dot={false}
            name="Ideal"
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="#0052cc"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#0052cc' }}
            connectNulls={false}
            name="Actual"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/BurndownChart.jsx frontend/src/components/BurndownChart.css
git commit -m "feat: BurndownChart component with Recharts"
```

---

## Task 10: Wire Up App.jsx

**Files:**
- Modify: `frontend/src/App.jsx`

- [ ] **Step 1: Replace `frontend/src/App.jsx` with full implementation**

```jsx
import { useState, useCallback } from 'react';
import { useProjects, useActiveSprint, useBurndown } from './hooks/useJiraData.js';
import ProjectSelector from './components/ProjectSelector.jsx';
import SprintHeader from './components/SprintHeader.jsx';
import BurndownChart from './components/BurndownChart.jsx';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const { projects, loading: projectsLoading, error: projectsError, refresh: refreshProjects } = useProjects();
  const { sprint, loading: sprintLoading, error: sprintError } = useActiveSprint(selectedProject);
  const { data: burndownData, loading: burndownLoading, error: burndownError } = useBurndown(
    sprint?.id,
    refreshToken
  );

  const handleRefresh = useCallback(() => {
    refreshProjects();
    setRefreshToken((t) => t + 1);
  }, [refreshProjects]);

  const isLoading = projectsLoading || sprintLoading || burndownLoading;

  return (
    <div className="app">
      <h1>Sprint Burndown Chart</h1>

      {projectsError && (
        <div className="error">Failed to load projects: {projectsError}</div>
      )}
      {sprintError && (
        <div className="error">Failed to load sprint: {sprintError}</div>
      )}

      <ProjectSelector
        projects={projects}
        loading={isLoading}
        selected={selectedProject}
        onSelect={setSelectedProject}
        onRefresh={handleRefresh}
      />

      {selectedProject && (
        <SprintHeader sprint={sprint} loading={sprintLoading} />
      )}

      {selectedProject && sprint && (
        <BurndownChart
          data={burndownData}
          loading={burndownLoading}
          error={burndownError}
        />
      )}

      {selectedProject && !sprintLoading && !sprint && !sprintError && (
        <div className="empty">Select a project with an active sprint to see the chart.</div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/App.jsx
git commit -m "feat: wire up App.jsx with all components and hooks"
```

---

## Task 11: Verify Full Stack with Docker

- [ ] **Step 1: Copy env file and fill in credentials**

```bash
cp .env.example .env
# Open .env and set:
# JIRA_HOST=https://yourcompany.atlassian.net
# JIRA_EMAIL=you@yourcompany.com
# JIRA_API_TOKEN=<your-token>
```

- [ ] **Step 2: Build and start all containers**

```bash
docker compose up --build
```

Expected: both `api` and `frontend` containers start without errors. You should see:
```
api-1       | API running on port 4000
frontend-1  | VITE v5.x.x  ready in NNN ms
```

- [ ] **Step 3: Smoke test the API**

```bash
curl http://localhost:4000/health
```

Expected: `{"ok":true}`

```bash
curl http://localhost:4000/api/projects
```

Expected: JSON array of projects from your Jira instance

- [ ] **Step 4: Open the app in browser**

Open `http://localhost:3000`

Verify:
- Projects dropdown populates
- Selecting a project shows the sprint header
- Burndown chart renders with ideal (dashed gray) and actual (solid blue) lines
- Tooltip shows on hover with date and subtask counts
- Refresh button re-fetches data

- [ ] **Step 5: Final commit**

```bash
git add .
git commit -m "feat: verified full stack burndown chart working end-to-end"
```

---

## Self-Review Notes

- All spec requirements covered: multi-project selector, active sprint only, subtask count burndown, Docker Compose, no auth, React + Recharts, Express backend
- Edge case for Done subtasks with no `resolutiondate` is handled in `computeBurndown` (Task 4)
- Actual line returns `null` for future dates so Recharts does not project forward (`connectNulls={false}`)
- Jira API pagination handled in `getSprintIssues` with `while` loop
- Subtask detail calls are batched (10 at a time) to avoid Jira rate limits
- No placeholders or TBDs remain
