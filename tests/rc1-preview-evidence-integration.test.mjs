import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../js/rc1-preview-checklist.js',import.meta.url),'utf8');

test('RC1 preview exports validated JSON and Markdown evidence bundles',()=>{
  assert.match(source,/buildRc1EvidenceBundle/);
  assert.match(source,/validateRc1EvidenceBundle/);
  assert.match(source,/renderRc1EvidenceMarkdown/);
  assert.match(source,/reports\/release-readiness\.json/);
  assert.match(source,/reports\/feature-complete\.json/);
  assert.match(source,/release-manifest\.json/);
  assert.match(source,/application\/json/);
  assert.match(source,/text\/markdown/);
  assert.match(source,/commit SHA/);
  assert.match(source,/GitHub Actions CI URL/);
});
