import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSu6ProductionProgress} from '../js/su6-production-progress.js';

const question=(number,{translated=false,media='pending-extraction',review='translation-pending'}={})=>({
  id:`FAA-ATP-SU6-${String(number).padStart(3,'0')}`,
  chapterId:number<=35?'LAW-AIRSPACE':'LAW-AIRPORT-MARKINGS',
  content:{en:{question:'Q',choices:['A','B','C'],explanation:'E'},ko:translated?{question:'문제',choices:['가','나','다'],explanation:'해설'}:{question:'',choices:[],explanation:''}},
  media:media?[{status:media}]:[],review:{status:review}
});

test('summarizes SU6 production metrics and sections',()=>{
  const progress=buildSu6ProductionProgress([{file:'batch.json',document:{questions:[question(1,{translated:true,media:'approved',review:'approved'}),question(36)]}}]);
  assert.equal(progress.loaded,2);
  assert.equal(progress.translation,1);
  assert.equal(progress.media,1);
  assert.equal(progress.review,1);
  assert.equal(progress.sections[0].loaded,1);
  assert.equal(progress.sections[1].loaded,1);
});

test('treats questions without media as media ready',()=>{
  const progress=buildSu6ProductionProgress([{document:{questions:[question(104,{translated:true,media:null})]}}]);
  assert.equal(progress.media,1);
  assert.equal(progress.sections.at(-1).media,1);
});
