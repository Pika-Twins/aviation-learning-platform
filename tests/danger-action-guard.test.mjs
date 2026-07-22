import test from 'node:test';
import assert from 'node:assert/strict';
import { DANGER_ACTIONS, getDangerAction } from '../js/danger-action-guard.js';

test('declares shared confirmations for core destructive actions', () => {
  assert.deepEqual(Object.keys(DANGER_ACTIONS).sort(), [
    'clearAllRecordsBtn',
    'deleteAssetBtn',
    'deleteBtn',
    'resetEditorBtn',
    'resetMediaBtn'
  ]);
  Object.values(DANGER_ACTIONS).forEach(action => {
    assert.ok(action.title);
    assert.ok(action.message);
    assert.ok(action.confirmLabel);
  });
});

test('resolves a guarded button through closest()', () => {
  const button = { id: 'deleteBtn' };
  const child = { closest: () => button };
  const action = getDangerAction(child);
  assert.equal(action.target, button);
  assert.equal(action.config.confirmLabel, '삭제');
});

test('ignores elements without a mapped destructive action', () => {
  assert.equal(getDangerAction({ closest: () => ({ id: 'saveBtn' }) }), null);
  assert.equal(getDangerAction(null), null);
});
