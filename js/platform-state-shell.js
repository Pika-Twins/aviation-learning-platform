const DEFAULT_EMPTY={title:'표시할 내용이 없습니다',message:'필터를 변경하거나 데이터를 추가한 뒤 다시 확인하세요.'};

export function normalizeEmptyState(input={}){
  return {
    title:String(input.title||DEFAULT_EMPTY.title),
    message:String(input.message||DEFAULT_EMPTY.message),
    actionLabel:String(input.actionLabel||''),
    actionHref:String(input.actionHref||'')
  };
}

export function renderEmptyState(container,input={}){
  if(!container)return;
  const state=normalizeEmptyState(input);
  container.innerHTML='';
  const section=document.createElement('section');
  section.className='alp-state-card';
  section.setAttribute('role','status');
  const title=document.createElement('h2');title.textContent=state.title;
  const message=document.createElement('p');message.textContent=state.message;
  section.append(title,message);
  if(state.actionLabel&&state.actionHref){
    const link=document.createElement('a');link.className='btn btn-primary';link.href=state.actionHref;link.textContent=state.actionLabel;section.append(link);
  }
  container.replaceChildren(section);
}

function ensureStyles(){
  if(document.querySelector('link[href="css/platform-state.css"]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href='css/platform-state.css';document.head.append(link);
}

function ensureOfflineBanner(){
  let banner=document.getElementById('alpOfflineBanner');
  if(banner)return banner;
  banner=document.createElement('div');
  banner.id='alpOfflineBanner';banner.className='alp-offline-banner';banner.setAttribute('role','status');banner.hidden=true;
  banner.innerHTML='<strong>오프라인 모드</strong><span>저장된 데이터와 캐시된 화면을 사용하고 있습니다.</span>';
  document.body.prepend(banner);
  return banner;
}

function setOnlineState(){
  const offline=!navigator.onLine;
  document.documentElement.classList.toggle('alp-offline',offline);
  const banner=ensureOfflineBanner();banner.hidden=!offline;
  window.dispatchEvent(new CustomEvent('alp:announce',{detail:{message:offline?'오프라인 모드입니다.':'온라인 연결이 복구되었습니다.'}}));
}

function upgradeEmptyStates(){
  document.querySelectorAll('.empty-state').forEach(element=>{
    element.setAttribute('role','status');
    element.setAttribute('aria-live','polite');
  });
}

function initialize(){
  ensureStyles();ensureOfflineBanner();setOnlineState();upgradeEmptyStates();
  window.addEventListener('online',setOnlineState);
  window.addEventListener('offline',setOnlineState);
  new MutationObserver(upgradeEmptyStates).observe(document.body,{childList:true,subtree:true});
  window.AlpState={renderEmptyState,normalizeEmptyState};
}

if(typeof document!=='undefined'){
  ensureStyles();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});
  else initialize();
}
