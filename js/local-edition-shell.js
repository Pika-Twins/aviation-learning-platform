import {buildLocalEditionBackup,readLocalEditionAuxiliary,restoreLocalEditionBackup,validateLocalEditionBackup} from './local-edition-backup-engine.js';
import {readPlatformLearningState} from './platform-learning-store.js';
import {describeQuestionBankSource,readLocalQuestionBank} from './content-loader.js';
import {applyOwnerToolVisibility,readLocalEditionUiMode,writeLocalEditionUiMode} from './local-edition-ui-mode.js';
import {mountFlashcardAnalytics} from './platform-flashcard-analytics-ui.js';

const restoreInput=document.getElementById('restoreDataInput');
const exportButton=document.getElementById('exportData');
const resumeContainer=document.getElementById('resumeSessions');
const resumeLink=document.getElementById('primaryResumeLink');
const toastNode=document.getElementById('platformToast');
const saveSettingsButton=document.getElementById('saveSettings');
let ownerToolsSetting=null;
let ownerToolsStatus=null;
const SETTINGS_KEY='alp.platform.settings.v1';
const RECENT_KEY='alp.platform.recent.v1';
const LOCAL_BANK_MANAGER_ASSETS=['local-bank-manager.html','css/local-bank-manager.css','js/local-bank-manager.js','js/local-bank-manager-engine.js','js/question-bank-schema.js','js/question-bank-contract.js','js/content-loader.js','js/local-edition-ui-mode.js','css/local-edition-ui-mode.css','pc-readiness.html','css/pc-readiness.css','js/pc-readiness.js','js/pc-readiness-engine.js','flashcards.html','css/flashcards.css','js/flashcards.js','js/flashcard-engine.js','css/flashcard-analytics.css','js/platform-flashcard-analytics.js','js/platform-flashcard-analytics-ui.js','study-plan.html','css/study-plan.css','js/study-plan.js','js/study-plan-engine.js','js/platform-spaced-repetition.js','js/platform-learning-store.js','css/styles.css','css/theme.css','js/theme-bootstrap.js'];
let managerReady=false;

function readJson(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]))}
function toast(message){if(!toastNode)return;toastNode.textContent=message;toastNode.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>toastNode.classList.remove('show'),2600);}

function ensureOwnerToolsControls(){
  if(!document.querySelector('link[data-local-edition-ui-mode]')){
    const link=document.createElement('link');link.rel='stylesheet';link.href='css/local-edition-ui-mode.css';link.dataset.localEditionUiMode='true';document.head.append(link);
  }
  for(const link of document.querySelectorAll('.sidebar-footer a[href="pdf-import.html"],.sidebar-footer a[href="advanced-tools.html"],.hero-actions a[href="pdf-import.html"]'))link.dataset.ownerTool='true';
  const settingsPanel=document.querySelector('.settings-panel');
  if(!settingsPanel)return;
  settingsPanel.querySelector('a[href="advanced-tools.html"]')?.remove();
  if(!document.getElementById('ownerToolsPreference'))settingsPanel.insertAdjacentHTML('beforeend',`<div class="settings-divider"></div><section id="ownerToolsPreference" class="owner-tools-preference" aria-labelledby="ownerToolsHeading"><div><h3 id="ownerToolsHeading">개인 문제은행 관리</h3><p class="settings-note">문제은행 교체·진단은 항상 사용할 수 있고, 제작·검수 도구는 필요할 때만 표시합니다.</p></div><div class="settings-actions"><a class="secondary-link" href="local-bank-manager.html">내 문제은행 관리</a><a class="secondary-link" href="pc-readiness.html">PC 준비 상태 점검</a></div><label class="toggle-row owner-mode-toggle" for="ownerToolsSetting"><span class="owner-mode-copy"><strong>제작·검수 도구 표시</strong><small>PDF 변환, 콘텐츠 제작, 검수와 릴리스 도구를 엽니다.</small></span><input id="ownerToolsSetting" type="checkbox" /></label><p id="ownerToolsStatus" class="settings-note" role="status"></p><div id="ownerToolsLinks" class="owner-tools-panel" data-owner-tool hidden aria-hidden="true"><a class="secondary-link" href="pdf-import.html">PDF·JSON 문제 가져오기</a><a class="secondary-link" href="advanced-tools.html">고급 제작·검수 도구</a></div></section>`);
  ownerToolsSetting=document.getElementById('ownerToolsSetting');
  ownerToolsStatus=document.getElementById('ownerToolsStatus');
}

