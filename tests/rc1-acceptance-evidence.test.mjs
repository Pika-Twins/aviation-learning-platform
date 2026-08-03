import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAcceptanceEvidence,REQUIRED_IDS} from '../js/rc1-preview-checklist-engine.js';

test('incomplete acceptance evidence returns NO-GO',()=>{
  const evidence=buildAcceptanceEvidence({'learner-study':true},{generatedAt:'2026-08-03T06:00:00.000Z'});
  assert.equal(evidence.decision,'NO-GO');
  assert.equal(evidence.summary.complete,1);
  assert.equal(evidence.summary.remaining,REQUIRED_IDS.length-1);
  assert.equal(evidence.generatedAt,'2026-08-03T06:00:00.000Z');
});

test('complete acceptance evidence returns GO with normalized checklist',()=>{
  const checklist=Object.fromEntries(REQUIRED_IDS.map(id=>[id,true]));
  const evidence=buildAcceptanceEvidence({...checklist,unknown:true},{releaseCandidate:'RC1',packageVersion:'0.42.0-rc.2',generatedAt:'2026-08-03T06:00:00.000Z'});
  assert.equal(evidence.decision,'GO');
  assert.equal(evidence.summary.percent,100);
  assert.deepEqual(Object.keys(evidence.checklist),[...REQUIRED_IDS]);
  assert.equal(evidence.checklist.unknown,undefined);
});
