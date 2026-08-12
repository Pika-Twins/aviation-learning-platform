const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','::1']);
const PING_PATH='/__alp_client/ping';
const CLOSE_PATH='/__alp_client/close';
const HEARTBEAT_MS=3000;

function createClientId(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  return `alp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lifecycleUrl(path,clientId){return `${path}?id=${encodeURIComponent(clientId)}`;}

export function startLocalPcLifecycle({windowImpl=globalThis.window,fetchImpl=globalThis.fetch,navigatorImpl=globalThis.navigator,setIntervalImpl=globalThis.setInterval,clearIntervalImpl=globalThis.clearInterval}={}){
  if(!windowImpl||!LOOPBACK_HOSTS.has(windowImpl.location?.hostname)||typeof fetchImpl!=='function')return null;
  const clientId=createClientId();
  let timer=null,active=false;

  const ping=async()=>{
    if(!active)return false;
    try{
      const response=await fetchImpl(lifecycleUrl(PING_PATH,clientId),{method:'POST',cache:'no-store',credentials:'same-origin',keepalive:true});
      return response.ok;
    }catch{return false;}
  };

  const start=()=>{
    if(active)return;
    active=true;
    void ping();
    timer=setIntervalImpl(()=>{void ping();},HEARTBEAT_MS);
  };

  const stop=()=>{
    if(!active)return;
    active=false;
    if(timer!==null){clearIntervalImpl(timer);timer=null;}
    const url=lifecycleUrl(CLOSE_PATH,clientId);
    try{
      if(navigatorImpl?.sendBeacon?.(url,''))return;
    }catch{}
    try{void fetchImpl(url,{method:'POST',cache:'no-store',credentials:'same-origin',keepalive:true});}catch{}
  };

  windowImpl.addEventListener('pagehide',stop);
  windowImpl.addEventListener('beforeunload',stop);
  windowImpl.addEventListener('pageshow',start);
  start();
  return {clientId,ping,start,stop};
}

startLocalPcLifecycle();
