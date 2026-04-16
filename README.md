# Burndown Chart — Jira Sprint Tracker

A Dockerized web app that generates a custom burndown chart from your Jira Cloud sprint data. Visualizes subtask progress day by day, respects working days (Mon–Fri), and includes sprint KPIs and a collapsible issue tree.

![Burndown Chart](docs/Actualchart.png)

---

## Features

- **Burndown chart** — ideal vs. actual lines based on subtask close dates
- **Weekend-aware ideal line** — flat on Saturdays and Sundays
- **Weekend shading** — gray background columns on non-working days
- **Sprint KPI cards** — closed/remaining subtasks, burndown rate vs. ideal, stories progress, sprint time elapsed, subtasks created today
- **Issue tree** — collapsible list of stories and their subtasks, loaded on demand
- **"New today" badge** — highlights stories and subtasks created on the current day
- **Bubble markers** — dots on the actual line scale with the number of subtasks created that day
- Multi-project and multi-board selector

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Recharts |
| Backend | Node 20, Express 4, ESM |
| Jira | Cloud REST API v3 + Agile API 1.0 |
| Container | Docker, Docker Compose |

---

## Prerequisites

- Docker and Docker Compose
- A Jira Cloud account with API access
- A Jira API token — generate one at [id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)

---

## Setup

### 1. Clone the repository

```bash
git clone <repo-url>
cd BurnDownChart
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your Jira credentials:

```env
JIRA_HOST=https://yourcompany.atlassian.net
JIRA_EMAIL=you@yourcompany.com
JIRA_API_TOKEN=xxxxxxxxxxxxxxxx
```

> `.env` is git-ignored and never committed.

### 3. Start the app

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:4000 |

---

## Usage

1. Open http://localhost:3000
2. Select a **project** from the dropdown
3. Select a **board** — the active sprint loads automatically
4. KPI cards and the burndown chart render immediately
5. Click **"Load stories & subtasks"** to load the issue tree

---

## Project structure

```
BurnDownChart/
├── api/
│   ├── src/
│   │   ├── index.js                 # Express entry point
│   │   ├── routes/
│   │   │   ├── burndown.js          # GET /api/burndown/:sprintId
│   │   │   ├── projects.js          # GET /api/projects, /boards, /sprint/active
│   │   │   └── sprint.js            # GET /api/sprint/:sprintId/issues
│   │   └── services/
│   │       └── jiraClient.js        # All Jira API calls
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  # Root layout (sidebar + main)
│   │   ├── hooks/
│   │   │   └── useJiraData.js       # React hooks for all API calls
│   │   └── components/
│   │       ├── SprintHeader.jsx     # Active sprint title and dates
│   │       ├── SprintKPIs.jsx       # KPI card grid
│   │       ├── BurndownChart.jsx    # Recharts burndown chart
│   │       └── IssueTree.jsx        # Collapsible story/subtask tree
│   └── Dockerfile
├── docs/
│   └── BurndownChart-Jira.postman_collection.json
├── docker-compose.yml
└── .env.example
```

---

## API endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/projects` | List all Jira projects |
| GET | `/api/projects/:key/boards` | List boards for a project |
| GET | `/api/boards/:boardId/sprint/active` | Get the active sprint for a board |
| GET | `/api/burndown/:sprintId` | Burndown series + KPI data |
| GET | `/api/sprint/:sprintId/issues` | Stories with subtask tree |

A Postman collection covering all endpoints is available at `docs/BurndownChart-Jira.postman_collection.json`.

---

## Burndown logic

- **Scope**: only subtasks that belong to the sprint are counted. Subtasks closed _before_ the sprint start date are excluded.
- **Ideal line**: decrements only on working days (Mon–Fri). Stays flat on weekends.
- **Actual line**: `null` for future days — the chart does not project forward.
- **Fallback**: a subtask with status `done` but no `resolutiondate` is treated as closed today (capped at sprint end).

---

## Running tests

```bash
cd api
node --test src/routes/burndown.test.js
```

---

## Development (without Docker)

```bash
# API
cd api
npm install
# set env vars in your shell or create a local .env
node src/index.js

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to `http://localhost:4000`.
