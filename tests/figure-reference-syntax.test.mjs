import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for(const file of ['js/figure-reference-engine.js','js/content-studio-media-registry.js','js/content-studio-figure-assist.js','js/figure-crop-deeplink.js']){
  test(`syntax check ${file}`,()=>{
    const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr||result.stdout);
  });
}
