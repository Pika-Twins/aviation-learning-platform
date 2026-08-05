import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('accessibility review workspace exposes queue, comparison, evidence, and review controls',async()=>{
  const html=await read('figure-accessibility-review.html');
  for(const token of ['accessibilityQueue','accessibilityImage','accessibilityTitleEn','accessibilityTitleKo','accessibilityAltEn','accessibilityAltKo','accessibilityEvidence','saveAccessibilityDraft','markAccessibilityReviewed','reopenAccessibilityReview','exportAccessibilityReport'])assert.match(html,new RegExp(token));
  assert.match(html,/figure-accessibility-review\.js/);
  assert.match(html,/figure-accessibility-review\.css/);
});

test('controller merges local Figure registry and persists accessibility Evidence',async()=>{
  const controller=await read('js/figure-accessibility-review.js');
  assert.match(controller,/MEDIA_EDITOR_STORAGE_KEY/);
  assert.match(controller,/localStorage\.setItem/);
  assert.match(controller,/upsertAccessibilityRegistry/);
  assert.match(controller,/updateAccessibilityAsset/);
  assert.match(controller,/buildAccessibilityReviewReport/);
  assert.match(controller,/data-accessibility-field/);
});

test('Figure Library links to the accessibility review queue',async()=>{
  const html=await read('figure-library.html');
  assert.match(html,/figure-accessibility-review\.html/);
});

test('PWA, release, and syntax contracts register accessibility review workspace',async()=>{
  const sw=await read('sw.js'),manifest=await read('release-manifest.json'),pkg=await read('package.json');
  for(const path of ['./figure-accessibility-review.html','./css/figure-accessibility-review.css','./js/figure-accessibility-review-engine.js','./js/figure-accessibility-review.js'])assert.match(sw,new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(manifest,/figure-accessibility-review\.html/);
  assert.match(pkg,/node --check js\/figure-accessibility-review-engine\.js/);
  assert.match(pkg,/node --check js\/figure-accessibility-review\.js/);
  for(const path of ['js/figure-accessibility-review-engine.js','js/figure-accessibility-review.js'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))],{stdio:'pipe'});
});
