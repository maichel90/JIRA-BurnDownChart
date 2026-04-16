import { strict as assert } from 'node:assert';
import { getProjects, getActiveSprint, getSprintIssues, getIssueDetails } from './jiraClient.js';

assert.equal(typeof getProjects, 'function', 'getProjects must be a function');
assert.equal(typeof getActiveSprint, 'function', 'getActiveSprint must be a function');
assert.equal(typeof getSprintIssues, 'function', 'getSprintIssues must be a function');
assert.equal(typeof getIssueDetails, 'function', 'getIssueDetails must be a function');
console.log('jiraClient exports OK');
