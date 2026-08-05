import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprintValue} from '../js/figure-accessibility-package-engine.js';
import {createFigureReleaseLedger,currentFigureReleaseEnvironmentState,registerFigureReleaseBundle} from '../js/figure-release-ledger-engine.js';
import {approveFigureReleasePromotion,buildFigureReleasePromotionReceipt,evaluateFigureReleasePromotionGate,recordFigureReleasePromotionDeployment,summarizeFigureReleasePromotionGate,validateFigureReleasePromotionDeployment} from '../js/figure-release-promotion-policy-engine.js';

function manifest(id='bundle-a',version='v1.0.0',releaser='bundle-builder'){
  const value={schemaVersion:'1.0',type:'alp-figure-release-bundle',bundleId:id,releaseVersion:version,generatedAt:'2026-08-05T01:00:00.000Z',releaser,note:'verified',registry:{datasetId:'alp-media-assets',fingerprint:'fnv1a32:12345678',assetCount:1},summary:{assetCount:1,totalBytes:1200,warningCount:0},assets:[{id:`${id}-asset`,type:'figure',path:`assets/figures/${id}.png`,binary:{checksum:`sha256:${'a'.repeat(64)}`,mimeType:'image/png',bytes:1200,width:100,height:80}}]};
  value.bundleFingerprint=fingerprintValue(value);return value;
}
function ci(actor='ci-reviewer'){return {ciConclusion:'success',commitSha:'b'.repeat(40),workflowRun:'ALP-CI-9001',ciVerifiedBy:actor,ciVerifiedAt:'2026-08-05T01:10:00.000Z'};}
function register(bundle){const empty=createFigureReleaseLedger({createdAt:'2026-08-05T01:00:00.000Z'});return registerFigureReleaseBundle(empty,bundle,{actor:'bundle-builder',at:'2026-08-05T01:01:00.000Z'}).ledger;}
function approveAndDeploy(ledger,bundle,environment,actor,atApproval,atDeploy,evidence={}){
  const approved=approveFigureReleasePromotion(ledger,bundle,{environment,actor,note:`approve ${environment}`,at:atApproval,...evidence});
  const deployed=recordFigureReleasePromotionDeployment(approved.ledger,bundle,{environment,actor:`${environment}-deployer`,status:'succeeded',target:`${environment}-cdn`,at:atDeploy,...evidence});
  return {ledger:deployed.ledger,approval:approved.event,deployment:deployed.event};
}

test('development is eligible after Bundle registration without CI evidence',()=>{
  const bundle=manifest(),ledger=register(bundle),gate=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'development',actor:'dev-approver',evaluatedAt:'2026-08-05T01:02:00.000Z'}),summary=summarizeFigureReleasePromotionGate(gate);
  assert.equal(gate.eligible,true);assert.equal(summary.registrationReady,true);assert.equal(summary.prerequisiteReady,true);assert.equal(gate.ci.required,false);
});

test('staging is blocked before a policy-approved development deployment',()=>{
  const bundle=manifest(),ledger=register(bundle),gate=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'staging',actor:'stage-approver',...ci()});
  assert.equal(gate.eligible,false);assert.ok(gate.blockers.includes('prerequisite-deployment-missing'));
});

test('staging requires successful CI evidence and the same Bundle fingerprint in development',()=>{
  const bundle=manifest();let ledger=register(bundle);({ledger}=approveAndDeploy(ledger,bundle,'development','dev-approver','2026-08-05T01:02:00.000Z','2026-08-05T01:03:00.000Z'));
  const failed=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'staging',actor:'stage-approver',ciConclusion:'failure',commitSha:'b'.repeat(40),workflowRun:'ALP-CI-9001',ciVerifiedBy:'ci-reviewer',ciVerifiedAt:'2026-08-05T01:10:00.000Z'});assert.equal(failed.eligible,false);assert.ok(failed.blockers.includes('ci-conclusion-not-success'));
  const passed=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'staging',actor:'stage-approver',...ci()});assert.equal(passed.eligible,true);assert.equal(passed.prerequisite.fingerprintMatch,true);assert.equal(passed.prerequisite.policyReady,true);
});

