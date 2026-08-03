import {summarizeChecklist,toggleChecklistItem} from './rc1-preview-checklist-engine.js';

const STORAGE_KEY='alp-rc1-preview-checklist-v1';
const $=id=>document.getElementById(id);
let state={};

function load(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');}catch{return {};}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function render(){const summary=summarizeChecklist(state);state=summary.checklist;document.querySelectorAll('[data-check-id]').forEach(input=>{input.checked=Boolean(state[input.dataset.checkId]);});$('rc1ChecklistProgress').textContent=`${summary.complete}/${summary.total}`;$('rc1ChecklistPercent').textContent=`${summary.percent}%`;$('rc1ChecklistBar').style.width=`${summary.percent}%`;$('rc1ChecklistState').textContent=summary.ready?'RC1 REVIEW COMPLETE':`${summary.remaining}개 항목 남음`;$('rc1ChecklistState').dataset.ready=String(summary.ready);}
function change(event){const id=event.target.dataset.checkId;if(!id)return;state=toggleChecklistItem(state,id,event.target.checked);save();render();}
function reset(){if(!confirm('RC1 점검 기록을 초기화할까요?'))return;state={};save();render();}

document.addEventListener('DOMContentLoaded',()=>{state=load();document.querySelectorAll('[data-check-id]').forEach(input=>input.addEventListener('change',change));$('resetRc1Checklist').addEventListener('click',reset);render();});
