import test from 'node:test';
import assert from 'node:assert/strict';
import {REQUIRED_IDS,normalizeChecklist,summarizeChecklist,toggleChecklistItem} from '../js/rc1-preview-checklist-engine.js';

test('normalizes every required acceptance item',()=>{
  const result=normalizeChecklist({'learner-study':true,unknown:true});
  assert.equal(Object.keys(result).length,REQUIRED_IDS.length);
  assert.equal(result['learner-study'],true);
  assert.equal('unknown' in result,false);
});

test('summarizes completion and readiness',()=>{
  const partial=summarizeChecklist({'learner-study':true});
  assert.equal(partial.complete,1);
  assert.equal(partial.ready,false);
  const ready=summarizeChecklist(Object.fromEntries(REQUIRED_IDS.map(id=>[id,true])));
  assert.equal(ready.percent,100);
  assert.equal(ready.ready,true);
});

test('ignores unknown item identifiers',()=>{
  const result=toggleChecklistItem({},'unknown',true);
  assert.equal(Object.values(result).some(Boolean),false);
});
