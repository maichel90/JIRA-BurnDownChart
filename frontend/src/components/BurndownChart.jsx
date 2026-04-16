import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import './BurndownChart.css';

function formatXTick(dateStr) {
  const d = new Date(dateStr + 'T12:00:00'); // noon to avoid UTC offset issues
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const ideal = payload.find((p) => p.dataKey === 'ideal');
  const actual = payload.find((p) => p.dataKey === 'actual');
  return (
    <div style={{ background: '#fff', border: '1px solid #dfe1e6', padding: '10px 14px', borderRadius: 4 }}>
      <p style={{ marginBottom: 4, fontWeight: 600 }}>{formatXTick(label)}</p>
      {ideal && <p style={{ color: '#97a0af' }}>Ideal: {ideal.value} subtasks</p>}
      {actual && actual.value !== null && (
        <p style={{ color: '#0052cc' }}>Actual: {actual.value} subtasks</p>
      )}
    </div>
  );
}

export default function BurndownChart({ data, loading, error }) {
  if (loading) return <div className="spinner">Loading burndown data...</div>;
  if (error) return <div className="error">Error loading burndown: {error}</div>;
  if (!data) return null;
  if (data.totalSubtasks === 0) {
    return <div className="empty">This sprint has no subtasks to chart.</div>;
  }

  return (
    <div className="chart-wrapper">
      <h3>Burndown — {data.sprint.name}</h3>
      <p className="chart-meta">
        Total subtasks: {data.totalSubtasks} &nbsp;|&nbsp;
        {data.sprint.startDate} to {data.sprint.endDate}
      </p>
      <ResponsiveContainer width="100%" height={380}>
        <LineChart data={data.series} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ebecf0" />
          <XAxis
            dataKey="date"
            tickFormatter={formatXTick}
            tick={{ fontSize: 12 }}
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 12 }}
            label={{ value: 'Subtasks remaining', angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 12 } }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <Line
            type="linear"
            dataKey="ideal"
            stroke="#97a0af"
            strokeDasharray="6 3"
            strokeWidth={2}
            dot={false}
            name="Ideal"
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="#0052cc"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#0052cc' }}
            connectNulls={false}
            name="Actual"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
