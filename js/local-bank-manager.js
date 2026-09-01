import {analyzeLocalBank} from './local-bank-manager-engine.js';
import {activateBookshelfBank,buildBookshelfBackup,createCollection,deleteEmptyCollection,ensureBookshelf,getBookshelfBank,getBookshelfState,moveBookshelfBank,putBankInBookshelf,removeBookshelfBank,renameBookshelfBank,renameCollection,restoreBookshelfBackup} from './bookshelf-store.js';
import {deleteInstalledAlpBank,installAlpBankFile} from './alpbank-manager.js';
import {listAlpBankPackages,removeAlpBankPackageData} from './alpbank-install-store.js';

const $=selector=>document.querySelector(selector);
const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const toast=message=>{const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),3200)};
let state=null;
let packages=new Map();
let filter='all';

function downloadJson(fileName,data){const blob=new Blob([`${JSON.stringify(data,null,2)}\n`],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=fileName;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);}
function collectionName(id){return state?.collections?.find(item=>item.id===id)?.name||id;}

function renderSummary(){
  const active=state.banks.find(bank=>bank.id===state.activeBankId),total=state.banks.reduce((sum,bank)=>sum+bank.questionCount,0),packageCount=[...packages.keys()].filter(id=>state.banks.some(bank=>bank.id===id)).length;
  $('#bankTitle').textContent=active?active.title:'활성 문제은행 없음';
  $('#bankMeta').textContent=active?`${collectionName(active.collectionId)} · ${active.questionCount.toLocaleString()}문항 · ID ${active.id}`:'문제은행을 추가하거나 기존 문제은행을 활성화하세요.';
  $('#validBadge').textContent=active?'사용 중':'대기';$('#validBadge').className=`badge ${active?'valid':''}`;
  const cards=[['컬렉션',state.collections.length],['문제은행',state.banks.length],['.alpbank',packageCount],['활성 문항',total.toLocaleString()],['현재 컬렉션',active?collectionName(active.collectionId):'-']];
  $('#summaryGrid').innerHTML=cards.map(([label,value])=>`<article class="summary-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}

function renderCollections(){
  const rows=[`<button class="collection-chip ${filter==='all'?'active':''}" data-filter="all"><strong>전체</strong><span>${state.banks.length}</span></button>`];
  for(const collection of state.collections){
    rows.push(`<article class="collection-card ${filter===collection.id?'active':''}" data-collection="${escapeHtml(collection.id)}"><button class="collection-filter" data-filter="${escapeHtml(collection.id)}"><strong>${escapeHtml(collection.name)}</strong><span>${collection.bankCount}개 · ${collection.questionCount.toLocaleString()}문항</span></button><div class="collection-edit"><input data-collection-name="${escapeHtml(collection.id)}" value="${escapeHtml(collection.name)}" aria-label="컬렉션 이름" /><button data-action="rename-collection" data-id="${escapeHtml(collection.id)}">저장</button>${collection.id==='asa'?'':`<button class="danger-link" data-action="delete-collection" data-id="${escapeHtml(collection.id)}" ${collection.bankCount?'disabled':''}>삭제</button>`}</div></article>`);
  }
  $('#collectionList').innerHTML=rows.join('');
}

function renderBanks(){
  const banks=state.banks.filter(bank=>filter==='all'||bank.collectionId===filter);
  if(!banks.length){$('#bankCatalog').innerHTML='<div class="empty-state"><strong>이 컬렉션에 문제은행이 없습니다.</strong><span>.alpbank 또는 JSON을 추가한 뒤 원하는 컬렉션으로 이동하세요.</span></div>';return;}
  $('#bankCatalog').innerHTML=banks.map(bank=>{
    const active=bank.id===state.activeBankId,pkg=packages.get(bank.id),version=pkg?.packageInfo?.version||pkg?.manifest?.version||'',assetCount=Number(pkg?.manifest?.assetCount||0);
    const options=state.collections.map(collection=>`<option value="${escapeHtml(collection.id)}" ${collection.id===bank.collectionId?'selected':''}>${escapeHtml(collection.name)}</option>`).join('');
    const packageBadge=pkg?`<span class="badge valid">.alpbank${version?` v${escapeHtml(version)}`:''}</span>`:'';
    const packageMeta=pkg?`<span>Bank Studio 패키지${assetCount?` · Figure ${assetCount}개`:''}</span>`:'<span>JSON / 기존 문제은행</span>';
    return `<article class="bank-card ${active?'active':''}" data-bank="${escapeHtml(bank.id)}"><div class="bank-card-head"><div><span class="bank-collection">${escapeHtml(collectionName(bank.collectionId))}</span><strong>${escapeHtml(bank.title)}</strong></div><div>${packageBadge}<span class="badge ${active?'valid':''}">${active?'사용 중':`${bank.questionCount.toLocaleString()}문항`}</span></div></div><label>문제은행 이름<input data-bank-title="${escapeHtml(bank.id)}" value="${escapeHtml(bank.title)}" /></label><label>컬렉션<select data-bank-collection="${escapeHtml(bank.id)}">${options}</select></label><div class="bank-meta">${packageMeta}<span>${escapeHtml(bank.id)}</span></div><div class="bank-actions"><button class="primary-action" data-action="activate-bank" data-id="${escapeHtml(bank.id)}" ${active?'disabled':''}>${active?'현재 사용 중':'이 문제은행 사용'}</button><button data-action="save-bank" data-id="${escapeHtml(bank.id)}">변경 저장</button><button data-action="export-bank" data-id="${escapeHtml(bank.id)}">JSON 저장</button><button class="danger-link" data-action="delete-bank" data-id="${escapeHtml(bank.id)}">${pkg?'.alpbank 삭제':'삭제'}</button></div></article>`;
  }).join('');
}

function render(){renderSummary();renderCollections();renderBanks();}
async function refresh(){const [nextState,installed]=await Promise.all([getBookshelfState(),listAlpBankPackages().catch(()=>[])]);state=nextState;packages=new Map(installed.map(item=>[item.bankId,item]));render();}

async function addJson(event){
  const files=[...(event.target.files||[])];event.target.value='';if(!files.length)return;
  let added=0;
  for(const file of files){
    try{const bank=JSON.parse(await file.text()),analysis=analyzeLocalBank(bank);if(!analysis.valid)throw new Error(analysis.errors?.[0]||'유효하지 않은 문제은행입니다.');await putBankInBookshelf(bank,{collectionId:filter==='all'?undefined:filter});await removeAlpBankPackageData(bank.dataset.id).catch(()=>{});added+=1;}catch(error){toast(`${file.name}: ${error.message}`);}
  }
  await refresh();if(added)toast(`${added}개 JSON 문제은행을 책장에 추가했습니다.`);
}

async function addAlpBank(event){
  const files=[...(event.target.files||[])];event.target.value='';if(!files.length)return;
  let installed=0,updated=0;
  for(const file of files){
    try{const result=await installAlpBankFile(file,{collectionId:filter==='all'?undefined:filter});if(result.action==='update')updated+=1;else installed+=1;toast(`${file.name}: ${result.action==='update'?'업데이트':'설치'} 완료 · ${result.questionCount.toLocaleString()}문항${result.version?` · v${result.version}`:''}`);}catch(error){toast(`${file.name}: ${error.message}`);}
  }
  await refresh();if(installed||updated)toast(`.alpbank 처리 완료 · 신규 ${installed}개 · 업데이트 ${updated}개`);
}

async function createNewCollection(){const input=$('#newCollectionName'),name=input.value.trim();if(!name)return toast('컬렉션 이름을 입력하세요.');try{filter=await createCollection(name);input.value='';await refresh();toast('컬렉션을 만들었습니다.');}catch(error){toast(error.message);}}

async function handleAction(event){
  const button=event.target.closest('[data-action],[data-filter]');if(!button)return;
  if(button.dataset.filter){filter=button.dataset.filter;render();return;}
  const action=button.dataset.action,id=button.dataset.id;
  try{
    if(action==='rename-collection'){const input=document.querySelector(`[data-collection-name="${CSS.escape(id)}"]`);await renameCollection(id,input.value);}
    else if(action==='delete-collection'){if(!confirm('빈 컬렉션을 삭제할까요?'))return;await deleteEmptyCollection(id);if(filter===id)filter='all';}
    else if(action==='activate-bank'){await activateBookshelfBank(id);toast('활성 문제은행을 변경했습니다. 학습·시험에서 바로 사용됩니다.');}
    else if(action==='save-bank'){
      const title=document.querySelector(`[data-bank-title="${CSS.escape(id)}"]`).value,collectionId=document.querySelector(`[data-bank-collection="${CSS.escape(id)}"]`).value;
      const current=state.banks.find(bank=>bank.id===id);if(title!==current.title)await renameBookshelfBank(id,title);if(collectionId!==current.collectionId)await moveBookshelfBank(id,collectionId);toast('문제은행 정보를 저장했습니다.');
    }
    else if(action==='export-bank'){const bank=await getBookshelfBank(id);downloadJson(`${id}.alp-bank.json`,bank);return;}
    else if(action==='delete-bank'){
      const pkg=packages.get(id),message=pkg?'이 .alpbank 문제은행과 저장된 Figure 자산을 삭제할까요? 같은 Bank ID의 학습기록은 재설치를 위해 보존됩니다.':'이 문제은행을 책장에서 삭제할까요? 학습기록은 별도 데이터에 남아 있을 수 있습니다.';if(!confirm(message))return;
      if(pkg)await deleteInstalledAlpBank(id);else await removeBookshelfBank(id);toast('문제은행을 삭제했습니다.');
    }
    await refresh();
  }catch(error){toast(error.message);}
}

async function exportBackup(){try{const backup=await buildBookshelfBackup();downloadJson(`ALP-Bookshelf-Backup-${new Date().toISOString().slice(0,10)}.json`,backup);toast('책장 전체 백업을 저장했습니다. .alpbank 원본 파일은 별도로 보관하세요.');}catch(error){toast(error.message);}}
async function restoreBackup(event){const file=event.target.files?.[0];event.target.value='';if(!file)return;try{const payload=JSON.parse(await file.text());if(!confirm('현재 책장을 백업 내용으로 교체할까요?'))return;await restoreBookshelfBackup(payload);filter='all';await refresh();toast('책장 백업을 복원했습니다. .alpbank Figure는 원본 패키지를 다시 설치하면 복원됩니다.');}catch(error){toast(error.message);}}

$('#collectionList').addEventListener('click',handleAction);$('#bankCatalog').addEventListener('click',handleAction);$('#createCollection').addEventListener('click',createNewCollection);$('#newCollectionName').addEventListener('keydown',event=>{if(event.key==='Enter')createNewCollection();});$('#importBankInput').addEventListener('change',addJson);$('#importAlpBankInput').addEventListener('change',addAlpBank);$('#exportLibrary').addEventListener('click',exportBackup);$('#restoreLibraryInput').addEventListener('change',restoreBackup);$('#refreshBank').addEventListener('click',refresh);

try{await ensureBookshelf();await refresh();}catch(error){console.error(error);toast(error.message);}
