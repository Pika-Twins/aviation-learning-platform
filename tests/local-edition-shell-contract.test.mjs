import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('platform home is Local Edition focused and exposes backup restore',async()=>{
  const html=await read('platform.html');
  assert.match(html,/Local Edition/);assert.match(html,/pdf-import\.html/);assert.match(html,/advanced-tools\.html/);assert.match(html,/restoreDataInput/);assert.match(html,/local-edition-shell\.js/);
  assert.doesNotMatch(html,/href="golden-dashboard\.html"/);
});

test('learner-first shell hides owner tools by default and builds a settings toggle',async()=>{
  const [shell,mode,css]=await Promise.all([read('js/local-edition-shell.js'),read('js/local-edition-ui-mode.js'),read('css/local-edition-ui-mode.css')]);
  for(const token of ['ownerToolsSetting','data-owner-tool','문제은행 책장','PDF 문제은행 만들기','advanced-tools.html'])assert.match(shell,new RegExp(token));
  assert.match(shell,/applyOwnerToolVisibility/);assert.match(shell,/writeLocalEditionUiMode/);assert.match(mode,/ownerTools:settings\.ownerTools===true/);assert.match(css,/\[data-owner-tool\]\[hidden\]/);
});

test('normal CBT navigation hides advanced production tools',async()=>{
  const html=await read('index.html');
  assert.match(html,/Local Edition/);assert.match(html,/href="pdf-import\.html"/);assert.match(html,/Backup \/ Restore/);
  for(const path of ['admin.html','media.html','airspace-preview.html','figure-release-ledger.html','figure-release-promotion-gate.html'])assert.doesNotMatch(html,new RegExp(`href="${path.replace('.','\\.')}"`));
});

test('advanced tools hub preserves maintenance access outside normal study flow',async()=>{
  const html=await read('advanced-tools.html');
  for(const path of ['pdf-import.html','content-studio.html','review.html','publish.html','figure-library.html','qa-dashboard.html','figure-release-bundle.html','figure-release-ledger.html','figure-release-promotion-gate.html'])assert.match(html,new RegExp(path.replaceAll('.','\\.')));
  assert.match(html,/평소에는 이 화면을 열 필요가 없습니다/);
});

test('installed PWA starts at the Local Edition home',async()=>{
  const manifest=JSON.parse(await read('manifest.json'));assert.equal(manifest.start_url,'./platform.html');assert.match(manifest.name,/Local Edition/);
});

test('Local Edition scope explicitly defers commercial and server work',async()=>{
  const doc=await read('docs/LOCAL_EDITION_SCOPE.md');assert.match(doc,/single-user/i);assert.match(doc,/server database/);assert.match(doc,/cloud synchronization/);assert.match(doc,/advanced-tools\.html/);assert.match(doc,/backup and restore/i);
});

test('Local Edition modules pass direct syntax checks',()=>{
  for(const path of ['js/local-edition-backup-engine.js','js/local-edition-ui-mode.js','js/local-edition-shell.js','js/bookshelf-store.js','js/local-bank-manager.js'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))]);
});

test('PWA and release contracts register Local Edition assets',async()=>{
  const [sw,releaseManifest]=await Promise.all([read('sw.js'),read('release-manifest.json')]);
  for(const token of ['advanced-tools.html','css/advanced-tools.css','js/local-edition-backup-engine.js','js/local-edition-shell.js','js/bookshelf-store.js','css/bookshelf.css'])assert.match(sw,new RegExp(token.replaceAll('.','\\.')));
  assert.match(releaseManifest,/advanced-tools\.html/);assert.match(releaseManifest,/local-bank-manager\.html/);
});