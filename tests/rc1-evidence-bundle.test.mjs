import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRc1EvidenceBundle,renderRc1EvidenceMarkdown,validateRc1EvidenceBundle} from '../js/rc1-evidence-bundle.js';

const manifest={product:'Aviation Learning Platform',release:'v1.0.0-rc.7',packageVersion:'0.42.0-rc.2',featureComplete:false,contentComplete:false,quality:{releaseReadinessReport:'reports/release-readiness.json',featureCompleteReport:'reports/feature-complete.json'}};
const readiness={status:'ready',ready:true};
const featureComplete={ready:true};

test('builds a valid releasable RC1 evidence bundle',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'GO WITH WARNINGS',checklist:{a:true,b:true}},readiness,featureComplete,commitSha:'abc123',ciRunUrl:'https://example.test/run/1',generatedAt:'2026-08-03T08:00:00.000Z'});
  assert.equal(bundle.acceptance.percent,100);
  assert.equal(bundle.decision,'GO WITH WARNINGS');
  assert.deepEqual(bundle.evidenceFiles,['reports/release-readiness.json','reports/feature-complete.json']);
  assert.equal(validateRc1EvidenceBundle(bundle).valid,true);
});

test('blocks GO when manual evidence is incomplete',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'GO',checklist:{a:true,b:false}},readiness,featureComplete,generatedAt:'2026-08-03T08:00:00.000Z'});
  const result=validateRc1EvidenceBundle(bundle);
  assert.equal(result.valid,false);
  assert.ok(result.errors.includes('GO requires 100% acceptance'));
  assert.ok(result.errors.includes('GO requires CI run URL'));
  assert.ok(result.errors.includes('GO requires commit SHA'));
});

test('blocks releasable decisions when automated gates fail or are missing',()=>{
  const base={manifest,acceptance:{decision:'GO WITH WARNINGS',checklist:{a:true}},commitSha:'abc123',ciRunUrl:'https://example.test/run/1',generatedAt:'2026-08-03T08:00:00.000Z'};
  const blocked=validateRc1EvidenceBundle(buildRc1EvidenceBundle({...base,readiness:{status:'blocked'},featureComplete:{ready:true}}));
  assert.ok(blocked.errors.includes('GO WITH WARNINGS blocked by release readiness'));
  const incomplete=validateRc1EvidenceBundle(buildRc1EvidenceBundle({...base,readiness:{status:'ready'},featureComplete:{ready:false}}));
  assert.ok(incomplete.errors.includes('GO WITH WARNINGS blocked by feature-complete gate'));
  const missing=validateRc1EvidenceBundle(buildRc1EvidenceBundle(base));
  assert.ok(missing.errors.includes('GO WITH WARNINGS requires release-readiness evidence'));
  assert.ok(missing.errors.includes('GO WITH WARNINGS requires feature-complete evidence'));
});

test('rejects placeholder release metadata',()=>{
  const bundle=buildRc1EvidenceBundle({manifest:{product:'Aviation Learning Platform',release:'unknown',packageVersion:'unknown'},acceptance:{decision:'NO-GO',checklist:{}},generatedAt:'2026-08-03T08:00:00.000Z'});
  const result=validateRc1EvidenceBundle(bundle);
  assert.ok(result.errors.includes('missing release'));
  assert.ok(result.errors.includes('missing packageVersion'));
});

test('renders release evidence markdown with automated gates',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'NO-GO',checklist:{}},readiness:{status:'blocked'},featureComplete:{ready:false},generatedAt:'2026-08-03T08:00:00.000Z'});
  const markdown=renderRc1EvidenceMarkdown(bundle);
  assert.match(markdown,/v1\.0\.0-rc\.7 Evidence/);
  assert.match(markdown,/Decision: NO-GO/);
  assert.match(markdown,/Release readiness: blocked/);
  assert.match(markdown,/Feature complete: not ready/);
  assert.match(markdown,/Content complete: no/);
});
