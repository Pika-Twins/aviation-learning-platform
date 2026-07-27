const values = value => Array.isArray(value) ? value : [];

export function findDuplicates(items = [], getId = item => item?.id) {
  const seen = new Set();
  const duplicates = new Set();
  items.forEach(item => {
    const id = getId(item);
    if (!id) return;
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  });
  return [...duplicates].sort();
}

export function buildConceptIndex(conceptDocuments = []) {
  const ids = new Set();
  const questionLinks = new Map();
  const mediaLinks = new Map();
  conceptDocuments.forEach(document => {
    if (document?.id) ids.add(document.id);
    values(document?.subconcepts).forEach(concept => {
      if (!concept?.id) return;
      ids.add(concept.id);
      questionLinks.set(concept.id, values(concept.questions));
    });
    values(document?.media).forEach(mediaId => mediaLinks.set(mediaId, document.id));
  });
  return { ids, questionLinks, mediaLinks };
}

export function validateResourceLinks({ bank = {}, mediaRegistry = {}, conceptDocuments = [] } = {}) {
  const issues = [];
  const questions = values(bank.questions);
  const assets = values(mediaRegistry.assets);
  const questionIds = new Set(questions.map(item => item?.id).filter(Boolean));
  const mediaIds = new Set(assets.map(item => item?.id).filter(Boolean));
  const concepts = buildConceptIndex(conceptDocuments);

  findDuplicates(questions).forEach(id => issues.push({ type: 'duplicate-question', id, detail: `Duplicate question ID: ${id}` }));
  findDuplicates(assets).forEach(id => issues.push({ type: 'duplicate-media', id, detail: `Duplicate media ID: ${id}` }));

  assets.forEach(asset => {
    values(asset?.usage?.questionIds).forEach(id => {
      if (!questionIds.has(id)) issues.push({ type: 'media-missing-question', id: asset.id, target: id, detail: `${asset.id} references missing question ${id}` });
    });
    values(asset?.usage?.conceptIds).forEach(id => {
      if (!concepts.ids.has(id)) issues.push({ type: 'media-missing-concept', id: asset.id, target: id, detail: `${asset.id} references missing concept ${id}` });
    });
  });

  concepts.questionLinks.forEach((ids, conceptId) => ids.forEach(id => {
    if (!questionIds.has(id)) issues.push({ type: 'concept-missing-question', id: conceptId, target: id, detail: `${conceptId} references missing question ${id}` });
  }));

  concepts.mediaLinks.forEach((conceptId, mediaId) => {
    if (!mediaIds.has(mediaId)) issues.push({ type: 'concept-missing-media', id: conceptId, target: mediaId, detail: `${conceptId} references missing media ${mediaId}` });
  });

  assets.forEach(asset => {
    if (!values(asset?.usage?.questionIds).length && !values(asset?.usage?.conceptIds).length) issues.push({ type: 'orphan-media', id: asset.id, detail: `${asset.id} is not linked to a question or concept` });
  });

  questions.forEach(question => {
    const linked = assets.some(asset => values(asset?.usage?.questionIds).includes(question.id)) || [...concepts.questionLinks.values()].some(ids => ids.includes(question.id));
    if (!linked) issues.push({ type: 'orphan-question', id: question.id, detail: `${question.id} has no concept or media link` });
  });

  return {valid: !issues.some(issue => !['orphan-question'].includes(issue.type)),issues,summary: issues.reduce((map, issue) => ({ ...map, [issue.type]: (map[issue.type] || 0) + 1 }), {})};
}

export function inspectRelationships({questions=[],media=[],concepts=[]}={}){
  const conceptDocuments=concepts.some(item=>Array.isArray(item?.subconcepts))?concepts:[{id:'concept-root',subconcepts:concepts}];
  const result=validateResourceLinks({bank:{questions},mediaRegistry:{assets:media},conceptDocuments});
  const warnings=result.issues.filter(issue=>issue.type==='orphan-question').map(issue=>issue.detail);
  const errors=result.issues.filter(issue=>issue.type!=='orphan-question').map(issue=>issue.detail);
  return {valid:errors.length===0,errors,warnings,summary:result.summary,issues:result.issues};
}

export function extractInternalPaths(html = '') {
  const paths = [];
  const pattern = /\b(?:href|src)=["']([^"']+)["']/gi;
  let match;
  while ((match = pattern.exec(html))) {
    const value = match[1].trim();
    if (!value || value.startsWith('#') || /^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(value)) continue;
    paths.push(value.split('#')[0].split('?')[0].replace(/^\.\//, ''));
  }
  return [...new Set(paths)].filter(Boolean);
}

export function extractServiceWorkerPaths(source = '') {
  return [...new Set([...source.matchAll(/["']\.\/([^"']+)["']/g)].map(match => match[1]))].sort();
}