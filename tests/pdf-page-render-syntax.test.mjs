import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const files=['js/pdf-page-render-engine.js','js/pdf-page-render-handoff.js','js/pdfjs-loader.js','js/pdf-page-render.js','js/figure-crop-render-handoff.js','scripts/sync-pdfjs-assets.mjs'];

test('PDF page render modules pass Node syntax checks',()=>{
  for(const file of files){const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,`${file}\n${result.stderr}`);}
});
