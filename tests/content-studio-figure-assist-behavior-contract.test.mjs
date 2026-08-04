import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Figure assistant provides connect, unlink, crop, and review-blocking actions',()=>{
  const source=fs.readFileSync(new URL('../js/content-studio-figure-assist.js',import.meta.url),'utf8');
  for(const token of ['data-connect-asset','data-unlink-asset','figureCropUrl','stopImmediatePropagation','Figure 연결 미완료'])assert.ok(source.includes(token),token);
});

test('Content Studio media loader supports browser-local Figure assets',()=>{
  const source=fs.readFileSync(new URL('../js/content-studio-media-registry.js',import.meta.url),'utf8');
  for(const token of ['MEDIA_EDITOR_STORAGE_KEY','mergeMediaRegistries','window.fetch','data/media-assets.json'])assert.ok(source.includes(token),token);
});
