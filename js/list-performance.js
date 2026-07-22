const DEFAULT_PAGE_SIZE = 80;
const TARGETS = [
  ['questionList', 100],
  ['reviewQueue', 80],
  ['assetList', 80],
  ['compareList', 60],
  ['validationList', 80]
];

export function chunkItems(items = [], size = DEFAULT_PAGE_SIZE) {
  const safeSize = Math.max(1, Number(size) || DEFAULT_PAGE_SIZE);
  const chunks = [];
  for (let index = 0; index < items.length; index += safeSize) chunks.push(items.slice(index, index + safeSize));
  return chunks;
}

export class ProgressiveListController {
  constructor(container, { pageSize = DEFAULT_PAGE_SIZE } = {}) {
    this.container = container;
    this.pageSize = Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE);
    this.pending = [];
    this.observer = new MutationObserver(() => this.compact());
    this.observer.observe(container, { childList: true });
    this.compact();
  }

  compact() {
    if (this.busy) return;
    this.busy = true;
    this.observer.disconnect();
    this.container.querySelector('[data-progressive-more]')?.remove();
    const children = [...this.container.children].filter(node => !node.hasAttribute('data-progressive-more'));
    this.pending = children.slice(this.pageSize);
    this.pending.forEach(node => node.remove());
    this.appendMoreButton();
    this.observer.observe(this.container, { childList: true });
    this.busy = false;
  }

  appendMoreButton() {
    if (!this.pending.length) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-secondary progressive-list-more';
    button.dataset.progressiveMore = 'true';
    button.textContent = `더 보기 (${this.pending.length}개 남음)`;
    button.addEventListener('click', () => this.revealNext());
    this.container.append(button);
  }

  revealNext() {
    this.observer.disconnect();
    this.container.querySelector('[data-progressive-more]')?.remove();
    const next = this.pending.splice(0, this.pageSize);
    const fragment = document.createDocumentFragment();
    next.forEach(node => fragment.append(node));
    this.container.append(fragment);
    this.appendMoreButton();
    this.observer.observe(this.container, { childList: true });
    window.dispatchEvent(new CustomEvent('alp:announce', { detail: { message: `${next.length}개 항목을 추가로 표시했습니다.` } }));
  }

  destroy() {
    this.observer.disconnect();
    this.container.querySelector('[data-progressive-more]')?.remove();
    const fragment = document.createDocumentFragment();
    this.pending.forEach(node => fragment.append(node));
    this.container.append(fragment);
    this.pending = [];
  }
}

function initialize() {
  TARGETS.forEach(([id, pageSize]) => {
    const container = document.getElementById(id);
    if (!container || container.dataset.progressiveList === 'true') return;
    container.dataset.progressiveList = 'true';
    new ProgressiveListController(container, { pageSize });
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}