test('production requires staging success and an independent approver',()=>{
  const bundle=manifest();let ledger=register(bundle);({ledger}=approveAndDeploy(ledger,bundle,'development','dev-approver','2026-08-05T01:02:00.000Z','2026-08-05T01:03:00.000Z'));({ledger}=approveAndDeploy(ledger,bundle,'staging','stage-approver','2026-08-05T01:11:00.000Z','2026-08-05T01:12:00.000Z',ci()));
  const sameAsBuilder=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'production',actor:'bundle-builder',...ci('prod-ci-reviewer')});assert.equal(sameAsBuilder.eligible,false);assert.ok(sameAsBuilder.blockers.includes('production-approver-not-independent'));
  const sameAsStagingDeployer=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'production',actor:'staging-deployer',...ci('prod-ci-reviewer')});assert.equal(sameAsStagingDeployer.eligible,false);
  const passed=evaluateFigureReleasePromotionGate(ledger,bundle,{environment:'production',actor:'production-approver',...ci('prod-ci-reviewer')});assert.equal(passed.eligible,true);assert.equal(passed.independentApproval,true);
});

test('full development to staging to production path records gate evidence',()=>{
  const bundle=manifest();let ledger=register(bundle);({ledger}=approveAndDeploy(ledger,bundle,'development','dev-approver','2026-08-05T01:02:00.000Z','2026-08-05T01:03:00.000Z'));({ledger}=approveAndDeploy(ledger,bundle,'staging','stage-approver','2026-08-05T01:11:00.000Z','2026-08-05T01:12:00.000Z',ci()));
  const approved=approveFigureReleasePromotion(ledger,bundle,{environment:'production',actor:'production-approver',note:'independent approval',at:'2026-08-05T01:20:00.000Z',...ci('prod-ci-reviewer')});assert.equal(approved.event.promotionGate.eligible,true);assert.equal(approved.event.promotionGate.prerequisiteEnvironment,'staging');
  const deployment=recordFigureReleasePromotionDeployment(approved.ledger,bundle,{environment:'production',actor:'production-deployer',status:'succeeded',target:'production-cdn',at:'2026-08-05T01:21:00.000Z',...ci('prod-ci-reviewer')});assert.equal(currentFigureReleaseEnvironmentState(deployment.ledger,'production').activeDeployment.bundleFingerprint,bundle.bundleFingerprint);
  const receipt=buildFigureReleasePromotionReceipt(approved.event);assert.equal(receipt.environment,'production');assert.equal(receipt.promotionGate.gateFingerprint,approved.event.promotionGate.gateFingerprint);
});

test('deployment evidence must match approval-time CI evidence',()=>{
  const bundle=manifest();let ledger=register(bundle);({ledger}=approveAndDeploy(ledger,bundle,'development','dev-approver','2026-08-05T01:02:00.000Z','2026-08-05T01:03:00.000Z'));
  const approved=approveFigureReleasePromotion(ledger,bundle,{environment:'staging',actor:'stage-approver',at:'2026-08-05T01:11:00.000Z',...ci()});
  const changed={...ci(),workflowRun:'ALP-CI-CHANGED'},validation=validateFigureReleasePromotionDeployment(approved.ledger,bundle,{environment:'staging',...changed});assert.equal(validation.valid,false);assert.ok(validation.blockers.includes('approval-ci-evidence-mismatch'));
  assert.throws(()=>recordFigureReleasePromotionDeployment(approved.ledger,bundle,{environment:'staging',actor:'stage-deployer',status:'succeeded',...changed}),/CI 증빙/);
});

test('approval becomes invalid when the prerequisite environment changes',()=>{
  const bundle=manifest(),other=manifest('bundle-b','v1.1.0','other-builder');let ledger=register(bundle);({ledger}=approveAndDeploy(ledger,bundle,'development','dev-approver','2026-08-05T01:02:00.000Z','2026-08-05T01:03:00.000Z'));
  const approved=approveFigureReleasePromotion(ledger,bundle,{environment:'staging',actor:'stage-approver',at:'2026-08-05T01:11:00.000Z',...ci()});
  ledger=registerFigureReleaseBundle(approved.ledger,other,{actor:'other-builder',at:'2026-08-05T01:12:00.000Z'}).ledger;({ledger}=approveAndDeploy(ledger,other,'development','other-dev-approver','2026-08-05T01:13:00.000Z','2026-08-05T01:14:00.000Z'));
  const validation=validateFigureReleasePromotionDeployment(ledger,bundle,{environment:'staging',...ci()});assert.equal(validation.valid,false);assert.ok(validation.blockers.includes('approval-prerequisite-changed'));
});
