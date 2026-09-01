import { CONTENT_MODES, describeQuestionBankSource, loadQuestionBank, readContentMode, writeContentMode } from './content-loader.js';
import {buildAlpBankMediaAssets} from './alpbank-install-store.js';

const nativeFetch = window.fetch.bind(window);
const mode = readContentMode(localStorage);

async function responseForMediaAssets(){
  const bundledResponse=await nativeFetch('data/media-assets.json');
  const bundled=bundledResponse.ok?await bundledResponse.json():{assets:[]};
  try{
    const baseBank=await loadQuestionBank({mode:CONTENT_MODES.BASE,fetchImpl:nativeFetch,storage:localStorage});
    const packageAssets=await buildAlpBankMediaAssets(baseBank?.dataset?.id);
    return new Response(JSON.stringify({...bundled,assets:[...(bundled.assets||[]),...packageAssets]}),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
  }catch(error){
    console.warn('ALP .alpbank media restore skipped',error);
    return new Response(JSON.stringify(bundled),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
  }
}

window.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : input?.url;
  if (rawUrl) {
    const url = new URL(rawUrl, location.href);
    if (url.origin === location.origin && url.pathname.endsWith('/data/questions.json')) {
      const bank = await loadQuestionBank({ mode, fetchImpl: nativeFetch, storage: localStorage });
      return new Response(JSON.stringify(bank), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }
    if(url.origin===location.origin&&url.pathname.endsWith('/data/media-assets.json'))return responseForMediaAssets();
  }
  return nativeFetch(input, init);
};

function setupSelector() {
  const select = document.getElementById('contentSource');
  if (!select) return;
  const source = describeQuestionBankSource(localStorage);
  const baseOption = select.querySelector('option[value="base"]');
  const goldenOption = select.querySelector('option[value="golden-airspace"]');
  if (baseOption) baseOption.textContent = source.type === 'local' ? `내 문제은행 (${source.questionCount}문제)` : '기본 샘플 문제은행';
  if (goldenOption) goldenOption.textContent = source.type === 'local' ? '내 문제은행 + Golden Airspace' : '샘플 + Golden Airspace';
  select.value = mode;
  select.addEventListener('change', () => {
    writeContentMode(select.value, localStorage);
    location.reload();
  });
  const status = document.getElementById('contentSourceStatus');
  if (status) {
    const baseLabel = source.type === 'local' ? `${source.label} · 활성 ${source.questionCount}문제` : source.label;
    status.textContent = mode === CONTENT_MODES.GOLDEN_AIRSPACE ? `${baseLabel} + Golden Airspace` : baseLabel;
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSelector, { once: true });
else setupSelector();
