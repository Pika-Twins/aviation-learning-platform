import {performance} from 'node:perf_hooks';
import {writeFile,mkdir} from 'node:fs/promises';
import {validateQuestionBank,createQuestionLookup,chunkQuestionBank,estimateSerializedBytes} from '../js/question-bank-schema.js';
import {buildSearchIndex,searchIndex} from '../js/search-engine.js';
import {QuestionEngine} from '../js/question-engine.js';
import {selectExamQuestions} from '../js/exam-selection.js';
import {buildLocalEditionBackup} from '../js/local-edition-backup-engine.js';
import {createSyntheticQuestionBank,createSyntheticLearningState} from './lib/synthetic-question-bank.mjs';

const CHECK=process.argv.includes('--check');
const COUNTS=[1000,5000,10000];
const LIMITS={operationMs:5000,totalMs:20000,bankBytes:25*1024*1024,backupBytes:25*1024*1024,chunkQuestions:1000};
const timed=async fn=>{const start=performance.now();const value=await fn();return {value,ms:Number((performance.now()-start).toFixed(2))}};
const seededRandom=(()=>{let value=123456789;return()=>{value=(1103515245*value+12345)%2147483648;return value/2147483648}})();

async function runOne(count){
  const totalStart=performance.now();
  const generation=await timed(()=>createSyntheticQuestionBank(count));const bank=generation.value;
  const validation=await timed(()=>validateQuestionBank(bank));
  const lookup=await timed(()=>createQuestionLookup(bank));
  const engine=await timed(()=>new QuestionEngine(bank));
  const searchBuild=await timed(()=>buildSearchIndex({bank}));
  const search=await timed(()=>searchIndex(searchBuild.value,'Synthetic aviation question',{limit:20,types:['question']}));
  const exam=await timed(()=>selectExamQuestions({questions:engine.value.questions,count:100,mode:'random',random:seededRandom}));
  const chunks=await timed(()=>chunkQuestionBank(bank,{maxQuestions:LIMITS.chunkQuestions}));
  const learning=await timed(()=>createSyntheticLearningState(bank));
  const backup=await timed(()=>buildLocalEditionBackup({learning:learning.value,settings:{language:'both',mode:'all',dailyGoal:20},recent:[],questionBank:bank,exportedAt:'2026-08-05T00:00:00.000Z'}));
  const bankBytes=estimateSerializedBytes(bank),backupBytes=estimateSerializedBytes(backup.value),totalMs=Number((performance.now()-totalStart).toFixed(2));
  const timings={generation:generation.ms,validation:validation.ms,lookup:lookup.ms,engine:engine.ms,searchBuild:searchBuild.ms,search:search.ms,exam:exam.ms,chunks:chunks.ms,learning:learning.ms,backup:backup.ms,total:totalMs};
  const errors=[];
  if(!validation.value.valid)errors.push(`schema validation failed: ${validation.value.errors[0]}`);
  if(validation.value.counts.questions!==count)errors.push('question count mismatch');
  if(lookup.value.size!==count)errors.push('lookup size mismatch');
  if(engine.value.questions.length!==count||engine.value.errors.length)errors.push('QuestionEngine rejected synthetic questions');
  if(searchBuild.value.length!==count)errors.push('search index size mismatch');
  if(search.value.length!==20)errors.push('search result limit mismatch');
  if(exam.value.length!==100||new Set(exam.value.map(row=>row.id)).size!==100)errors.push('exam selection mismatch');
  if(chunks.value.length!==Math.ceil(count/LIMITS.chunkQuestions)||chunks.value.reduce((sum,row)=>sum+row.questions.length,0)!==count)errors.push('chunking mismatch');
  if(Object.keys(backup.value.learning.answers).length!==count)errors.push('backup answer count mismatch');
  if(backup.value.questionBank?.questions?.length!==count)errors.push('backup question bank count mismatch');
  if(bankBytes>LIMITS.bankBytes)errors.push(`bank exceeds ${LIMITS.bankBytes} bytes`);
  if(backupBytes>LIMITS.backupBytes)errors.push(`backup exceeds ${LIMITS.backupBytes} bytes`);
  for(const [name,ms] of Object.entries(timings))if(name!=='total'&&ms>LIMITS.operationMs)errors.push(`${name} exceeded ${LIMITS.operationMs}ms`);
  if(totalMs>LIMITS.totalMs)errors.push(`total exceeded ${LIMITS.totalMs}ms`);
  return {count,valid:errors.length===0,errors,bankBytes,backupBytes,chunks:chunks.value.length,timings};
}

const results=[];for(const count of COUNTS)results.push(await runOne(count));
const report={type:'alp-local-edition-scale-report',schemaVersion:2,generatedAt:new Date().toISOString(),runtime:{node:process.version,platform:process.platform,arch:process.arch},limits:LIMITS,results,valid:results.every(row=>row.valid)};
await mkdir('reports',{recursive:true});await writeFile('reports/local-edition-scale.json',`${JSON.stringify(report,null,2)}\n`);
for(const row of results)console.log(`${row.count.toLocaleString()} questions · bank ${(row.bankBytes/1024/1024).toFixed(2)}MB · full backup ${(row.backupBytes/1024/1024).toFixed(2)}MB · total ${row.timings.total}ms · ${row.valid?'PASS':'FAIL'}`);
if(CHECK&&!report.valid){for(const row of results)for(const error of row.errors)console.error(`${row.count}: ${error}`);process.exitCode=1}
