import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for(const file of ['js/pdf-ocr-engine.js','js/tesseract-loader.js','js/pdf-ocr.js','js/pdf-ocr-parser-bridge.js','scripts/sync-tesseract-assets.mjs']){
  test(`syntax check ${file}`,()=>{
    const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr||result.stdout);
  });
}
