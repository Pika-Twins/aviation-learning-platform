import {IMPORT_HANDOFF_STORAGE_KEY} from './pdf-review-engine.js';

function readHandoff(){try{return JSON.parse(localStorage.getItem(IMPORT_HANDOFF_STORAGE_KEY)||'null');}catch{return null;}}
function assignFile(input,file){
  try{const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;return true;}catch{
    try{Object.defineProperty(input,'files',{configurable:true,value:[file]});return true;}catch{return false;}
  }
}
function applyHandoff(){
  const handoff=readHandoff(),input=document.getElementById('importPreviewInput');
  if(!handoff?.payload?.questions?.length||!input)return;
  const file=new File([JSON.stringify(handoff.payload,null,2)],handoff.fileName||'pdf-review-import.json',{type:'application/json',lastModified:Date.now()});
  if(!assignFile(input,file)){const status=document.getElementById('manifestState');if(status)status.textContent='자동 전달 실패';return;}
  input.dispatchEvent(new Event('change',{bubbles:true}));
  localStorage.removeItem(IMPORT_HANDOFF_STORAGE_KEY);
  const status=document.getElementById('manifestState');if(status)status.textContent='PDF Review 자동 로드';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(applyHandoff,0));else setTimeout(applyHandoff,0);
