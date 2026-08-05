import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateQuestionBank,QUESTION_BANK_SCHEMA_VERSION} from '../js/question-bank-schema.js';

const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');

test('repository sample bank satisfies the frozen strict schema',()=>{const bank=JSON.parse(read('data/questions.json')),result=validateQuestionBank(bank);assert.equal(bank.schemaVersion,QUESTION_BANK_SCHEMA_VERSION);assert.equal(result.valid,true);assert.equal(result.counts.active,bank.questions.length)});
test('machine schema and runtime schema share version and strict bilingual limits',()=>{const schema=JSON.parse(read('data/question-schema.json'));assert.equal(schema.properties.schemaVersion.const,QUESTION_BANK_SCHEMA_VERSION);assert.deepEqual(schema.$defs.localizedContent.required,['question','choices','explanation']);assert.equal(schema.$defs.localizedContent.properties.choices.minItems,3);assert.equal(schema.$defs.localizedContent.properties.choices.maxItems,4)});
test('CBT and Import both route through the canonical validator',()=>{assert.match(read('js/question-engine.js'),/question-bank-schema\.js/);assert.match(read('js/import-contract.js'),/QUESTION_PROFILES\.IMPORT/)});
test('PWA and documentation register the dataset scale contract',()=>{assert.match(read('sw.js'),/js\/question-bank-schema\.js/);const doc=read('docs/LOCAL_DATASET_SCALE_CONTRACT.md');assert.match(doc,/10,000 questions/);assert.match(doc,/20,000 ms/);assert.match(doc,/25 MB/);assert.match(doc,/npm test/)});
test('schema and benchmark modules pass direct syntax checks',()=>{for(const path of ['js/question-bank-schema.js','scripts/lib/synthetic-question-bank.mjs','scripts/benchmark-local-edition-scale.mjs'])execFileSync(process.execPath,['--check',fileURLToPath(new URL(path,root))])});
