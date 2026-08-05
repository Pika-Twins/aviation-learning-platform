import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';

const MIME_TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.pdf':'application/pdf'};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

export function findChromeBinary(){
  const candidates=[process.env.CHROME_PATH,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean);
  for(const candidate of candidates){
    if(candidate.includes(path.sep)){const result=spawnSync(candidate,['--version'],{stdio:'ignore'});if(result.status===0)return candidate;continue;}
    const result=spawnSync('which',[candidate],{encoding:'utf8'});if(result.status===0&&result.stdout.trim())return result.stdout.trim();
  }
  throw new Error('Chrome or Chromium executable was not found. Set CHROME_PATH.');
}

export async function getFreePort(){
  return new Promise((resolve,reject)=>{const server=net.createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const address=server.address();server.close(error=>error?reject(error):resolve(address.port));});});
}

export async function startStaticServer(root=process.cwd()){
  const base=path.resolve(root);
  const server=http.createServer(async(request,response)=>{
    try{
      const url=new URL(request.url||'/','http://127.0.0.1');let pathname=decodeURIComponent(url.pathname);
      if(pathname==='/')pathname='/platform.html';
      const target=path.resolve(base,`.${pathname}`);
      if(target!==base&&!target.startsWith(`${base}${path.sep}`)){response.writeHead(403);response.end('Forbidden');return;}
      const info=await stat(target);if(!info.isFile())throw new Error('Not a file');
      const body=await readFile(target),type=MIME_TYPES[path.extname(target).toLowerCase()]||'application/octet-stream';
      response.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'});response.end(body);
    }catch{response.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});response.end('Not found');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const address=server.address();
  return {origin:`http://127.0.0.1:${address.port}`,close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}

function formatRuntimeException(params={}){
  const details=params.exceptionDetails||{},exception=details.exception||{},frames=details.stackTrace?.callFrames||[];
  const description=exception.description||String(exception.value??'')||details.text||'Runtime exception';
  const location=details.url?`${details.url}:${Number(details.lineNumber||0)+1}:${Number(details.columnNumber||0)+1}`:frames[0]?.url?`${frames[0].url}:${Number(frames[0].lineNumber||0)+1}:${Number(frames[0].columnNumber||0)+1}`:'';
  const stack=frames.slice(0,8).map(frame=>`${frame.functionName||'<anonymous>'} (${frame.url||'unknown'}:${Number(frame.lineNumber||0)+1}:${Number(frame.columnNumber||0)+1})`);
  return {description,location,stack,executionContextId:details.executionContextId||null};
}

class CdpPage{
  constructor(webSocket){this.webSocket=webSocket;this.nextId=1;this.pending=new Map();this.listeners=new Map();this.consoleErrors=[];this.runtimeExceptions=[];webSocket.addEventListener('message',event=>this.handleMessage(event));webSocket.addEventListener('close',()=>{for(const pending of this.pending.values())pending.reject(new Error('Chrome DevTools connection closed.'));this.pending.clear();});}
  async handleMessage(event){
    const raw=typeof event.data==='string'?event.data:Buffer.from(await event.data.arrayBuffer()).toString('utf8'),message=JSON.parse(raw);
    if(message.id){const pending=this.pending.get(message.id);if(!pending)return;this.pending.delete(message.id);if(message.error)pending.reject(new Error(`${pending.method}: ${message.error.message}`));else pending.resolve(message.result);return;}
    for(const handler of this.listeners.get(message.method)||[])Promise.resolve(handler(message.params||{})).catch(()=>{});
  }
  on(method,handler){if(!this.listeners.has(method))this.listeners.set(method,new Set());this.listeners.get(method).add(handler);return()=>this.listeners.get(method)?.delete(handler);}
  send(method,params={},timeoutMs=15000){
    const id=this.nextId++;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error(`${method} timed out after ${timeoutMs}ms`));},timeoutMs);this.pending.set(id,{method,resolve:value=>{clearTimeout(timer);resolve(value)},reject:error=>{clearTimeout(timer);reject(error)}});this.webSocket.send(JSON.stringify({id,method,params}));});
  }
  async enable(){
    await Promise.all([this.send('Page.enable'),this.send('Runtime.enable'),this.send('DOM.enable'),this.send('Network.enable')]);
    this.on('Page.javascriptDialogOpening',()=>this.send('Page.handleJavaScriptDialog',{accept:true}));
    this.on('Runtime.consoleAPICalled',params=>{if(params.type==='error')this.consoleErrors.push(params.args?.map(arg=>arg.value??arg.description??'').join(' ')||'console.error');});
    this.on('Runtime.exceptionThrown',params=>this.runtimeExceptions.push(formatRuntimeException(params)));
  }
  async evaluate(expression){
    const result=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
    if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text||'Runtime.evaluate failed');
    return result.result?.value;
  }
  async waitFor(expression,{timeoutMs=15000,intervalMs=100,label=expression}={}){
    const started=Date.now();let lastError=null;
    while(Date.now()-started<timeoutMs){try{if(await this.evaluate(expression))return true;}catch(error){lastError=error;}await delay(intervalMs);}
    throw new Error(`Timed out waiting for ${label}${lastError?`: ${lastError.message}`:''}`);
  }
  async navigate(url){await this.send('Page.navigate',{url});await this.waitFor(`document.readyState==='complete'`,{timeoutMs:20000,label:`${url} load`});}
  async click(selector){return this.evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});if(!node)throw new Error('Missing selector: ${selector.replaceAll("'","\\'")}');node.click();return true})()`);}
  async setValue(selector,value){return this.evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});if(!node)throw new Error('Missing selector: ${selector.replaceAll("'","\\'")}');node.value=${JSON.stringify(String(value))};node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));return node.value})()`);}
  async setFileInput(selector,filePath){
    const document=await this.send('DOM.getDocument',{depth:-1,pierce:true}),match=await this.send('DOM.querySelector',{nodeId:document.root.nodeId,selector});
    if(!match.nodeId)throw new Error(`Missing file input: ${selector}`);
    await this.send('DOM.setFileInputFiles',{nodeId:match.nodeId,files:[path.resolve(filePath)]});
    await this.evaluate(`document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new Event('change',{bubbles:true}))`);
  }
  async setDownloadDirectory(downloadPath){await this.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:path.resolve(downloadPath),eventsEnabled:true});}
  async setDesktopViewport(){await this.send('Emulation.clearDeviceMetricsOverride');await this.send('Emulation.setTouchEmulationEnabled',{enabled:false});}
  async setIPadViewport(){
    await this.send('Emulation.setDeviceMetricsOverride',{width:1024,height:1366,deviceScaleFactor:2,mobile:true,screenWidth:1024,screenHeight:1366,positionX:0,positionY:0,screenOrientation:{type:'portraitPrimary',angle:0}});
    await this.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await this.send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',platform:'iPad'});
  }
  async screenshot(filePath){const result=await this.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await import('node:fs/promises').then(fs=>fs.writeFile(filePath,Buffer.from(result.data,'base64')));}
  close(){this.webSocket.close();}
}

