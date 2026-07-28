import {buildPlatformDashboard,PLATFORM_BANKS} from './platform-dashboard-model.js';

const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const STORAGE_KEYS=['alp.learning.v1','alp.study.v1','alp.progress.v1','alp.su6.product.v1'];
const SETTINGS_KEY='alp.platform.settings.v1';
const RECENT_KEY='alp.platform.recent.v1';
const viewTitles={dashboard:'대시보드',banks:'문제은행',review:'복습',analytics:'통계',settings:'설정'};

function readJson(key,fallback={}){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function mergedLearningState(){return STORAGE_KEYS.reduce((state,key)=>({...state,...readJson(key,{})}),{})}
function escapeHtml(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]))}
function toast(message){const node=$('#platformToast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2200)}

let model=buildPlatformDashboard({learning:mergedLearningState(),recent:readJson(RECENT_KEY,[])});

function openView(view,{updateHash=true}={}){
  if(!viewTitles[view])view='dashboard';
  $$('[data-view-panel]').forEach(panel=>panel.classList.toggle('active',panel.dataset.viewPanel===view));
  $$('[data-view]').forEach(button=>button.classList.toggle('active',button.dataset.view===view));
  $('#viewTitle').textContent=viewTitles[view];
  document.querySelector('.platform-shell').classList.remove('menu-open');
  if(updateHash)history.replaceState(null,'',`#${view}`);
  $('#mainContent').focus({preventScroll:true});
}

function renderKpis(target,items){target.innerHTML=items.map(([label,value])=>`<article class="kpi-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('')}
function renderDashboard(){
  $('#heroProgress strong').textContent=`${model.completion}%`;
  renderKpis($('#dashboardKpis'),[['풀이 수',model.kpis.answered],['정답률',`${model.kpis.accuracy}%`],['저장된 오답',model.kpis.wrong],['북마크',model.kpis.favorites]]);
  $('#dashboardBanks').innerHTML=model.banks.slice(0,3).map(bank=>`<article class="bank-row"><span><strong>${escapeHtml(bank.group)} · ${escapeHtml(bank.title)}</strong><small>${escapeHtml(bank.description)}</small></span><span><span class="bank-progress"><i style="width:${bank.progress}%"></i></span><small>${bank.progress}%</small></span></article>`).join('');
  const review=[['오답',model.review.wrong,'index.html?mode=wrong'],['북마크',model.review.favorites,'index.html?mode=favorite'],['Flag',model.review.flags,'index.html']];
  $('#reviewSummary').innerHTML=review.map(([label,count,href])=>`<article class="review-row"><span><strong>${label}</strong><small>${count}개 대기</small></span><a class="secondary-link" href="${href}">열기</a></article>`).join('');
  $('#recentActivity').innerHTML=model.recent.length?model.recent.map(item=>`<article class="activity-row"><span><strong>${escapeHtml(item.title||'학습 세션')}</strong><small>${escapeHtml(item.date||item.updatedAt||'')}</small></span><span>${escapeHtml(item.score||item.accuracy||'')}</span></article>`).join(''):'<p>아직 저장된 학습 활동이 없습니다. 첫 학습을 시작하세요.</p>';
}

function renderBanks(query=''){
  const normalized=query.trim().toLowerCase();
  const banks=model.banks.filter(bank=>!normalized||`${bank.group} ${bank.title} ${bank.description}`.toLowerCase().includes(normalized));
  $('#bankCatalog').innerHTML=banks.map(bank=>`<article class="catalog-card" data-status="${bank.status}"><p class="eyebrow">${escapeHtml(bank.group)}</p><h3>${escapeHtml(bank.title)}</h3><p>${escapeHtml(bank.description)}</p><div class="bank-progress"><i style="width:${bank.progress}%"></i></div><footer><span>${bank.questions||'준비 중'}${bank.questions?' questions':''}</span>${bank.status==='available'?`<a class="primary-link" href="${bank.href}">학습</a>`:'<span>Planned</span>'}</footer></article>`).join('')||'<p>검색 결과가 없습니다.</p>';
}

function renderReview(){
  const cards=[
    {title:'오답노트',count:model.review.wrong,body:'틀린 문제만 다시 풀어 취약 개념을 보완합니다.',href:'index.html?mode=wrong'},
    {title:'북마크',count:model.review.favorites,body:'중요하거나 다시 볼 문제를 모아 학습합니다.',href:'index.html?mode=favorite'},
    {title:'Flagged',count:model.review.flags,body:'시험 중 표시한 문제를 다시 검토합니다.',href:'index.html'},
    {title:'맞춤 학습',count:model.review.total,body:'오답과 학습 기록을 기반으로 우선순위를 구성합니다.',href:'adaptive.html'}
  ];
  $('#reviewCards').innerHTML=cards.map(card=>`<article class="review-card"><strong>${card.count}</strong><h3>${escapeHtml(card.title)}</h3><p>${escapeHtml(card.body)}</p><a class="primary-link" href="${card.href}">시작</a></article>`).join('');
}

function renderAnalytics(){
  renderKpis($('#analyticsKpis'),[['총 풀이',model.kpis.answered],['정답률',`${model.kpis.accuracy}%`],['복습 대기',model.review.total],['SU6 진행률',`${model.completion}%`]]);
  $('#topicAnalytics').innerHTML=model.topics.map(topic=>`<div class="topic-row"><span>${escapeHtml(topic.label)}</span><div class="topic-track"><i style="width:${topic.accuracy}%"></i></div><strong>${topic.accuracy}%</strong></div>`).join('');
  $('#recommendations').innerHTML=model.recommendations.map(item=>`<article class="recommendation"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.body)}</p><a href="${item.href}">학습 열기</a></article>`).join('');
}

function loadSettings(){const settings=readJson(SETTINGS_KEY,{language:'both',mode:'all',dark:false});$('#languageSetting').value=settings.language;$('#modeSetting').value=settings.mode;$('#darkSetting').checked=Boolean(settings.dark);document.documentElement.dataset.theme=settings.dark?'dark':'light'}
function saveSettings(){const settings={language:$('#languageSetting').value,mode:$('#modeSetting').value,dark:$('#darkSetting').checked};localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));document.documentElement.dataset.theme=settings.dark?'dark':'light';toast('플랫폼 설정을 저장했습니다.')}
function exportData(){const payload={exportedAt:new Date().toISOString(),learning:mergedLearningState(),settings:readJson(SETTINGS_KEY,{}),recent:readJson(RECENT_KEY,[])};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='alp-learning-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);toast('학습 기록을 내보냈습니다.')}

$$('[data-view]').forEach(button=>button.addEventListener('click',()=>openView(button.dataset.view)));
$$('[data-open-view]').forEach(button=>button.addEventListener('click',()=>openView(button.dataset.openView)));
$('#menuToggle').addEventListener('click',()=>document.querySelector('.platform-shell').classList.toggle('menu-open'));
$('#themeToggle').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';$('#darkSetting').checked=dark});
$('#bankSearch').addEventListener('input',event=>renderBanks(event.target.value));
$('#saveSettings').addEventListener('click',saveSettings);
$('#exportData').addEventListener('click',exportData);
window.addEventListener('hashchange',()=>openView(location.hash.slice(1),{updateHash:false}));

renderDashboard();renderBanks();renderReview();renderAnalytics();loadSettings();openView(location.hash.slice(1)||'dashboard',{updateHash:false});
