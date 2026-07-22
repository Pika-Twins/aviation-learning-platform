import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeToastDetail } from '../js/ux-shell.js';

test('normalizes string toast detail',()=>{
  assert.deepEqual(normalizeToastDetail('저장 완료'),{message:'저장 완료',tone:'info',duration:2600});
});

test('clamps toast duration and rejects unknown tone',()=>{
  const value=normalizeToastDetail({message:'경고',tone:'purple',duration:99});
  assert.equal(value.tone,'info');
  assert.equal(value.duration,1200);
});
