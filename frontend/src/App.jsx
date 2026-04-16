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
