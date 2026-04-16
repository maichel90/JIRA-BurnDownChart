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
