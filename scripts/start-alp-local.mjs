import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  DEFAULT_LOCAL_PORT,
  LOCAL_SERVER_HOST,
  findExistingLocalServer,
  openSystemBrowser,
  probeLocalServer,
  removeLocalServerState,
  startLocalPcServer,
  validateLocalPort,
  waitForLocalServer
} from './lib/local-pc-server.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../',import.meta.url)));

function usage(){
  console.log(`ALP Local Edition PC 실행기\n\n사용법:\n  node scripts/start-alp-local.mjs [옵션]\n\n옵션:\n  --port <번호>  기본 포트 ${DEFAULT_LOCAL_PORT} 대신 다른 포트 사용\n  --no-open      브라우저를 자동으로 열지 않음 (수동 종료 모드)\n  --check        임시 서버로 상태 점검 후 종료\n  --help         도움말 표시\n\n기본 실행에서는 마지막 ALP 브라우저 창을 닫으면 로컬 서버도 자동 종료됩니다.\n주의: 포트를 바꾸면 브라우저 저장소가 별도 작업공간으로 인식됩니다.`);
}

function parseArgs(values){
  const options={port:DEFAULT_LOCAL_PORT,open:true,check:false,help:false};
  for(let index=0;index<values.length;index+=1){
    const value=values[index];
    if(value==='--help'||value==='-h'){options.help=true;continue;}
    if(value==='--no-open'){options.open=false;continue;}
    if(value==='--check'){options.check=true;options.open=false;continue;}
    if(value==='--port'){
      if(values[index+1]===undefined)throw new Error('--port 뒤에 포트 번호가 필요합니다.');
      options.port=validateLocalPort(values[index+1]);index+=1;continue;
    }
    if(value.startsWith('--port=')){options.port=validateLocalPort(value.slice(7));continue;}
    throw new Error(`알 수 없는 옵션: ${value}`);
  }
  return options;
}

async function checkLauncher(){
  const instance=await startLocalPcServer({root:ROOT,port:0,writeState:false});
  try{
    const health=await waitForLocalServer(instance.origin),platform=await fetch(`${instance.origin}/platform.html`,{cache:'no-store'}),manager=await fetch(`${instance.origin}/local-bank-manager.html`,{cache:'no-store'}),readiness=await fetch(`${instance.origin}/pc-readiness.html`,{cache:'no-store'});
    if(health.root!==instance.root||!platform.ok||!manager.ok||!readiness.ok)throw new Error('필수 화면 상태 점검에 실패했습니다.');
    console.log(`[ALP] PC 로컬 실행기 점검 성공 · ${instance.origin}`);
  }finally{await instance.close();}
}

function bootstrapUrl(origin){return `${origin}/platform.html?alpLocalSession=${Date.now().toString(36)}`;}
async function openBrowserSafely(origin){
  const url=bootstrapUrl(origin);
  try{openSystemBrowser(url);}
  catch(error){console.warn(`[ALP] 브라우저 자동 열기 실패: ${error.message}`);console.warn(`[ALP] 직접 열기: ${url}`);}
}

async function main(){
  const options=parseArgs(process.argv.slice(2));
  if(options.help){usage();return;}
  if(options.check){await checkLauncher();return;}

  const existing=await findExistingLocalServer(ROOT,{port:options.port});
  if(existing){
    console.log(`[ALP] 이미 실행 중입니다: ${existing.origin}`);
    if(options.open)await openBrowserSafely(existing.origin);
    return;
  }
  await removeLocalServerState(ROOT);

  let instance;
  try{instance=await startLocalPcServer({root:ROOT,port:options.port,writeState:true,autoCloseOnLastClient:options.open});}
  catch(error){
    if(error?.code==='EADDRINUSE'){
      const origin=`http://${LOCAL_SERVER_HOST}:${options.port}`,health=await probeLocalServer(origin);
      if(health&&path.resolve(health.root)===ROOT){console.log(`[ALP] 이미 실행 중입니다: ${origin}`);if(options.open)await openBrowserSafely(origin);return;}
      throw new Error(`포트 ${options.port}을 다른 프로그램이 사용 중입니다. ALP를 종료하거나 --port 옵션을 사용하세요.`);
    }
    throw error;
  }

  await waitForLocalServer(instance.origin);
  console.log('');
  console.log('============================================================');
  console.log('  Aviation Learning Platform · Local Edition');
  console.log(`  주소: ${instance.origin}/platform.html`);
  console.log(options.open?'  마지막 ALP 브라우저 창을 닫으면 서버도 자동 종료됩니다.':'  --no-open 모드: 이 창을 닫으면 ALP 로컬 서버가 종료됩니다.');
  console.log('============================================================');
  console.log('');
  if(options.open)await openBrowserSafely(instance.origin);

  void instance.closed.then(({reason})=>{
    if(reason==='last-client')console.log('\n[ALP] 모든 ALP 브라우저 창이 닫혀 로컬 서버를 자동 종료했습니다.');
  });

  let stopping=false;
  const stop=async signal=>{
    if(stopping)return;stopping=true;
    console.log(`\n[ALP] ${signal} · 로컬 서버를 종료합니다.`);
    await instance.close(signal).catch(error=>console.error(`[ALP] 종료 오류: ${error.message}`));
    process.exit(0);
  };
  process.once('SIGINT',()=>stop('사용자 종료'));
  process.once('SIGTERM',()=>stop('시스템 종료'));
  process.once('SIGHUP',()=>stop('터미널 종료'));
}

main().catch(error=>{console.error(`[ALP] 실행 실패: ${error.message}`);process.exitCode=1;});
