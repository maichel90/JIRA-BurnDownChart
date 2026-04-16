import { Router } from 'express';

const router = Router();

/**
 * Compute burndown series given sprint dates and flat subtask list.
 * @param {string} startDate - ISO date string (sprint start)
 * @param {string} endDate   - ISO date string (sprint end)
 * @param {Array<{key: string, status: string, resolutiondate: string|null}>} subtasks
 * @returns {{ totalSubtasks: number, series: Array<{date: string, ideal: number, actual: number}> }}
 */
export function computeBurndown(startDate, endDate, subtasks) {
  const start = new Date(startDate.slice(0, 10));
  const end = new Date(endDate.slice(0, 10));
  const today = new Date(new Date().toISOString().slice(0, 10));
  // Exclude subtasks closed before the sprint started — they were never part of the sprint work
  const sprintSubtasks = subtasks.filter((t) => {
    if (!t.resolutiondate) return true;
    return t.resolutiondate.slice(0, 10) >= startDate.slice(0, 10);
  });
  const total = sprintSubtasks.length;

  // Build list of days from start to end
  const days = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const totalDays = days.length - 1 || 1; // avoid divide-by-zero for 1-day sprint

  // Map subtask -> close date string (YYYY-MM-DD) or null
  const closeDates = sprintSubtasks.map((t) => {
    if (t.resolutiondate) return t.resolutiondate.slice(0, 10);
    if (t.status === 'done') {
      // fallback: use today capped at sprint end
      const fallback = today <= end ? today : end;
      return fallback.toISOString().slice(0, 10);
    }
    return null;
  });

  // Cut actual line at today (don't project future days)
  const cutoff = today <= end ? today.toISOString().slice(0, 10) : end.toISOString().slice(0, 10);

  const series = days.map((date, i) => {
    const ideal = Math.round(total - (total * i) / totalDays);
    const actual =
      date > cutoff
        ? null
        : total - closeDates.filter((d) => d !== null && d <= date).length;
    return { date, ideal, actual };
  });

  return { totalSubtasks: total, series };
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
    const { totalSubtasks, series } = computeBurndown(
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
