import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeError } from '../js/accessibility-shell.js';

test('normalizeError preserves Error messages and stacks', () => {
  const result = normalizeError(new Error('boom'));
  assert.equal(result.message, 'boom');
  assert.match(result.stack, /boom/);
});

test('normalizeError handles strings and objects', () => {
  assert.deepEqual(normalizeError('failed'), { message: 'failed', stack: '' });
  assert.equal(normalizeError({ code: 500 }).message, '{"code":500}');
});
