import test from 'node:test';
import assert from 'node:assert/strict';
import { filterMediaAssets, mediaSearchText, mediaStatusLabel } from '../js/media-library-engine.js';

const assets = [
  { id:'figure-126', type:'figure', status:'pending-extraction', title:{en:'Class C Airspace',ko:'Class C 공역'}, source:{figure:126}, usage:{questionIds:['Q19'],conceptIds:['CLASS-C']} },
  { id:'table-1', type:'table', status:'ready', title:{en:'Weather Minimums',ko:'기상 최저치'}, usage:{questionIds:['Q30'],conceptIds:['VFR']} }
];

test('search text contains titles, ids, questions and concepts', () => {
  const text = mediaSearchText(assets[0]);
  assert.match(text, /class c airspace/);
  assert.match(text, /q19/);
  assert.match(text, /class-c/);
});

test('filters media by query, type and status', () => {
  assert.equal(filterMediaAssets(assets, { query:'126' }).length, 1);
  assert.equal(filterMediaAssets(assets, { type:'table' })[0].id, 'table-1');
  assert.equal(filterMediaAssets(assets, { status:'ready' })[0].id, 'table-1');
  assert.equal(filterMediaAssets(assets, { query:'공역', type:'figure' })[0].id, 'figure-126');
});

test('returns localized status labels', () => {
  assert.equal(mediaStatusLabel('ready', 'ko'), '사용 가능');
  assert.equal(mediaStatusLabel('pending-extraction', 'en'), 'Pending extraction');
});
