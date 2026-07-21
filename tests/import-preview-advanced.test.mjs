import test from 'node:test';
import assert from 'node:assert/strict';
import { stageImport, updateStagedQuestion, generateTemporaryId, appendSnapshot, createBankSnapshot, createImportReport } from '../js/import-preview-engine.js';

const question = (id='ATPL-MET-0001') => ({ id, bank:'ATPL', authority:'ALP', subjectId:'MET', chapterId:'MET-FOG', difficulty:2, status:'draft', content:{ ko:{question:'안개?',choices:['A','B','C','D'],explanation:'설명'}, en:{question:'Fog?',choices:['A','B','C','D'],explanation:'Explanation'} }, answer:{correctChoice:0}, tags:[], revision:{version:1,updatedAt:'2026-07-21'} });
const bank = { subjects:[{id:'MET'}], chapters:[{id:'MET-FOG',subjectId:'MET'}], questions:[question()] };

test('temporary ids skip existing and staged ids', () => {
  const rows=stageImport(bank,[question('ATPL-IMP-0001')]);
  assert.equal(generateTemporaryId(bank,rows), 'ATPL-IMP-0002');
});

test('editing a staged question reruns validation and duplicate classification', () => {
  const rows=stageImport(bank,[question('NEW-1')]);
  const updated=updateStagedQuestion(bank,rows,rows[0].key,{...rows[0].question,id:'ATPL-MET-0001'});
  assert.equal(updated[0].classification,'duplicate');
});

test('snapshot history is newest-first and capped', () => {
  let history=[];
  for(let i=0;i<12;i+=1) history=appendSnapshot(history,createBankSnapshot(bank,`2026-07-21T00:00:${String(i).padStart(2,'0')}Z`,`S${i}`),10);
  assert.equal(history.length,10);
  assert.equal(history[0].label,'S11');
});

test('import report contains classifications and merge results', () => {
  const rows=stageImport({ ...bank, questions:[] },[question('NEW-2')]);
  const report=createImportReport({rows,mergeResult:{added:1,skipped:0,addedIds:['NEW-2']}});
  assert.equal(report.summary.new,1);
  assert.deepEqual(report.merge.addedIds,['NEW-2']);
});
