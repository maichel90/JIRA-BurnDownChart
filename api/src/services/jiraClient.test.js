import { test } from 'node:test';
import { strict as assert } from 'node:assert';

// Set stub env vars before importing the module so the startup validation passes
process.env.JIRA_HOST = 'https://test.atlassian.net';
process.env.JIRA_EMAIL = 'test@test.com';
process.env.JIRA_API_TOKEN = 'test-token';

const { getProjects, getActiveSprint, getSprintIssues, getIssueDetails } = await import('./jiraClient.js');

test('jiraClient exports all required functions', () => {
  assert.equal(typeof getProjects, 'function', 'getProjects must be a function');
  assert.equal(typeof getActiveSprint, 'function', 'getActiveSprint must be a function');
  assert.equal(typeof getSprintIssues, 'function', 'getSprintIssues must be a function');
  assert.equal(typeof getIssueDetails, 'function', 'getIssueDetails must be a function');
});
