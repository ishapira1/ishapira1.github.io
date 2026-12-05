(() => {
  const list = document.getElementById("publication-list");
  if (!list) return;
  const listFrame = list.closest(".publication-list-frame");
  const bar = listFrame.querySelector(".publication-scrollbar");
  const thumb = bar.querySelector(".publication-scrollbar__thumb");
  const note = document.getElementById("after-10-papers");
  const more = note.querySelector("[data-more-papers]");
  const papers = [...list.querySelectorAll("[data-publication-item]")];
  const limit = 10;
  let visible = [];
  let drag = null;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // The first ten papers move with the page. After that, the inner list moves.
  // Map both distances to one scrollbar, so its last position always reaches the final paper.
  function scrollMetrics() {
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const view = Math.max(1, innerHeight - inset);
    const pageMax = Math.max(0, document.scrollingElement.scrollHeight - innerHeight);
    const bounds = list.getBoundingClientRect();
    const noteBottom = note.getBoundingClientRect().bottom;
    const start = clamp(scrollY + bounds.top - inset, 0, pageMax);
    const end = clamp(scrollY + noteBottom + 16 - innerHeight, start, pageMax);
    const pageRange = end - start;
    const max = pageRange + list.scrollHeight - list.clientHeight;
    const value = clamp(clamp(scrollY - start, 0, pageRange) + list.scrollTop, 0, max);
    return { inset, view, bottom: bounds.bottom, noteBottom, start, pageRange, max, value };
  }

  function updateScrollRegion() {
    if (bar.hidden) return;
    const metrics = scrollMetrics();
    list.toggleAttribute("data-scroll-ready", metrics.noteBottom <= innerHeight + 1);
    const frameTop = listFrame.getBoundingClientRect().top;
    // The frame starts at the first paper, below the notation and filters.
    const top = Math.max(frameTop, metrics.inset + 3, drag?.top ?? 0);
    const bottom = Math.min(innerHeight - 3, metrics.bottom - 3, drag ? drag.top + drag.height : Infinity);
    const height = Math.max(0, bottom - top);
    bar.style.top = (top - frameTop) + "px";
    bar.style.height = height + "px";
    bar.style.visibility = height > 0 ? "visible" : "hidden";
    const thumbHeight = Math.min(height, Math.max(36, height * metrics.view / (metrics.max + metrics.view)));
    const fraction = metrics.max > 0 ? metrics.value / metrics.max : 0;
    thumb.style.height = thumbHeight + "px";
    thumb.style.transform = "translateY(" + (height - thumbHeight) * fraction + "px)";
    bar.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
  }

  function scrollToValue(value, metrics) {
    const target = clamp(value, 0, metrics.max);
    window.scrollTo({top: metrics.start + Math.min(target, metrics.pageRange), behavior: "instant"});
    list.scrollTop = Math.max(0, target - metrics.pageRange);
    updateScrollRegion();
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
    listFrame.toggleAttribute("data-has-scrollbar", limited);
    bar.hidden = note.hidden = !limited;
    if (limited) {
      // Measure after reserving scrollbar space so the title and author lines wrap at their final width.
      const height = visible[limit - 1].getBoundingClientRect().bottom - visible[0].getBoundingClientRect().top;
      list.style.setProperty("--publication-list-height", height + "px");
      list.tabIndex = 0;
      list.setAttribute("role", "region");
      list.setAttribute("aria-label", "Publications");
      updateContinuation();
    } else {
      drag = null;
      list.removeAttribute("data-scroll-ready");
      list.style.removeProperty("--publication-list-height");
      for (const attr of ["tabindex", "role", "aria-label"]) list.removeAttribute(attr);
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
  note.addEventListener("click", followPaper, true);

  function dragTo(event) {
    if (drag?.id !== event.pointerId || !drag.travel) return;
    const metrics = scrollMetrics();
    scrollToValue((event.clientY - drag.top - drag.grab) / drag.travel * metrics.max, metrics);
  }
  bar.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    bar.focus({preventScroll: true});
    const track = bar.getBoundingClientRect();
    const handle = thumb.getBoundingClientRect();
    const onThumb = event.clientY >= handle.top && event.clientY <= handle.bottom;
    // Keep the physical track under the pointer even when the first papers move the page.
    drag = {id: event.pointerId, top: track.top, height: track.height, travel: track.height - handle.height,
      grab: onThumb ? event.clientY - handle.top : handle.height / 2};
    bar.setPointerCapture(event.pointerId);
    if (!onThumb) dragTo(event);
  });
  bar.addEventListener("pointermove", dragTo);
  bar.addEventListener("lostpointercapture", event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    updateScrollRegion();
  });
  bar.addEventListener("keydown", event => {
    const metrics = scrollMetrics();
    const targets = {ArrowDown: metrics.value + 40, ArrowUp: metrics.value - 40,
      PageDown: metrics.value + metrics.view, PageUp: metrics.value - metrics.view, Home: 0, End: metrics.max};
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    scrollToValue(targets[event.key], metrics);
  });
  bar.addEventListener("wheel", event => {
    if (event.ctrlKey || !event.deltaY) return;
    const metrics = scrollMetrics();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? metrics.view : 1;
    const target = clamp(metrics.value + event.deltaY * unit, 0, metrics.max);
    if (target === metrics.value) return;
    event.preventDefault();
    scrollToValue(target, metrics);
  }, {passive: false});

  measure();
  let frame;
  const sizes = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
  });
  papers.forEach(paper => sizes.observe(paper));
  sizes.observe(listFrame);
  // The notes and filters can move the first paper without resizing the list.
  sizes.observe(list.closest(".publication-panel"));
  new MutationObserver(measure).observe(list, {subtree: true, attributes: true, attributeFilter: ["hidden"]});
  list.addEventListener("publicationlayout", measure);
  list.addEventListener("scroll", () => { updateContinuation(); updateScrollRegion(); }, {passive: true});
  window.addEventListener("scroll", updateScrollRegion, {passive: true});
  window.addEventListener("resize", measure);
  window.addEventListener("hashchange", revealFragment);
  document.fonts.ready.then(measure);
  window.addEventListener("load", () => document.fonts.ready.then(() => { measure(); revealFragment(); }));
})();
