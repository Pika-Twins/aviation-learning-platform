import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('Promotion Gate page exposes environment CI approval and deployment controls',async()=>{
  const html=await read('figure-release-promotion-gate.html');
  for(const token of ['promotionManifestFile','promotionEnvironment','promotionActor','promotionCiConclusion','promotionCommitSha','promotionWorkflowRun','promotionCiVerifiedBy','promotionCiVerifiedAt','evaluatePromotionGate','approvePromotionGate','recordPromotionSuccess','recordPromotionFailure','downloadPromotionReceipt','promotionEvidence'])assert.match(html,new RegExp(token));
  assert.match(html,/Development/);assert.match(html,/Staging/);assert.match(html,/Production/);assert.match(html,/js\/figure-release-promotion-gate\.js/);assert.match(html,/css\/figure-release-promotion-gate\.css/);
});

test('Promotion controller uses the shared append-only Ledger without deployment network APIs',async()=>{
  const controller=await read('js/figure-release-promotion-gate.js');
  assert.match(controller,/alp-figure-release-ledger-v1/);assert.match(controller,/evaluateFigureReleasePromotionGate/);assert.match(controller,/approveFigureReleasePromotion/);assert.match(controller,/recordFigureReleasePromotionDeployment/);assert.match(controller,/localStorage\.setItem/);assert.doesNotMatch(controller,/fetch\s*\(/);assert.doesNotMatch(controller,/XMLHttpRequest|WebSocket/);
});

test('Promotion engine enforces ordered environments production independence and CI evidence',async()=>{
  const engine=await read('js/figure-release-promotion-policy-engine.js');
  for(const token of ['development','staging','production','prerequisite-deployment-missing','prerequisite-fingerprint-mismatch','ci-conclusion-not-success','production-approver-not-independent','approval-ci-evidence-mismatch','approval-prerequisite-changed'])assert.match(engine,new RegExp(token));
  assert.match(engine,/policyVersion/);assert.match(engine,/promotionGate/);assert.match(engine,/gateFingerprint/);
});

test('Release and Ledger workspaces link to Promotion Gate',async()=>{
  assert.match(await read('figure-release-bundle.html'),/figure-release-promotion-gate\.html/);assert.match(await read('figure-release-ledger.html'),/figure-release-promotion-gate\.html/);assert.match(await read('publish.html'),/figure-release-promotion-gate\.html/);
});

test('PWA release and syntax contracts include Promotion Gate files',async()=>{
  const [serviceWorker,manifest,packageJson]=await Promise.all([read('sw.js'),read('release-manifest.json'),read('package.json')]);
  for(const token of ['figure-release-promotion-gate.html','css/figure-release-promotion-gate.css','js/figure-release-promotion-policy-engine.js','js/figure-release-promotion-gate.js'])assert.match(serviceWorker,new RegExp(token.replaceAll('.','\\.')));
  assert.match(manifest,/figure-release-promotion-gate\.html/);assert.match(packageJson,/figure-release-promotion-policy-engine\.js/);assert.match(packageJson,/figure-release-promotion-gate\.js/);
  execFileSync(process.execPath,['--check',fileURLToPath(new URL('js/figure-release-promotion-policy-engine.js',root))]);execFileSync(process.execPath,['--check',fileURLToPath(new URL('js/figure-release-promotion-gate.js',root))]);
});

test('operations documentation defines ordered promotion and production gate boundaries',async()=>{
  const doc=await read('docs/FIGURE_RELEASE_PROMOTION_GATE.md');assert.match(doc,/Development.*Staging.*Production/s);assert.match(doc,/독립 승인자/);assert.match(doc,/CI/);assert.match(doc,/실제 배포를 수행하지/);assert.match(doc,/fingerprint/);
});
