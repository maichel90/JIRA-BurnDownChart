import { Router } from 'express';

const router = Router();

// GET /api/sprint/:sprintId/issues
// Returns stories with their subtasks as a tree
router.get('/sprint/:sprintId/issues', async (req, res) => {
  const { sprintId } = req.params;

  if (!/^\d+$/.test(sprintId)) {
    return res.status(400).json({ error: 'sprintId must be a positive integer' });
  }

  try {
    const { getSprintIssues, getSubtaskDetails } = await import('../services/jiraClient.js');

    // 1. Get stories (subtasks already filtered out inside getSprintIssues)
    const issues = await getSprintIssues(sprintId);

    // 2. For each story, fetch subtask details in parallel (batched)
    const BATCH = 10;
    const tree = [];

    for (const issue of issues) {
      const subtaskKeys = (issue.fields.subtasks || []).map((s) => s.key);

      const subtasks = [];
      for (let i = 0; i < subtaskKeys.length; i += BATCH) {
        const batch = subtaskKeys.slice(i, i + BATCH);
        const details = await Promise.all(batch.map((key) => getSubtaskDetails(key)));
        subtasks.push(...details);
      }

      tree.push({
        key: issue.key,
        summary: issue.fields.summary,
        status: issue.fields.status?.name ?? 'Unknown',
        statusCategory: issue.fields.status?.statusCategory?.key ?? 'new',
        created: issue.fields.created ?? null,
        subtasks,
      });
    }

    res.json(tree);
  } catch (err) {
    const status = err.response?.status;
    if (status === 404) {
      return res.status(404).json({ error: 'Sprint not found', detail: err.message });
    }
    res.status(502).json({ error: 'Failed to fetch sprint issues', detail: err.message });
  }
});

export default router;
