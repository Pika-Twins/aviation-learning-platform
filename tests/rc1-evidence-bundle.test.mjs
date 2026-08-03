import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRc1EvidenceBundle,renderRc1EvidenceMarkdown,validateRc1EvidenceBundle} from '../js/rc1-evidence-bundle.js';

const manifest={product:'Aviation Learning Platform',release:'v1.0.0-rc.7',packageVersion:'0.42.0-rc.2',featureComplete:false,contentComplete:false,quality:{releaseReadinessReport:'reports/release-readiness.json',featureCompleteReport:'reports/feature-complete.json'}};

test('builds a deterministic RC1 evidence bundle',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'GO WITH WARNINGS',checklist:{a:true,b:false}},commitSha:'abc123',ciRunUrl:'https://example.test/run/1',generatedAt:'2026-08-03T08:00:00.000Z'});
  assert.equal(bundle.acceptance.percent,50);
  assert.equal(bundle.decision,'GO WITH WARNINGS');
  assert.deepEqual(bundle.evidenceFiles,['reports/release-readiness.json','reports/feature-complete.json']);
  assert.equal(validateRc1EvidenceBundle(bundle).valid,true);
});

test('blocks GO when evidence is incomplete',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'GO',checklist:{a:true,b:false}},generatedAt:'2026-08-03T08:00:00.000Z'});
  const result=validateRc1EvidenceBundle(bundle);
  assert.equal(result.valid,false);
  assert.ok(result.errors.includes('GO requires 100% acceptance'));
  assert.ok(result.errors.includes('GO requires CI run URL'));
  assert.ok(result.errors.includes('GO requires commit SHA'));
});

test('renders release evidence markdown',()=>{
  const bundle=buildRc1EvidenceBundle({manifest,acceptance:{decision:'NO-GO',checklist:{}},generatedAt:'2026-08-03T08:00:00.000Z'});
  const markdown=renderRc1EvidenceMarkdown(bundle);
  assert.match(markdown,/v1\.0\.0-rc\.7 Evidence/);
  assert.match(markdown,/Decision: NO-GO/);
  assert.match(markdown,/Content complete: no/);
});
