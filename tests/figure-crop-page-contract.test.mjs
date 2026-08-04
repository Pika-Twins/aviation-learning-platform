import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Figure Crop page exposes required source, canvas, preview, and export controls',()=>{
  const html=fs.readFileSync(new URL('../figure-crop.html',import.meta.url),'utf8');
  for(const token of ['id="pageImageInput"','id="sourceCanvas"','id="previewCanvas"','id="cropForm"','id="downloadCrop"','id="downloadEvidence"','id="saveAsset"','js/figure-crop.js','css/figure-crop.css'])assert.ok(html.includes(token),token);
});

test('Figure Crop workflow is registered for release and offline use',()=>{
  const release=JSON.parse(fs.readFileSync(new URL('../release-manifest.json',import.meta.url),'utf8'));
  assert.ok(release.entryPoints.includes('figure-crop.html'));
  const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const path of ['./figure-crop.html','./css/figure-crop.css','./js/figure-crop-engine.js','./js/figure-crop.js'])assert.ok(sw.includes(path),path);
});

test('Figure Editor preserves crop source and review evidence on subsequent saves',()=>{
  const source=fs.readFileSync(new URL('../js/figure-editor.js',import.meta.url),'utf8');
  assert.ok(source.includes('...clone(selectedSourceEvidence)'));
  assert.ok(source.includes('selectedReviewEvidence.reasons'));
  assert.ok(source.includes('asset?.source?.crop?.width'));
});
