import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStudioQuestion,validateStudioQuestion,applyStudioPatch,replaceQuestionInDataset} from '../js/content-studio-engine.js';

test('normalizes bilingual choices and removes duplicate terminology',()=>{
  const q=normalizeStudioQuestion({id:'Q1',content:{en:{choices:['A']},ko:{choices:['가']}},terminology:['VFR','VFR','']});
  assert.equal(q.content.en.choices.length,3);
  assert.deepEqual(q.terminology,['VFR']);
});

test('validates a complete studio question',()=>{
  const q={id:'Q1',learningObjective:'LO',content:{en:{question:'Q',choices:['A','B','C'],explanation:'E'},ko:{question:'문제',choices:['가','나','다'],explanation:'해설'}},answer:{correctChoice:1},source:{reference:'FAA AIM',pdfPage:1,translation:'reviewed'},pedagogy:{conceptId:'C1'},terminology:['VFR']};
  const result=validateStudioQuestion(q);
  assert.equal(result.valid,true);
  assert.equal(result.completionRate,100);
});

test('applies nested patch without mutating input',()=>{
  const original={id:'Q1',content:{en:{question:'Old',choices:['A','B','C']},ko:{choices:['가','나','다']}}};
  const next=applyStudioPatch(original,{'content.en.question':'New'});
  assert.equal(original.content.en.question,'Old');
  assert.equal(next.content.en.question,'New');
  assert.equal(next.revision.version,2);
});

test('replaces a question in a cloned dataset',()=>{
  const document={dataset:{id:'D1'},questions:[{id:'Q1'},{id:'Q2'}]};
  const next=replaceQuestionInDataset(document,{id:'Q2',learningObjective:'Updated'});
  assert.equal(next.questions[1].learningObjective,'Updated');
  assert.notEqual(next,document);
});
