import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {parseAlpBank} from '../js/alpbank-package.js';
import {normalizeAlpBankRuntimeBank,validateAlpBankRuntimeBank} from '../js/alpbank-runtime.js';
import {validateFrozenQuestionBank} from '../js/question-bank-contract.js';
import {QuestionEngine} from '../js/question-engine.js';

const enc=new TextEncoder();
const json=value=>enc.encode(JSON.stringify(value));

function zip(entries){
  const locals=[],centrals=[];let offset=0;
  for(const [name,value] of Object.entries(entries)){
    const nameBytes=enc.encode(name),data=value instanceof Uint8Array?value:enc.encode(String(value)),compressed=new Uint8Array(deflateRawSync(data));
    const local=new Uint8Array(30+nameBytes.length+compressed.length),lv=new DataView(local.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(8,8,true);lv.setUint32(18,compressed.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nameBytes.length,true);local.set(nameBytes,30);local.set(compressed,30+nameBytes.length);locals.push(local);
    const central=new Uint8Array(46+nameBytes.length),cv=new DataView(central.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(10,8,true);cv.setUint32(20,compressed.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nameBytes.length,true);cv.setUint32(42,offset,true);central.set(nameBytes,46);centrals.push(central);offset+=local.length;
  }
  const cdOffset=offset,cdSize=centrals.reduce((sum,row)=>sum+row.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer),count=centrals.length;ev.setUint32(0,0x06054b50,true);ev.setUint16(8,count,true);ev.setUint16(10,count,true);ev.setUint32(12,cdSize,true);ev.setUint32(16,cdOffset,true);
  const total=locals.reduce((sum,row)=>sum+row.length,0)+cdSize+end.length,out=new Uint8Array(total);let cursor=0;for(const row of [...locals,...centrals,end]){out.set(row,cursor);cursor+=row.length;}return out;
}

function bank(){return {
  schemaVersion:'1.0.0',dataset:{id:'TEST-BANK',title:{ko:'테스트 문제은행',en:'Test Bank'},updatedAt:'2026-09-01',status:'local',languageMode:'ko',source:{type:'user-pdf',fileName:'test.pdf',createdWith:'ALP Bank Studio 0.3.1'}},
  subjects:[{id:'TEST-BANK-SUBJECT',name:{ko:'테스트',en:'Test'},order:1}],chapters:[{id:'TEST-BANK-CH01',subjectId:'TEST-BANK-SUBJECT',name:{ko:'전체 문항',en:'전체 문항'},order:1}],
  questions:[
    {id:'TEST-BANK-Q001',bank:'TEST-BANK',authority:'BANK-STUDIO',subjectId:'TEST-BANK-SUBJECT',chapterId:'TEST-BANK-CH01',learningObjective:'TEST-BANK.001',difficulty:3,type:'single-choice',status:'active',scored:true,content:{en:{question:'',choices:[],explanation:''},ko:{question:'2지선다도 정상 동작하는가?',choices:['예','아니오'],explanation:''}},answer:{correctChoice:0},tags:['scored'],media:[{type:'image',path:'assets/fig.png'}],source:{type:'user-pdf',fileName:'test.pdf',page:1,answerVerification:{status:'user-confirmed',confidence:'user'}},revision:{version:1,updatedAt:'2026-09-01'}},
    {id:'TEST-BANK-Q002',bank:'TEST-BANK',authority:'BANK-STUDIO',subjectId:'TEST-BANK-SUBJECT',chapterId:'TEST-BANK-CH01',learningObjective:'TEST-BANK.002',difficulty:3,type:'single-choice',status:'active',scored:false,content:{en:{question:'',choices:[],explanation:''},ko:{question:'정답 미확정 문항은 제외되는가?',choices:['A','B','C','D','E'],explanation:''}},answer:{correctChoice:null},tags:['review'],media:[],source:{type:'user-pdf',fileName:'test.pdf',page:2,answerVerification:{status:'review-required',confidence:'none'}},revision:{version:1,updatedAt:'2026-09-01'}}
  ]
};}
function manifest(version='1.1'){return {format:'alpbank',formatVersion:version,createdWith:'ALP Bank Studio 0.3.1',bankId:'TEST-BANK',version:'1.0.0',title:{ko:'테스트 문제은행',en:'Test Bank'},questionCount:2,scored:1,review:1,assetCount:1};}
function packageBytes(version='1.1'){return zip({'manifest.json':json(manifest(version)),'questions.json':json(bank()),'qa-report.json':json({result:'PASS'}),'assets/fig.png':new Uint8Array([137,80,78,71])});}

test('Bank Studio .alpbank 1.1 parses without forcing frozen bilingual/3-4 choice rules',async()=>{
  const parsed=await parseAlpBank(packageBytes());
  assert.equal(parsed.manifest.formatVersion,'1.1');assert.equal(parsed.bank.dataset.installSource,'alpbank');assert.equal(parsed.assets.length,1);
  assert.equal(parsed.bank.questions[0].status,'active');assert.equal(parsed.bank.questions[0].media[0].assetId,'assets/fig.png');
  assert.equal(parsed.bank.questions[1].status,'draft');assert.equal(parsed.bank.questions[1].answer.correctChoice,null);assert.equal(parsed.validation.counts.active,1);assert.equal(parsed.validation.counts.draft,1);
});

test('runtime profile keeps review questions unscored and QuestionEngine excludes them',()=>{
  const runtime=normalizeAlpBankRuntimeBank(bank()),validation=validateAlpBankRuntimeBank(runtime),contract=validateFrozenQuestionBank(runtime),engine=new QuestionEngine(runtime);
  assert.equal(validation.valid,true,validation.errors.join('\n'));assert.equal(contract.valid,true,contract.errors.join('\n'));assert.equal(contract.compatibility.reason,'alpbank-runtime-profile');
  assert.deepEqual(engine.questions.map(q=>q.id),['TEST-BANK-Q001']);assert.equal(engine.questions[0].content.ko.choices.length,2);assert.equal(runtime.questions[1].answer.correctChoice,null);
});

test('unsupported .alpbank format version is rejected',async()=>{await assert.rejects(()=>parseAlpBank(packageBytes('2.0')),/지원하지 않는 \.alpbank 버전/);});

test('unsafe archive traversal path is rejected',async()=>{const bytes=zip({'../manifest.json':json(manifest()),'questions.json':json(bank())});await assert.rejects(()=>parseAlpBank(bytes),/안전하지 않은 압축 경로/);});
