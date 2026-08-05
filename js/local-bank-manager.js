import {analyzeLocalBank,readStoredBank,replaceLocalBank,removeLocalBank,restoreBankSnapshot,buildBankExport,LOCAL_BANK_SNAPSHOT_KEY} from './local-bank-manager-engine.js';

const $=selector=>document.querySelector(selector);
const toast=message=>{const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2400)};
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));

function render(){
  const bank=readStoredBank(),analysis=analyzeLocalBank(bank),summary=analysis.summary;
  $('#bankTitle').textContent=analysis.empty?'개인 문제은행 없음':analysis.dataset.title;
  $('#bankMeta').textContent=analysis.empty?'기본 샘플 문제은행으로 학습합니다.':`${analysis.dataset.id||'ID 없음'} · ${analysis.dataset.updatedAt||'업데이트 날짜 없음'}`;
  const badge=$('#validBadge');badge.textContent=analysis.valid?'정상':'확인 필요';badge.className=`badge ${analysis.valid?'valid':'invalid'}`;
  const cards=[['전체',summary.questions],['활성',summary.active],['초안',summary.draft],['보관',summary.archived],['과목',summary.subjects],['챕터',summary.chapters]];
  $('#summaryGrid').innerHTML=cards.map(([label,value])=>`<article class="summary-card"><span>${label}</span><strong>${value}</strong></article>`).join('');
  const blocks=[];
  if(analysis.errors.length)blocks.push(`<h3>오류</h3><ul class="diagnostic-list error">${analysis.errors.map(item=>`<li>${escapeHtml(item)}</li>`).join('')}</ul>`);
  if(analysis.warnings.length)blocks.push(`<h3>주의</h3><ul class="diagnostic-list warning">${analysis.warnings.map(item=>`<li>${escapeHtml(item)}</li>`).join('')}</ul>`);
  if(analysis.valid&&!analysis.warnings.length)blocks.push('<p>스키마, 문제 ID, 활성 상태가 정상입니다. 학습과 모의시험에서 사용할 수 있습니다.</p>');
  $('#diagnosticResult').innerHTML=blocks.join('');
  $('#exportBank').disabled=!analysis.valid;$('#restoreSnapshot').disabled=!localStorage.getItem(LOCAL_BANK_SNAPSHOT_KEY);$('#deleteBank').disabled=analysis.empty;
}

function downloadBank(){try{const output=buildBankExport();const blob=new Blob([output.content],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=output.fileName;link.click();setTimeout(()=>URL.revokeObjectURL(url),500);toast('문제은행 JSON을 저장했습니다.')}catch(error){toast(error.message)}}

async function replaceBank(event){const file=event.target.files?.[0];event.target.value='';if(!file)return;try{const candidate=JSON.parse(await file.text()),result=replaceLocalBank(candidate);render();toast(`${result.analysis.summary.questions}문항 문제은행을 적용했습니다.`)}catch(error){toast(error.analysis?.errors?.[0]||error.message)}}

function deleteBank(){if($('#deleteConfirm').value.trim()!=='DELETE')return toast('삭제하려면 DELETE를 입력하세요.');removeLocalBank();$('#deleteConfirm').value='';render();toast('개인 문제은행을 삭제했습니다. 자동 스냅샷에서 복원할 수 있습니다.')}
function restoreSnapshot(){try{const result=restoreBankSnapshot();render();toast(`${result.analysis.summary.questions}문항 스냅샷을 복원했습니다.`)}catch(error){toast(error.message)}}

$('#refreshBank').addEventListener('click',render);$('#exportBank').addEventListener('click',downloadBank);$('#replaceBankInput').addEventListener('change',replaceBank);$('#deleteBank').addEventListener('click',deleteBank);$('#restoreSnapshot').addEventListener('click',restoreSnapshot);window.addEventListener('storage',render);render();
