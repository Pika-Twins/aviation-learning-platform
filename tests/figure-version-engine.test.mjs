import test from 'node:test';
import assert from 'node:assert/strict';
import {appendFigureRevision,createFigureRevision,listFigureRevisions,restoreFigureRevision,summarizeFigureHistory} from '../js/figure-version-engine.js';

const asset={id:'figure-001',status:'draft',title:{ko:'공역도'}};

test('creates sequential immutable revisions',()=>{
  const first=createFigureRevision(asset,{now:0});
  const second=createFigureRevision({...asset,status:'ready'},{previous:first,now:1000});
  assert.equal(first.version,1);
  assert.equal(second.version,2);
  assert.equal(second.snapshot.status,'ready');
});

test('appends and lists revisions newest first',()=>{
  let history=appendFigureRevision([],asset,{now:0});
  history=appendFigureRevision(history,{...asset,status:'ready'},{now:1000});
  const rows=listFigureRevisions(history,asset.id);
  assert.deepEqual(rows.map(row=>row.version),[2,1]);
});

test('restores revision snapshots without mutating history',()=>{
  const history=appendFigureRevision([],asset,{now:0});
  const restored=restoreFigureRevision(history,history[0].id);
  restored.status='ready';
  assert.equal(history[0].snapshot.status,'draft');
});

test('summarizes figure history',()=>{
  let history=appendFigureRevision([],asset,{now:0});
  history=appendFigureRevision(history,{...asset,status:'ready'},{now:1000});
  const summary=summarizeFigureHistory(history,asset.id);
  assert.equal(summary.count,2);
  assert.equal(summary.latestVersion,2);
});
