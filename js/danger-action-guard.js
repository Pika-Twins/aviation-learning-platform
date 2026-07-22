import { confirmAction } from './ux-shell.js';

export const DANGER_ACTIONS = Object.freeze({
  deleteBtn: {
    title: '문제 삭제',
    message: '선택한 문제를 삭제할까요? 이 작업은 편집본에서 즉시 반영됩니다.',
    confirmLabel: '삭제'
  },
  resetEditorBtn: {
    title: '문제 편집본 초기화',
    message: '브라우저의 편집본과 자동 임시저장을 삭제하고 저장소 기본 JSON으로 되돌릴까요?',
    confirmLabel: '초기화'
  },
  deleteAssetBtn: {
    title: '미디어 자산 삭제',
    message: '선택한 미디어 자산을 삭제할까요?',
    confirmLabel: '삭제'
  },
  resetMediaBtn: {
    title: '미디어 편집본 초기화',
    message: '브라우저에 저장된 미디어 편집본을 삭제하고 기본 등록부로 되돌릴까요?',
    confirmLabel: '초기화'
  },
  clearAllRecordsBtn: {
    title: '전체 학습 기록 초기화',
    message: '학습, 시험, Dashboard 기록을 모두 삭제할까요? 백업하지 않은 기록은 복구할 수 없습니다.',
    confirmLabel: '전체 삭제'
  }
});

export function getDangerAction(element) {
  if (!element) return null;
  const target = element.closest?.('button[id], [role="button"][id]');
  if (!target) return null;
  const config = DANGER_ACTIONS[target.id];
  return config ? { target, config } : null;
}

function replayConfirmedClick(target) {
  target.dataset.alpConfirmBypass = 'true';
  const originalConfirm = globalThis.confirm;
  globalThis.confirm = () => true;
  try {
    target.click();
  } finally {
    globalThis.confirm = originalConfirm;
    delete target.dataset.alpConfirmBypass;
  }
}

function initialize() {
  document.addEventListener('click', async event => {
    const action = getDangerAction(event.target);
    if (!action || action.target.dataset.alpConfirmBypass === 'true') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const approved = await confirmAction({ ...action.config, danger: true });
    if (approved) replayConfirmedClick(action.target);
  }, true);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}
