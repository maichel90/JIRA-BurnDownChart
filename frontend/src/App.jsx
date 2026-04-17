import { useState, useCallback, useEffect } from 'react';
import { useProjects, useBoards, useSprints, useSprintIssues, useBurndown } from './hooks/useJiraData.js';
import SprintHeader from './components/SprintHeader.jsx';
import SprintKPIs from './components/SprintKPIs.jsx';
import IssueTree from './components/IssueTree.jsx';
import BurndownChart from './components/BurndownChart.jsx';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedBoard, setSelectedBoard] = useState(null);
  const [selectedSprintId, setSelectedSprintId] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const { projects, loading: projectsLoading, error: projectsError, refresh: refreshProjects } = useProjects();
  const { boards, loading: boardsLoading, error: boardsError } = useBoards(selectedProject);
  const { sprints, loading: sprintsLoading } = useSprints(selectedBoard);

  // Auto-select the active sprint when sprints load
  useEffect(() => {
    if (!sprints.length) { setSelectedSprintId(null); return; }
    const active = sprints.find((s) => s.state === 'active');
    setSelectedSprintId(active ? active.id : sprints[0].id);
  }, [sprints]);

  const sprint = sprints.find((s) => s.id === selectedSprintId) ?? null;
  const { issues, loading: issuesLoading, error: issuesError } = useSprintIssues(selectedSprintId);
  const { data: burndownData, loading: burndownLoading, error: burndownError } = useBurndown(
    selectedSprintId,
    refreshToken
  );

  const handleProjectSelect = useCallback((projectKey) => {
    setSelectedProject(projectKey || null);
    setSelectedBoard(null);
    setSelectedSprintId(null);
  }, []);

  const handleRefresh = useCallback(() => {
    refreshProjects();
    setRefreshToken((t) => t + 1);
  }, [refreshProjects]);

  const isLoading = projectsLoading || boardsLoading || sprintsLoading || issuesLoading || burndownLoading;
  const hasContent = selectedBoard && selectedSprintId;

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
              onChange={(e) => {
                setSelectedBoard(e.target.value ? Number(e.target.value) : null);
                setSelectedSprintId(null);
              }}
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

        {selectedBoard && (
          <div className="sidebar-section">
            <label htmlFor="sprint-select">Sprint</label>
            <select
              id="sprint-select"
              value={selectedSprintId || ''}
              onChange={(e) => setSelectedSprintId(e.target.value ? Number(e.target.value) : null)}
              disabled={sprintsLoading || !sprints.length}
            >
              <option value="">— select sprint —</option>
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}{s.state === 'active' ? ' ★' : ''}
                </option>
              ))}
            </select>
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
            <SprintHeader sprint={sprint} loading={sprintsLoading} />

            {/* KPI cards */}
            <SprintKPIs burndownData={burndownData} issues={issues} />

            {/* Burndown chart */}
            <BurndownChart
              data={burndownData}
              loading={burndownLoading}
              error={burndownError}
            />

            {/* Issue tree */}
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
