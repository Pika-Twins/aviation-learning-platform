import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFigureCropPrefill} from '../js/figure-crop-deeplink.js';

test('parses Figure Crop deep-link values',()=>{
  const value=buildFigureCropPrefill('?figure=127&question=FAA-ATP-SU6-001&return=content-studio.html%3Fquestion%3DFAA-ATP-SU6-001');
  assert.equal(value.figure,'127');
  assert.equal(value.figureNumber,127);
  assert.equal(value.question,'FAA-ATP-SU6-001');
  assert.equal(value.returnUrl,'content-studio.html?question=FAA-ATP-SU6-001');
});

test('supports suffixed Figure identifiers while keeping a numeric source field',()=>{
  const value=buildFigureCropPrefill('?figure=128A');
  assert.equal(value.figure,'128A');
  assert.equal(value.figureNumber,128);
});
