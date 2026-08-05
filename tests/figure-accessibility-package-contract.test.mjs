import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('approval package workspace exposes selection, validation, apply, and rollback controls',async()=>{
  const html=await read('figure-accessibility-package.html');
  for(const token of ['packageCandidateList','buildAccessibilityPackage','accessibilityPackageFile','packageApplyRows','applyAccessibilityPackage','downloadMergedMediaRegistry','downloadIntegrationReport','downloadRollbackPackage'])assert.match(html,new RegExp(token));
  assert.match(html,/저장소를 직접 수정하지 않습니다/);
  assert.match(html,/figure-accessibility-package\.js/);
});

test('package controller uses raw base registry plus browser-local editor overrides',async()=>{
  const controller=await read('js/figure-accessibility-package.js');
  assert.match(controller,/alp-media-assets-editor-v1/);
  assert.match(controller,/mergeAccessibilityRegistries/);
  assert.match(controller,/filter\(item=>item\.reviewed\)/);
  assert.match(controller,/previewAccessibilityPackage/);
  assert.match(controller,/applyAccessibilityPackage/);
  assert.match(controller,/media-assets\.json/);
});

test('review queue links to approval packages',async()=>{
  const html=await read('figure-accessibility-review.html');
  assert.match(html,/figure-accessibility-package\.html/);
});

test('release, PWA, and syntax contracts register package workspace',async()=>{
  const manifest=JSON.parse(await read('release-manifest.json')),sw=await read('sw.js'),pkg=await read('package.json');
  assert.ok(manifest.entryPoints.includes('figure-accessibility-package.html'));
  for(const path of ['./figure-accessibility-package.html','./css/figure-accessibility-package.css','./js/figure-accessibility-package-engine.js','./js/figure-accessibility-package.js'])assert.match(sw,new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(pkg,/node --check js\/figure-accessibility-package-engine\.js/);
  assert.match(pkg,/node --check js\/figure-accessibility-package\.js/);
  for(const path of ['js/figure-accessibility-package-engine.js','js/figure-accessibility-package.js'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))],{stdio:'pipe'});
});

test('operations documentation and release notes are present',async()=>{
  const docs=await read('docs/FIGURE_ACCESSIBILITY_PACKAGE.md'),notes=await read('release-notes/0.42.0-rc.2-figure-accessibility-package.md');
  assert.match(docs,/fingerprint/i);assert.match(docs,/Rollback/);assert.match(docs,/직접 수정하지/);
  assert.match(notes,/approval package/i);assert.match(notes,/conflict/i);
});
