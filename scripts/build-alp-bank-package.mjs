import path from 'node:path';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {validateFrozenQuestionBank} from '../js/question-bank-contract.js';
import {createStoredZip} from '../js/zip-store.js';

const ROOT=path.resolve(fileURLToPath(new URL('../',import.meta.url)));

function usage(){
  console.log(`ALP .alppack builder\n\nUsage:\n  node scripts/build-alp-bank-package.mjs \\\n    --bank <bank.json> [--bank <bank2.json>] \\\n    --package-id <id> --package-version <version> \\\n    --collection-id <id> --collection-name <name> \\\n    [--tag <tag>] [--report <report.json>] [--min-core <version>] \\\n    --out <file.alppack>\n`);
}

function parseArgs(values){
  const options={banks:[],tags:[],reports:[]};
  for(let index=0;index<values.length;index+=1){
    const key=values[index];
    if(key==='--help'||key==='-h'){options.help=true;continue;}
    const value=values[index+1];
    if(value===undefined)throw new Error(`${key} 뒤에 값이 필요합니다.`);
    if(key==='--bank')options.banks.push(value);
    else if(key==='--tag')options.tags.push(value);
    else if(key==='--report')options.reports.push(value);
    else if(key==='--package-id')options.packageId=value;
    else if(key==='--package-version')options.packageVersion=value;
    else if(key==='--collection-id')options.collectionId=value;
    else if(key==='--collection-name')options.collectionName=value;
    else if(key==='--min-core')options.minCoreVersion=value;
    else if(key==='--out')options.out=value;
    else throw new Error(`알 수 없는 옵션: ${key}`);
    index+=1;
  }
  return options;
}

const clean=value=>String(value||'').trim();
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const localizedTitle=bank=>bank?.dataset?.title?.ko||bank?.dataset?.title?.en||bank?.dataset?.id||'Question Bank';
const slugFile=value=>clean(value).replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'bank';
const unique=values=>[...new Set(values.map(clean).filter(Boolean))];

async function readProjectVersion(){
  try{return JSON.parse(await readFile(path.join(ROOT,'package.json'),'utf8')).version||'0.0.0';}catch{return '0.0.0';}
}

async function build(options){
  if(!options.banks.length)throw new Error('--bank가 하나 이상 필요합니다.');
  for(const field of ['packageId','packageVersion','collectionId','collectionName','out'])if(!clean(options[field]))throw new Error(`--${field.replace(/[A-Z]/g,m=>`-${m.toLowerCase()}`)} 값이 필요합니다.`);
  const files=[],manifestBanks=[],allTags=[...options.tags],seenIds=new Set();

  for(const input of options.banks){
    const absolute=path.resolve(input),raw=await readFile(absolute),bank=JSON.parse(raw.toString('utf8'));
    const validation=validateFrozenQuestionBank(bank);
    if(!validation.valid)throw new Error(`${input}: ${validation.errors[0]||'유효하지 않은 문제은행입니다.'}`);
    const id=clean(bank.dataset?.id);
    if(seenIds.has(id))throw new Error(`중복 bank id: ${id}`);
    seenIds.add(id);
    const dataName=`data/${slugFile(id)}.json`,hash=sha256(raw),tags=unique(bank.dataset?.tags||[]);
    allTags.push(...tags);
    manifestBanks.push({
      id,
      title:localizedTitle(bank),
      data:dataName,
      sha256:hash,
      questionCount:Array.isArray(bank.questions)?bank.questions.length:0,
      scoredQuestionCount:Array.isArray(bank.questions)?bank.questions.filter(question=>question?.scored!==false).length:0,
      reviewQuestionCount:Array.isArray(bank.questions)?bank.questions.filter(question=>question?.scored===false).length:0,
      tags
    });
    files.push({name:dataName,data:new Uint8Array(raw)});
  }

  for(const reportPath of options.reports){
    const absolute=path.resolve(reportPath),raw=await readFile(absolute),name=`reports/${slugFile(path.basename(reportPath))}`;
    files.push({name,data:new Uint8Array(raw)});
  }

  const manifest={
    type:'alp-question-bank-package',
    schemaVersion:1,
    packageId:clean(options.packageId),
    packageVersion:clean(options.packageVersion),
    createdAt:new Date().toISOString().slice(0,10),
    minCoreVersion:clean(options.minCoreVersion)||await readProjectVersion(),
    collection:{id:clean(options.collectionId),name:clean(options.collectionName)},
    tags:unique(allTags),
    banks:manifestBanks,
    installPolicy:{stableBankIds:true,stableQuestionIds:true,preserveProgressByBankAndQuestionId:true,createRecoverySnapshotBeforeReplace:true,verifySha256BeforeInstall:true}
  };
  files.unshift({name:'alp-pack.json',data:`${JSON.stringify(manifest,null,2)}\n`});
  const archive=await createStoredZip(files,{date:new Date(`${manifest.createdAt}T00:00:00`)}),output=path.resolve(options.out);
  await mkdir(path.dirname(output),{recursive:true});
  await writeFile(output,new Uint8Array(await archive.arrayBuffer()));
  return {output,manifest,size:(await readFile(output)).length};
}

async function main(){
  const options=parseArgs(process.argv.slice(2));
  if(options.help){usage();return;}
  const result=await build(options);
  console.log(`[ALP] .alppack 생성 완료: ${result.output}`);
  console.log(`[ALP] ${result.manifest.banks.length} bank · ${result.manifest.banks.reduce((sum,bank)=>sum+bank.questionCount,0)} questions · ${result.size} bytes`);
  console.log(`[ALP] Collection: ${result.manifest.collection.name} · Tags: ${result.manifest.tags.join(', ')||'-'}`);
}

main().catch(error=>{console.error(`[ALP] package build failed: ${error.message}`);process.exitCode=1;});
