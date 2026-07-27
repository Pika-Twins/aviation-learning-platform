import {buildSu6ProductionProgress} from './su6-production-progress.js';

const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const rate=(value,total)=>total?Math.round(value/total*100):0;

function render(progress){
  const metrics=[['원본 적재',progress.loaded,progress.rates.loaded],['한국어 번역',progress.translation,progress.rates.translation],['양언어 해설',progress.explanation,progress.rates.explanation],['Figure 준비',progress.media,progress.rates.media],['교육 검수',progress.review,progress.rates.review]];
  $('#su6ProductionKpis').innerHTML=metrics.map(([label,value,percent])=>`<article class="kpi-card"><strong>${value}/104</strong><span>${escapeHtml(label)} · ${percent}%</span></article>`).join('');
  $('#su6SectionProgress').innerHTML=progress.sections.map(section=>{
    const translation=rate(section.translation,section.total),review=rate(section.review,section.total),media=rate(section.media,section.total);
    return `<article class="release-card" data-ready="${review===100}"><header><strong>${escapeHtml(section.label)}</strong><span>${section.loaded}/${section.total}</span></header><div class="gate-metrics"><span>번역 ${translation}%</span><span>해설 ${rate(section.explanation,section.total)}%</span><span>Figure ${media}%</span><span>검수 ${review}%</span></div><div class="progress"><span style="width:${translation}%"></span></div><p>${section.start===section.end?section.start:`${section.start}–${section.end}`}번 · 남은 번역 ${Math.max(0,section.total-section.translation)}문제</p></article>`;
  }).join('');
}

async function load(){
  try{
    const manifest=await fetch('data/golden/manifest.json',{cache:'no-store'}).then(response=>response.json());
    const documents=await Promise.all(manifest.files.map(async file=>({file,document:await fetch(`data/golden/${file}`,{cache:'no-store'}).then(response=>response.json())})));
    render(buildSu6ProductionProgress(documents));
  }catch(error){
    const root=$('#su6SectionProgress');
    if(root)root.innerHTML=`<p>SU6 제작 현황을 불러오지 못했습니다: ${escapeHtml(error.message)}</p>`;
  }
}

load();
