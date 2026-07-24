import test from 'node:test';
import assert from 'node:assert/strict';
import {applyMediaRegistryStatus,buildEvidenceGate,figureEditorUrl} from '../js/content-studio-evidence-gate.js';

test('media registry ready status clears pending extraction blocker',()=>{
  const question={id:'FAA-ATP-SU6-001',source:{publisher:'Gleim',edition:'2020',printedPage:286,reference:'AIM 3-2-2',originalNumber:'1',translation:'reviewed'},media:[{assetId:'figure-127',status:'pending-extraction'}]};
  const registry={assets:[{id:'figure-127',status:'ready'}]};
  const updated=applyMediaRegistryStatus(question,registry);
  assert.equal(updated.media[0].status,'ready');
  assert.equal(buildEvidenceGate(question,registry).allowed,true);
});

test('missing reference and pending media block review',()=>{
  const question={id:'FAA-ATP-SU6-002',source:{publisher:'Gleim',edition:'2020',printedPage:286,originalNumber:'2',translation:'draft'},media:[{assetId:'figure-127',status:'pending-extraction'}]};
  const gate=buildEvidenceGate(question,{assets:[]});
  assert.equal(gate.allowed,false);
  assert.ok(gate.blockers.includes('규정·참고자료'));
  assert.ok(gate.blockers.includes('Media 추출: figure-127'));
});

test('figure editor deep link carries asset, question, and return target',()=>{
  const url=figureEditorUrl('figure-127','FAA-ATP-SU6-003');
  assert.match(url,/asset=figure-127/);
  assert.match(url,/question=FAA-ATP-SU6-003/);
  assert.match(url,/return=/);
});
