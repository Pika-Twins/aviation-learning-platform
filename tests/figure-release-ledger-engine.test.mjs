import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprintValue} from '../js/figure-accessibility-package-engine.js';
import {approveFigureReleaseDeployment,buildFigureReleaseLedgerReceipt,createFigureReleaseLedger,currentFigureReleaseEnvironmentState,recordFigureReleaseDeployment,recordFigureReleaseRollback,registerFigureReleaseBundle,requestFigureReleaseRollback,summarizeFigureReleaseLedger,validateFigureReleaseBundleManifest,validateFigureReleaseLedger} from '../js/figure-release-ledger-engine.js';

function manifest(id='bundle-a',version='v1.0.0'){
  const value={schemaVersion:'1.0',type:'alp-figure-release-bundle',bundleId:id,releaseVersion:version,generatedAt:'2026-08-05T01:00:00.000Z',releaser:'release-operator',note:'verified',registry:{datasetId:'alp-media-assets',fingerprint:'fnv1a32:12345678',assetCount:1},summary:{assetCount:1,totalBytes:1200,warningCount:0},assets:[{id:`${id}-asset`,type:'figure',path:`assets/figures/${id}.png`,binary:{checksum:`sha256:${'a'.repeat(64)}`,mimeType:'image/png',bytes:1200,width:100,height:80}}]};
  value.bundleFingerprint=fingerprintValue(value);return value;
}
function register(ledger,bundle,at='2026-08-05T01:01:00.000Z'){return registerFigureReleaseBundle(ledger,bundle,{actor:'release-operator',at}).ledger;}
function approve(ledger,bundle,environment,at){return approveFigureReleaseDeployment(ledger,bundle,{environment,actor:'approver',at}).ledger;}

 test('validates semantic Bundle fingerprint and rejects mutation',()=>{
  const bundle=manifest();assert.equal(validateFigureReleaseBundleManifest(bundle).valid,true);
  bundle.assets[0].binary.bytes=1300;
  const validation=validateFigureReleaseBundleManifest(bundle);assert.equal(validation.valid,false);assert.ok(validation.errors.some(error=>error.includes('fingerprint')));
});

test('requires registration and single-use approval before successful deployment',()=>{
  const bundle=manifest(),empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'});
  assert.throws(()=>approveFigureReleaseDeployment(empty,bundle,{environment:'staging',actor:'approver'}),/먼저 등록/);
  let ledger=register(empty,bundle);ledger=approve(ledger,bundle,'staging','2026-08-05T01:02:00.000Z');
  const approval=ledger.events.at(-1);
  ledger=recordFigureReleaseDeployment(ledger,bundle,{environment:'staging',actor:'deployer',status:'succeeded',approvalEventId:approval.id,target:'staging-cdn',commitSha:'abc123',at:'2026-08-05T01:03:00.000Z'}).ledger;
  assert.equal(currentFigureReleaseEnvironmentState(ledger,'staging').activeDeployment.bundleId,bundle.bundleId);
  assert.throws(()=>recordFigureReleaseDeployment(ledger,bundle,{environment:'staging',actor:'deployer',status:'succeeded',approvalEventId:approval.id}),/(이미 성공 배포|이미 활성화)/);
  assert.equal(summarizeFigureReleaseLedger(ledger).successfulDeployments,1);
});

test('failed deployment does not consume approval and can be retried successfully',()=>{
  const bundle=manifest(),empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'});let ledger=register(empty,bundle);ledger=approve(ledger,bundle,'development','2026-08-05T01:02:00.000Z');const approval=ledger.events.at(-1);
  ledger=recordFigureReleaseDeployment(ledger,bundle,{environment:'development',actor:'deployer',status:'failed',approvalEventId:approval.id,note:'upload timeout',at:'2026-08-05T01:03:00.000Z'}).ledger;
  assert.equal(currentFigureReleaseEnvironmentState(ledger,'development').activeDeployment,null);
  ledger=recordFigureReleaseDeployment(ledger,bundle,{environment:'development',actor:'deployer',status:'succeeded',approvalEventId:approval.id,at:'2026-08-05T01:04:00.000Z'}).ledger;
  const summary=summarizeFigureReleaseLedger(ledger);assert.equal(summary.failedDeployments,1);assert.equal(summary.successfulDeployments,1);
});

test('successful rollback restores the previous environment deployment',()=>{
  const first=manifest('bundle-a','v1.0.0'),second=manifest('bundle-b','v1.1.0'),empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'});let ledger=register(empty,first,'2026-08-05T01:01:00.000Z');ledger=approve(ledger,first,'production','2026-08-05T01:02:00.000Z');let approval=ledger.events.at(-1);ledger=recordFigureReleaseDeployment(ledger,first,{environment:'production',actor:'deployer',status:'succeeded',approvalEventId:approval.id,at:'2026-08-05T01:03:00.000Z'}).ledger;
  const firstDeployment=currentFigureReleaseEnvironmentState(ledger,'production').activeDeployment;
  ledger=register(ledger,second,'2026-08-05T01:04:00.000Z');ledger=approve(ledger,second,'production','2026-08-05T01:05:00.000Z');approval=ledger.events.at(-1);ledger=recordFigureReleaseDeployment(ledger,second,{environment:'production',actor:'deployer',status:'succeeded',approvalEventId:approval.id,at:'2026-08-05T01:06:00.000Z'}).ledger;
  const secondDeployment=currentFigureReleaseEnvironmentState(ledger,'production').activeDeployment;
  ledger=requestFigureReleaseRollback(ledger,secondDeployment.id,{actor:'incident-commander',note:'visual regression',at:'2026-08-05T01:07:00.000Z'}).ledger;const request=ledger.events.at(-1);
  ledger=recordFigureReleaseRollback(ledger,request.id,{actor:'deployer',status:'succeeded',externalReceipt:'rollback-42',at:'2026-08-05T01:08:00.000Z'}).ledger;
  assert.equal(currentFigureReleaseEnvironmentState(ledger,'production').activeDeployment.id,firstDeployment.id);
  assert.equal(summarizeFigureReleaseLedger(ledger).successfulRollbacks,1);
});

test('detects chain tampering and blocks further writes',()=>{
  const bundle=manifest(),empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'});let ledger=register(empty,bundle);ledger.events[0].assetCount=99;
  const validation=validateFigureReleaseLedger(ledger);assert.equal(validation.valid,false);assert.ok(validation.errors.some(error=>error.includes('event fingerprint')||error.includes('이벤트 fingerprint')));
  assert.throws(()=>approveFigureReleaseDeployment(ledger,bundle,{environment:'staging',actor:'approver'}),/fingerprint/);
});

test('refuses the same Bundle ID with a different fingerprint and produces receipts',()=>{
  const first=manifest('bundle-a'),mutated=manifest('bundle-a');mutated.note='different semantic bundle';mutated.bundleFingerprint=fingerprintValue({...mutated,bundleFingerprint:undefined});
  const empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'}),registered=registerFigureReleaseBundle(empty,first,{actor:'operator',at:'2026-08-05T01:01:00.000Z'});assert.throws(()=>registerFigureReleaseBundle(registered.ledger,mutated,{actor:'operator'}),/다른 fingerprint/);
  const receipt=buildFigureReleaseLedgerReceipt(registered.ledger,registered.event.id);assert.equal(receipt.event.bundleId,'bundle-a');assert.equal(receipt.eventFingerprint,registered.event.eventFingerprint);assert.ok(receipt.ledgerFingerprint.startsWith('fnv1a32:'));
});
