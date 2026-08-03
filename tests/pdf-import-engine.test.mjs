import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPdfIntake,createDraftBatch,summarizePdfIntake,validatePdfIntake} from '../js/pdf-import-engine.js';

test('builds a normalized PDF intake manifest',()=>{
  const intake=buildPdfIntake({fileName:'ATPL Qmark.pdf',fileSize:10485760,pageStart:4,pageEnd:8,bankId:'ATPL',createdAt:'2026-08-03T00:00:00.000Z'});
  assert.equal(intake.intakeId,'PDF-ATPL-QMARK-20260803');
  assert.equal(intake.source.pageRange.count,5);
  assert.equal(intake.target.bankId,'ATPL');
  assert.equal(validatePdfIntake(intake).valid,true);
});

test('rejects invalid PDF intake data',()=>{
  const intake=buildPdfIntake({fileName:'notes.txt',fileSize:0,bankId:''});
  const result=validatePdfIntake(intake);
  assert.equal(result.valid,false);
  assert.ok(result.issues.length>=2);
});

test('creates deterministic draft question shells',()=>{
  const intake=buildPdfIntake({fileName:'source.pdf',fileSize:2048,bankId:'FAA-ATP'});
  const draft=createDraftBatch(intake,{questionCount:3});
  assert.equal(draft.questions.length,3);
  assert.equal(draft.questions[0].id,'FAA-ATP-PDF-DRAFT-001');
  assert.equal(draft.questions[2].source.evidencePending,true);
});

test('summarizes intake readiness',()=>{
  const intake=buildPdfIntake({fileName:'source.pdf',fileSize:1572864,pageStart:2,pageEnd:3,bankId:'FAA'});
  const summary=summarizePdfIntake(intake);
  assert.deepEqual({ready:summary.ready,pages:summary.pages,sizeMb:summary.sizeMb,bankId:summary.bankId},{ready:true,pages:2,sizeMb:1.5,bankId:'FAA'});
});
