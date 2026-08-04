import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPdfImportContract,createImportHandoff,normalizePdfReviewQuestion,summarizePdfReview,updatePdfReviewQuestion,validatePdfReviewQuestion,validatePdfReviewDefaults} from '../js/pdf-review-engine.js';

const intake={intakeId:'PDF-SU6-20260804',target:{bankId:'FAA-ATP'},source:{fileName:'SU6.pdf',title:'SU6 Airspace',publisher:'Gleim',edition:'2020',checksum:'sha256:abc',pageRange:{start:1,end:5,count:5}}};
const question={id:'FAA-ATP-PDF-001',sourceNumber:1,question:{en:'What is Class A?',ko:''},choices:[{en:'A',ko:''},{en:'B',ko:''},{en:'C',ko:''}],answer:2,explanation:{en:'Class A begins at FL 180.',ko:''},source:{page:12},review:{issues:[],confidence:95}};
const defaults={subjectId:'LAW',chapterId:'LAW-AIRSPACE',authority:'GLEIM-2020',learningObjectivePrefix:'FAA-ATP.SU6',difficulty:3,tags:['airspace'],referencePrefix:'Gleim ATP SU6'};

test('normalizes and validates parsed review questions',()=>{
  const normalized=normalizePdfReviewQuestion({...question,choices:['A','B']});
  assert.equal(normalized.choices[0].en,'A');
  assert.equal(normalizePdfReviewQuestion({...question,sourceNumber:''}).sourceNumber,null);
  assert.equal(validatePdfReviewQuestion(question).valid,true);
});

test('reports unresolved answers and pages',()=>{
  const broken=updatePdfReviewQuestion(question,{'answer':null,'source.page':null});
  const validation=validatePdfReviewQuestion(broken);
  assert.deepEqual(validation.issues.sort(),['answer-unresolved','page-unresolved']);
  assert.deepEqual(summarizePdfReview([question,broken]),{total:2,ready:1,review:1,unresolvedAnswers:1,unresolvedPages:1,warnings:0});
});

test('requires batch classification defaults',()=>{
  const result=validatePdfReviewDefaults({authority:'PDF'});
  assert.equal(result.valid,false);
  assert.deepEqual(result.issues,['subject-missing','chapter-missing','objective-prefix-missing']);
});

test('builds an ALP import contract from reviewed candidates',()=>{
  const contract=buildPdfImportContract({intake,questions:[question],defaults,createdAt:'2026-08-04T00:00:00.000Z'});
  assert.equal(contract.contractVersion,'1.0.0');
  assert.equal(contract.questions[0].subjectId,'LAW');
  assert.equal(contract.questions[0].answer.correctChoice,2);
  assert.equal(contract.questions[0].source.pdfPage,12);
  assert.equal(contract.questions[0].learningObjective,'FAA-ATP.SU6.001');
  assert.ok(contract.questions[0].review.reasons.includes('Translation required'));
});

test('blocks contract export while review issues remain',()=>{
  assert.throws(()=>buildPdfImportContract({intake,questions:[{...question,answer:null}],defaults}),/미해결 문항/);
});

test('blocks duplicate IDs in the reviewed batch',()=>{
  assert.throws(()=>buildPdfImportContract({intake,questions:[question,{...question}],defaults}),/중복 문제 ID/);
});

test('creates a durable import handoff envelope',()=>{
  const contract=buildPdfImportContract({intake,questions:[question],defaults});
  const handoff=createImportHandoff(contract,{fileName:'SU6 review'});
  assert.equal(handoff.fileName,'SU6-review.json');
  assert.equal(handoff.payload.questions.length,1);
});