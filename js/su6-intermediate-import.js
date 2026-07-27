const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??'').trim();

export const SU6_BATCHES=Object.freeze([
  {file:'gleim-atp-su6-airspace-review-01.json',start:1,end:24,id:'gleim-atp-su6-golden-review-01'},
  {file:'gleim-atp-su6-airspace-review-02.json',start:25,end:48,id:'gleim-atp-su6-golden-review-02'},
  {file:'gleim-atp-su6-airspace-review-03.json',start:49,end:72,id:'gleim-atp-su6-golden-review-03'},
  {file:'gleim-atp-su6-airspace-review-04a.json',start:73,end:88,id:'gleim-atp-su6-golden-review-04a'},
  {file:'gleim-atp-su6-airspace-review-04b.json',start:89,end:104,id:'gleim-atp-su6-golden-review-04b'}
]);

export function questionNumber(question={}){
  const match=text(question.id).match(/SU6-(\d{3})$/);
  return match?Number(match[1]):Number(question.source?.originalNumber)||0;
}

export function normalizeSu6Question(question={}){
  const number=questionNumber(question);
  const ko=question.content?.ko||{};
  const translated=Boolean(text(ko.question)&&list(ko.choices).length>=3&&text(ko.explanation));
  const pendingMedia=list(question.media).some(item=>item.status==='pending-extraction');
  return {
    ...question,
    id:`FAA-ATP-SU6-${String(number).padStart(3,'0')}`,
    learningObjective:question.learningObjective||`FAA-ATP.SU6.${String(number).padStart(3,'0')}`,
    status:'draft',
    source:{...question.source,originalNumber:String(number),translation:translated?'human-reviewed-draft':'pending'},
    review:{required:true,status:translated?'bilingual-draft':'translation-pending',reasons:[...(!translated?['Korean translation pending']:[]),...(pendingMedia?['Figure asset extraction pending']:[]),'Aviation instructor review required']},
    revision:{version:Math.max(1,Number(question.revision?.version)||1),updatedAt:question.revision?.updatedAt||new Date().toISOString().slice(0,10)}
  };
}

export function splitSu6Intermediate(document={},options={}){
  const questions=list(document.questions).map(normalizeSu6Question).sort((a,b)=>questionNumber(a)-questionNumber(b));
  const numbers=questions.map(questionNumber);
  const duplicates=[...new Set(numbers.filter((value,index)=>numbers.indexOf(value)!==index))];
  const missing=Array.from({length:104},(_,index)=>index+1).filter(number=>!numbers.includes(number));
  const outOfRange=numbers.filter(number=>number<1||number>104);
  if(duplicates.length||outOfRange.length)throw new Error(`Invalid SU6 numbering: duplicates=${duplicates.join(',')||'none'} outOfRange=${outOfRange.join(',')||'none'}`);
  if(options.strict!==false&&missing.length)throw new Error(`Missing SU6 questions: ${missing.join(',')}`);
  const updatedAt=options.updatedAt||new Date().toISOString().slice(0,10);
  const batches=SU6_BATCHES.map(batch=>({
    file:batch.file,
    document:{schemaVersion:'1.0.0',dataset:{id:batch.id,title:{en:`GLEIM ATP SU6 Golden Review ${batch.start}-${batch.end}`,ko:`GLEIM ATP SU6 골든 검수 ${batch.start}-${batch.end}`},updatedAt,status:'draft',source:{publisher:document.source?.publisher||'Gleim Publications',edition:document.source?.edition||'ATP 2020',unit:document.source?.unit||'SU 6: Airspace and Airports'}},questions:questions.filter(question=>{const number=questionNumber(question);return number>=batch.start&&number<=batch.end;})}
  }));
  return {batches,summary:{questions:questions.length,missing,duplicates,outOfRange,files:batches.length,counts:Object.fromEntries(batches.map(batch=>[batch.file,batch.document.questions.length]))}};
}
