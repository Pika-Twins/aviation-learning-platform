import {performance} from 'node:perf_hooks';
import {QuestionEngine} from '../../js/question-engine.js';
import {createQuestionLookup,chunkQuestionBank,estimateSerializedBytes} from '../../js/question-bank-schema.js';
import {validateFrozenQuestionBank,QUESTION_BANK_BACKUP_LIMIT_BYTES} from '../../js/question-bank-contract.js';
import {normalizeLearningState} from '../../js/platform-learning-store.js';
import {buildResumeCards} from '../../js/platform-resume-engine.js';
import {buildLocalEditionBackup,validateLocalEditionBackup,restoreLocalEditionBackup,LOCAL_EDITION_QUESTION_BANK_KEY} from '../../js/local-edition-backup-engine.js';

class MemoryStorage{
  constructor(){this.map=new Map()}
  getItem(key){return this.map.get(key)??null}
  setItem(key,value){this.map.set(key,String(value))}
  removeItem(key){this.map.delete(key)}
}

function timed(operation){
  const started=performance.now();
  const value=operation();
  return {value,ms:Number((performance.now()-started).toFixed(3))};
}

function countMatching(questions,predicate){return questions.reduce((count,question)=>count+(predicate(question)?1:0),0)}

export const SCALE_SCENARIO_LIMITS=Object.freeze({
  1000:{maxTotalMs:8000,maxBankBytes:4*1024*1024},
  5000:{maxTotalMs:18000,maxBankBytes:14*1024*1024},
  10000:{maxTotalMs:35000,maxBankBytes:24*1024*1024}
});

export function resolveScaleLimits(questionCount){
  if(SCALE_SCENARIO_LIMITS[questionCount])return SCALE_SCENARIO_LIMITS[questionCount];
  return {maxTotalMs:Math.max(8000,questionCount*4),maxBankBytes:QUESTION_BANK_BACKUP_LIMIT_BYTES};
}

