import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('Figure release ledger page exposes approval deployment rollback and audit controls',async()=>{
  const html=await read('figure-release-ledger.html');
  for(const token of ['ledgerManifestFile','registerLedgerBundle','approveLedgerDeployment','revokeLedgerApproval','recordLedgerDeploySuccess','recordLedgerDeployFailure','requestLedgerRollback','recordLedgerRollbackSuccess','recordLedgerRollbackFailure','downloadFigureLedger','downloadLedgerReceipt','importFigureLedger','ledgerEventRows'])assert.match(html,new RegExp(token));
  assert.match(html,/js\/figure-release-ledger\.js/);assert.match(html,/css\/figure-release-ledger\.css/);
});

test('controller uses append-only local ledger and does not invoke network deployment APIs',async()=>{
  const controller=await read('js/figure-release-ledger.js');
  assert.match(controller,/alp-figure-release-ledger-v1/);assert.match(controller,/validateFigureReleaseLedger/);assert.match(controller,/recordFigureReleaseDeployment/);assert.match(controller,/recordFigureReleaseRollback/);assert.match(controller,/localStorage\.setItem/);assert.doesNotMatch(controller,/fetch\s*\(/);assert.doesNotMatch(controller,/XMLHttpRequest|WebSocket/);
});

test('Release Bundle and Publish workspaces link to the deployment ledger',async()=>{
  assert.match(await read('figure-release-bundle.html'),/figure-release-ledger\.html/);assert.match(await read('publish.html'),/figure-release-ledger\.html/);
});

test('PWA release and syntax contracts include the Figure release ledger workspace',async()=>{
  const [serviceWorker,manifest,packageJson]=await Promise.all([read('sw.js'),read('release-manifest.json'),read('package.json')]);
  for(const token of ['figure-release-ledger.html','css/figure-release-ledger.css','js/figure-release-ledger-engine.js','js/figure-release-ledger.js'])assert.match(serviceWorker,new RegExp(token.replaceAll('.','\\.')));
  assert.match(manifest,/figure-release-ledger\.html/);assert.match(packageJson,/figure-release-ledger-engine\.js/);assert.match(packageJson,/figure-release-ledger\.js/);
  execFileSync(process.execPath,['--check',fileURLToPath(new URL('js/figure-release-ledger-engine.js',root))]);execFileSync(process.execPath,['--check',fileURLToPath(new URL('js/figure-release-ledger.js',root))]);
});

test('operations documentation defines chain failure and non-deployment boundaries',async()=>{
  const doc=await read('docs/FIGURE_RELEASE_LEDGER.md');assert.match(doc,/append-only/i);assert.match(doc,/실제 배포를 수행하지/);assert.match(doc,/fingerprint/);assert.match(doc,/Rollback/);
});
