import { CONTENT_MODES, loadQuestionBank, readContentMode, writeContentMode } from './content-loader.js';

const nativeFetch = window.fetch.bind(window);
const mode = readContentMode(localStorage);

window.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : input?.url;
  if (rawUrl) {
    const url = new URL(rawUrl, location.href);
    if (url.origin === location.origin && url.pathname.endsWith('/data/questions.json')) {
      const bank = await loadQuestionBank({ mode, fetchImpl: nativeFetch });
      return new Response(JSON.stringify(bank), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }
  }
  return nativeFetch(input, init);
};

function setupSelector() {
  const select = document.getElementById('contentSource');
  if (!select) return;
  select.value = mode;
  select.addEventListener('change', () => {
    writeContentMode(select.value, localStorage);
    location.reload();
  });
  const status = document.getElementById('contentSourceStatus');
  if (status) {
    status.textContent = mode === CONTENT_MODES.GOLDEN_AIRSPACE
      ? '샘플 + Golden Airspace 35문제'
      : '기본 샘플 문제은행';
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSelector, { once: true });
else setupSelector();
