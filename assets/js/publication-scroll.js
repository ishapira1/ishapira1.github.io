(() => {
  const list = document.getElementById("publication-list");
  if (!list) return;
  const guide = document.getElementById("publication-scroll-guide");
  const count = guide.querySelector("[data-paper-count]");
  const jump = guide.querySelector("[data-next-paper]");
  const note = document.getElementById("after-10-papers");
  const more = note.querySelector("[data-more-papers]");
  const papers = [...list.querySelectorAll("[data-publication-item]")];
  const limit = 10;
  let visible = [];

  function updateScrollRegion() {
    // Scroll the document normally through the tenth paper, including on touch screens.
    list.toggleAttribute("data-scroll-ready", visible.length > limit && note.getBoundingClientRect().bottom <= innerHeight + 1);
  }

  function updateContinuation() {
    if (visible.length <= limit) return;
    const bottom = list.getBoundingClientRect().bottom;
    const next = visible.findIndex(paper => paper.getBoundingClientRect().bottom > bottom + 1);
    more.hidden = next < 0;
    if (next < 0) {
      more.removeAttribute("href");
      more.textContent = "";
      return;
    }
    const remaining = visible.length - next;
    const label = `Scroll for ${remaining} more ${remaining === 1 ? "paper" : "papers"} ↓`;
    if (more.textContent !== label) more.textContent = label;
    more.setAttribute("href", "#" + visible[next].id);
  }

  function measure() {
    const matches = papers.filter(paper => !paper.hidden);
    if (matches.length !== visible.length || matches.some((paper, i) => paper !== visible[i])) list.scrollTop = 0;
    visible = matches;
    const limited = visible.length > limit;
    list.toggleAttribute("data-scroll-limited", limited);
    guide.hidden = note.hidden = !limited;
    if (limited) {
      // Measure after reserving scrollbar space so the title and author lines wrap at their final width.
      const height = visible[limit - 1].getBoundingClientRect().bottom - visible[0].getBoundingClientRect().top;
      list.style.setProperty("--publication-list-height", height + "px");
      list.tabIndex = 0;
      list.setAttribute("role", "region");
      list.setAttribute("aria-label", "Publications");
      list.setAttribute("aria-describedby", "publication-scroll-help");
      count.textContent = visible.length + " papers";
      jump.setAttribute("href", "#" + visible[limit].id);
      updateContinuation();
    } else {
      list.style.removeProperty("--publication-list-height");
      for (const attr of ["tabindex", "role", "aria-label", "aria-describedby"]) list.removeAttribute(attr);
    }
    updateScrollRegion();
  }

  function revealFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (target === note && !note.hidden) {
      list.scrollTop = 0;
      window.scrollBy({top: note.getBoundingClientRect().bottom - innerHeight + 16, behavior: "instant"});
    } else if (visible.includes(target)) {
      list.scrollTop = 0;
      if (visible.length > limit) {
        list.scrollTop = Math.max(0, Math.ceil(target.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom));
      }
      const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      window.scrollBy({top: target.getBoundingClientRect().top - top, behavior: "instant"});
    } else return;
    updateContinuation();
    updateScrollRegion();
  }

  function followPaper(event) {
    const link = event.target.closest("a[href]");
    if (!link) return;
    // The theme's link handler scrolls only the document. Use native fragment navigation here.
    event.stopPropagation();
    if (!event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && link.hash === location.hash) {
      event.preventDefault();
      revealFragment();
    }
  }
  guide.addEventListener("click", followPaper, true);
  note.addEventListener("click", followPaper, true);

  measure();
  let frame;
  const sizes = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
  });
  papers.forEach(paper => sizes.observe(paper));
  new MutationObserver(measure).observe(list, {subtree: true, attributes: true, attributeFilter: ["hidden"]});
  list.addEventListener("publicationlayout", measure);
  list.addEventListener("scroll", updateContinuation, {passive: true});
  window.addEventListener("scroll", updateScrollRegion, {passive: true});
  window.addEventListener("resize", measure);
  window.addEventListener("hashchange", revealFragment);
  document.fonts.ready.then(measure);
  window.addEventListener("load", () => document.fonts.ready.then(() => { measure(); revealFragment(); }));
})();
