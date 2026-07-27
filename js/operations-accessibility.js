export function nextGridIndex({index=0,total=0,columns=1,key=''}){
  if(total<=0)return -1;
  const cols=Math.max(1,Number(columns)||1);
  if(key==='Home')return 0;
  if(key==='End')return total-1;
  if(key==='ArrowRight')return Math.min(total-1,index+1);
  if(key==='ArrowLeft')return Math.max(0,index-1);
  if(key==='ArrowDown')return Math.min(total-1,index+cols);
  if(key==='ArrowUp')return Math.max(0,index-cols);
  return index;
}

export function estimateGridColumns(container,items=[]){
  if(!container||!items.length)return 1;
  const first=items[0];
  const width=first.getBoundingClientRect?.().width||54;
  const gap=parseFloat(getComputedStyle(container).columnGap||getComputedStyle(container).gap||8)||8;
  return Math.max(1,Math.floor((container.clientWidth+gap)/(width+gap)));
}

function labelQuestionCells(root=document){
  const grid=root.querySelector('#questionGrid');
  if(!grid)return;
  grid.setAttribute('role','grid');
  grid.setAttribute('aria-label','FAA Golden Dataset 문제 진행 격자');
  const cells=[...grid.querySelectorAll('.question-cell')];
  cells.forEach((cell,index)=>{
    cell.setAttribute('role','gridcell');
    cell.setAttribute('aria-rowindex',String(index+1));
    cell.setAttribute('aria-label',cell.title||cell.textContent.trim());
    cell.tabIndex=index===0?0:-1;
  });
}

function bindQuestionGrid(root=document){
  const grid=root.querySelector('#questionGrid');
  if(!grid||grid.dataset.keyboardBound==='true')return;
  grid.dataset.keyboardBound='true';
  grid.addEventListener('keydown',event=>{
    const cells=[...grid.querySelectorAll('.question-cell:not([hidden])')];
    const index=cells.indexOf(event.target);
    if(index<0)return;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();event.target.click();return;}
    if(!['Home','End','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();
    const next=nextGridIndex({index,total:cells.length,columns:estimateGridColumns(grid,cells),key:event.key});
    cells.forEach((cell,itemIndex)=>cell.tabIndex=itemIndex===next?0:-1);
    cells[next]?.focus();
  });
}

function bindStudioShortcuts(root=document){
  if(!root.querySelector('#studioForm')||root.body?.dataset.studioKeys==='true')return;
  root.body.dataset.studioKeys='true';
  root.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
      event.preventDefault();
      root.querySelector('#saveDraft:not([disabled])')?.click();
    }
    if(event.altKey&&event.key.toLowerCase()==='r'){
      event.preventDefault();
      root.querySelector('#requestReview:not([disabled])')?.click();
    }
  });
  const save=root.querySelector('#saveDraft');
  const review=root.querySelector('#requestReview');
  if(save)save.setAttribute('aria-keyshortcuts','Control+S Meta+S');
  if(review)review.setAttribute('aria-keyshortcuts','Alt+R');
}

function annotateDynamicRegions(root=document){
  const regions=[
    ['#dashboardStatus','polite'],['#studioStatus','polite'],['#validationSummary','polite'],
    ['#evidenceGate','polite'],['#reviewBridgeState','polite'],['#lockState','polite']
  ];
  regions.forEach(([selector,live])=>{const node=root.querySelector(selector);if(node){node.setAttribute('role','status');node.setAttribute('aria-live',live);node.setAttribute('aria-atomic','true');}});
}

export function initializeOperationsAccessibility(root=document){
  annotateDynamicRegions(root);
  bindStudioShortcuts(root);
  labelQuestionCells(root);
  bindQuestionGrid(root);
  const observer=new MutationObserver(()=>{labelQuestionCells(root);bindQuestionGrid(root);});
  const grid=root.querySelector('#questionGrid');
  if(grid)observer.observe(grid,{childList:true});
  return observer;
}

if(typeof document!=='undefined'){
  const start=()=>initializeOperationsAccessibility(document);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}
