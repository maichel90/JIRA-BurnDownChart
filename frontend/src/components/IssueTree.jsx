import { useState } from 'react';
import './IssueTree.css';

const TODAY = new Date().toISOString().slice(0, 10);

function isCreatedToday(created) {
  return created && created.slice(0, 10) === TODAY;
}

const STATUS_COLORS = {
  done: '#006644',
  indeterminate: '#0052cc',
  new: '#6b778c',
};

function StatusBadge({ category, label, hasResolutionDate }) {
  const color = STATUS_COLORS[category] ?? STATUS_COLORS.new;
  const bg = hasResolutionDate
    ? category === 'done'          ? '#e3fcef'
    : category === 'indeterminate' ? '#deebff'
    : '#f4f5f7'
    : 'transparent';
  return (
    <span className="status-badge" style={{ color, borderColor: color, background: bg }}>
      {label}
    </span>
  );
}

function StoryRow({ story }) {
  const [open, setOpen] = useState(false);
  const doneCount = story.subtasks.filter((s) => s.statusCategory === 'done').length;
  const total = story.subtasks.length;

  return (
    <div className="story-row">
      <div
        className="story-header"
        onClick={() => story.subtasks.length && setOpen((o) => !o)}
        style={{ cursor: story.subtasks.length ? 'pointer' : 'default' }}
      >
        <span className="toggle-icon">
          {story.subtasks.length ? (open ? '▾' : '▸') : '·'}
        </span>
        <span className="issue-key">{story.key}</span>
        <span className="issue-summary">{story.summary}</span>
        <StatusBadge category={story.statusCategory} label={story.status} hasResolutionDate={false} />
        {isCreatedToday(story.created) && <span className="new-today-badge">new today</span>}
        {total > 0 && (
          <span className="subtask-count">{doneCount}/{total} subtasks</span>
        )}
        {total === 0 && (
          <span className="subtask-count no-subtasks">no subtasks</span>
        )}
      </div>

      {open && story.subtasks.length > 0 && (
        <div className="subtask-list">
          {story.subtasks.map((sub) => (
            <div key={sub.key} className="subtask-row">
              <span className="issue-key subtask-key">{sub.key}</span>
              <span className="issue-summary">{sub.summary}</span>
              <StatusBadge
                category={sub.statusCategory}
                label={sub.status}
                hasResolutionDate={!!sub.resolutiondate}
              />
              {isCreatedToday(sub.created) && <span className="new-today-badge">new today</span>}
              {sub.resolutiondate && (
                <span className="resolution-date">
                  closed {sub.resolutiondate.slice(0, 10)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function IssueTree({ issues, loading, error }) {
  if (loading) return <div className="spinner">Loading sprint issues...</div>;
  if (error) return <div className="error">Error loading issues: {error}</div>;
  if (!issues.length) return null;

  return (
    <div className="issue-tree">
      <h3>Sprint Issues</h3>
      <p className="tree-meta">
        {issues.length} stories &nbsp;|&nbsp;
        {issues.reduce((acc, s) => acc + s.subtasks.length, 0)} subtasks
      </p>
      {issues.map((story) => (
        <StoryRow key={story.key} story={story} />
      ))}
    </div>
  );
}
