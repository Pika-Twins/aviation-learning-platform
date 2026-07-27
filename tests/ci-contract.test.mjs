import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCiWorkflow,ciContractSummary} from '../js/ci-contract.js';

const validWorkflow=`name: ALP CI
on:
  workflow_dispatch:
  push:
  pull_request:
jobs:
  validate:
    steps:
      - run: npm ci
      - run: npm run check
  release-readiness:
    steps:
      - run: npm run check:release
      - uses: actions/upload-artifact@v4
`;

test('accepts the complete CI contract',()=>{
  const result=validateCiWorkflow(validWorkflow);
  assert.equal(result.valid,true);
  assert.equal(result.missing.length,0);
  assert.match(ciContractSummary(result),/PASS/);
});

test('reports missing release validation and artifacts',()=>{
  const result=validateCiWorkflow('on:\n  push:\njobs:\n  validate:\n');
  assert.equal(result.valid,false);
  assert.ok(result.missing.includes('npm run check:release'));
  assert.ok(result.missing.includes('actions/upload-artifact@v4'));
  assert.ok(result.missing.includes('jobs.release-readiness'));
});
