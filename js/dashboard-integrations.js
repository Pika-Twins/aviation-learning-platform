function upgradeRecommendationLink() {
  const link = document.getElementById('recommendedStudyLink');
  if (!link) return;
  const current = new URL(link.href, location.href);
  const subject = current.searchParams.get('subject');
  const target = new URL('adaptive.html', location.href);
  if (subject) target.searchParams.set('subject', subject);
  link.href = `${target.pathname.split('/').pop()}${target.search}`;
  link.textContent = '맞춤 학습 시작';
}

document.addEventListener('DOMContentLoaded', () => {
  upgradeRecommendationLink();
  const card = document.getElementById('weakSubjectCard');
  if (card) new MutationObserver(upgradeRecommendationLink).observe(card, { childList: true, subtree: true });
  setTimeout(upgradeRecommendationLink, 500);
});