async function connectWebSocket(url){
  const webSocket=new WebSocket(url);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Chrome DevTools WebSocket connection timed out.')),10000);webSocket.addEventListener('open',()=>{clearTimeout(timer);resolve()},{once:true});webSocket.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('Chrome DevTools WebSocket connection failed.'))},{once:true});});return webSocket;
}

export async function launchChrome({initialUrl='about:blank'}={}){
  const chromePath=findChromeBinary(),debugPort=await getFreePort(),profileDir=await mkdtemp(path.join(os.tmpdir(),'alp-chrome-'));
  const chrome=spawn(chromePath,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--disable-component-update','--disable-default-apps','--disable-features=Translate,OptimizationHints,MediaRouter','--no-first-run',`--remote-debugging-port=${debugPort}`,`--user-data-dir=${profileDir}`,'--window-size=1440,1000','about:blank'],{stdio:['ignore','ignore','pipe']});
  let stderr='';chrome.stderr.on('data',chunk=>{stderr+=chunk.toString()});
  const endpoint=`http://127.0.0.1:${debugPort}`;let version=null;
  for(let attempt=0;attempt<100;attempt+=1){if(chrome.exitCode!==null)throw new Error(`Chrome exited early: ${stderr.slice(-1000)}`);try{const response=await fetch(`${endpoint}/json/version`);if(response.ok){version=await response.json();break;}}catch{}await delay(100);}
  if(!version){chrome.kill('SIGKILL');await rm(profileDir,{recursive:true,force:true});throw new Error(`Chrome DevTools endpoint did not start: ${stderr.slice(-1000)}`);}
  const targetResponse=await fetch(`${endpoint}/json/new?${encodeURIComponent(initialUrl)}`,{method:'PUT'});if(!targetResponse.ok)throw new Error(`Unable to create Chrome target: ${targetResponse.status}`);const target=await targetResponse.json();
  const webSocket=await connectWebSocket(target.webSocketDebuggerUrl),page=new CdpPage(webSocket);await page.enable();
  return {page,browserVersion:version.Browser||'unknown',chromePath,async close(){try{page.close()}catch{}if(chrome.exitCode===null)chrome.kill('SIGKILL');await rm(profileDir,{recursive:true,force:true});}};
}

export async function waitForDownloadedFile(directory,{timeoutMs=15000}={}){
  const {readdir}=await import('node:fs/promises'),started=Date.now();
  while(Date.now()-started<timeoutMs){const files=(await readdir(directory).catch(()=>[])).filter(name=>!name.endsWith('.crdownload')&&!name.startsWith('.'));if(files.length)return path.join(directory,files.sort()[0]);await delay(100);}
  throw new Error('Browser download did not complete.');
}
