const JSON_PATH_RE=/\.(json)(?:$|\?)/i;
let pendingFetches=0;
let toastTimer=null;
let toastHideTimer=null;
let toastActive=false;
const toastQueue=[];

export function normalizeToastDetail(detail={}){
  if(typeof detail==='string') return {message:detail,tone:'info',duration:2600,id:detail};
  const message=String(detail.message||'');
  return {message,tone:['info','success','warning','error'].includes(detail.tone)?detail.tone:'info',duration:Math.max(1200,Math.min(8000,Number(detail.duration)||2600)),id:String(detail.id||message),actionLabel:String(detail.actionLabel||''),action:null};
}

export function enqueueToast(queue=[],detail={}){
  const item=normalizeToastDetail(detail);
  if(!item.message) return queue;
  const last=queue.at(-1);
  if(last?.id===item.id||last?.message===item.message) return queue;
  return [...queue,item];
}

function ensureStyles(){
  if(document.querySelector('link[href="css/ux.css"]')) return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/ux.css';document.head.append(link);
}

function ensureToast(){
  let toast=document.getElementById('alpGlobalToast');
  if(toast) return toast;
  toast=document.createElement('div');toast.id='alpGlobalToast';toast.className='alp-global-toast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');toast.hidden=true;toast.innerHTML='<span data-message></span><button data-action type="button" hidden></button>';document.body.append(toast);return toast;
}

function hideCurrentToast(){
  const toast=ensureToast();
  clearTimeout(toastTimer);clearTimeout(toastHideTimer);
  toast.classList.remove('show');
  toastHideTimer=setTimeout(()=>{toast.hidden=true;toastActive=false;playNextToast();},180);
}

function playNextToast(){
  if(toastActive||!toastQueue.length) return;
  const value=toastQueue.shift();
  const toast=ensureToast();
  const message=toast.querySelector('[data-message]');
  const action=toast.querySelector('[data-action]');
  toastActive=true;toast.dataset.tone=value.tone;message.textContent=value.message;action.hidden=!value.actionLabel;action.textContent=value.actionLabel;
  action.onclick=()=>{try{value.action?.();}finally{hideCurrentToast();}};
  toast.hidden=false;requestAnimationFrame(()=>toast.classList.add('show'));
  toastTimer=setTimeout(hideCurrentToast,value.duration);
  window.dispatchEvent(new CustomEvent('alp:announce',{detail:{message:value.message}}));
}

export function showToast(detail){
  const value=normalizeToastDetail(detail);
  if(typeof detail==='object'&&typeof detail.action==='function') value.action=detail.action;
  const next=enqueueToast(toastQueue,value);
  toastQueue.splice(0,toastQueue.length,...next);
  playNextToast();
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

function watchServiceWorkerUpdates(){
  if(!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then(registration=>{
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;if(!worker)return;
      worker.addEventListener('statechange',()=>{
        if(worker.state!=='installed'||!navigator.serviceWorker.controller)return;
        showToast({id:'sw-update',message:'새 버전을 사용할 수 있습니다.',tone:'info',duration:8000,actionLabel:'업데이트',action:()=>{worker.postMessage({type:'SKIP_WAITING'});location.reload();}});
      });
    });
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>window.dispatchEvent(new CustomEvent('alp:announce',{detail:{message:'새 버전이 적용되었습니다.'}})));
}

function initialize(){ensureStyles();ensureToast();ensureConfirmDialog();patchFetchLoading();watchServiceWorkerUpdates();window.addEventListener('alp:toast',event=>showToast(event.detail));window.addEventListener('alp:confirm',async event=>{const result=await confirmAction(event.detail||{});event.detail?.resolve?.(result);});}

if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();}
