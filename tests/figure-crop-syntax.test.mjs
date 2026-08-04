import test from 'node:test';
import {execFileSync} from 'node:child_process';
import process from 'node:process';

test('Figure Crop browser modules pass Node syntax checks',()=>{
  for(const file of ['js/figure-crop-engine.js','js/figure-crop.js'])execFileSync(process.execPath,['--check',file],{stdio:'pipe'});
});