function ensureFlashcardLinks(){
  const learning=readPlatformLearningState(localStorage),hasResume=Boolean(learning.resume?.flashcards?.questionIds?.length&&learning.resume.flashcards.index<learning.resume.flashcards.questionIds.length),href=hasResume?'flashcards.html?resume=1':'flashcards.html',label=hasResume?'플래시카드 이어보기':'플래시카드';
  const footer=document.querySelector('.sidebar-footer');
  if(footer){let link=footer.querySelector('[data-flashcards-link]');if(!link){link=document.createElement('a');link.dataset.flashcardsLink='true';footer.prepend(link);}link.href=href;link.textContent=label;}
  const header=document.querySelector('.header-actions');
  if(header){let link=header.querySelector('[data-flashcards-link]');if(!link){link=document.createElement('a');link.className='secondary-link';link.dataset.flashcardsLink='true';header.insertBefore(link,header.querySelector('.primary-link'));}link.href=href;link.textContent=label;}
  const hero=document.querySelector('.hero-actions');
  if(hero&&!hero.querySelector('[data-flashcards-link]')){const link=document.createElement('a');link.className='secondary-link';link.dataset.flashcardsLink='true';link.href=href;link.textContent=label;hero.append(link);}
}

function ensureStudyPlanLinks(){
  const settings=readJson(SETTINGS_KEY,{}),hasPlan=Boolean(settings.weeklyStudyPlan?.days?.length),label=hasPlan?'주간 계획 열기':'주간 계획 만들기';
  const footer=document.querySelector('.sidebar-footer');
  if(footer){let link=footer.querySelector('[data-study-plan-link]');if(!link){link=document.createElement('a');link.dataset.studyPlanLink='true';footer.prepend(link);}link.href='study-plan.html';link.textContent=label;}
  const hero=document.querySelector('.hero-actions');
  if(hero&&!hero.querySelector('[data-study-plan-link]')){const link=document.createElement('a');link.className='secondary-link';link.dataset.studyPlanLink='true';link.href='study-plan.html';link.textContent=label;hero.append(link);}
}

function normalizeEmptyResumeLink(){
  if(!resumeContainer||!resumeLink||resumeContainer.children.length)return;
  if(resumeLink.href.includes('golden-airspace')){resumeLink.href='platform.html#banks';resumeLink.textContent='문제은행 선택';}
}

function downloadJson(value,fileName){
  const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),link=document.createElement('a'),url=URL.createObjectURL(blob);
  link.href=url;link.download=fileName;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);
}

function exportLocalEdition(event){
  event.preventDefault();event.stopImmediatePropagation();
  try{
    const questionBank=readLocalQuestionBank(localStorage),payload=buildLocalEditionBackup({learning:readPlatformLearningState(localStorage),settings:readJson(SETTINGS_KEY,{}),recent:readJson(RECENT_KEY,[]),questionBank,auxiliary:readLocalEditionAuxiliary(localStorage)});
    downloadJson(payload,`alp-local-edition-backup-${new Date().toISOString().slice(0,10)}.json`);
    toast(`문제은행 ${payload.summary.questions}문제 · 시험 이력 ${payload.summary.examHistory}개와 학습기록을 백업했습니다.`);
  }catch(error){toast(`백업 실패: ${error.message}`);}
}

function syncOwnerTools(){
  const {ownerTools}=readLocalEditionUiMode(localStorage);
  if(ownerToolsSetting)ownerToolsSetting.checked=ownerTools;
  applyOwnerToolVisibility(document,ownerTools);
  if(ownerToolsStatus)ownerToolsStatus.textContent=ownerTools?'제작·검수 도구가 표시됩니다. 일상 학습이 끝나면 다시 숨길 수 있습니다.':'학습에 필요한 메뉴만 표시 중입니다. 문제 제작이나 PDF 변환이 필요할 때만 켜세요.';
}

function persistOwnerTools(){
  if(!ownerToolsSetting)return;
  writeLocalEditionUiMode(localStorage,ownerToolsSetting.checked);
  syncOwnerTools();
}

function managerLinkMarkup(className='secondary-link'){
  return managerReady?` <a class="${className}" href="local-bank-manager.html">관리</a>`:'';
}

function localBankMarkup(type,source){
  const title=escapeHtml(source.label),count=source.questionCount,signature=escapeHtml(`${source.bank.dataset?.id}|${count}|${managerReady?'manager':'basic'}`);
  if(type==='catalog')return `<article class="catalog-card local-question-bank-card" data-local-bank-signature="${signature}"><p class="eyebrow">LOCAL EDITION</p><h3>${title}</h3><p>이 브라우저에 저장된 개인 문제은행입니다.</p><div class="bank-progress"><i style="width:0%"></i></div><footer><span>${count} questions</span><span><a class="primary-link" href="index.html?source=base">학습</a> <a class="secondary-link" href="flashcards.html">카드</a> <a class="secondary-link" href="exam.html?source=base">시험</a>${managerLinkMarkup()}</span></footer></article>`;
  return `<article class="bank-row local-question-bank-row" data-local-bank-signature="${signature}"><span><strong>Local Edition · ${title}</strong><small>현재 브라우저에 저장된 개인 문제은행</small></span><span><a class="primary-link" href="index.html?source=base">${count}문제 학습</a> <a class="secondary-link" href="flashcards.html">플래시카드</a>${managerLinkMarkup()}</span></article>`;
}

