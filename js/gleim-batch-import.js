import {loadPdfJs} from './pdfjs-loader.js';
import {GLEIM_ATP_EXPECTED_TOTAL,GLEIM_ATP_UNITS,buildGleimQuestionBank,detectGleimStudyUnit,parseGleimStudyUnitText,validateGleimBatch} from './gleim-batch-engine.js';
import {putBankInBookshelf} from './bookshelf-store.js';

const $=id=>document.getElementById(id);
const filesByUnit=new Map();
const resultsByUnit=new Map();
let working=false;

const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const toast=message=>{const node=$('toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2800);};
const unitSpec=unit=>GLEIM_ATP_UNITS.find(row=>row.unit===unit);

function textLineFromItems(items=[]){let text='';for(const item of items){const value=String(item?.str??'');if(!value)continue;text+=value;text+=item.hasEOL?'\n':' ';}return text.replace(/[ \t]+\n/g,'\n').replace(/[ \t]{2,}/g,' ').trim();}
async function digest(file){const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return `sha256:${[...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`;}
function downloadJson(name,data){const blob=new Blob([`${JSON.stringify(data,null,2)}\n`],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);}
function setProgress(percent,text){$('progressWrap').classList.remove('hidden');$('progressBar').style.width=`${Math.max(0,Math.min(100,percent))}%`;$('progressText').textContent=text;}
function hideProgress(){if(!working)$('progressWrap').classList.add('hidden');}

function currentBatch(){return validateGleimBatch([...resultsByUnit.values()].map(row=>({...row,valid:row.valid&&row.validation?.valid===true})));}
function resultIssues(row){
  if(!row)return [];
  const issues=[];
  if(row.questions.length!==row.expectedQuestions)issues.push(`문항 수 ${row.questions.length}/${row.expectedQuestions}`);
  if(row.summary?.missing?.length)issues.push(`누락 번호 ${row.summary.missing.slice(0,8).join(', ')}${row.summary.missing.length>8?'…':''}`);
  if(row.summary?.duplicates?.length)issues.push(`중복 번호 ${row.summary.duplicates.join(', ')}`);
  if(row.summary?.issueQuestions?.length)issues.push(`구조 검수 ${row.summary.issueQuestions.length}문항`);
  if(row.validation&&!row.validation.valid)issues.push(row.validation.errors?.[0]||'은행 계약 오류');
  return issues;
}

function render(){
  const batch=currentBatch();
  $('fileSummary').textContent=`${filesByUnit.size} / 8개 선택`;
  $('totalCount').textContent=`${batch.total.toLocaleString()} / ${GLEIM_ATP_EXPECTED_TOTAL.toLocaleString()}`;
  const ready=batch.valid;
  $('batchBadge').textContent=working?'분석 중':ready?'1,006문항 검증 완료':resultsByUnit.size?'검증 필요':'파일 대기';
  $('batchBadge').className=`badge ${working?'working':ready?'ready':resultsByUnit.size?'error':''}`.trim();
  $('extractGleim').disabled=working||filesByUnit.size===0;
  $('saveGleim').disabled=working||!ready;
  $('downloadGleim').disabled=working||!ready;
  $('clearGleim').disabled=working;
  $('unitGrid').innerHTML=GLEIM_ATP_UNITS.map(spec=>{
    const file=filesByUnit.get(spec.unit),row=resultsByUnit.get(spec.unit),actual=row?.questions?.length||0,issues=resultIssues(row),status=row?(row.valid&&row.validation?.valid?'ready':'error'):'';
    const count=row?`${actual.toLocaleString()} <small>/ ${spec.expectedQuestions.toLocaleString()}</small>`:`<span class="unit-count"><small>예상 ${spec.expectedQuestions.toLocaleString()}문항</small></span>`;
    return `<article class="unit-card ${status}"><div class="unit-head"><strong>SU ${spec.unit}</strong><span>${status==='ready'?'검증 완료':row?'확인 필요':file?'분석 대기':'파일 없음'}</span></div><div>${escapeHtml(spec.title)}</div><div class="unit-count">${count}</div><div class="unit-file">${escapeHtml(file?.name||'PDF를 선택하세요')}</div>${issues.length?`<div class="unit-issues">${issues.map(escapeHtml).join('<br>')}</div>`:''}</article>`;
  }).join('');
  const messages=[];
  if(batch.missingUnits.length)messages.push(`미완료 단원: SU ${batch.missingUnits.join(', SU ')}`);
  if(batch.duplicateUnits.length)messages.push(`중복 단원: SU ${batch.duplicateUnits.join(', SU ')}`);
  if(batch.countMismatches.length)messages.push(`문항 수 불일치: ${batch.countMismatches.map(row=>`SU${row.unit} ${row.actual}/${row.expected}`).join(' · ')}`);
  if(ready)messages.push('8개 단원, 1,006문항, 정답/보기/해설/페이지 구조 검증을 통과했습니다.');
  $('batchIssues').textContent=messages.join(' ');
}

async function identifyFiles(event){
  const files=[...(event.target.files||[])];
  filesByUnit.clear();resultsByUnit.clear();
  const unknown=[],duplicates=[];
  for(const file of files){
    if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))continue;
    const unit=detectGleimStudyUnit('',{fileName:file.name});
    if(!unit){unknown.push(file.name);continue;}
    if(filesByUnit.has(unit)){duplicates.push(`SU ${unit}`);continue;}
    filesByUnit.set(unit,file);
  }
  render();
  if(unknown.length)toast(`단원을 식별하지 못한 파일: ${unknown.join(', ')}`);
  else if(duplicates.length)toast(`중복 파일: ${duplicates.join(', ')}`);
  else toast(`${filesByUnit.size}개 Gleim PDF를 준비했습니다.`);
}

