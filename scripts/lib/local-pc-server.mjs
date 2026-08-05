import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {mkdir,readFile,rename,rm,stat,writeFile} from 'node:fs/promises';

export const DEFAULT_LOCAL_PORT=4173;
export const LOCAL_SERVER_HOST='127.0.0.1';
export const LOCAL_SERVER_HEALTH_PATH='/__alp_health';
export const LOCAL_SERVER_STATE_DIRECTORY='.alp-local';
export const LOCAL_SERVER_STATE_FILE='server.json';

const MIME_TYPES=new Map([
  ['.html','text/html; charset=utf-8'],['.js','text/javascript; charset=utf-8'],['.mjs','text/javascript; charset=utf-8'],
  ['.css','text/css; charset=utf-8'],['.json','application/json; charset=utf-8'],['.txt','text/plain; charset=utf-8'],
  ['.png','image/png'],['.jpg','image/jpeg'],['.jpeg','image/jpeg'],['.svg','image/svg+xml'],['.ico','image/x-icon'],
  ['.woff','font/woff'],['.woff2','font/woff2'],['.pdf','application/pdf'],['.wasm','application/wasm'],['.map','application/json; charset=utf-8']
]);

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const normalizedRoot=value=>path.resolve(value);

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

export async function startLocalPcServer({root,port=DEFAULT_LOCAL_PORT,writeState=true}={}){
  const base=normalizedRoot(root||process.cwd()),requestedPort=port===0?0:validateLocalPort(port),startedAt=new Date().toISOString();
  let health=null;
  const server=http.createServer(async(request,response)=>{
    const method=request.method||'GET';
    if(!['GET','HEAD'].includes(method)){response.writeHead(405,{Allow:'GET, HEAD'});response.end();return;}
    const requestUrl=request.url||'/';
    let requestPath;
    try{requestPath=new URL(requestUrl,'http://127.0.0.1').pathname;}catch{response.writeHead(400,responseHeaders('text/plain; charset=utf-8'));response.end('Bad request');return;}
    if(requestPath===LOCAL_SERVER_HEALTH_PATH){writeJson(response,200,health,method);return;}
    const resolved=resolveRequestTarget(base,requestUrl);
    if(resolved.error){response.writeHead(resolved.error,responseHeaders('text/plain; charset=utf-8'));response.end(method==='HEAD'?undefined:resolved.error===403?'Forbidden':'Bad request');return;}
    try{
      const info=await stat(resolved.target);
      if(!info.isFile())throw new Error('Not a file');
      const body=await readFile(resolved.target),type=MIME_TYPES.get(path.extname(resolved.target).toLowerCase())||'application/octet-stream';
      response.writeHead(200,{...responseHeaders(type),'Content-Length':body.length});
      response.end(method==='HEAD'?undefined:body);
    }catch{response.writeHead(404,responseHeaders('text/plain; charset=utf-8'));response.end(method==='HEAD'?undefined:'Not found');}
  });

  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(requestedPort,LOCAL_SERVER_HOST,resolve);});
  const address=server.address(),actualPort=typeof address==='object'&&address?address.port:requestedPort,origin=`http://${LOCAL_SERVER_HOST}:${actualPort}`;
  health={type:'alp-local-server',schemaVersion:1,root:base,pid:process.pid,host:LOCAL_SERVER_HOST,port:actualPort,origin,startedAt};
  if(writeState){
    try{await writeLocalServerState(base,health);}
    catch(error){await new Promise(resolve=>server.close(()=>resolve()));throw error;}
  }

  let closing=false;
  const close=async()=>{
    if(closing)return;
    closing=true;
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    if(writeState)await removeLocalServerState(base,{pid:process.pid,origin});
  };
  return {server,root:base,origin,port:actualPort,health,close};
}

export async function waitForLocalServer(origin,{attempts=30,intervalMs=100}={}){
  for(let index=0;index<attempts;index+=1){const health=await probeLocalServer(origin);if(health)return health;await delay(intervalMs);}
  throw new Error('로컬 서버 상태 확인에 실패했습니다.');
}
