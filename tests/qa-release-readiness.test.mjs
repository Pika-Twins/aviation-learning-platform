import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyQaIssue,buildQaReleaseReadiness} from '../js/qa-release-readiness.js';

test('classifies evidence and media issues',()=>{
  assert.equal(classifyQaIssue({path:'source.reference'}),'evidence');
  assert.equal(classifyQaIssue({message:'Figure asset pending'}),'media');
});

test('blocks release when errors exist',()=>{
  const report=buildQaReleaseReadiness({issues:[{message:'Schema shape invalid'}],warnings:['Review note missing']});
  assert.equal(report.status,'blocked');
  assert.equal(report.blocking,1);
  assert.equal(report.categories.schema.status,'fail');
});

test('marks release ready without blockers',()=>{
  const report=buildQaReleaseReadiness();
  assert.equal(report.status,'ready');
  assert.equal(report.score,100);
});
