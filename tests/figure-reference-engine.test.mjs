import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFigureLinkState,extractFigureReferences,figureCropUrl,pdfPageRenderUrl} from '../js/figure-reference-engine.js';

const assets=[
  {id:'figure-127-airspace-classification',status:'pending-extraction',source:{figure:127},title:{en:'Airspace Classification'},usage:{questionIds:['Q-001']}},
  {id:'figure-126-class-c-airspace',status:'ready',source:{figure:126},title:{ko:'Class C 공역 구조'},usage:{questionIds:[]}},
  {id:'chart-figure-128a-demo',status:'draft',source:{},title:{en:'Figure 128A Demo'},usage:{questionIds:[]}}
];

test('extracts and deduplicates English and Korean Figure references',()=>{
  const refs=extractFigureReferences(['(Refer to Figure 127.) Select the answer.','그림 127을 참조하시오.','127번 도표와 Fig. 126을 비교한다.']);
  assert.deepEqual(refs.map(item=>item.key),['126','127']);
});

test('supports Figure suffix references',()=>{
  const refs=extractFigureReferences('Refer to Figure 128A and figure 128a.');
  assert.deepEqual(refs.map(item=>item.key),['128A']);
});

test('marks referenced assets as linked when selected',()=>{
  const state=buildFigureLinkState({question:{id:'Q-001',content:{en:{question:'Refer to Figure 127.'},ko:{}}},assets,selectedMedia:['figure-127-airspace-classification']});
  assert.equal(state.ready,true);
  assert.equal(state.linked.length,1);
  assert.equal(state.rows[0].recommended.id,'figure-127-airspace-classification');
});

test('recommends an existing asset when a reference is unlinked',()=>{
  const state=buildFigureLinkState({question:{id:'Q-001',content:{en:{question:'Refer to Figure 127.'},ko:{}}},assets,selectedMedia:[]});
  assert.equal(state.ready,false);
  assert.deepEqual(state.recommendedAssetIds,['figure-127-airspace-classification']);
  assert.deepEqual(state.blockers,['Figure 127 연결 필요']);
});

test('reports missing assets as blockers',()=>{
  const state=buildFigureLinkState({question:{id:'Q-404',content:{en:{question:'Refer to Figure 999.'},ko:{}}},assets});
  assert.equal(state.missing.length,1);
  assert.deepEqual(state.blockers,['Figure 999 자산 없음']);
});

test('matches Figure references found in asset IDs and titles',()=>{
  const state=buildFigureLinkState({question:{id:'Q-128',content:{en:{question:'See Figure 128A.'},ko:{}}},assets});
  assert.equal(state.rows[0].recommended.id,'chart-figure-128a-demo');
});

test('builds a Figure Crop deep link',()=>{
  const url=figureCropUrl({number:127,suffix:''},'FAA-ATP-SU6-001');
  assert.ok(url.includes('figure=127'));
  assert.ok(url.includes('question=FAA-ATP-SU6-001'));
  assert.ok(url.includes('return='));
});

test('builds a PDF Page Renderer deep link with source page context',()=>{
  const url=pdfPageRenderUrl({number:128,suffix:'A'},'FAA-ATP-SU6-009',443);
  assert.ok(url.startsWith('pdf-page-render.html?'));
  assert.ok(url.includes('figure=128A'));
  assert.ok(url.includes('question=FAA-ATP-SU6-009'));
  assert.ok(url.includes('page=443'));
  assert.ok(url.includes('return='));
});
