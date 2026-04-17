import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { computeBurndown } from './burndown.js';

test('computeBurndown: all subtasks open, ideal line decrements linearly', () => {
  const subtasks = [
    { key: 'T-1', status: 'new', resolutiondate: null },
    { key: 'T-2', status: 'new', resolutiondate: null },
    { key: 'T-3', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-01', '2026-04-03', subtasks);

  assert.equal(result.totalSubtasks, 3);
  assert.equal(result.series.length, 3);
  assert.equal(result.series[0].date, '2026-04-01');
  assert.equal(result.series[0].ideal, 3);
  assert.equal(result.series[2].ideal, 0);
  assert.equal(result.series[0].actual, 3);
});

test('computeBurndown: subtask closed on day 2 reduces actual', () => {
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: '2026-04-02T10:00:00.000Z' },
    { key: 'T-2', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-01', '2026-04-03', subtasks);

  assert.equal(result.series[0].actual, 2); // day 1: both open
  assert.equal(result.series[1].actual, 1); // day 2: T-1 closed
  assert.equal(result.series[2].actual, 1); // day 3: still 1 open
});

test('computeBurndown: done subtask with no resolutiondate is not counted as closed', () => {
  const today = new Date().toISOString().slice(0, 10);
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: null }, // done but no date → still open in burndown
    { key: 'T-2', status: 'new', resolutiondate: null },
  ];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const result = computeBurndown(yesterday, tomorrow, subtasks);

  const todayEntry = result.series.find((s) => s.date === today);
  assert.ok(todayEntry, `Expected entry for today (${today})`);
  assert.equal(todayEntry.actual, 2); // neither T-1 nor T-2 has resolutiondate → both open
});

test('computeBurndown: empty subtasks returns all-zero series', () => {
  const result = computeBurndown('2026-04-01', '2026-04-03', []);
  assert.equal(result.totalSubtasks, 0);
  result.series.forEach((s) => {
    assert.equal(s.ideal, 0);
    assert.equal(s.actual, 0);
  });
});

test('computeBurndown: subtask closed before sprint start is excluded', () => {
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: '2026-03-31T18:00:00.000Z' }, // day before sprint
    { key: 'T-2', status: 'new', resolutiondate: null },
    { key: 'T-3', status: 'done', resolutiondate: '2026-04-02T10:00:00.000Z' }, // within sprint
  ];
  const result = computeBurndown('2026-04-01', '2026-04-03', subtasks);

  // T-1 closed before sprint start → excluded → total is 2, not 3
  assert.equal(result.totalSubtasks, 2);
  assert.equal(result.series[0].actual, 2); // day 1: T-2 and T-3 open
  assert.equal(result.series[1].actual, 1); // day 2: T-3 closed
  assert.equal(result.series[2].actual, 1); // day 3: T-2 still open
});

test('computeBurndown: subtask closed same day but before sprint start time is excluded', () => {
  // Sprint starts at 10:00, subtask closed at 08:00 same day → excluded
  const subtasks = [
    { key: 'T-1', status: 'done', resolutiondate: '2026-04-01T08:00:00.000Z' }, // before 10:00 start
    { key: 'T-2', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-01T10:00:00.000Z', '2026-04-03', subtasks);

  assert.equal(result.totalSubtasks, 1); // T-1 excluded
  assert.equal(result.series[0].actual, 1);
});

test('computeBurndown: ideal line stays flat on weekends', () => {
  // Span: Fri Apr 17 → Sat Apr 18 → Sun Apr 19 → Mon Apr 20 → Tue Apr 21
  // Working days: Fri, Mon, Tue (3 working days → 2 working-day intervals)
  // ideal should be: 4 → 4 (Sat flat) → 4 (Sun flat) → 2 (Mon -2) → 0 (Tue -2)
  const subtasks = [
    { key: 'T-1', status: 'new', resolutiondate: null },
    { key: 'T-2', status: 'new', resolutiondate: null },
    { key: 'T-3', status: 'new', resolutiondate: null },
    { key: 'T-4', status: 'new', resolutiondate: null },
  ];
  const result = computeBurndown('2026-04-17', '2026-04-21', subtasks);

  const byDate = Object.fromEntries(result.series.map((s) => [s.date, s.ideal]));
  assert.equal(byDate['2026-04-17'], 4); // Fri — start
  assert.equal(byDate['2026-04-18'], 4); // Sat — no change
  assert.equal(byDate['2026-04-19'], 4); // Sun — no change
  assert.equal(byDate['2026-04-20'], 2); // Mon — drops
  assert.equal(byDate['2026-04-21'], 0); // Tue — reaches 0
});

test('computeBurndown: ideal ignores scope creep, actual accumulates it', () => {
  const subtasks = [
    { key: 'T-1', status: 'new', resolutiondate: null, created: '2026-04-01T08:00:00.000Z' }, // before sprint start
    { key: 'T-2', status: 'done', resolutiondate: '2026-04-02T11:00:00.000Z', created: '2026-04-01T08:00:00.000Z' }, // closed day 2
    { key: 'T-3', status: 'new', resolutiondate: null, created: '2026-04-02T10:00:00.000Z' }, // scope creep day 2
  ];
  // sprint starts at 09:00 → T-1 and T-2 existed before → idealTotal = 2
  const result = computeBurndown('2026-04-01T09:00:00.000Z', '2026-04-03', subtasks);

  assert.equal(result.totalSubtasks, 3);
  assert.equal(result.series[0].ideal, 2);  // ideal starts at 2
  assert.equal(result.series[0].actual, 2); // actual starts at idealTotal (2)
  assert.equal(result.series[1].actual, 2); // day 2: -1 closed + 1 added = 2
  assert.equal(result.series[2].actual, 2); // day 3: no change
});

test('computeBurndown: future sprint days have null actual', () => {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const subtasks = [{ key: 'T-1', status: 'new', resolutiondate: null }];
  const result = computeBurndown(yesterday, tomorrow, subtasks);

  const tomorrowEntry = result.series.find((s) => s.date === tomorrow);
  assert.ok(tomorrowEntry, 'Expected entry for tomorrow');
  assert.equal(tomorrowEntry.actual, null);
});
