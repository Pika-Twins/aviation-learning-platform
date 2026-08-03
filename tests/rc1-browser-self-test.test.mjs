import test from 'node:test';
import assert from 'node:assert/strict';
import {REQUIRED_CAPABILITIES,summarizeBrowserChecks,summarizeEntryPointChecks} from '../js/rc1-browser-self-test-engine.js';

test('browser capability summary requires every capability',()=>{
  const checks=Object.fromEntries(REQUIRED_CAPABILITIES.map(id=>[id,true]));
  const summary=summarizeBrowserChecks(checks);
  assert.equal(summary.ready,true);
  assert.equal(summary.percent,100);
});

test('browser capability summary reports missing capability',()=>{
  const summary=summarizeBrowserChecks({fetch:true});
  assert.equal(summary.ready,false);
  assert.equal(summary.passed,1);
});

test('entry point summary requires at least one successful result',()=>{
  assert.equal(summarizeEntryPointChecks([]).ready,false);
  const summary=summarizeEntryPointChecks([{url:'index.html',ok:true,status:200}]);
  assert.equal(summary.ready,true);
  assert.equal(summary.passed,1);
});
