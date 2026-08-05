import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));

test('Local Edition 1k 5k and 10k benchmark stays within frozen budgets',()=>{
  execFileSync(process.execPath,['scripts/benchmark-local-edition-scale.mjs','--check'],{cwd:root,stdio:'pipe'});
  const report=JSON.parse(readFileSync(new URL('../reports/local-edition-scale.json',import.meta.url),'utf8'));
  assert.equal(report.type,'alp-local-edition-scale-report');
  assert.equal(report.valid,true);
  assert.deepEqual(report.results.map(row=>row.count),[1000,5000,10000]);
  assert.ok(report.results.every(row=>row.valid&&row.timings.total<=report.limits.totalMs));
});
