import express from 'express';
import cors from 'cors';
import projectsRouter from './routes/projects.js';
import burndownRouter from './routes/burndown.js';
import sprintRouter from './routes/sprint.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', projectsRouter);
app.use('/api', burndownRouter);
app.use('/api', sprintRouter);

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API running on port ${PORT}`));

export default app;
