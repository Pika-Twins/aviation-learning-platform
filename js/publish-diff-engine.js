const clone=value=>JSON.parse(JSON.stringify(value));
const text=value=>String(value??'').trim();

function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.keys(value).sort().reduce((result,key)=>{result[key]=canonical(value[key]);return result;},{});
  return value;
}
const stable=value=>JSON.stringify(canonical(value));

function questionMap(bank={}){
  return new Map((Array.isArray(bank.questions)?bank.questions:[]).filter(q=>q?.id).map(q=>[q.id,q]));
}

export function compareDatasets(previousBank={},nextBank={}){
  const before=questionMap(previousBank),after=questionMap(nextBank);
  const added=[],removed=[],modified=[],unchanged=[];
  for(const [id,question] of after){
    if(!before.has(id)){added.push(id);continue;}
    if(stable(before.get(id))===stable(question))unchanged.push(id);else modified.push(id);
  }
  for(const id of before.keys())if(!after.has(id))removed.push(id);
  const sort=list=>list.sort((a,b)=>a.localeCompare(b));
  sort(added);sort(removed);sort(modified);sort(unchanged);
  return {added,removed,modified,unchanged,summary:{added:added.length,removed:removed.length,modified:modified.length,unchanged:unchanged.length,total:after.size,changed:added.length+removed.length+modified.length}};
}

export function generateReleaseNotes({title='Aviation Learning Platform Dataset',version='',batchId='',publisher='',note='',publishedAt=new Date().toISOString(),diff={}}={}){
  const summary=diff.summary||{added:0,removed:0,modified:0,unchanged:0,total:0,changed:0};
  return {
    type:'alp-release-notes',
    version:1,
    datasetVersion:text(version),
    title:text(title),
    batchId:text(batchId),
    publisher:text(publisher),
    publishedAt,
    note:text(note),
    summary:clone(summary),
    changes:{added:[...(diff.added||[])],modified:[...(diff.modified||[])],removed:[...(diff.removed||[])]}
  };
}

export function releaseNotesMarkdown(notes={}){
  const s=notes.summary||{};
  const section=(label,items=[])=>items.length?`\n## ${label}\n${items.map(id=>`- ${id}`).join('\n')}\n`:'';
  return `# ${text(notes.title)||'Dataset Release'}\n\nVersion: ${text(notes.datasetVersion)||'-'}\nBatch: ${text(notes.batchId)||'-'}\nPublished: ${text(notes.publishedAt)||'-'}\nPublisher: ${text(notes.publisher)||'-'}\n\n## Summary\n- Added: ${s.added||0}\n- Modified: ${s.modified||0}\n- Removed: ${s.removed||0}\n- Total questions: ${s.total||0}\n${text(notes.note)?`\n## Notes\n${text(notes.note)}\n`:''}${section('Added',notes.changes?.added)}${section('Modified',notes.changes?.modified)}${section('Removed',notes.changes?.removed)}`;
}
