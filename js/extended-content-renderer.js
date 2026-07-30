import { loadQuestionContent, getContentSource } from './content-loader.js';
import { renderMediaGallery } from './media-viewer.js';

const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

export function findQuestionByRenderedText(questions, renderedText) {
  const target = normalize(renderedText).replace(/^\d+\.\s*/, '');
  if (!target) return null;
  return questions.find(question => ['ko', 'en'].some(lang => {
    const source = normalize(question.content?.[lang]?.question);
    return source === target || target.endsWith(source);
  })) || null;
}

export function buildExtendedDetailsHtml(question, language = 'ko') {
  if (!question) return '';
  const pedagogy = question.pedagogy || {};
  const easy = pedagogy.easyExplanation?.[language] || pedagogy.easyExplanation?.en || '';
  const wrong = pedagogy.wrongChoiceExplanations?.[language] || pedagogy.wrongChoiceExplanations?.en || [];
  const choices = question.content?.[language]?.choices || question.content?.en?.choices || [];
  const terms = question.terminology || [];
  const source = [question.source?.reference, question.source?.publisher, question.source?.edition].filter(Boolean).join(' · ');
  const blocks = [];
  if (easy) blocks.push(`<section class="extended-block"><h4>${language === 'ko' ? '쉬운 설명' : 'Plain explanation'}</h4><p>${escapeHtml(easy)}</p></section>`);
  if (Array.isArray(wrong) && wrong.length) {
    const rows = wrong.map((text, index) => {
      if (!text) return '';
      const label = `${String.fromCharCode(65 + index)}. ${choices[index] || ''}`;
      return `<li><strong>${escapeHtml(label)}</strong><span>${escapeHtml(text)}</span></li>`;
    }).filter(Boolean).join('');
    if (rows) blocks.push(`<section class="extended-block"><h4>${language === 'ko' ? '보기별 해설' : 'Choice explanations'}</h4><ul class="choice-explanation-list">${rows}</ul></section>`);
  }
  if (terms.length) blocks.push(`<section class="extended-block"><h4>${language === 'ko' ? '관련 용어' : 'Terminology'}</h4><div class="extended-term-links">${terms.map(term => `<a href="glossary.html?term=${encodeURIComponent(term)}">${escapeHtml(term)}</a>`).join('')}</div></section>`);
  if (source) blocks.push(`<section class="extended-block extended-source"><h4>${language === 'ko' ? '근거' : 'Reference'}</h4><p>${escapeHtml(source)}</p></section>`);
  return blocks.join('');
}

async function loadContext() {
  const [bank, media] = await Promise.all([
    loadQuestionContent({ source: getContentSource() }),
    fetch('data/media-assets.json').then(response => response.ok ? response.json() : { assets: [] })
  ]);
  return { questions: bank.questions || [], assets: media.assets || [] };
}

function languageFromDocument() { return document.documentElement.lang === 'en' ? 'en' : 'ko'; }
function ensureRegion(id, anchor, position = 'afterend') {
  let node = document.getElementById(id);
  if (!node) { node = document.createElement('div'); node.id = id; node.className = 'extended-content-region'; anchor.insertAdjacentElement(position, node); }
  return node;
}

export function resolveQuestionMedia(question, assets) {
  const byId = new Map((assets || []).map(asset => [asset.id, asset]));
  return (question?.media || []).map(ref => byId.get(ref?.assetId)).filter(Boolean);
}

function renderQuestionMedia(question, assets, region, language) {
  const resolved = resolveQuestionMedia(question, assets);
  if (!resolved.length) { region.replaceChildren(); region.classList.add('hidden'); return; }
  region.classList.remove('hidden');
  renderMediaGallery(region, resolved, { language });
}

function installStudyIntegration(context) {
  const questionNode = document.getElementById('questionText');
  const explanationNode = document.getElementById('explanationBox');
  const resultNode = document.getElementById('resultBox');
  if (!questionNode || !explanationNode || !resultNode) return;
  const mediaRegion = ensureRegion('studyExtendedMedia', questionNode);
  const detailsRegion = ensureRegion('studyExtendedDetails', explanationNode);
  const update = () => {
    const question = findQuestionByRenderedText(context.questions, questionNode.textContent);
    const language = languageFromDocument();
    renderQuestionMedia(question, context.assets, mediaRegion, language);
    const canShow = question && !resultNode.classList.contains('hidden') && !explanationNode.classList.contains('hidden');
    detailsRegion.innerHTML = canShow ? buildExtendedDetailsHtml(question, language) : '';
    detailsRegion.classList.toggle('hidden', !canShow || !detailsRegion.innerHTML);
  };
  const observer = new MutationObserver(() => queueMicrotask(update));
  [questionNode, explanationNode, resultNode].forEach(node => observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] }));
  update();
}

function enhanceReviewArticle(article, context) {
  if (article.dataset.extendedEnhanced === 'true') return;
  const question = findQuestionByRenderedText(context.questions, article.querySelector('h4')?.textContent || '');
  if (!question) return;
  const details = document.createElement('div');
  details.className = 'extended-review-details';
  details.innerHTML = buildExtendedDetailsHtml(question, 'ko');
  article.append(details);
  const media = document.createElement('div');
  media.className = 'extended-review-media';
  article.insertBefore(media, details);
  renderQuestionMedia(question, context.assets, media, 'ko');
  article.dataset.extendedEnhanced = 'true';
}

function installExamIntegration(context) {
  const questionNode = document.getElementById('examQuestion');
  const reviewList = document.getElementById('reviewList');
  const wrongList = document.getElementById('wrongList');
  if (!questionNode || !reviewList || !wrongList) return;
  const mediaRegion = ensureRegion('examExtendedMedia', questionNode);
  const updateQuestion = () => renderQuestionMedia(findQuestionByRenderedText(context.questions, questionNode.textContent), context.assets, mediaRegion, 'ko');
  const enhanceReviews = () => [...reviewList.querySelectorAll('.review-item'), ...wrongList.querySelectorAll('.review-item')].forEach(article => enhanceReviewArticle(article, context));
  new MutationObserver(() => queueMicrotask(updateQuestion)).observe(questionNode, { childList: true, subtree: true, characterData: true });
  [reviewList, wrongList].forEach(node => new MutationObserver(() => queueMicrotask(enhanceReviews)).observe(node, { childList: true, subtree: true }));
  updateQuestion();
  enhanceReviews();
}

async function init() {
  const context = await loadContext();
  installStudyIntegration(context);
  installExamIntegration(context);
}

if (typeof document !== 'undefined') init().catch(error => console.warn('Extended content integration unavailable:', error));
