import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {generateSyntheticQuestionBank,summarizeSyntheticBank} from '../scripts/lib/synthetic-question-bank.mjs';
import {runQuestionBankScaleScenario} from '../scripts/lib/question-bank-scale-scenario.mjs';

test('synthetic generator is deterministic and includes media-linked lifecycle coverage',()=>{
  const first=generateSyntheticQuestionBank({questionCount:500,datasetId:'deterministic'}),second=generateSyntheticQuestionBank({questionCount:500,datasetId:'deterministic'});
  assert.deepEqual(first,second);
  const summary=summarizeSyntheticBank(first);
  assert.equal(summary.questions,500);
  assert.ok(summary.active>0);
  assert.ok(summary.draft>0);
  assert.ok(summary.retired>0);
  assert.equal(summary.mediaLinked,25);
});

test('synthetic bank CLI writes a valid requested-size fixture',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'alp-synthetic-')),output=join(directory,'bank.json'),script=fileURLToPath(new URL('../scripts/generate-synthetic-bank.mjs',import.meta.url));
  try{
    const execution=spawnSync(process.execPath,[script,'--questions','25','--out',output],{encoding:'utf8'});
    assert.equal(execution.status,0,execution.stderr||execution.stdout);
    const bank=JSON.parse(await readFile(output,'utf8'));
    assert.equal(bank.questions.length,25);
    assert.equal(bank.schemaVersion,'1.0.0');
  }finally{await rm(directory,{recursive:true,force:true})}
});

test('1k scenario completes contract, filter, state, backup, and restore round trip',()=>{
  const bank=generateSyntheticQuestionBank({questionCount:1000,datasetId:'alp-scale-test-1000'});
  const result=runQuestionBankScaleScenario(bank);
  assert.equal(result.passed,true,result.errors.join('\n'));
  assert.equal(result.questionCount,1000);
  assert.equal(result.filters.active,result.activeCount);
  assert.equal(result.chunks,1);
  assert.equal(result.state.resumeCards,2);
  assert.ok(result.backupBytes>result.bankBytes);
});
