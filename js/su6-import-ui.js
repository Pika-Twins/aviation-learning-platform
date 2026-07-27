import {splitSu6Intermediate} from './su6-intermediate-import.js';

const input=document.querySelector('#su6IntermediateInput');
const status=document.querySelector('#su6ImportStatus');
const downloads=document.querySelector('#su6BatchDownloads');

function downloadJson(filename,value){
  const blob=new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),0);
}

function renderResult(result){
  status.dataset.tone='success';
  status.textContent=`SU6 ${result.summary.questions}/104문제 확인 · ${result.summary.files}개 Golden 배치 생성 준비 완료`;
  downloads.innerHTML='';
  for(const batch of result.batches){
    const button=document.createElement('button');
    button.type='button';button.className='btn btn-secondary';
    button.textContent=`${batch.document.dataset.title.ko} 다운로드`;
    button.addEventListener('click',()=>downloadJson(batch.file,batch.document));
    downloads.append(button);
  }
  const all=document.createElement('button');
  all.type='button';all.className='btn btn-primary';all.textContent='5개 배치 모두 다운로드';
  all.addEventListener('click',()=>result.batches.forEach((batch,index)=>setTimeout(()=>downloadJson(batch.file,batch.document),index*120)));
  downloads.prepend(all);
}

async function handleFile(file){
  status.dataset.tone='info';status.textContent='SU6 원본 JSON을 검사하는 중입니다.';downloads.innerHTML='';
  try{
    const document=JSON.parse(await file.text());
    const result=splitSu6Intermediate(document,{strict:true});
    renderResult(result);
    window.dispatchEvent(new CustomEvent('alp:announce',{detail:{message:'SU6 104문제 Golden 배치 생성 준비가 완료되었습니다.'}}));
  }catch(error){
    status.dataset.tone='error';status.textContent=`SU6 변환 실패: ${error.message}`;
  }
}

if(input){
  input.addEventListener('change',()=>{const [file]=input.files||[];if(file)handleFile(file);});
}
