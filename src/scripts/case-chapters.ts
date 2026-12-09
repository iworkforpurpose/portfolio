const chapters = [...document.querySelectorAll<HTMLAnchorElement>('.case-study__toc a')].flatMap(
  (link) => {
    const heading = document.getElementById(link.hash.slice(1));
    return heading ? [{ link, heading }] : [];
  },
);
const header = document.querySelector('.site-header');
let frame = 0;

function updateChapter(): void {
  frame = 0;
  const edge = Math.max(116, (header?.getBoundingClientRect().bottom ?? 0) + 48);
  const active = chapters.findLast(({ heading }) => heading.getBoundingClientRect().top <= edge);
  for (const chapter of chapters) {
    if (chapter === active) chapter.link.setAttribute('aria-current', 'location');
    else chapter.link.removeAttribute('aria-current');
  }
}

if (chapters.length) {
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(updateChapter);
  };
  for (const event of ['scroll', 'resize', 'hashchange', 'pageshow']) {
    window.addEventListener(event, schedule, { passive: true });
  }
  schedule();
}
