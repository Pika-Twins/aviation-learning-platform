import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmptyState } from '../js/platform-state-shell.js';

test('normalizes empty state defaults',()=>{
  const row=normalizeEmptyState();
  assert.equal(row.title,'표시할 내용이 없습니다');
  assert.equal(row.actionLabel,'');
});

test('preserves configured empty state actions',()=>{
  const row=normalizeEmptyState({title:'결과 없음',message:'다시 검색하세요.',actionLabel:'초기화',actionHref:'index.html'});
  assert.deepEqual(row,{title:'결과 없음',message:'다시 검색하세요.',actionLabel:'초기화',actionHref:'index.html'});
});
