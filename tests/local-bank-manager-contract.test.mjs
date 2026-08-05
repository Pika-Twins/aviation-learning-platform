import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const read=path=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('local bank manager scripts pass syntax checks',()=>{for(const path of ['js/local-bank-manager-engine.js','js/local-bank-manager.js']){const result=spawnSync(process.execPath,['--check',path],{cwd:new URL('..',import.meta.url),encoding:'utf8'});assert.equal(result.status,0,result.stderr)}});
test('manager exposes export replace snapshot restore and typed delete controls',()=>{const html=read('local-bank-manager.html');for(const id of ['exportBank','replaceBankInput','restoreSnapshot','deleteConfirm','deleteBank','diagnosticResult'])assert.match(html,new RegExp(`id="${id}"`))});
test('manager remains browser-local and enforces the frozen contract without network writes',()=>{const controller=read('js/local-bank-manager.js'),engine=read('js/local-bank-manager-engine.js');assert.doesNotMatch(`${controller}\n${engine}`,/fetch\s*\(|XMLHttpRequest|WebSocket/);assert.match(engine,/LOCAL_BANK_SNAPSHOT_KEY/);assert.match(engine,/validateFrozenQuestionBank/);assert.match(engine,/question-bank-contract\.js/)});
test('platform shell links the personal bank card and sidebar to manager',()=>{const shell=read('js/local-edition-shell.js');assert.match(shell,/local-bank-manager\.html/);assert.match(shell,/dataLocalBankManager|localBankManager/)});
