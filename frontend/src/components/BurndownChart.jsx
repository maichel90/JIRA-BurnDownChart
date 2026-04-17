import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceArea,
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
  const created = payload.find((p) => p.dataKey === 'createdCount');
  const p0 = payload[0]?.payload ?? {};
  const createdVal = p0.createdCount ?? 0;
  const closedVal  = p0.closedCount  ?? 0;
  return (
    <div style={{ background: '#fff', border: '1px solid #dfe1e6', padding: '10px 14px', borderRadius: 4, minWidth: 160 }}>
      <p style={{ marginBottom: 6, fontWeight: 600 }}>{formatXTick(label)}</p>
      {ideal && <p style={{ color: '#97a0af', marginBottom: 2 }}>Ideal: {ideal.value} remaining</p>}
      {actual && actual.value !== null && (
        <p style={{ color: '#0052cc', marginBottom: 2 }}>Actual: {actual.value} remaining</p>
      )}
      {closedVal > 0 && (
        <p style={{ color: '#36b37e', marginBottom: 2 }}>Closed today: {closedVal}</p>
      )}
      {createdVal > 0 && (
        <p style={{ color: '#ff7300', marginBottom: 2 }}>Created today: {createdVal}</p>
      )}
    </div>
  );
}

function CreatedBubble(props) {
  const { cx, cy, payload } = props;
  const count = payload?.createdCount ?? 0;
  if (!count || payload?.actual == null) return null;
  const r = 6 + count * 2;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#ff7300" fillOpacity={0.25} stroke="#ff7300" strokeWidth={1.5} />
      <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={10} fontWeight={700} fill="#cc5500">
        {count}
      </text>
    </g>
  );
}

function isWeekend(dateStr) {
  const dow = new Date(dateStr + 'T12:00:00').getDay(); // 0=Sun, 6=Sat
  return dow === 0 || dow === 6;
}

function CustomLegend({ data }) {
  const series = data.series ?? [];
  const lastActual = [...series].reverse().find((s) => s.actual != null);
  const closed = lastActual != null ? data.idealTotal - lastActual.actual : 0;
  const scopeCreep = data.totalSubtasks - data.idealTotal;

  return (
    <div className="chart-legend">
      <span className="chart-legend-item">
        <span className="chart-legend-line chart-legend-ideal" />
        Ideal
      </span>
      <span className="chart-legend-item">
        <span className="chart-legend-line chart-legend-actual" />
        Actual
      </span>
      <span className="chart-legend-sep" />
      <span className="chart-legend-stat">
        <strong>{closed}</strong> closed
      </span>
      <span className="chart-legend-stat">
        <strong>{data.idealTotal}</strong> original scope
      </span>
      {scopeCreep > 0 && (
        <span className="chart-legend-stat chart-legend-creep">
          <strong>+{scopeCreep}</strong> added during sprint
        </span>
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

  // Group consecutive weekend days into {x1, x2} ranges so ReferenceArea has non-zero width
  const weekendRanges = (() => {
    const dates = data.series.filter((s) => isWeekend(s.date)).map((s) => s.date);
    const ranges = [];
    let i = 0;
    while (i < dates.length) {
      let x1 = dates[i];
      let x2 = dates[i];
      while (i + 1 < dates.length) {
        const curr = new Date(dates[i] + 'T12:00:00');
        const next = new Date(dates[i + 1] + 'T12:00:00');
        if ((next - curr) / 86400000 === 1) {
          i++;
          x2 = dates[i];
        } else {
          break;
        }
      }
      ranges.push({ x1, x2 });
      i++;
    }
    return ranges;
  })();

  return (
    <div className="chart-wrapper">
      <h3>Burndown — {data.sprint.name}</h3>
      <p className="chart-meta">
        Total subtasks: {data.totalSubtasks} &nbsp;|&nbsp;
        {data.sprint.startDate} to {data.sprint.endDate}
      </p>
      <ResponsiveContainer width="100%" height={380}>
        <ComposedChart data={data.series} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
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
          {weekendRanges.map(({ x1, x2 }) => (
            <ReferenceArea
              key={x1}
              x1={x1}
              x2={x2}
              fill="#e8edf3"
              fillOpacity={1}
              stroke="none"
            />
          ))}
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
            dot={<CreatedBubble />}
            activeDot={{ r: 4 }}
            connectNulls={false}
            name="Actual"
          />
        </ComposedChart>
      </ResponsiveContainer>
      <CustomLegend data={data} />
    </div>
  );
}
