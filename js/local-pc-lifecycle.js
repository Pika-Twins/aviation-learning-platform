const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','::1']);
const PING_PATH='/__alp_client/ping';
const CLOSE_PATH='/__alp_client/close';
const HEARTBEAT_MS=3000;
const SESSION_QUERY='alpLocalSession';
const LIFECYCLE_SCRIPT='<script type="module" src="/js/local-pc-lifecycle.js"></script>';

function createClientId(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  return `alp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lifecycleUrl(path,clientId){return `${path}?id=${encodeURIComponent(clientId)}`;}
function localUrl(value,locationImpl){
  try{const url=new URL(value,locationImpl.href);return url.origin===locationImpl.origin?url:null;}catch{return null;}
}

export async function patchCachedHtml({cacheStorageImpl=globalThis.caches,locationImpl=globalThis.location}={}){
  if(!cacheStorageImpl||!locationImpl||!LOOPBACK_HOSTS.has(locationImpl.hostname))return 0;
  let patched=0;
  try{
    const cacheNames=await cacheStorageImpl.keys();
    for(const cacheName of cacheNames){
      const cache=await cacheStorageImpl.open(cacheName),requests=await cache.keys();
      for(const request of requests){
        const url=localUrl(request.url,locationImpl);
        if(!url)continue;
        const pathname=url.pathname.toLowerCase();
        if(pathname!=='/'&&!pathname.endsWith('.html'))continue;
        const response=await cache.match(request);
        if(!response?.ok)continue;
        const contentType=response.headers.get('content-type')||'';
        if(contentType&&!contentType.includes('text/html'))continue;
        const text=await response.clone().text();
        if(text.includes('/js/local-pc-lifecycle.js'))continue;
        const body=/<\/body\s*>/i.test(text)?text.replace(/<\/body\s*>/i,`${LIFECYCLE_SCRIPT}\n</body>`):`${text}\n${LIFECYCLE_SCRIPT}\n`;
        const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('content-encoding');
        await cache.put(request,new Response(body,{status:response.status,statusText:response.statusText,headers}));
        patched+=1;
      }
    }
  }catch(error){console.debug?.('ALP lifecycle cache patch skipped',error);}
  return patched;
}

export function decorateLocalNavigation({windowImpl=globalThis.window,documentImpl=globalThis.document,sessionToken=createClientId()}={}){
  if(!windowImpl||!documentImpl||!LOOPBACK_HOSTS.has(windowImpl.location?.hostname))return ()=>{};
  const decorate=event=>{
    const anchor=event.target?.closest?.('a[href]');
    if(!anchor||anchor.hasAttribute('download'))return;
    const url=localUrl(anchor.href,windowImpl.location);
    if(!url||url.pathname.startsWith('/__alp_'))return;
    if(!url.searchParams.has(SESSION_QUERY))url.searchParams.set(SESSION_QUERY,sessionToken);
    anchor.href=url.href;
  };
  documentImpl.addEventListener('click',decorate,true);
  documentImpl.addEventListener('auxclick',decorate,true);
  return ()=>{documentImpl.removeEventListener('click',decorate,true);documentImpl.removeEventListener('auxclick',decorate,true);};
}

export function startLocalPcLifecycle({windowImpl=globalThis.window,documentImpl=globalThis.document,fetchImpl=globalThis.fetch,navigatorImpl=globalThis.navigator,cacheStorageImpl=globalThis.caches,setIntervalImpl=globalThis.setInterval,clearIntervalImpl=globalThis.clearInterval}={}){
  if(!windowImpl||!LOOPBACK_HOSTS.has(windowImpl.location?.hostname)||typeof fetchImpl!=='function')return null;
  const clientId=createClientId(),removeNavigationDecorator=decorateLocalNavigation({windowImpl,documentImpl,sessionToken:clientId});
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
  void patchCachedHtml({cacheStorageImpl,locationImpl:windowImpl.location});
  start();
  return {clientId,ping,start,stop,destroy(){stop();removeNavigationDecorator();}};
}

startLocalPcLifecycle();
