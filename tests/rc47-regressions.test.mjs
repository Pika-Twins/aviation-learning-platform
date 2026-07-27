import test from 'node:test';
import assert from 'node:assert/strict';
import {sortQuestions} from '../js/bank-cms-engine.js';
import {inspectRelationships} from '../js/integrity-engine.js';
import {getContentSource,setContentSource,loadQuestionContent,CONTENT_MODES} from '../js/content-loader.js';
import {buildEvidenceGate} from '../js/content-studio-evidence-gate.js';

function memoryStorage(){
  const data=new Map();
  return {getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value))};
}

test('bank sorting compares both rows',()=>{
  const rows=sortQuestions([{id:'MET-002'},{id:'MET-001'}],'id-asc');
  assert.deepEqual(rows.map(row=>row.id),['MET-001','MET-002']);
});

test('content loader compatibility aliases preserve content mode',()=>{
  const storage=memoryStorage();
  assert.equal(setContentSource(CONTENT_MODES.GOLDEN_AIRSPACE,storage),CONTENT_MODES.GOLDEN_AIRSPACE);
  assert.equal(getContentSource(storage),CONTENT_MODES.GOLDEN_AIRSPACE);
  assert.equal(typeof loadQuestionContent,'function');
});

test('relationship inspector exposes QA errors and warnings',()=>{
  const result=inspectRelationships({questions:[{id:'Q1'}],media:[],concepts:[]});
  assert.equal(result.valid,true);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.warnings.length,1);
});

test('evidence helpers import safely without a browser document',()=>{
  const gate=buildEvidenceGate({id:'Q1',source:{}},{assets:[]});
  assert.equal(gate.allowed,false);
  assert.ok(gate.blockers.length>0);
});
