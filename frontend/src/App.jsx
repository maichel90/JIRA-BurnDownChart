import { useState, useCallback } from 'react';
import { useProjects, useBoards, useActiveSprint, useSprintIssues, useBurndown } from './hooks/useJiraData.js';
import ProjectSelector from './components/ProjectSelector.jsx';
import BoardSelector from './components/BoardSelector.jsx';
import SprintHeader from './components/SprintHeader.jsx';
import IssueTree from './components/IssueTree.jsx';
import BurndownChart from './components/BurndownChart.jsx';

export default function App() {
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedBoard, setSelectedBoard] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const { projects, loading: projectsLoading, error: projectsError, refresh: refreshProjects } = useProjects();
  const { boards, loading: boardsLoading, error: boardsError } = useBoards(selectedProject);
  const { sprint, loading: sprintLoading, error: sprintError } = useActiveSprint(selectedBoard);
  const { issues, loading: issuesLoading, error: issuesError } = useSprintIssues(sprint?.id);
  const { data: burndownData, loading: burndownLoading, error: burndownError } = useBurndown(
    sprint?.id,
    refreshToken
  );

  const handleProjectSelect = useCallback((projectKey) => {
    setSelectedProject(projectKey);
    setSelectedBoard(null); // reset board when project changes
  }, []);

  const handleRefresh = useCallback(() => {
    refreshProjects();
    setRefreshToken((t) => t + 1);
  }, [refreshProjects]);

  const isLoading = projectsLoading || boardsLoading || sprintLoading || issuesLoading || burndownLoading;

  return (
    <div className="app">
      <h1>Sprint Burndown Chart</h1>

      {projectsError && (
        <div className="error">Failed to load projects: {projectsError}</div>
      )}
      {boardsError && (
        <div className="error">Failed to load boards: {boardsError}</div>
      )}
      {issuesError && (
        <div className="error">Failed to load issues: {issuesError}</div>
      )}
      {sprintError && (
        <div className="error">Failed to load sprint: {sprintError}</div>
      )}

      <ProjectSelector
        projects={projects}
        loading={isLoading}
        selected={selectedProject}
        onSelect={handleProjectSelect}
        onRefresh={handleRefresh}
      />

      {selectedProject && (
        <BoardSelector
          boards={boards}
          loading={boardsLoading}
          selected={selectedBoard}
          onSelect={setSelectedBoard}
        />
      )}

      {selectedBoard && (
        <SprintHeader sprint={sprint} loading={sprintLoading} />
      )}

      {selectedBoard && sprint && (
        <IssueTree
          issues={issues}
          loading={issuesLoading}
          error={issuesError}
        />
      )}

      {selectedBoard && sprint && (
        <BurndownChart
          data={burndownData}
          loading={burndownLoading}
          error={burndownError}
        />
      )}

      {selectedBoard && !sprintLoading && !sprint && !sprintError && (
        <div className="empty">No active sprint found for this board.</div>
      )}
    </div>
  );
}
