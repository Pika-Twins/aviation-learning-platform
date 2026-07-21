import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSearchIndex, searchIndex } from '../js/search-engine.js';

const bank={subjects:[{id:'LAW',name:{ko:'항공법',en:'Air Law'}}],chapters:[{id:'LAW-AIRSPACE',subjectId:'LAW',name:{ko:'공역',en:'Airspace'}}],questions:[{id:'FAA-001',subjectId:'LAW',chapterId:'LAW-AIRSPACE',content:{ko:{question:'Class A 공역은 어디에서 시작하는가?'},en:{question:'Where does Class A airspace begin?'}},tags:['airspace'],terminology:['FL'],source:{reference:'AIM 3-2-2'}}]};
const terminology=[{id:'FL',abbreviation:'FL',english:'Flight Level',korean:{recommended:'비행고도층'}}];
const concepts=[{id:'FAA-AIRSPACE',title:{ko:'공역',en:'Airspace'},summary:{ko:'미국 공역 체계'},terminology:['FL'],questionIds:['FAA-001']}];
const media=[{id:'figure-127',title:{ko:'공역 분류',en:'Airspace Classification'},source:{figure:127},delivery:{alt:{ko:'공역 등급 도표'}}}];

const index=buildSearchIndex({bank,terminology,concepts,media});

test('builds searchable rows for all supported content types',()=>{
  assert.equal(index.length,4);
  assert.deepEqual(new Set(index.map(item=>item.type)),new Set(['question','term','concept','media']));
});

test('ranks exact abbreviation above related question text',()=>{
  const results=searchIndex(index,'FL');
  assert.equal(results[0].type,'term');
  assert.equal(results[0].id,'FL');
  assert.ok(results.some(item=>item.id==='FAA-001'));
});

test('searches Korean titles and limits results',()=>{
  const results=searchIndex(index,'공역',{limit:2});
  assert.equal(results.length,2);
  assert.ok(results.every(item=>item.score>0));
});

test('filters by result type',()=>{
  const results=searchIndex(index,'airspace',{types:['concept']});
  assert.deepEqual(results.map(item=>item.type),['concept']);
});
