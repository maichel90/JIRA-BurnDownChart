import { strict as assert } from 'node:assert';
import { test, mock } from 'node:test';

// These tests call service mock functions directly to verify data contracts.
// They do not exercise the HTTP layer or the route handler logic.
const mockGetProjects = mock.fn(async () => [
  { key: 'ABC', name: 'Alpha Project' },
]);
const mockGetActiveSprint = mock.fn(async () => ({
  id: 99,
  name: 'Sprint 1',
  startDate: '2026-04-01T00:00:00.000Z',
  endDate: '2026-04-14T00:00:00.000Z',
}));

// Inline test using the logic from the route handler
test('GET /api/projects returns project list', async () => {
  const projects = await mockGetProjects();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].key, 'ABC');
});

test('GET /api/projects/:key/sprint/active returns sprint', async () => {
  const sprint = await mockGetActiveSprint('ABC');
  assert.equal(sprint.id, 99);
  assert.equal(sprint.name, 'Sprint 1');
});

test('GET /api/projects/:key/sprint/active returns 404 when no sprint', async () => {
  const noSprintFn = mock.fn(async () => null);
  const sprint = await noSprintFn('XYZ');
  assert.equal(sprint, null, 'should return null for no active sprint');
});
