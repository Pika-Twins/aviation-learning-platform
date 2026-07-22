const JSON_PATH_RE=/\.(json)(?:$|\?)/i;
let pendingFetches=0;
let toastTimer=null;

export function normalizeToastDetail(detail={}){
  if(typeof detail==='string') return {message:detail,tone:'info',duration:2600};
  return {message:String(detail.message||''),tone:['info','success','warning','error'].includes(detail.tone)?detail.tone:'info',duration:Math.max(1200,Math.min(8000,Number(detail.duration)||2600))};
}

function ensureStyles(){
  if(document.querySelector('link[href="css/ux.css"]')) return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/ux.css';document.head.append(link);
}

function ensureToast(){
  let toast=document.getElementById('alpGlobalToast');
  if(toast) return toast;
  toast=document.createElement('div');toast.id='alpGlobalToast';toast.className='alp-global-toast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.hidden=true;document.body.append(toast);return toast;
}

export function showToast(detail){
  const value=normalizeToastDetail(detail);if(!value.message) return;
  const toast=ensureToast();toast.dataset.tone=value.tone;toast.textContent=value.message;toast.hidden=false;requestAnimationFrame(()=>toast.classList.add('show'));
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.classList.remove('show');setTimeout(()=>{toast.hidden=true;},180);},value.duration);
  window.dispatchEvent(new CustomEvent('alp:announce',{detail:{message:value.message}}));
}

function ensureConfirmDialog(){
  let dialog=document.getElementById('alpConfirmDialog');if(dialog) return dialog;
  dialog=document.createElement('dialog');dialog.id='alpConfirmDialog';dialog.className='alp-confirm-dialog';
  dialog.innerHTML='<div class="alp-confirm-content"><p class="eyebrow dark">CONFIRM</p><h2 id="alpConfirmTitle">확인</h2><p id="alpConfirmMessage"></p><div class="alp-confirm-actions"><button class="btn btn-secondary" data-cancel type="button">취소</button><button class="btn btn-primary" data-confirm type="button">확인</button></div></div>';
  document.body.append(dialog);return dialog;
}

export function confirmAction({title='확인',message='',confirmLabel='확인',cancelLabel='취소',danger=false}={}){
  const dialog=ensureConfirmDialog();dialog.querySelector('#alpConfirmTitle').textContent=title;dialog.querySelector('#alpConfirmMessage').textContent=message;const ok=dialog.querySelector('[data-confirm]');const cancel=dialog.querySelector('[data-cancel]');ok.textContent=confirmLabel;cancel.textContent=cancelLabel;ok.className=`btn ${danger?'btn-danger':'btn-primary'}`;
  return new Promise(resolve=>{const finish=value=>{ok.removeEventListener('click',onOk);cancel.removeEventListener('click',onCancel);dialog.removeEventListener('cancel',onCancel);if(dialog.open)dialog.close();resolve(value);};const onOk=()=>finish(true);const onCancel=event=>{event?.preventDefault?.();finish(false);};ok.addEventListener('click',onOk);cancel.addEventListener('click',onCancel);dialog.addEventListener('cancel',onCancel);dialog.showModal();});
}

function patchFetchLoading(){
  if(globalThis.__alpFetchPatched||typeof globalThis.fetch!=='function') return;globalThis.__alpFetchPatched=true;const original=globalThis.fetch.bind(globalThis);
  globalThis.fetch=async(input,init)=>{const url=typeof input==='string'?input:input?.url||'';const track=JSON_PATH_RE.test(url)&&(!/^https?:/i.test(url)||new URL(url,location.href).origin===location.origin);if(track){pendingFetches+=1;window.dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:true,message:'학습 데이터를 불러오는 중입니다.'}}));}
    try{return await original(input,init);}finally{if(track){pendingFetches=Math.max(0,pendingFetches-1);if(!pendingFetches)window.dispatchEvent(new CustomEvent('alp:loading',{detail:{loading:false}}));}}
  };
}

function initialize(){ensureStyles();ensureToast();ensureConfirmDialog();patchFetchLoading();window.addEventListener('alp:toast',event=>showToast(event.detail));window.addEventListener('alp:confirm',async event=>{const result=await confirmAction(event.detail||{});event.detail?.resolve?.(result);});}

if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();}