async function extractFile(file,expectedUnit,pdfjs,{fileIndex,totalFiles}){
  const checksum=await digest(file);
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())});
  const document=await task.promise,pages=[];
  for(let pageNumber=1;pageNumber<=document.numPages;pageNumber+=1){
    const page=await document.getPage(pageNumber),content=await page.getTextContent(),text=textLineFromItems(content.items);
    pages.push(`--- Page ${pageNumber} ---\n${text}`);
    const unitProgress=pageNumber/document.numPages,percent=Math.round(((fileIndex+unitProgress)/totalFiles)*100);
    setProgress(percent,`SU ${expectedUnit} · ${pageNumber}/${document.numPages}페이지`);
  }
  const rawText=pages.join('\n\n'),detected=detectGleimStudyUnit(rawText,{fileName:file.name});
  if(detected!==expectedUnit)throw new Error(`${file.name}: 파일명은 SU ${expectedUnit}이지만 본문은 SU ${detected??'미확인'}로 감지되었습니다.`);
  const parsed=parseGleimStudyUnitText(rawText,{unit:expectedUnit,fileName:file.name});
  const built=buildGleimQuestionBank(parsed,{sourceFile:file.name,checksum});
  return {...parsed,bank:built.bank,validation:built.validation,checksum,sourceFile:file.name,valid:parsed.valid&&built.validation.valid};
}

async function extractAll(){
  if(!filesByUnit.size)return toast('먼저 Gleim PDF를 선택하세요.');
  working=true;resultsByUnit.clear();render();setProgress(1,'PDF.js 준비 중');
  try{
    const {module}=await loadPdfJs();
    const ordered=[...filesByUnit.entries()].sort((a,b)=>a[0]-b[0]);
    for(let index=0;index<ordered.length;index+=1){
      const [unit,file]=ordered[index];
      try{resultsByUnit.set(unit,await extractFile(file,unit,module,{fileIndex:index,totalFiles:ordered.length}));}
      catch(error){console.error(error);const spec=unitSpec(unit);resultsByUnit.set(unit,{unit,title:spec.title,expectedQuestions:spec.expectedQuestions,questions:[],summary:{missing:Array.from({length:spec.expectedQuestions},(_,i)=>i+1),duplicates:[],issueQuestions:[]},validation:{valid:false,errors:[error.message]},valid:false});}
      render();
    }
    const batch=currentBatch();
    if(batch.valid)toast('Gleim 8개 단원 1,006문항 검증을 완료했습니다.');
    else toast(`분석 완료: ${batch.total.toLocaleString()} / ${GLEIM_ATP_EXPECTED_TOTAL.toLocaleString()}문항. 오류를 확인하세요.`);
  }catch(error){console.error(error);toast(`Gleim 분석 실패: ${error.message}`);}
  finally{working=false;render();setTimeout(hideProgress,700);}
}

async function saveAll(){
  const batch=currentBatch();if(!batch.valid)return toast('1,006문항 검증을 통과해야 저장할 수 있습니다.');
  working=true;render();
  try{
    const ordered=[...resultsByUnit.values()].sort((a,b)=>a.unit-b.unit);
    for(let index=0;index<ordered.length;index+=1){const row=ordered[index];setProgress(Math.round((index/ordered.length)*100),`SU ${row.unit} 책장에 저장 중`);await putBankInBookshelf(row.bank,{collectionId:'Gleim'});}
    setProgress(100,'Gleim 컬렉션 저장 완료');toast('Gleim 8개 문제은행, 1,006문항을 책장에 저장했습니다.');setTimeout(()=>location.href='local-bank-manager.html',700);
  }catch(error){console.error(error);toast(`책장 저장 실패: ${error.message}`);}
  finally{working=false;render();}
}

function downloadBatch(){
  const batch=currentBatch();if(!batch.valid)return;
  const rows=[...resultsByUnit.values()].sort((a,b)=>a.unit-b.unit);
  downloadJson(`ALP-Gleim-ATP-2020-8-Units-${GLEIM_ATP_EXPECTED_TOTAL}.json`,{type:'alp-gleim-batch',schemaVersion:1,createdAt:new Date().toISOString(),collection:'Gleim',expectedTotal:GLEIM_ATP_EXPECTED_TOTAL,units:rows.map(row=>({unit:row.unit,expectedQuestions:row.expectedQuestions,sourceFile:row.sourceFile,checksum:row.checksum,bank:row.bank}))});
  toast('Gleim 1,006문항 배치 JSON을 저장했습니다.');
}

function clearAll(){filesByUnit.clear();resultsByUnit.clear();$('gleimPdfFiles').value='';$('progressWrap').classList.add('hidden');render();}

$('gleimPdfFiles').addEventListener('change',identifyFiles);$('extractGleim').addEventListener('click',extractAll);$('saveGleim').addEventListener('click',saveAll);$('downloadGleim').addEventListener('click',downloadBatch);$('clearGleim').addEventListener('click',clearAll);
render();
