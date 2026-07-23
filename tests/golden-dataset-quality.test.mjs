import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoldenQuestion, evaluateGoldenDataset, summarizeGoldenDatasets } from '../js/golden-dataset-quality.js';

const question={
  id:'FAA-ATP-SU6-900',subjectId:'LAW',chapterId:'LAW-AIRSPACE',learningObjective:'FAA-ATP.SU6.900',tags:['airspace'],
  content:{
    en:{question:'What is Class A?',choices:['A','B','C'],explanation:'Explanation'},
    ko:{question:'Class A란?',choices:['가','나','다'],explanation:'해설'}
  },
  answer:{correctChoice:0},
  source:{publisher:'FAA',edition:'2026',reference:'AIM 3-2-2',pdfPage:10,translation:'reviewed'},
  terminology:['MSL'],pedagogy:{conceptId:'FAA-AIRSPACE-CLASS-A'},review:{required:false,status:'approved'}
};

test('accepts a complete bilingual golden question',()=>{
  const result=evaluateGoldenQuestion(question);
  assert.equal(result.valid,true);
  assert.equal(result.bilingual,true);
  assert.deepEqual(result.errors,[]);
});

test('rejects missing English content and invalid answer index',()=>{
  const result=evaluateGoldenQuestion({...question,content:{...question.content,en:{}},answer:{correctChoice:4}});
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(message=>message.includes('영어')));
  assert.ok(result.errors.some(message=>message.includes('정답')));
});

test('detects duplicate IDs at dataset level',()=>{
  const report=evaluateGoldenDataset({schemaVersion:'1.0.0',dataset:{id:'sample'},questions:[question,question]},'sample.json');
  assert.equal(report.valid,false);
  assert.equal(report.summary.duplicates,1);
});

test('summarizes multiple golden dataset reports',()=>{
  const pass=evaluateGoldenDataset({schemaVersion:'1.0.0',dataset:{id:'one'},questions:[question]},'one.json');
  const fail=evaluateGoldenDataset({schemaVersion:'1.0.0',dataset:{id:'two'},questions:[{...question,id:''}]},'two.json');
  const summary=summarizeGoldenDatasets([pass,fail]);
  assert.equal(summary.files,2);
  assert.equal(summary.questions,2);
  assert.equal(summary.failedFiles,1);
  assert.ok(summary.errors>0);
});
