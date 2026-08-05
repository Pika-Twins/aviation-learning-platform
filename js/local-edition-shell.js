import {restoreLocalEditionBackup,validateLocalEditionBackup} from './local-edition-backup-engine.js';

const restoreInput=document.getElementById('restoreDataInput');
const resumeContainer=document.getElementById('resumeSessions');
const resumeLink=document.getElementById('primaryResumeLink');
const toastNode=document.getElementById('platformToast');

function toast(message){if(!toastNode)return;toastNode.textContent=message;toastNode.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>toastNode.classList.remove('show'),2600);}

function normalizeEmptyResumeLink(){
  if(!resumeContainer||!resumeLink||resumeContainer.children.length)return;
  if(resumeLink.href.includes('golden-airspace')){resumeLink.href='platform.html#banks';resumeLink.textContent='문제은행 선택';}
}

if(resumeContainer){new MutationObserver(normalizeEmptyResumeLink).observe(resumeContainer,{childList:true});queueMicrotask(normalizeEmptyResumeLink);setTimeout(normalizeEmptyResumeLink,500);}

restoreInput?.addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
    if(file.size>25*1024*1024)throw new Error('백업 파일이 25MB 제한을 초과합니다.');
    const serialized=await file.text(),payload=JSON.parse(serialized),validation=validateLocalEditionBackup(payload,{serialized});
    if(!validation.valid)throw new Error(validation.errors[0]);
    const summary=validation.normalized.summary,message=`백업 ${summary.answers}개 풀이 · 오답 ${summary.wrong}개 · 즐겨찾기 ${summary.favorites}개를 복원합니다. 현재 기록은 교체됩니다.`;
    if(!globalThis.confirm(message)){event.target.value='';return;}
    restoreLocalEditionBackup(payload,localStorage);toast('백업을 복원했습니다. 화면을 다시 불러옵니다.');setTimeout(()=>location.reload(),450);
  }catch(error){toast(`복원 실패: ${error.message}`);event.target.value='';}
});