export function runQuestionBankScaleScenario(bank,{limits=resolveScaleLimits(bank?.questions?.length||0)}={}){
  const totalStarted=performance.now(),errors=[];
  const contractStep=timed(()=>validateFrozenQuestionBank(bank));
  if(!contractStep.value.valid)errors.push(`contract: ${contractStep.value.errors[0]||'invalid bank'}`);
  const engineStep=timed(()=>new QuestionEngine(bank));
  const engine=engineStep.value,active=engine.questions;
  if(engine.errors.length)errors.push(`engine: ${engine.errors[0]}`);
  const firstSubject=bank.subjects?.[0]?.id,firstChapter=bank.chapters?.find(chapter=>chapter.subjectId===firstSubject)?.id;
  const queryTarget=active.at(-1)?.id||'';
  const expected={
    active:countMatching(bank.questions,question=>question.status==='active'),
    subject:countMatching(bank.questions,question=>question.status==='active'&&question.subjectId===firstSubject),
    chapter:countMatching(bank.questions,question=>question.status==='active'&&question.chapterId===firstChapter),
    difficulty:countMatching(bank.questions,question=>question.status==='active'&&question.difficulty===3),
    tag:countMatching(bank.questions,question=>question.status==='active'&&question.tags.includes('scale-group-03'))
  };
  const filterStep=timed(()=>({
    active:engine.filter().length,
    subject:engine.filter({subjectId:firstSubject}).length,
    chapter:engine.filter({chapterId:firstChapter}).length,
    difficulty:engine.filter({difficulty:3}).length,
    tag:engine.filter({tag:'scale-group-03'}).length,
    query:queryTarget?engine.filter({query:queryTarget}).length:0
  }));
  for(const key of ['active','subject','chapter','difficulty','tag'])if(filterStep.value[key]!==expected[key])errors.push(`filter ${key}: expected ${expected[key]}, got ${filterStep.value[key]}`);
  if(queryTarget&&filterStep.value.query!==1)errors.push(`filter query: expected 1, got ${filterStep.value.query}`);
  const lookupStep=timed(()=>createQuestionLookup(bank));
  if(lookupStep.value.size!==bank.questions.length)errors.push(`lookup: expected ${bank.questions.length}, got ${lookupStep.value.size}`);
  const chunkStep=timed(()=>chunkQuestionBank(bank,{maxQuestions:1000}));
  const expectedChunks=Math.ceil(bank.questions.length/1000);
  if(chunkStep.value.length!==expectedChunks)errors.push(`chunks: expected ${expectedChunks}, got ${chunkStep.value.length}`);
  if(chunkStep.value.some(chunk=>!validateFrozenQuestionBank(chunk).valid))errors.push('chunks: one or more chunks violate the frozen contract');
  const activeIds=active.map(question=>question.id),wrong=activeIds.filter((_,index)=>index%7===0),favorites=activeIds.filter((_,index)=>index%11===0);
  const answers=Object.fromEntries(activeIds.map((id,index)=>[id,{correct:index%7!==0,selected:index%4,bankId:bank.dataset.id,topic:active[index].chapterId,durationMs:800+index%300}]));
  const learningStep=timed(()=>normalizeLearningState({answers,wrong,favorites,flags:activeIds.filter((_,index)=>index%97===0),sessions:[{bankId:bank.dataset.id,questionCount:activeIds.length}],resume:{study:{bankId:bank.dataset.id,questionIds:activeIds,currentIndex:Math.max(0,activeIds.length-2),updatedAt:'2026-08-05T00:00:00.000Z'},exam:{sessionId:'synthetic-exam',questionIds:activeIds.slice(0,Math.min(100,activeIds.length)),currentIndex:25,durationSeconds:7200,startedAt:'2026-08-05T00:00:00.000Z',updatedAt:'2026-08-05T00:30:00.000Z'}}}));
  const modeStep=timed(()=>({wrong:engine.filter({ids:learningStep.value.wrong}).length,favorites:engine.filter({ids:learningStep.value.favorites}).length,resumeCards:buildResumeCards(learningStep.value,Date.parse('2026-08-05T01:00:00.000Z'))}));
  if(modeStep.value.wrong!==wrong.length)errors.push(`wrong mode: expected ${wrong.length}, got ${modeStep.value.wrong}`);
  if(modeStep.value.favorites!==favorites.length)errors.push(`favorite mode: expected ${favorites.length}, got ${modeStep.value.favorites}`);
  if(modeStep.value.resumeCards.length!==2)errors.push(`resume: expected 2 cards, got ${modeStep.value.resumeCards.length}`);
  const backupStep=timed(()=>buildLocalEditionBackup({learning:learningStep.value,settings:{language:'both',mode:'all',dailyGoal:50,dark:false},recent:[{title:'Synthetic scale validation'}],questionBank:bank,auxiliary:{study:{datasetId:bank.dataset.id},activeExam:null,examHistory:[{id:'synthetic-exam',questions:Math.min(100,activeIds.length)}],dashboardSettings:{},learningRecords:[]},exportedAt:'2026-08-05T01:00:00.000Z'}));
  const backupSerialized=JSON.stringify(backupStep.value),backupBytes=new TextEncoder().encode(backupSerialized).byteLength;
  const backupValidationStep=timed(()=>validateLocalEditionBackup(backupStep.value,{serialized:backupSerialized}));
  if(!backupValidationStep.value.valid)errors.push(`backup: ${backupValidationStep.value.errors[0]||'invalid'}`);
  if(backupBytes>QUESTION_BANK_BACKUP_LIMIT_BYTES)errors.push(`backup bytes ${backupBytes} exceed ${QUESTION_BANK_BACKUP_LIMIT_BYTES}`);
  const storage=new MemoryStorage();
  const restoreStep=timed(()=>restoreLocalEditionBackup(backupStep.value,storage));
  const restoredBank=JSON.parse(storage.getItem(LOCAL_EDITION_QUESTION_BANK_KEY)||'null'),restoredLearning=JSON.parse(storage.getItem('alp.platform.state.v2')||'null');
  if(restoredBank?.questions?.length!==bank.questions.length)errors.push('restore: question count mismatch');
  if(restoredLearning?.wrong?.length!==wrong.length)errors.push('restore: wrong-answer count mismatch');
  if(restoredLearning?.favorites?.length!==favorites.length)errors.push('restore: favorite count mismatch');
  const totalMs=Number((performance.now()-totalStarted).toFixed(3)),bankBytes=estimateSerializedBytes(bank);
  if(totalMs>limits.maxTotalMs)errors.push(`performance: ${totalMs}ms exceeds ${limits.maxTotalMs}ms`);
  if(bankBytes>limits.maxBankBytes)errors.push(`bank bytes ${bankBytes} exceed ${limits.maxBankBytes}`);
  return {
    passed:errors.length===0,
    errors,
    datasetId:bank.dataset?.id||null,
    questionCount:bank.questions.length,
    activeCount:active.length,
    mediaLinked:bank.questions.filter(question=>Array.isArray(question.media)&&question.media.length).length,
    bankBytes,
    backupBytes,
    chunks:chunkStep.value.length,
    state:{answers:Object.keys(learningStep.value.answers).length,wrong:wrong.length,favorites:favorites.length,resumeCards:modeStep.value.resumeCards.length},
    filters:filterStep.value,
    limits,
    timingsMs:{contract:contractStep.ms,engine:engineStep.ms,filters:filterStep.ms,lookup:lookupStep.ms,chunks:chunkStep.ms,learning:learningStep.ms,modes:modeStep.ms,backupBuild:backupStep.ms,backupValidate:backupValidationStep.ms,restore:restoreStep.ms,total:totalMs}
  };
}

export function assertQuestionBankScaleScenario(bank,options){
  const result=runQuestionBankScaleScenario(bank,options);
  if(!result.passed){const error=new Error(result.errors[0]||'Scale validation failed');error.report=result;throw error;}
  return result;
}
