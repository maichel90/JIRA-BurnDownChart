# Burndown Chart — Design Spec

**Date:** 2026-04-16  
**Status:** Approved

---

## Overview

Web application that connects to Jira Cloud via REST API and renders a custom burndown chart for the active sprint of a selected project. The chart is based on subtask count (not story points), tracking how many subtasks close each day vs. the ideal burn rate.

Target audience: internal team, no authentication required on the app itself.

---

## Architecture

```
Docker Compose
├── frontend  (React + Vite, port 3000)
│   └── Recharts for the burndown chart
└── api       (Node + Express, port 4000)
    └── Calls Jira Cloud REST API v3 / Agile API
```

- The frontend never calls Jira directly (avoids CORS).
- All Jira credentials (`JIRA_HOST`, `JIRA_EMAIL`, `JIRA_API_TOKEN`) are injected via `.env` into the `api` container only.
- The frontend calls the Express API via `VITE_API_URL=http://localhost:4000`.

---

## Backend (Node + Express)

### Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/projects` | Lists all accessible Jira projects |
| GET | `/api/projects/:projectKey/sprint/active` | Returns the active sprint for a project |
| GET | `/api/burndown/:sprintId` | Returns processed burndown data ready to chart |

### Burndown Calculation Logic

For `/api/burndown/:sprintId`, the backend:

1. Calls `GET /rest/agile/1.0/sprint/:id` — gets sprint start/end dates
2. Calls `GET /rest/agile/1.0/sprint/:id/issue` — gets all stories in the sprint
3. For each story, calls `GET /rest/api/3/issue/:key?fields=subtasks,resolutiondate,status` — gets subtasks with their `resolutiondate` (close date) and status

Then computes:
- **Ideal line:** linear decrement from total subtask count on day 0 to 0 on sprint end date
- **Actual line:** for each day, total subtasks minus subtasks closed up to that day

The actual line is cut off at today if the sprint is in progress.

> **Edge case:** If a subtask is in "Done" status category but has no `resolutiondate`, treat it as closed on the current day (or the sprint end date if past). This handles subtasks transitioned to Done without a formal resolution date set.

### Response Shape

```json
{
  "sprint": {
    "name": "Sprint 5",
    "startDate": "2026-04-01",
    "endDate": "2026-04-14"
  },
  "totalSubtasks": 42,
  "series": [
    { "date": "2026-04-01", "ideal": 42, "actual": 42 },
    { "date": "2026-04-02", "ideal": 39, "actual": 40 }
  ]
}
```

### Jira Client

All Jira API calls are encapsulated in `api/src/services/jiraClient.js`. Uses Basic Auth (`email:api_token` base64) per Jira Cloud requirements.

---

## Frontend (React + Vite)

### Component Tree

```
App
├── ProjectSelector      — dropdown populated from /api/projects
├── SprintHeader         — sprint name, start/end dates, "active" badge
└── BurndownChart        — main chart (Recharts LineChart)
    ├── Ideal line       — dashed, gray
    └── Actual line      — solid, blue (truncated at today if in progress)
```

### Behavior

1. On load: fetch `/api/projects`, populate `ProjectSelector` dropdown
2. On project select: fetch `/api/projects/:key/sprint/active`, render `SprintHeader`
3. Automatically fetch `/api/burndown/:sprintId`, render `BurndownChart`
4. "Refresh" button to re-fetch without full page reload

### Chart Details (Recharts LineChart)

- X axis: dates across the sprint
- Y axis: number of remaining subtasks
- Tooltip on hover: date, ideal remaining, actual remaining
- Ideal line: dashed gray
- Actual line: solid blue, truncated at today if sprint is in progress

### UI States

- Loading spinner while fetching
- Error message if Jira call fails or returns an error
- Empty state if sprint has no subtasks
- "No active sprint" message if the selected project has no active sprint

### Data Fetching

Custom hook `useJiraData.js` handles fetch logic, loading state, and error state for all three API calls.

---

## Project Structure

```
burndown-chart/
├── docker-compose.yml
├── .env                        ← Jira credentials (not committed)
├── .env.example                ← template for the team
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── components/
│       │   ├── ProjectSelector.jsx
│       │   ├── SprintHeader.jsx
│       │   └── BurndownChart.jsx
│       └── hooks/
│           └── useJiraData.js
└── api/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── index.js
        ├── routes/
        │   ├── projects.js
        │   └── burndown.js
        └── services/
            └── jiraClient.js
```

---

## Docker Configuration

### docker-compose.yml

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

### .env.example

```
JIRA_HOST=https://yourcompany.atlassian.net
JIRA_EMAIL=you@yourcompany.com
JIRA_API_TOKEN=xxxxxxxxxxxxxxxx
```

### Running

```bash
cp .env.example .env
# edit .env with your credentials
docker compose up --build
# open http://localhost:3000
```

---

## Out of Scope

- Authentication/login on the web app
- Story point-based burndown
- Historical sprint comparison
- Multiple active sprints per project (assumes one active sprint at a time)
- Notifications or alerts
