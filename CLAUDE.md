# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Docker (primary workflow)
```bash
docker compose up --build        # build and start both services
docker compose up                # start without rebuilding
docker compose down              # stop
```

### API (Node 20, ESM)
```bash
cd api
npm ci
npm run dev        # node --watch (auto-restart)
npm start          # production
npm test           # runs all *.test.js files via node --test
node --test src/routes/burndown.test.js   # single test file
```

### Frontend (Vite + React)
```bash
cd frontend
npm ci
npm run dev        # Vite dev server on :5173 with /api proxy
npm run build      # production build to dist/
```

## Architecture

Two services in Docker Compose:
- **api** (port 4000) — Express 4, Node 20, ESM (`"type": "module"`)
- **frontend** (port 3000) — React 18, Vite, served in Docker; in dev the Vite server proxies `/api → http://localhost:4000`

In Docker the frontend container uses `VITE_API_URL=http://api:4000` (service name, not localhost).

### API layers

`api/src/services/jiraClient.js` — all Jira HTTP calls. Validates env vars at module load (throws if missing). Uses Basic Auth (`JIRA_EMAIL` + `JIRA_API_TOKEN`). Functions: `getProjects`, `getBoards`, `getActiveSprint`, `getSprintIssues`, `getSprintById`, `getIssueDetails`, `getSubtaskDetails`.

`api/src/routes/` — three route files mounted at `/api`:
- `projects.js` — project list, board list, active sprint lookup
- `burndown.js` — exports `computeBurndown()` (pure function, unit-tested) + the GET route
- `sprint.js` — story+subtask tree for the issue list

**Important**: routes use `await import('../services/jiraClient.js')` inside handlers (dynamic import) to avoid the env var guard throwing at module load time during tests.

### Burndown logic (`computeBurndown`)

- Subtasks closed before sprint start are excluded from scope
- Ideal line decrements only on working days (Mon–Fri); flat on weekends
- Actual line is `null` for future days (no forward projection)
- `done` subtasks with no `resolutiondate` fall back to today (capped at sprint end)
- Each series point includes `createdCount` (subtasks created on that date)

### Frontend data flow

`frontend/src/hooks/useJiraData.js` — all fetch hooks:
- `useProjects`, `useBoards`, `useActiveSprint`, `useBurndown` — auto-fetch on mount/dep change
- `useSprintIssues` — **manual**: does not auto-fetch; exposes `fetchIssues()` and `fetched` flag. Resets when `sprintId` changes.

`App.jsx` renders: sidebar (project + board dropdowns) → main (SprintHeader → SprintKPIs → BurndownChart → IssueTree with load-on-demand button).

### Key constraints

- `getSprintIssues` filters `issuetype.subtask === true` issues out — the Jira agile sprint endpoint returns both stories and subtasks; only stories should appear as tree roots.
- Date arithmetic uses `setUTCDate/getUTCDate` throughout to avoid DST bugs on non-UTC servers.
- `SprintHeader` and chart tick formatters append `T12:00:00` before constructing `Date` objects to prevent UTC-midnight timezone shift in display.
