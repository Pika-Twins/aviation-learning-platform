import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for(const file of ['js/pdf-layout-assist-engine.js','js/pdf-layout-assist.js','js/pdf-page-render-engine.js','js/pdf-page-render.js','js/figure-crop-engine.js','js/figure-crop.js','js/figure-crop-render-handoff.js']){
  test(`node syntax check ${file}`,()=>{
    const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr||result.stdout);
  });
}
