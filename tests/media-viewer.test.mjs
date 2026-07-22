import test from 'node:test';
import assert from 'node:assert/strict';
import { createZoomController } from '../js/media-viewer.js';

test('zoom controller clamps, increments, and resets', () => {
  const zoom = createZoomController({ min: .5, max: 2, step: .25 });
  assert.equal(zoom.value, 1);
  assert.equal(zoom.zoomIn(), 1.25);
  assert.equal(zoom.set(99), 2);
  assert.equal(zoom.zoomOut(), 1.75);
  assert.equal(zoom.set(-10), .5);
  assert.equal(zoom.reset(), 1);
});
