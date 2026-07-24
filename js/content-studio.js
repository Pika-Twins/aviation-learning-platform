import {normalizeStudioQuestion,validateStudioQuestion,applyStudioPatch,replaceQuestionInDataset} from './content-studio-engine.js';

const $=selector=>document.querySelector(selector);
let documents=[];
let activeDocument=null;
let activeQuestion=null;
let conceptIds=[];
let terms=[];

function allQuestions(){return documents.flatMap(item=>item.document.questions.map(question=>({file:item.file,question})));}
function draftKey(id){return `alp-content-studio-draft:${id}`;}
function setPathValue(path,value){activeQuestion=applyStudioPatch(activeQuestion,{[path]:value});activeDocument.document=replaceQuestionInDataset(activeDocument.document,activeQuestion);renderValidation();}
function fillField(path,value){const node=document.querySelector(`[data-path="${path}"]`);if(node)node.value=value??'';}
function renderChoices(language){const root=$(`#${language}Choices`);root.innerHTML=activeQuestion.content[language].choices.map((choice,index)=>`<label class="choice-row"><strong>${String.fromCharCode(65+index)}</strong><input data-choice-language="${language}" data-choice-index="${index}" value="${String(choice).replaceAll('&','&amp;').replaceAll('"','&quot;')}"></label>`).join('');}
function renderValidation(){const result=validateStudioQuestion(activeQuestion);$('#validationSummary').textContent=`완성도 ${result.completionRate}% · ${result.passed}/${result.total}`;$('#validationChecks').innerHTML=result.checks.map(item=>`<span data-valid="${item.valid}">${item.valid?'✓':'⚠'} ${item.label}</span>`).join('');}
function renderTerms(){const query=$('#termSearch').value.trim().toLowerCase();$('#termOptions').innerHTML=terms.filter(term=>!activeQuestion.terminology.includes(term)&&(!query||term.toLowerCase().includes(query))).slice(0,24).map(term=>`<button type="button" data-add-term="${term}">${term}</button>`).join('');$('#selectedTerms').innerHTML=activeQuestion.terminology.map(term=>`<button type="button" data-remove-term="${term}" title="제거">${term} ×</button>`).join('');}
function renderQuestion(){const q=normalizeStudioQuestion(activeQuestion);activeQuestion=q;$('#questionId').value=q.id;for(const path of ['learningObjective','answer.correctChoice','source.translation','content.en.question','content.en.explanation','content.ko.question','content.ko.explanation','source.publisher','source.edition','source.pdfPage','source.printedPage','source.reference','pedagogy.conceptId'])fillField(path,path.split('.').reduce((value,key)=>value?.[key],q));renderChoices('en');renderChoices('ko');renderTerms();renderValidation();}
function selectQuestion(id){const found=allQuestions().find(item=>item.question.id===id);if(!found)return;activeDocument=documents.find(item=>item.file===found.file);activeQuestion=normalizeStudioQuestion(found.question);const saved=localStorage.getItem(draftKey(id));if(saved){try{activeQuestion=normalizeStudioQuestion(JSON.parse(saved));}catch{}}renderQuestion();$('#studioStatus').textContent=`${id} · ${found.file}`;}
function populateQuestionSelect(requested){const rows=allQuestions();$('#questionSelect').innerHTML=rows.map(item=>`<option value="${item.question.id}">${item.question.id}</option>`).join('');const id=rows.some(item=>item.question.id===requested)?requested:rows[0]?.question.id;if(id){$('#questionSelect').value=id;selectQuestion(id);}}
function download(name,data){const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);}
async function load(){try{const manifest=await fetch('data/golden/manifest.json',{cache:'no-store'}).then(response=>response.json());documents=await Promise.all(manifest.files.map(async file=>({file,document:await fetch(`data/golden/${file}`,{cache:'no-store'}).then(response=>response.json())})));const concepts=await fetch('data/concepts/faa-airspace.json',{cache:'no-store'}).then(response=>response.json());conceptIds=(concepts.subconcepts||[]).map(item=>item.id);terms=[...new Set(concepts.terminology||[])].sort();$('#conceptPicker').innerHTML='<option value="">선택</option>'+conceptIds.map(id=>`<option value="${id}">${id}</option>`).join('');const requested=new URLSearchParams(location.search).get('question');populateQuestionSelect(requested);}catch(error){$('#studioStatus').textContent=`로딩 실패: ${error.message}`;}}

$('#questionSelect').addEventListener('change',event=>selectQuestion(event.target.value));
$('#studioForm').addEventListener('input',event=>{const path=event.target.dataset.path;if(path)setPathValue(path,event.target.type==='number'?(event.target.value?Number(event.target.value):null):event.target.value);if(event.target.dataset.choiceLanguage){const language=event.target.dataset.choiceLanguage,index=Number(event.target.dataset.choiceIndex),choices=[...activeQuestion.content[language].choices];choices[index]=event.target.value;setPathValue(`content.${language}.choices`,choices);}});
$('#termSearch').addEventListener('input',renderTerms);
document.addEventListener('click',event=>{const add=event.target.dataset.addTerm,remove=event.target.dataset.removeTerm;if(add){setPathValue('terminology',[...activeQuestion.terminology,add]);renderTerms();}if(remove){setPathValue('terminology',activeQuestion.terminology.filter(term=>term!==remove));renderTerms();}});
$('#saveDraft').addEventListener('click',()=>{localStorage.setItem(draftKey(activeQuestion.id),JSON.stringify(activeQuestion));$('#studioStatus').textContent=`${activeQuestion.id} 브라우저 초안을 저장했습니다.`;});
$('#exportDataset').addEventListener('click',()=>download(activeDocument.file,activeDocument.document));
load();
