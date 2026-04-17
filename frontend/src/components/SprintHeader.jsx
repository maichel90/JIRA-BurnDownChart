import './SprintHeader.css';

function formatDate(iso) {
  return new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export default function SprintHeader({ sprint, loading }) {
  if (loading) return <div className="sprint-header"><span>Loading sprint...</span></div>;
  if (!sprint) return <div className="no-sprint">No active sprint found for this project.</div>;

  return (
    <div className="sprint-header">
      <h2>{sprint.name}</h2>
      <span className={`sprint-badge sprint-badge--${sprint.state ?? 'active'}`}>
        {sprint.state ?? 'active'}
      </span>
      <span className="sprint-dates">
        {formatDate(sprint.startDate)} &rarr; {formatDate(sprint.endDate)}
      </span>
    </div>
  );
}
