import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {mkdir,readFile,rename,rm,stat,writeFile} from 'node:fs/promises';

export const DEFAULT_LOCAL_PORT=4173;
export const LOCAL_SERVER_HOST='127.0.0.1';
export const LOCAL_SERVER_HEALTH_PATH='/__alp_health';
export const LOCAL_SERVER_CLIENT_PING_PATH='/__alp_client/ping';
export const LOCAL_SERVER_CLIENT_CLOSE_PATH='/__alp_client/close';
export const LOCAL_SERVER_STATE_DIRECTORY='.alp-local';
export const LOCAL_SERVER_STATE_FILE='server.json';
export const DEFAULT_CLIENT_TIMEOUT_MS=8000;
export const DEFAULT_EMPTY_GRACE_MS=2000;
export const DEFAULT_LIFECYCLE_POLL_MS=500;

const MIME_TYPES=new Map([
  ['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],['.mjs','text/javascript; charset=utf-8'],
  ['.css','text/css; charset=utf-8'],['.json','application/json; charset=utf-8'],['.txt','text/plain; charset=utf-8'],
  ['.png','image/png'],['.jpg','image/jpeg'],['.jpeg','image/jpeg'],['.svg','image/svg+xml'],['.ico','image/x-icon'],
  ['.woff','font/woff'],['.woff2','font/woff2'],['.pdf','application/pdf'],['.wasm','application/wasm'],['.map','application/json; charset=utf-8']
]);

const LIFECYCLE_SCRIPT_TAG='<script type="module" src="/js/local-pc-lifecycle.js"></script>';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const normalizedRoot=value=>path.resolve(value);
const positiveMs=(value,fallback)=>Number.isFinite(Number(value))&&Number(value)>0?Number(value):fallback;

export function validateLocalPort(value){
  const port=Number(value);
  if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('포트는 1024부터 65535 사이의 정수여야 합니다.');
  return port;
}

export function stateFilePath(root){return path.join(normalizedRoot(root),LOCAL_SERVER_STATE_DIRECTORY,LOCAL_SERVER_STATE_FILE);}

export async function readLocalServerState(root){
  try{return JSON.parse(await readFile(stateFilePath(root),'utf8'));}catch{return null;}
}

async function writeLocalServerState(root,state){
  const target=stateFilePath(root),directory=path.dirname(target),temporary=path.join(directory,`${LOCAL_SERVER_STATE_FILE}.${process.pid}.tmp`);
  await mkdir(directory,{recursive:true});
  await writeFile(temporary,`${JSON.stringify(state,null,2)}\n`,'utf8');
  await rm(target,{force:true});
  await rename(temporary,target);
}

export async function removeLocalServerState(root,{pid=null,origin=null}={}){
  const current=await readLocalServerState(root);
  if(current&&pid!==null&&Number(current.pid)!==Number(pid))return false;
  if(current&&origin&&current.origin!==origin)return false;
  await rm(stateFilePath(root),{force:true});
  return true;
}

function responseHeaders(type){
  return {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
}

function writeJson(response,status,value,method='GET'){
  const body=Buffer.from(`${JSON.stringify(value,null,2)}\n`);
  response.writeHead(status,{...responseHeaders('application/json; charset=utf-8'),'Content-Length':body.length});
  response.end(method==='HEAD'?undefined:body);
}

function rejectHiddenPath(pathname){
  return pathname.split('/').filter(Boolean).some(segment=>segment.startsWith('.'));
}

function resolveRequestTarget(root,requestUrl){
  const rawPath=String(requestUrl||'/').split('?')[0];
  if(/%2e/i.test(rawPath))return {error:403};
  let pathname;
  try{pathname=decodeURIComponent(new URL(requestUrl||'/','http://127.0.0.1').pathname);}catch{return {error:400};}
  if(pathname==='/')pathname='/platform.html';
  if(pathname.includes('\0')||rejectHiddenPath(pathname))return {error:403};
  const target=path.resolve(root,`.${pathname}`),base=normalizedRoot(root);
  if(target!==base&&!target.startsWith(`${base}${path.sep}`))return {error:403};
  return {target,pathname};
}

function validClientId(value){return typeof value==='string'&&/^[A-Za-z0-9._:-]{1,160}$/.test(value);}

export function createLocalClientTracker({clientTimeoutMs=DEFAULT_CLIENT_TIMEOUT_MS,emptyGraceMs=DEFAULT_EMPTY_GRACE_MS,nowImpl=Date.now}={}){
  const timeout=positiveMs(clientTimeoutMs,DEFAULT_CLIENT_TIMEOUT_MS),grace=positiveMs(emptyGraceMs,DEFAULT_EMPTY_GRACE_MS),clients=new Map();
  let everSeen=false,emptySince=null;
  const markEmpty=timestamp=>{if(everSeen&&clients.size===0&&emptySince===null)emptySince=timestamp;};
  const sweep=timestamp=>{
    for(const [id,lastSeen] of clients){if(timestamp-lastSeen>timeout)clients.delete(id);}
    if(clients.size===0)markEmpty(timestamp);else emptySince=null;
  };
  return {
    touch(id){if(!validClientId(id))return false;const timestamp=nowImpl();clients.set(id,timestamp);everSeen=true;emptySince=null;return true;},
    remove(id){if(!validClientId(id))return false;clients.delete(id);markEmpty(nowImpl());return true;},
    shouldShutdown(){const timestamp=nowImpl();sweep(timestamp);return everSeen&&clients.size===0&&emptySince!==null&&timestamp-emptySince>=grace;},
    snapshot(){const timestamp=nowImpl();sweep(timestamp);return {everSeen,activeClients:clients.size,emptySince};}
  };
}

function injectLifecycleScript(body){
  const text=body.toString('utf8');
  if(text.includes('/js/local-pc-lifecycle.js'))return body;
  if(/<\/body\s*>/i.test(text))return Buffer.from(text.replace(/<\/body\s*>/i,`${LIFECYCLE_SCRIPT_TAG}\n</body>`));
  return Buffer.from(`${text}\n${LIFECYCLE_SCRIPT_TAG}\n`);
}

export function buildBrowserCommand(url,platform=process.platform){
  if(platform==='win32')return {command:'cmd',args:['/d','/s','/c','start','',url]};
  if(platform==='darwin')return {command:'open',args:[url]};
  return {command:'xdg-open',args:[url]};
}

export function openSystemBrowser(url,{platform=process.platform,spawnImpl=spawn}={}){
  const command=buildBrowserCommand(url,platform),child=spawnImpl(command.command,command.args,{detached:true,stdio:'ignore',windowsHide:true});
  child.once?.('error',()=>{});
  child.unref?.();
  return command;
}

export async function probeLocalServer(origin,{timeoutMs=1500}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetch(`${origin}${LOCAL_SERVER_HEALTH_PATH}`,{signal:controller.signal,cache:'no-store'});
    if(!response.ok)return null;
    const payload=await response.json();
    return payload?.type==='alp-local-server'?payload:null;
  }catch{return null;}finally{clearTimeout(timer);}
}

export async function findExistingLocalServer(root,{port=DEFAULT_LOCAL_PORT}={}){
  const base=normalizedRoot(root),state=await readLocalServerState(base),origins=[];
  if(state?.origin)origins.push(state.origin);
  origins.push(`http://${LOCAL_SERVER_HOST}:${validateLocalPort(port)}`);
  for(const origin of [...new Set(origins)]){
    const health=await probeLocalServer(origin);
    if(health&&normalizedRoot(health.root)===base)return {origin,health};
  }
  return null;
}

export async function startLocalPcServer({root,port=DEFAULT_LOCAL_PORT,writeState=true,autoCloseOnLastClient=false,clientTimeoutMs=DEFAULT_CLIENT_TIMEOUT_MS,emptyGraceMs=DEFAULT_EMPTY_GRACE_MS,lifecyclePollMs=DEFAULT_LIFECYCLE_POLL_MS}={}){
  const base=normalizedRoot(root||process.cwd()),requestedPort=port===0?0:validateLocalPort(port),startedAt=new Date().toISOString();
  const lifecycleEnabled=Boolean(autoCloseOnLastClient),tracker=createLocalClientTracker({clientTimeoutMs,emptyGraceMs});
  let health=null;
  const server=http.createServer(async(request,response)=>{
    const method=request.method||'GET',requestUrl=request.url||'/';
    let parsedUrl;
    try{parsedUrl=new URL(requestUrl,'http://127.0.0.1');}catch{response.writeHead(400,responseHeaders('text/plain; charset=utf-8'));response.end('Bad request');return;}
    const requestPath=parsedUrl.pathname;

    if(requestPath===LOCAL_SERVER_CLIENT_PING_PATH||requestPath===LOCAL_SERVER_CLIENT_CLOSE_PATH){
      if(!lifecycleEnabled){response.writeHead(404,responseHeaders('text/plain; charset=utf-8'));response.end('Not found');return;}
      if(method!=='POST'){response.writeHead(405,{Allow:'POST'});response.end();return;}
      const requestOrigin=request.headers.origin;
      if(requestOrigin&&health?.origin&&requestOrigin!==health.origin){response.writeHead(403,responseHeaders('text/plain; charset=utf-8'));response.end('Forbidden');return;}
      const id=parsedUrl.searchParams.get('id')||'';
      const accepted=requestPath===LOCAL_SERVER_CLIENT_PING_PATH?tracker.touch(id):tracker.remove(id);
      if(!accepted){writeJson(response,400,{ok:false,error:'invalid-client-id'},method);return;}
      writeJson(response,200,{ok:true,...tracker.snapshot()},method);return;
    }

    if(!['GET','HEAD'].includes(method)){response.writeHead(405,{Allow:'GET, HEAD'});response.end();return;}
    if(requestPath===LOCAL_SERVER_HEALTH_PATH){writeJson(response,200,{...health,lifecycle:lifecycleEnabled?tracker.snapshot():{enabled:false}},method);return;}
    const resolved=resolveRequestTarget(base,requestUrl);
    if(resolved.error){response.writeHead(resolved.error,responseHeaders('text/plain; charset=utf-8'));response.end(method==='HEAD'?undefined:resolved.error===403?'Forbidden':'Bad request');return;}
    try{
      const info=await stat(resolved.target);
      if(!info.isFile())throw new Error('Not a file');
      let body=await readFile(resolved.target);
      const extension=path.extname(resolved.target).toLowerCase(),type=MIME_TYPES.get(extension)||'application/octet-stream';
      if(lifecycleEnabled&&extension==='.html')body=injectLifecycleScript(body);
      response.writeHead(200,{...responseHeaders(type),'Content-Length':body.length});
      response.end(method==='HEAD'?undefined:body);
    }catch{response.writeHead(404,responseHeaders('text/plain; charset=utf-8'));response.end(method==='HEAD'?undefined:'Not found');}
  });

  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(requestedPort,LOCAL_SERVER_HOST,resolve);});
  const address=server.address(),actualPort=typeof address==='object'&&address?address.port:requestedPort,origin=`http://${LOCAL_SERVER_HOST}:${actualPort}`;
  health={type:'alp-local-server',schemaVersion:2,root:base,pid:process.pid,host:LOCAL_SERVER_HOST,port:actualPort,origin,startedAt,autoCloseOnLastClient:lifecycleEnabled};
  if(writeState){
    try{await writeLocalServerState(base,health);}
    catch(error){await new Promise(resolve=>server.close(()=>resolve()));throw error;}
  }

  let closePromise=null,lifecycleTimer=null,resolveClosed;
  const closed=new Promise(resolve=>{resolveClosed=resolve;});
  const close=(reason='manual')=>{
    if(closePromise)return closePromise;
    closePromise=(async()=>{
      if(lifecycleTimer){clearInterval(lifecycleTimer);lifecycleTimer=null;}
      if(server.listening)await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
      if(writeState)await removeLocalServerState(base,{pid:process.pid,origin});
      resolveClosed({reason});
    })();
    return closePromise;
  };

  if(lifecycleEnabled){
    lifecycleTimer=setInterval(()=>{
      if(tracker.shouldShutdown())void close('last-client').catch(error=>console.error(`[ALP] 자동 종료 오류: ${error.message}`));
    },positiveMs(lifecyclePollMs,DEFAULT_LIFECYCLE_POLL_MS));
  }

  return {server,root:base,origin,port:actualPort,health,tracker,closed,close};
}

export async function waitForLocalServer(origin,{attempts=30,intervalMs=100}={}){
  for(let index=0;index<attempts;index+=1){const health=await probeLocalServer(origin);if(health)return health;await delay(intervalMs);}
  throw new Error('로컬 서버 상태 확인에 실패했습니다.');
}
