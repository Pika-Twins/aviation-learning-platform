function openRequestedQuestion() {
  const questionId = new URLSearchParams(location.search).get('question');
  if (!questionId) return;
  const started = Date.now();
  const check = () => {
    const button = [...document.querySelectorAll('[data-id]')].find(node => node.dataset.id === questionId);
    if (button) {
      button.click();
      document.getElementById('id')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (Date.now() - started < 5000) setTimeout(check, 60);
  };
  check();
}

document.addEventListener('DOMContentLoaded', openRequestedQuestion);
