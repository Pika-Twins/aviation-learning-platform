import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const here=dirname(fileURLToPath(import.meta.url));
const root=join(here,'..');
const read=path=>readFileSync(join(root,path),'utf8');

test('bookshelf modules are valid JavaScript',()=>{
  for(const path of ['js/bookshelf-store.js','js/local-bank-manager.js','js/local-bank-manager-engine.js','js/content-loader.js','js/local-edition-shell.js','js/alpbank-runtime.js','js/alpbank-package.js','js/alpbank-install-store.js','js/alpbank-manager.js']){
    execFileSync(process.execPath,['--check',join(root,path)],{stdio:'pipe'});
  }
});

test('bookshelf store keeps the collection and progress contract',()=>{
  const source=read('js/bookshelf-store.js');
  assert.match(source,/alp-bookshelf-v1/);
  assert.match(source,/createObjectStore\('banks'/);
  assert.match(source,/createObjectStore\('progress'/);
  assert.match(source,/createObjectStore\('settings'/);
  assert.match(source,/name:'ASA'/);
  assert.match(source,/ensureCollection\(settings,'Gleim'\)/);
  assert.match(source,/ensureCollection\(settings,'항공사 기출'\)/);
  assert.match(source,/alp-v0\.2-state/);
  assert.match(source,/alp\.platform\.state\.v2/);
  assert.match(source,/alp-active-exam-v1/);
  assert.match(source,/alp-exam-history-v1/);
  assert.match(source,/BOOKSHELF_BACKUP_SCHEMA_VERSION=2/);
  assert.match(source,/dataset\?\.source\?\.checksum/);
  assert.match(source,/switching\|\|firstActivation/);
  assert.match(source,/saveCurrentProgress\(db,record\.id,storage\)/);
});

test('bookshelf manager exposes collection and bank controls',()=>{
  const html=read('local-bank-manager.html');
  for(const id of ['collectionList','newCollectionName','createCollection','bankCatalog','importBankInput','importAlpBankInput','exportLibrary','restoreLibraryInput'])assert.match(html,new RegExp(`id="${id}"`));
  assert.match(html,/\.alpbank 설치 \/ 업데이트/);
  assert.match(html,/css\/bookshelf\.css/);
  assert.match(html,/문제은행 책장/);
});

test('alpbank package wiring keeps assets offline and media-visible',()=>{
  const sw=read('sw.js'),bootstrap=read('js/content-bootstrap.js'),manager=read('js/local-bank-manager.js'),store=read('js/alpbank-install-store.js');
  for(const path of ['js/alpbank-runtime.js','js/alpbank-package.js','js/alpbank-install-store.js','js/alpbank-manager.js'])assert.match(sw,new RegExp(path.replaceAll('/','\\/')));
  assert.match(bootstrap,/data\/media-assets\.json/);
  assert.match(bootstrap,/buildAlpBankMediaAssets/);
  assert.match(manager,/installAlpBankFile/);
  assert.match(manager,/deleteInstalledAlpBank/);
  assert.match(store,/alp-alpbank-packages-v1/);
  assert.match(store,/createObjectStore\('assets'/);
});

test('Local Edition shell packages and backs up bookshelf assets',()=>{
  const source=read('js/local-edition-shell.js');
  assert.match(source,/js\/bookshelf-store\.js/);
  assert.match(source,/css\/bookshelf\.css/);
  assert.match(source,/buildBookshelfBackup/);
  assert.match(source,/restoreBookshelfBackup/);
});

test('legacy active-bank path remains wired for study and exam compatibility',()=>{
  const loader=read('js/content-loader.js');
  const engine=read('js/local-bank-manager-engine.js');
  assert.match(loader,/alp-v0\.3-editor-bank/);
  assert.match(loader,/readActiveBookshelfBank/);
  assert.match(engine,/queueBankIntoBookshelf\(candidate,\{storage,activate:true\}\)/);
});
