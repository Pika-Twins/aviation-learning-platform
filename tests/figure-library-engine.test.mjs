import test from 'node:test';
import assert from 'node:assert/strict';
import {assessFigureAsset,buildFigureTags,filterFigureAssets,findFigureDuplicates,summarizeFigureAssets} from '../js/figure-library-engine.js';

const ready={id:'fig-ready',type:'figure',title:{ko:'공역도'},status:'ready',source:{publisher:'FAA',edition:'2026',figure:1},usage:{questionIds:['Q1','Q2'],conceptIds:['AIRSPACE']},delivery:{path:'assets/a.png',alt:{ko:'공역도'}},review:{required:false}};
const pending={id:'fig-pending',type:'figure',title:{en:'Class C'},status:'pending-extraction',source:{publisher:'FAA',edition:'2026',figure:2},usage:{questionIds:['Q3'],conceptIds:['CLASS-C']},delivery:{path:'assets/b.png',alt:{en:'Class C diagram'}},review:{required:true,reasons:['pending']}};

test('assesses readiness and blockers',()=>{
  const complete=assessFigureAsset(ready),incomplete=assessFigureAsset(pending);
  assert.equal(complete.readiness,100);
  assert.deepEqual(complete.blockers,[]);
  assert.ok(incomplete.readiness<100);
  assert.deepEqual(incomplete.blockers,['extraction','review']);
});

test('builds operational tags',()=>{
  assert.ok(buildFigureTags(pending).includes('CLASS-C'));
  assert.ok(buildFigureTags(pending).includes('extraction'));
});

test('filters by search status and tag',()=>{
  const assets=[ready,pending];
  assert.deepEqual(filterFigureAssets(assets,{query:'q2'}).map(item=>item.id),['fig-ready']);
  assert.deepEqual(filterFigureAssets(assets,{status:'pending-extraction'}).map(item=>item.id),['fig-pending']);
  assert.deepEqual(filterFigureAssets(assets,{tag:'AIRSPACE'}).map(item=>item.id),['fig-ready']);
});

test('detects duplicate delivery and source references',()=>{
  const duplicate={...ready,id:'fig-copy',title:{ko:'다른 제목'}};
  const groups=findFigureDuplicates([ready,duplicate]);
  assert.ok(groups.some(group=>group.key==='path:assets/a.png'));
  assert.ok(groups.some(group=>group.key==='source:faa|2026|1'));
});

test('summarizes library readiness',()=>{
  const summary=summarizeFigureAssets([ready,pending]);
  assert.equal(summary.total,2);
  assert.equal(summary.ready,1);
  assert.equal(summary.pendingExtraction,1);
  assert.equal(summary.reviewRequired,1);
  assert.equal(summary.averageReadiness,83);
});
