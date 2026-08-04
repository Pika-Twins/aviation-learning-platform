import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

for(const file of ['js/pdf-structure-assist-engine.js','js/pdf-structure-assist.js']){
  test(`${file} has valid JavaScript syntax`,()=>{
    const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr||result.stdout);
  });
}
