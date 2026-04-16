import { Router } from 'express';
import { getProjects, getActiveSprint } from '../services/jiraClient.js';

const router = Router();

router.get('/projects', async (_req, res) => {
  try {
    const projects = await getProjects();
    res.json(projects);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch projects from Jira', detail: err.message });
  }
});

router.get('/projects/:projectKey/sprint/active', async (req, res) => {
  try {
    const sprint = await getActiveSprint(req.params.projectKey);
    if (!sprint) {
      return res.status(404).json({ error: 'No active sprint found for this project' });
    }
    res.json(sprint);
  } catch (err) {
    res.status(502).json({ error: 'Failed to fetch sprint from Jira', detail: err.message });
  }
});

export default router;
