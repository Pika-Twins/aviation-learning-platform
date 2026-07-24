import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioAutosaveState,readStudioDraft,buildStudioAuditEntry,appendStudioAudit,createStudioReviewRequest,canRequestStudioReview} from '../js/content-studio-session.js';

test('wraps and restores autosaved drafts',()=>{
  const question={id:'FAA-ATP-SU6-016',content:{en:{question:'Q'}}};
  const saved=createStudioAutosaveState(question.id,question,{savedAt:'2026-07-24T00:00:00.000Z'});
  question.content.en.question='changed';
  const restored=readStudioDraft(JSON.stringify(saved));
  assert.equal(restored.question.content.en.question,'Q');
  assert.equal(restored.questionId,'FAA-ATP-SU6-016');
});

test('reads legacy raw question drafts',()=>{
  const restored=readStudioDraft(JSON.stringify({id:'Q-1'}));
  assert.equal(restored.source,'legacy');
  assert.equal(restored.question.id,'Q-1');
});

test('appends bounded audit history',()=>{
  const first=buildStudioAuditEntry({questionId:'Q-1',action:'autosave',at:'2026-07-24T00:00:00.000Z'});
  const second=buildStudioAuditEntry({questionId:'Q-1',action:'review-requested',at:'2026-07-24T00:01:00.000Z'});
  assert.deepEqual(appendStudioAudit([first],second,{limit:1}).map(item=>item.action),['review-requested']);
});

test('creates encoded review request links',()=>{
  const request=createStudioReviewRequest({questionId:'Q / 1',file:'batch.json',completionRate:100,changedFields:['source.reference'],at:'2026-07-24T00:00:00.000Z'});
  assert.equal(request.url,'review.html?question=Q%20%2F%201');
  assert.equal(request.status,'requested');
});

test('allows review only when validation is complete',()=>{
  assert.equal(canRequestStudioReview({completionRate:100,checks:[{valid:true,label:'Question'}]}).allowed,true);
  const blocked=canRequestStudioReview({completionRate:92,checks:[{valid:false,label:'Reference'}]});
  assert.equal(blocked.allowed,false);
  assert.deepEqual(blocked.missing,['Reference']);
});
