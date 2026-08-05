import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('Figure release workspace exposes registry, PNG, verification, and bundle controls',async()=>{
  const html=await read('figure-release-bundle.html');
  for(const token of ['releaseRegistryFile','releaseImageFiles','webkitdirectory','verifyReleaseAssets','buildFigureReleaseBundle','downloadFigureReleaseZip','downloadFigureReleaseManifest','downloadFigureReleaseReport','downloadFigureReleaseRegistry'])assert.match(html,new RegExp(token));
  assert.match(html,/저장소나 Publish 상태를 직접 변경하지 않습니다/);
});

test('browser controller performs sequential local SHA-256, image decoding, ZIP, and release summary persistence',async()=>{
  const source=await read('js/figure-release-bundle.js');
  for(const token of ['crypto.subtle.digest','createImageBitmap','createStoredZip','assessFigureReleaseAssets','buildFigureReleaseBundleManifest','buildFigureReleaseFileEntries','alp-figure-release-bundle-v1'])assert.match(source,new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(source,/for\(let index=0;index<assets\.length;index\+=1\)/);
  assert.match(source,/bitmap\.close\(\)/);
});

test('accessibility approval and Publish pages link to the Figure release gate',async()=>{
  const approvals=await read('figure-accessibility-package.html'),publish=await read('publish.html');
  assert.match(approvals,/href="figure-release-bundle\.html"/);
  assert.match(publish,/href="figure-release-bundle\.html"/);
});

test('PWA, release manifest, documentation, and syntax checks register the release workspace',async()=>{
  const sw=await read('sw.js'),release=await read('release-manifest.json'),pkg=await read('package.json'),docs=await read('docs/FIGURE_RELEASE_BUNDLE.md');
  for(const path of ['./figure-release-bundle.html','./css/figure-release-bundle.css','./js/figure-release-bundle-engine.js','./js/figure-release-bundle.js'])assert.match(sw,new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(release,/figure-release-bundle\.html/);
  assert.match(pkg,/node --check js\/figure-release-bundle-engine\.js/);
  assert.match(pkg,/node --check js\/figure-release-bundle\.js/);
  assert.match(docs,/SHA-256/);
  assert.match(docs,/Rollback/);
  for(const path of ['js/figure-release-bundle-engine.js','js/figure-release-bundle.js'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))],{stdio:'pipe'});
});
