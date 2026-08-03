import {buildAcceptanceEvidence,summarizeChecklist,toggleChecklistItem} from './rc1-preview-checklist-engine.js';
import {buildRc1EvidenceBundle,renderRc1EvidenceMarkdown,validateRc1EvidenceBundle} from './rc1-evidence-bundle.js';

const STORAGE_KEY='alp-rc1-preview-checklist-v1';
const RELEASE_META_KEY='alp-rc1-release-evidence-meta-v1';
const $=id=>document.getElementById(id);
let state={};

function load(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');}catch{return {};}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function loadReleaseMeta(){try{return JSON.parse(localStorage.getItem(RELEASE_META_KEY)||'{}');}catch{return {};}}
function saveReleaseMeta(meta){localStorage.setItem(RELEASE_META_KEY,JSON.stringify(meta));}
function render(){const summary=summarizeChecklist(state);state=summary.checklist;document.querySelectorAll('[data-check-id]').forEach(input=>{input.checked=Boolean(state[input.dataset.checkId]);});$('rc1ChecklistProgress').textContent=`${summary.complete}/${summary.total}`;$('rc1ChecklistPercent').textContent=`${summary.percent}%`;$('rc1ChecklistBar').style.width=`${summary.percent}%`;$('rc1ChecklistState').textContent=summary.ready?'RC1 REVIEW COMPLETE':`${summary.remaining}개 항목 남음`;$('rc1ChecklistState').dataset.ready=String(summary.ready);}
function change(event){const id=event.target.dataset.checkId;if(!id)return;state=toggleChecklistItem(state,id,event.target.checked);save();render();}
function reset(){if(!confirm('RC1 점검 기록을 초기화할까요?'))return;state={};save();render();}
function download(name,content,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);}
async function fetchJson(path){const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error(`${path} (${response.status})`);return response.json();}
async function exportEvidence(){
  const button=$('exportRc1Evidence');
  const previous=button.textContent;
  button.disabled=true;button.textContent='증적 생성 중...';
  try{
    const saved=loadReleaseMeta();
    const commitSha=prompt('검증 대상 commit SHA를 입력하세요.',saved.commitSha||'')?.trim()||'';
    const ciRunUrl=prompt('성공한 GitHub Actions CI URL을 입력하세요.',saved.ciRunUrl||'')?.trim()||'';
    saveReleaseMeta({commitSha,ciRunUrl});
    const [manifest,readiness,featureComplete]=await Promise.all([fetchJson('release-manifest.json'),fetchJson('reports/release-readiness.json'),fetchJson('reports/feature-complete.json')]);
    const acceptance=buildAcceptanceEvidence(state);
    const bundle=buildRc1EvidenceBundle({manifest,acceptance,readiness,featureComplete,commitSha,ciRunUrl});
    const validation=validateRc1EvidenceBundle(bundle);
    bundle.validation=validation;
    const stamp=bundle.generatedAt.replace(/[:.]/g,'-');
    download(`alp-rc1-evidence-${stamp}.json`,`${JSON.stringify(bundle,null,2)}\n`,'application/json');
    download(`alp-rc1-evidence-${stamp}.md`,`${renderRc1EvidenceMarkdown(bundle)}\n`,'text/markdown');
    alert(validation.valid?'RC1 증적 JSON과 Markdown을 저장했습니다.':'증적은 저장했지만 릴리즈 조건을 충족하지 못했습니다:\n- '+validation.errors.join('\n- '));
  }catch(error){alert(`RC1 증적 생성 실패: ${error.message}`);}
  finally{button.disabled=false;button.textContent=previous;}
}

document.addEventListener('DOMContentLoaded',()=>{state=load();document.querySelectorAll('[data-check-id]').forEach(input=>input.addEventListener('change',change));$('resetRc1Checklist').addEventListener('click',reset);$('exportRc1Evidence').addEventListener('click',exportEvidence);render();});