function renderManagerLink(){
  const footer=document.querySelector('.sidebar-footer'),existing=footer?.querySelector('[data-local-bank-manager]');
  if(!footer)return;
  if(!managerReady){existing?.remove();return;}
  if(existing)return;
  const link=document.createElement('a');link.href='local-bank-manager.html';link.dataset.localBankManager='true';link.textContent='내 문제은행 관리';footer.prepend(link);
}

function renderLocalBankCards(){
  const source=describeQuestionBankSource(localStorage),catalog=document.getElementById('bankCatalog'),dashboard=document.getElementById('dashboardBanks');
  if(source.type!=='local'){catalog?.querySelector('.local-question-bank-card')?.remove();dashboard?.querySelector('.local-question-bank-row')?.remove();return;}
  const signature=`${source.bank.dataset?.id}|${source.questionCount}|${managerReady?'manager':'basic'}`;
  if(catalog&&catalog.querySelector('.local-question-bank-card')?.dataset.localBankSignature!==signature){catalog.querySelector('.local-question-bank-card')?.remove();catalog.insertAdjacentHTML('afterbegin',localBankMarkup('catalog',source));}
  if(dashboard&&dashboard.querySelector('.local-question-bank-row')?.dataset.localBankSignature!==signature){dashboard.querySelector('.local-question-bank-row')?.remove();dashboard.insertAdjacentHTML('afterbegin',localBankMarkup('dashboard',source));}
}

async function cacheManagerBeforeLinking(){
  if(!('caches' in globalThis)){managerReady=true;return;}
  try{
    const names=await caches.keys(),cacheName=names.find(name=>name.startsWith('alp-'))||'alp-local-manager-v1',cache=await caches.open(cacheName);
    await cache.addAll(LOCAL_BANK_MANAGER_ASSETS);
    managerReady=true;
  }catch(error){console.warn('Local bank manager offline cache unavailable:',error);managerReady=false;}
  renderManagerLink();renderLocalBankCards();ensureFlashcardLinks();ensureStudyPlanLinks();
}

ensureOwnerToolsControls();
ensureFlashcardLinks();
ensureStudyPlanLinks();
mountFlashcardAnalytics();
renderManagerLink();
syncOwnerTools();
if(resumeContainer){new MutationObserver(normalizeEmptyResumeLink).observe(resumeContainer,{childList:true});queueMicrotask(normalizeEmptyResumeLink);setTimeout(normalizeEmptyResumeLink,500);}
exportButton?.addEventListener('click',exportLocalEdition,{capture:true});
saveSettingsButton?.addEventListener('click',persistOwnerTools);
const bankTargets=[document.getElementById('bankCatalog'),document.getElementById('dashboardBanks')].filter(Boolean);
if(bankTargets.length){const observer=new MutationObserver(()=>queueMicrotask(renderLocalBankCards));bankTargets.forEach(target=>observer.observe(target,{childList:true}));queueMicrotask(renderLocalBankCards);}
window.addEventListener('storage',()=>{renderLocalBankCards();syncOwnerTools();ensureFlashcardLinks();ensureStudyPlanLinks();});
cacheManagerBeforeLinking();

restoreInput?.addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
    if(file.size>25*1024*1024)throw new Error('백업 파일이 25MB 제한을 초과합니다.');
    const serialized=await file.text(),payload=JSON.parse(serialized),validation=validateLocalEditionBackup(payload,{serialized});
    if(!validation.valid)throw new Error(validation.errors[0]);
    const summary=validation.normalized.summary,bankText=validation.questionBankMode==='replace'?` · 문제은행 ${summary.questions}문제`: ' · 현재 문제은행 유지',historyText=validation.auxiliaryMode==='replace'?` · 시험 이력 ${summary.examHistory}개`: ' · 현재 상세 이력 유지',message=`백업 ${summary.answers}개 풀이 · 오답 ${summary.wrong}개 · 즐겨찾기 ${summary.favorites}개${bankText}${historyText}를 복원합니다. 현재 로컬 상태는 교체됩니다.`;
    if(!globalThis.confirm(message)){event.target.value='';return;}
    restoreLocalEditionBackup(payload,localStorage);toast('Local Edition 백업을 복원했습니다. 화면을 다시 불러옵니다.');setTimeout(()=>location.reload(),450);
  }catch(error){toast(`복원 실패: ${error.message}`);event.target.value='';}
});
