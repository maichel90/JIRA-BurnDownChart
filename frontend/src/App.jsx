import { useState, useCallback } from 'react';
import { useProjects, useBoards, useActiveSprint, useSprintIssues, useBurndown } from './hooks/useJiraData.js';
import SprintHeader from './components/SprintHeader.jsx';
import SprintKPIs from './components/SprintKPIs.jsx';
import IssueTree from './components/IssueTree.jsx';
import BurndownChart from './components/BurndownChart.jsx';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedBoard, setSelectedBoard] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const { projects, loading: projectsLoading, error: projectsError, refresh: refreshProjects } = useProjects();
  const { boards, loading: boardsLoading, error: boardsError } = useBoards(selectedProject);
  const { sprint, loading: sprintLoading, error: sprintError } = useActiveSprint(selectedBoard);
  const { issues, loading: issuesLoading, error: issuesError, fetched: issuesFetched, fetchIssues } = useSprintIssues(sprint?.id);
  const { data: burndownData, loading: burndownLoading, error: burndownError } = useBurndown(
    sprint?.id,
    refreshToken
  );

  const handleProjectSelect = useCallback((projectKey) => {
    setSelectedProject(projectKey || null);
    setSelectedBoard(null);
  }, []);

  const handleRefresh = useCallback(() => {
    refreshProjects();
    setRefreshToken((t) => t + 1);
  }, [refreshProjects]);

  const isLoading = projectsLoading || boardsLoading || sprintLoading || issuesLoading || burndownLoading;
  const hasContent = selectedBoard && sprint;

  return (
    <div className="layout">

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div>
          <div className="sidebar-title">
            Burndown Chart
            <span>Jira Sprint Tracker</span>
          </div>
        </div>

        <div className="sidebar-section">
          <label htmlFor="project-select">Project</label>
          <select
            id="project-select"
            value={selectedProject || ''}
            onChange={(e) => handleProjectSelect(e.target.value)}
            disabled={projectsLoading}
          >
            <option value="">— select project —</option>
            {projects.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>
          {projectsError && <span style={{ fontSize: '0.75rem', color: '#ff8f73' }}>{projectsError}</span>}
        </div>

        {selectedProject && (
          <div className="sidebar-section">
            <label htmlFor="board-select">Board</label>
            <select
              id="board-select"
              value={selectedBoard || ''}
              onChange={(e) => setSelectedBoard(e.target.value ? Number(e.target.value) : null)}
              disabled={boardsLoading || !boards.length}
            >
              <option value="">— select board —</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.type})
                </option>
              ))}
            </select>
            {boardsError && <span style={{ fontSize: '0.75rem', color: '#ff8f73' }}>{boardsError}</span>}
          </div>
        )}

        <div className="sidebar-refresh">
          <button onClick={handleRefresh} disabled={isLoading}>
            {isLoading ? 'Loading…' : '↻ Refresh'}
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="main">
        {!hasContent ? (
          <div className="main-placeholder">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#172b4d" strokeWidth="1.2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <p>Select a project and board to view the sprint burndown</p>
          </div>
        ) : (
          <div className="main-content">

            {/* Sprint title */}
            <SprintHeader sprint={sprint} loading={sprintLoading} />

            {sprintError && <div className="error">Failed to load sprint: {sprintError}</div>}

            {/* KPI cards */}
            <SprintKPIs burndownData={burndownData} issues={issues} />

            {/* Burndown chart */}
            <BurndownChart
              data={burndownData}
              loading={burndownLoading}
              error={burndownError}
            />

            {/* Issue tree */}
            {!issuesFetched && !issuesLoading && (
              <div className="load-issues-wrap">
                <button className="load-issues-btn" onClick={fetchIssues}>
                  Load stories &amp; subtasks
                </button>
              </div>
            )}
            <IssueTree
              issues={issues}
              loading={issuesLoading}
              error={issuesError}
            />

          </div>
        )}
      </main>

    </div>
  );
}
