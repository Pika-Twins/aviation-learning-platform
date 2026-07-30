import test from 'node:test';
import assert from 'node:assert/strict';
import { createZoomController, createTransformController } from '../js/media-viewer.js';
import { resolveQuestionMedia } from '../js/extended-content-renderer.js';

test('zoom controller clamps, increments, and resets', () => {
  const zoom = createZoomController({ min: .5, max: 2, step: .25 });
  assert.equal(zoom.value, 1);
  assert.equal(zoom.zoomIn(), 1.25);
  assert.equal(zoom.set(99), 2);
  assert.equal(zoom.zoomOut(), 1.75);
  assert.equal(zoom.set(-10), .5);
  assert.equal(zoom.reset(), 1);
});

test('transform controller tracks zoom, pan, rotation and reset', () => {
  const transform = createTransformController({ minScale: .5, maxScale: 3, step: .5 });
  transform.zoomIn();
  transform.panBy(25, -10);
  transform.rotate(90);
  assert.deepEqual(transform.state, { scale: 1.5, rotation: 90, x: 25, y: -10 });
  transform.rotate(360);
  assert.equal(transform.state.rotation, 90);
  assert.deepEqual(transform.reset(), { scale: 1, rotation: 0, x: 0, y: 0 });
});

test('question media resolver preserves question order and skips missing assets', () => {
  const question = { media: [{ assetId: 'chart-b' }, { assetId: 'missing' }, { assetId: 'chart-a' }] };
  const assets = [{ id: 'chart-a' }, { id: 'chart-b' }];
  assert.deepEqual(resolveQuestionMedia(question, assets).map(asset => asset.id), ['chart-b', 'chart-a']);
  assert.deepEqual(resolveQuestionMedia({ media: [] }, assets), []);
});
