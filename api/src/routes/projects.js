import { Router } from 'express';
import { getProjects, getBoards, getActiveSprint, getSprints } from '../services/jiraClient.js';

const router = Router();

router.get('/projects', async (_req, res) => {
  try {
    const projects = await getProjects();
    res.json(projects);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch projects from Jira', detail: err.message });
  }
});

router.get('/projects/:projectKey/boards', async (req, res) => {
  try {
    const boards = await getBoards(req.params.projectKey);
    res.json(boards);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch boards from Jira', detail: err.message });
  }
});

router.get('/boards/:boardId/sprint/active', async (req, res) => {
  try {
    const sprint = await getActiveSprint(req.params.boardId);
    if (!sprint) {
      return res.status(404).json({ error: 'No active sprint found for this board' });
    }
    res.json(sprint);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch sprint from Jira', detail: err.message });
  }
});

router.get('/boards/:boardId/sprints', async (req, res) => {
  try {
    const sprints = await getSprints(req.params.boardId);
    res.json(sprints);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch sprints from Jira', detail: err.message });
  }
});

export default router;
