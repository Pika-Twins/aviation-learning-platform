import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateFeatureComplete,FEATURE_COMPLETE_REQUIREMENTS} from '../js/feature-complete-gate.js';

test('feature complete gate passes with all required files and matching version',()=>{
  const files=Object.fromEntries(FEATURE_COMPLETE_REQUIREMENTS.map(item=>[item.path,'ok']));
  const result=evaluateFeatureComplete({
    manifest:{packageVersion:'0.40.0-rc.45',contentComplete:false,quality:{blockingErrorsAllowed:0}},
    files,
    packageVersion:'0.40.0-rc.45',
    ciStatus:'success'
  });
  assert.equal(result.ready,true);
  assert.equal(result.featureComplete,true);
  assert.equal(result.contentComplete,false);
  assert.equal(result.blockers.length,0);
});

test('unknown CI is informational but missing documentation blocks release',()=>{
  const files=Object.fromEntries(FEATURE_COMPLETE_REQUIREMENTS.map(item=>[item.path,'ok']));
  files['docs/TECHNICAL_DEBT.md']='';
  const result=evaluateFeatureComplete({
    manifest:{packageVersion:'0.40.0-rc.45',quality:{blockingErrorsAllowed:0}},
    files,
    packageVersion:'0.40.0-rc.45',
    ciStatus:'unknown'
  });
  assert.equal(result.ready,false);
  assert.equal(result.blockers.some(item=>item.id==='technical-debt'),true);
  assert.equal(result.blockers.some(item=>item.id==='ci'),false);
});
