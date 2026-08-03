import {summarizeBrowserChecks,summarizeEntryPointChecks} from './rc1-browser-self-test-engine.js';

const ENTRY_POINTS=['rc1-preview.html','platform.html','index.html','exam.html','pdf-import.html','content-studio.html','publish.html','rc-status.html'];
const $=id=>document.getElementById(id);

function capabilitySnapshot(){
  const storage=(()=>{try{localStorage.setItem('alp-self-test','1');localStorage.removeItem('alp-self-test');return true;}catch{return false;}})();
  return {
    fetch:typeof fetch==='function',fetchDetail:'Fetch API',
    localStorage:storage,localStorageDetail:'Local storage write/read',
    crypto:Boolean(globalThis.crypto?.subtle),cryptoDetail:'Web Crypto SHA support',
    serviceWorker:'serviceWorker' in navigator,serviceWorkerDetail:'Service Worker API',
    cacheStorage:'caches' in globalThis,cacheStorageDetail:'Cache Storage API'
  };
}

function renderCapabilities(summary){
  $('browserCapabilityList').innerHTML=summary.items.map(item=>`<article data-ok="${item.ok}"><strong>${item.ok?'PASS':'FAIL'}</strong><span>${item.detail}</span></article>`).join('');
  $('browserCapabilityScore').textContent=`${summary.passed}/${summary.total}`;
}

function renderEntries(summary){
  $('browserEntryList').innerHTML=summary.items.map(item=>`<article data-ok="${item.ok}"><strong>${item.ok?'PASS':'FAIL'}</strong><span>${item.url}</span><small>${item.status||'NETWORK ERROR'}</small></article>`).join('');
  $('browserEntryScore').textContent=`${summary.passed}/${summary.total}`;
}

async function checkEntries(){
  const results=[];
  for(const url of ENTRY_POINTS){
    try{const response=await fetch(url,{cache:'no-store'});results.push({url,ok:response.ok,status:response.status});}
    catch{results.push({url,ok:false,status:0});}
  }
  return summarizeEntryPointChecks(results);
}

async function run(){
  $('browserSelfTestState').textContent='검사 중';
  const capabilities=summarizeBrowserChecks(capabilitySnapshot());
  renderCapabilities(capabilities);
  const entries=await checkEntries();
  renderEntries(entries);
  const ready=capabilities.ready&&entries.ready;
  $('browserSelfTestState').textContent=ready?'RC1 BROWSER READY':'CHECK REQUIRED';
  $('browserSelfTestState').dataset.ready=String(ready);
  $('browserSelfTestSummary').textContent=ready?'필수 브라우저 기능과 RC1 진입점이 정상입니다.':'실패 항목을 확인한 뒤 다시 검사하세요.';
}

document.addEventListener('DOMContentLoaded',()=>{$('runBrowserSelfTest').addEventListener('click',run);run();});
