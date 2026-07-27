import test from 'node:test';
import assert from 'node:assert/strict';
import {splitSu6Intermediate,normalizeSu6Question,questionNumber,SU6_BATCHES} from '../js/su6-intermediate-import.js';

const question=number=>({id:`FAA-ATP-SU6-${String(number).padStart(3,'0')}`,content:{en:{question:`Q${number}`,choices:['A','B','C'],explanation:'E'},ko:{question:'',choices:[],explanation:''}},answer:{correctChoice:0},source:{originalNumber:String(number),translation:'pending'},media:[],revision:{version:1,updatedAt:'2026-07-21'}});

test('extracts and normalizes SU6 question numbers',()=>{
  assert.equal(questionNumber(question(7)),7);
  const normalized=normalizeSu6Question(question(7));
  assert.equal(normalized.id,'FAA-ATP-SU6-007');
  assert.equal(normalized.review.status,'translation-pending');
  assert.ok(normalized.review.reasons.includes('Korean translation pending'));
});

test('splits 104 questions into deterministic Golden batches',()=>{
  const source={source:{publisher:'Gleim Publications',edition:'ATP 2020'},questions:Array.from({length:104},(_,index)=>question(index+1))};
  const result=splitSu6Intermediate(source,{updatedAt:'2026-07-27'});
  assert.equal(result.summary.questions,104);
  assert.equal(result.batches.length,SU6_BATCHES.length);
  assert.deepEqual(result.batches.map(item=>item.document.questions.length),[24,24,24,16,16]);
  assert.equal(result.batches[0].document.questions[0].id,'FAA-ATP-SU6-001');
  assert.equal(result.batches.at(-1).document.questions.at(-1).id,'FAA-ATP-SU6-104');
});

test('strict import rejects missing questions',()=>{
  assert.throws(()=>splitSu6Intermediate({questions:[question(1)]}),/Missing SU6 questions/);
});
