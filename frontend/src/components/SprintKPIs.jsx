import './SprintKPIs.css';

function kpiRate(burndownData) {
  if (!burndownData?.series) return null;
  const today = new Date().toISOString().slice(0, 10);
  const todayPoint = burndownData.series.find((s) => s.date === today);
  if (!todayPoint || todayPoint.actual == null) {
    // use last known actual
    const past = [...burndownData.series].reverse().find((s) => s.actual != null);
    if (!past) return null;
    return { actual: past.actual, ideal: past.ideal };
  }
  return { actual: todayPoint.actual, ideal: todayPoint.ideal };
}

export default function SprintKPIs({ burndownData, issues }) {
  if (!burndownData || !issues) return null;

  const total = burndownData.totalSubtasks;
  const series = burndownData.series ?? [];
  const lastActual = [...series].reverse().find((s) => s.actual != null);
  const closed = lastActual ? total - lastActual.actual : 0;
  const remaining = total - closed;

  const rate = kpiRate(burndownData);
  const delta = rate ? rate.ideal - rate.actual : null; // positive = ahead, negative = behind

  const today = new Date().toISOString().slice(0, 10);
  const createdToday = series.find((s) => s.date === today)?.createdCount ?? 0;

  const totalStories = issues.length;
  const doneStories = issues.filter((s) => s.statusCategory === 'done').length;
  const pendingStories = totalStories - doneStories;

  const sprintStart = new Date(burndownData.sprint.startDate + 'T12:00:00');
  const sprintEnd = new Date(burndownData.sprint.endDate + 'T12:00:00');
  const now = new Date();
  const totalMs = sprintEnd - sprintStart;
  const elapsedMs = Math.min(now - sprintStart, totalMs);
  const progress = Math.max(0, Math.min(100, Math.round((elapsedMs / totalMs) * 100)));

  const pctDone = total > 0 ? Math.round((closed / total) * 100) : 0;

  const cards = [
    {
      label: 'Subtasks closed',
      value: `${closed} / ${total}`,
      sub: `${pctDone}% complete`,
      color: pctDone >= 70 ? 'green' : pctDone >= 40 ? 'blue' : 'gray',
      icon: '✓',
    },
    {
      label: 'Subtasks remaining',
      value: remaining,
      sub: `of ${total} total`,
      color: remaining === 0 ? 'green' : 'blue',
      icon: '◷',
    },
    {
      label: 'Burndown rate',
      value: delta == null ? '—' : delta > 0 ? `+${delta}` : `${delta}`,
      sub: delta == null ? 'no data' : delta > 0 ? 'ahead of ideal' : delta < 0 ? 'behind ideal' : 'on track',
      color: delta == null ? 'gray' : delta >= 0 ? 'green' : 'red',
      icon: delta >= 0 ? '↑' : '↓',
    },
    {
      label: 'Stories progress',
      value: `${doneStories} / ${totalStories}`,
      sub: `${pendingStories} pending`,
      color: pendingStories === 0 ? 'green' : 'blue',
      icon: '⬡',
    },
    {
      label: 'Created today',
      value: createdToday,
      sub: createdToday > 0 ? 'new subtasks added' : 'no new subtasks',
      color: createdToday > 0 ? 'orange' : 'gray',
      icon: '＋',
    },
    {
      label: 'Sprint progress',
      value: `${progress}%`,
      sub: `${burndownData.sprint.startDate} → ${burndownData.sprint.endDate}`,
      color: progress >= 80 ? 'red' : progress >= 50 ? 'orange' : 'blue',
      icon: '▸',
    },
  ];

  return (
    <div className="kpi-grid">
      {cards.map((c) => (
        <div key={c.label} className={`kpi-card kpi-${c.color}`}>
          <div className="kpi-icon">{c.icon}</div>
          <div className="kpi-body">
            <div className="kpi-value">{c.value}</div>
            <div className="kpi-label">{c.label}</div>
            <div className="kpi-sub">{c.sub}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
