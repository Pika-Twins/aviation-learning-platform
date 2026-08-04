import {savePdfTableDataHandoff} from './pdf-table-data-handoff.js';

const INTAKE_KEY='alp-pdf-intake-v1';
const $=id=>document.getElementById(id);

function readJson(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function datasetJson(name){try{return JSON.parse($('pdfPageCanvas')?.dataset?.[name]||'null');}catch{return null;}}
function selectedTable(){const selected=datasetJson('structureAssist')?.selectedTarget;return selected?.kind==='table'?selected:null;}
function toast(message,tone='info'){dispatchEvent(new CustomEvent('alp:toast',{detail:{message,tone}}));}
function pageBlob(){return new Promise((resolve,reject)=>$('pdfPageCanvas').toBlob(blob=>blob?resolve(blob):reject(new Error('페이지 PNG 생성에 실패했습니다.')),'image/png'));}
function safeBase(value=''){return String(value||'pdf').replace(/\.pdf$/i,'').replace(/[^A-Za-z0-9가-힣._-]+/g,'-').replace(/^-|-$/g,'')||'pdf';}

function ensureButton(){
  let button=$('sendToTableData');if(button)return button;
  const anchor=$('clearStructureSelection'),section=anchor?.closest('.structure-assist-controls');if(!section)return null;
  button=document.createElement('button');button.id='sendToTableData';button.className='btn btn-primary';button.type='button';button.disabled=true;button.textContent='표를 선택해 데이터 추출';anchor.insertAdjacentElement('afterend',button);
  button.addEventListener('click',()=>send().catch(error=>toast(error.message||'표 데이터 전달에 실패했습니다.','warning')));return button;
}

function refresh(){
  const button=ensureButton();if(!button)return;const table=selectedTable(),rendered=Boolean($('renderEmpty')?.classList.contains('hidden'));
  button.disabled=!rendered||!table;button.textContent=table?`${table.label||'선택 표'} 데이터 추출`:'표를 선택해 데이터 추출';
}

async function send(){
  const table=selectedTable();if(!table){toast('Structure Assist에서 표 후보를 선택하세요.','warning');return;}
  const canvas=$('pdfPageCanvas'),pageNumber=Math.max(1,Number($('pageNumber')?.value)||1),intake=readJson(INTAKE_KEY)?.intake||{},source=intake.source||{},blob=await pageBlob();
  const record=await savePdfTableDataHandoff({
    blob,fileName:`${safeBase(source.fileName)}-page-${pageNumber}-table.png`,table,textLayout:datasetJson('pdfTextLayout')||{},
    source:{pdfFileName:source.fileName||'',pdfChecksum:source.checksum||'',pageNumber,pageCount:Math.max(pageNumber,Number(String($('pageCount')?.textContent||'').replace(/\D/g,''))||pageNumber),renderedWidth:canvas.width,renderedHeight:canvas.height,intakeId:intake.intakeId||''},
    returnUrl:`pdf-page-render.html?page=${pageNumber}`
  });
  location.href=`pdf-table-data.html?handoff=${encodeURIComponent(record.id)}`;
}

function bind(){
  ensureButton();addEventListener('alp:pdf-structure-state',refresh);addEventListener('alp:pdf-page-rendered',refresh);addEventListener('alp:pdf-layout-applied',refresh);refresh();
}

document.addEventListener('DOMContentLoaded',bind);
