import test from 'node:test';
import assert from 'node:assert/strict';
import {getExamPreset,normalizeExamPolicy,createIntegrityEvent,shouldTerminateForIntegrity,buildStrictExamSummary} from '../js/exam-strict-policy.js';

test('FAA SU6 preset enables strict linear exam policy',()=>{
  const preset=getExamPreset('faa-su6');
  assert.equal(preset.count,104);
  assert.equal(preset.minutes,90);
  assert.equal(preset.strict,true);
  assert.equal(preset.allowBackNavigation,false);
  assert.equal(preset.allowResume,false);
});

test('policy normalization applies safe strict defaults',()=>{
  const policy=normalizeExamPolicy({strict:true,passPercent:120});
  assert.equal(policy.allowBackNavigation,false);
  assert.equal(policy.allowResume,false);
  assert.equal(policy.passPercent,100);
});

test('integrity threshold terminates strict exam only at configured limit',()=>{
  const policy=normalizeExamPolicy({strict:true,maxVisibilityLosses:3});
  const events=[1,2].map(index=>createIntegrityEvent('visibility-loss',{now:index}));
  assert.equal(shouldTerminateForIntegrity(events,policy),false);
  events.push(createIntegrityEvent('visibility-loss',{now:3}));
  assert.equal(shouldTerminateForIntegrity(events,policy),true);
  assert.deepEqual(buildStrictExamSummary(policy,events),{strict:true,visibilityLosses:3,limit:3,integrityPassed:false});
});
