import { Router } from 'express';

const router = Router();

/**
 * Compute burndown series given sprint dates and flat subtask list.
 * @param {string} startDate - ISO date string (sprint start)
 * @param {string} endDate   - ISO date string (sprint end)
 * @param {Array<{key: string, status: string, resolutiondate: string|null, created: string|null}>} subtasks
 * @returns {{ totalSubtasks: number, series: Array<{date: string, ideal: number, actual: number|null, createdCount: number}> }}
 */
export function computeBurndown(startDate, endDate, subtasks) {
  const start = new Date(startDate.slice(0, 10));
  const end = new Date(endDate.slice(0, 10));
  const today = new Date(new Date().toISOString().slice(0, 10));
  // Exclude subtasks closed before the sprint started — they were never part of the sprint work
  const sprintSubtasks = subtasks.filter((t) => {
    if (!t.resolutiondate) return true;
    return t.resolutiondate >= startDate; // full ISO comparison preserves time-of-day
  });
  const total = sprintSubtasks.length;

  // Ideal scope: only subtasks that existed at sprint start (created before or on startDate)
  const idealTotal = sprintSubtasks.filter(
    (t) => !t.created || t.created <= startDate
  ).length;

  // Build list of days from start to end
  const days = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // Working day: Mon–Fri (check via UTC day-of-week to avoid DST issues)
  const isWorkingDay = (dateStr) => {
    const dow = new Date(dateStr + 'T12:00:00Z').getUTCDay(); // 0=Sun, 6=Sat
    return dow !== 0 && dow !== 6;
  };

  // Total working days in sprint; need at least 1 as divisor
  const totalWorkingDays = days.filter(isWorkingDay).length;
  const workingDivisor = Math.max(totalWorkingDays - 1, 1);

  // Map subtask -> close date string (YYYY-MM-DD) or null
  // Only subtasks with an actual resolutiondate count as closed
  const closeDates = sprintSubtasks.map((t) =>
    t.resolutiondate ? t.resolutiondate.slice(0, 10) : null
  );

  // Cut actual line at today (don't project future days)
  const cutoff = today <= end ? today.toISOString().slice(0, 10) : end.toISOString().slice(0, 10);

  // Pre-compute created count per day — only subtasks created after sprint start
  const createdByDate = {};
  for (const t of subtasks) {
    if (t.created && t.created > startDate) {
      const d = t.created.slice(0, 10);
      createdByDate[d] = (createdByDate[d] ?? 0) + 1;
    }
  }

  // scopeCreepByDate: subtasks created after sprint start, cumulative per day
  const scopeCreepByDate = {};
  for (const t of sprintSubtasks) {
    if (t.created && t.created > startDate) {
      const d = t.created.slice(0, 10);
      scopeCreepByDate[d] = (scopeCreepByDate[d] ?? 0) + 1;
    }
  }

  // wde = working days elapsed since sprint start (increments only on Mon–Fri, day 0 not counted)
  let wde = 0;
  let cumulativeScopeCreep = 0;
  const series = days.map((date, i) => {
    if (i > 0 && isWorkingDay(date)) wde++;
    cumulativeScopeCreep += scopeCreepByDate[date] ?? 0;
    const ideal = Math.round(idealTotal - (idealTotal * wde) / workingDivisor);
    const closed = closeDates.filter((d) => d !== null && d <= date).length;
    const actual =
      date > cutoff
        ? null
        : idealTotal - closed + cumulativeScopeCreep;
    const createdCount = createdByDate[date] ?? 0;
    const closedCount = closeDates.filter((d) => d !== null && d === date).length;
    return { date, ideal, actual, createdCount, closedCount };
  });

  return { totalSubtasks: total, idealTotal, series };
}

router.get('/burndown/:sprintId', async (req, res) => {
  const { sprintId } = req.params;

  if (!/^\d+$/.test(sprintId)) {
    return res.status(400).json({ error: 'sprintId must be a positive integer' });
  }

  try {
    // Lazy import to avoid module-load-time env var check during tests
    const { getSprintById, getSprintIssues, getIssueDetails } = await import('../services/jiraClient.js');

    // 1. Get sprint dates
    const sprint = await getSprintById(sprintId);

    // 2. Get stories in sprint
    const issues = await getSprintIssues(sprintId);

    // 3. Get all subtask keys from stories
    const subtaskKeys = issues.flatMap((issue) =>
      (issue.fields.subtasks || []).map((s) => s.key)
    );

    // 4. Fetch subtask details in parallel (batched to avoid rate limits)
    const BATCH = 10;
    const subtasks = [];
    for (let i = 0; i < subtaskKeys.length; i += BATCH) {
      const batch = subtaskKeys.slice(i, i + BATCH);
      const details = await Promise.all(batch.map((key) => getIssueDetails(key)));
      subtasks.push(...details);
    }

    // 5. Compute burndown
    const { totalSubtasks, idealTotal, series } = computeBurndown(
      sprint.startDate,
      sprint.endDate,
      subtasks
    );

    res.json({
      sprint: {
        name: sprint.name,
        startDate: sprint.startDate.slice(0, 10),
        endDate: sprint.endDate.slice(0, 10),
      },
      totalSubtasks,
      idealTotal,
      series,
    });
  } catch (err) {
    const status = err.response?.status;
    if (status === 404) {
      return res.status(404).json({ error: 'Sprint not found', detail: err.message });
    }
    res.status(502).json({ error: 'Failed to compute burndown', detail: err.message });
  }
});

export default router;
