import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeMediaRegistries} from '../js/content-studio-media-registry.js';

test('adds local Figure Editor assets to the base registry',()=>{
  const base={schemaVersion:'1.0.0',dataset:{id:'alp-media-assets',updatedAt:'2026-07-01'},assets:[{id:'figure-126',status:'pending-extraction'}]};
  const editor={dataset:{updatedAt:'2026-08-04'},assets:[{id:'figure-127',status:'draft'}]};
  const merged=mergeMediaRegistries(base,editor);
  assert.deepEqual(merged.assets.map(item=>item.id),['figure-126','figure-127']);
  assert.equal(merged.dataset.updatedAt,'2026-08-04');
});

test('local Figure Editor assets override matching base assets',()=>{
  const base={assets:[{id:'figure-127',status:'pending-extraction',title:{en:'Old'}}]};
  const editor={assets:[{id:'figure-127',status:'ready',title:{en:'Reviewed'}}]};
  const merged=mergeMediaRegistries(base,editor);
  assert.equal(merged.assets.length,1);
  assert.equal(merged.assets[0].status,'ready');
  assert.equal(merged.assets[0].title.en,'Reviewed');
});

test('registry merge does not mutate inputs',()=>{
  const base={assets:[{id:'figure-127',status:'pending-extraction'}]};
  const editor={assets:[{id:'figure-127',status:'ready'}]};
  mergeMediaRegistries(base,editor);
  assert.equal(base.assets[0].status,'pending-extraction');
  assert.equal(editor.assets[0].status,'ready');
});
