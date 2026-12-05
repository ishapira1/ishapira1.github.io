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
  let restingTrack = null;
  let entryGap = 0;
  let wheelRemainder = 0;
  let lastWheelAt = -Infinity;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function scrollMetrics() {
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const view = Math.max(1, innerHeight - inset);
    const pageMax = Math.max(0, document.scrollingElement.scrollHeight - innerHeight);
    const bounds = list.getBoundingClientRect();
    const start = clamp(scrollY + bounds.top - inset - entryGap, 0, pageMax);
    const end = clamp(scrollY + bounds.bottom - innerHeight, start, pageMax);
    const pageRange = end - start;
    const innerRange = Math.max(0, list.scrollHeight - list.clientHeight);
    const max = pageRange + innerRange;
    const inside = clamp(list.scrollTop, 0, innerRange);
    const page = clamp(scrollY, start, end);
    return { inset, view, top: bounds.top, bottom: bounds.bottom,
      inside, page, actualPage: scrollY, innerRange, max, value: page - start + inside };
  }

  // Keep the same origin on release, including when the first paper is only partly on screen.
  function rememberEntry() {
    const {top, inset} = scrollMetrics();
    if (top < innerHeight) entryGap = Math.max(entryGap, top - inset);
  }

  function updateScrollRegion() {
    if (bar.hidden) return;
    const metrics = scrollMetrics();
    if (restingTrack && (restingTrack.page !== scrollY || restingTrack.inside !== list.scrollTop)) restingTrack = null;
    const track = drag?.track || restingTrack?.track;
    const top = track?.top ?? Math.max(metrics.top, metrics.inset + 3);
    const bottom = track ? top + track.height : Math.min(innerHeight - 3, metrics.bottom - 3);
    const height = Math.max(0, bottom - top);
    bar.style.top = (top - metrics.top) + "px";
    bar.style.height = height + "px";
    bar.style.visibility = height > 0 ? "visible" : "hidden";
    // Leave some travel even when only a sliver of the first paper is in view.
    const thumbHeight = track?.thumbHeight ??
      Math.max(Math.min(48, height / 2), height * height / Math.max(1, metrics.max + height));
    const fraction = metrics.max > 0 ? metrics.value / metrics.max : 0;
    thumb.style.height = thumbHeight + "px";
    thumb.style.transform = "translateY(" + fraction * (height - thumbHeight) + "px)";
    bar.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
  }

  // Match native scroll chaining: move the papers first, then use the page to
  // reveal the rest of the ten-paper window, including the final paper on screen.
  function scrollToValue(value, from) {
    const delta = clamp(value, 0, from.max) - from.value;
    const inside = clamp(from.inside + delta, 0, from.innerRange);
    const pageStep = delta - (inside - from.inside);
    const page = Math.abs(pageStep) < .01 ? from.actualPage : from.page + pageStep;
    if (list.scrollTop !== inside) list.scrollTop = inside;
    if (Math.abs(scrollY - page) > .5) window.scrollTo({top: page, behavior: "instant"});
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
    if (matches.length !== visible.length || matches.some((paper, i) => paper !== visible[i])) {
      if (drag) releaseDrag();
      restingTrack = null;
      entryGap = 0;
      list.scrollTop = 0;
    }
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
      list.style.removeProperty("--publication-list-height");
      for (const attr of ["tabindex", "role", "aria-label"]) list.removeAttribute(attr);
    }
    updateScrollRegion();
  }

  function revealFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (target !== note && !visible.includes(target)) return;
    restingTrack = null;
    entryGap = 0;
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
    if (drag?.id !== event.pointerId || !drag.travel || event.clientY === drag.lastY) return;
    drag.lastY = event.clientY;
    const fraction = clamp((event.clientY - drag.track.top - drag.grab) / drag.travel, 0, 1);
    scrollToValue(fraction * drag.metrics.max, drag.metrics);
  }
  bar.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    bar.focus({preventScroll: true});
    rememberEntry();
    updateScrollRegion();
    const track = bar.getBoundingClientRect();
    const handle = thumb.getBoundingClientRect();
    const onThumb = event.clientY >= handle.top && event.clientY <= handle.bottom;
    drag = {id: event.pointerId, metrics: scrollMetrics(),
      track: {top: track.top, height: track.height, thumbHeight: handle.height}, travel: track.height - handle.height,
      grab: onThumb ? event.clientY - handle.top : handle.height / 2, lastY: onThumb ? event.clientY : null};
    bar.setAttribute("data-dragging", "");
    bar.setPointerCapture(event.pointerId);
    if (!onThumb) dragTo(event);
  });
  bar.addEventListener("pointermove", dragTo);
  function releaseDrag() {
    const id = drag.id;
    restingTrack = {track: drag.track, page: scrollY, inside: list.scrollTop};
    drag = null;
    bar.removeAttribute("data-dragging");
    if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
    updateScrollRegion();
  }
  bar.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    dragTo(event);
    releaseDrag();
  });
  function cancelDrag(event) {
    if (drag?.id === event.pointerId) releaseDrag();
  }
  bar.addEventListener("pointercancel", cancelDrag);
  bar.addEventListener("lostpointercapture", cancelDrag);
  bar.addEventListener("keydown", event => {
    rememberEntry();
    const metrics = scrollMetrics();
    const targets = {ArrowDown: metrics.value + 40, ArrowUp: metrics.value - 40,
      PageDown: metrics.value + metrics.view, PageUp: metrics.value - metrics.view, Home: 0, End: metrics.max};
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    scrollToValue(targets[event.key], metrics);
  });
  // Wheel, touch, and keyboard input on the papers themselves use the browser's native scroll area.
  list.addEventListener("wheel", rememberEntry, {passive: true});
  list.addEventListener("touchstart", rememberEntry, {passive: true});
  bar.addEventListener("wheel", event => {
    if (drag || event.ctrlKey || event.shiftKey || !event.cancelable || !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    rememberEntry();
    const metrics = scrollMetrics();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? metrics.view : 1;
    const delta = event.deltaY * unit;
    if (event.timeStamp - lastWheelAt > 200) wheelRemainder = 0;
    const target = metrics.value + delta + wheelRemainder;
    if ((metrics.value <= 0 && delta < 0) || (metrics.value >= metrics.max && delta > 0)) {
      wheelRemainder = 0;
      return;
    }
    event.preventDefault();
    scrollToValue(target, metrics);
    const overflow = target - clamp(target, 0, metrics.max);
    if (overflow) window.scrollBy({top: overflow, behavior: "instant"});
    wheelRemainder = clamp(target, 0, metrics.max) - scrollMetrics().value;
    lastWheelAt = event.timeStamp;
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
  // A resized header or profile can move the entire panel without changing any paper.
  new ResizeObserver(updateScrollRegion).observe(document.body, {box: "border-box"});
  new MutationObserver(measure).observe(list, {subtree: true, attributes: true, attributeFilter: ["hidden"]});
  list.addEventListener("publicationlayout", measure);
  list.addEventListener("scroll", () => { updateContinuation(); updateScrollRegion(); }, {passive: true});
  window.addEventListener("scroll", updateScrollRegion, {passive: true});
  window.addEventListener("resize", () => {
    if (drag) releaseDrag();
    restingTrack = null;
    entryGap = 0;
    measure();
  });
  window.addEventListener("hashchange", revealFragment);
  document.fonts.ready.then(measure);
  window.addEventListener("load", () => document.fonts.ready.then(() => { measure(); revealFragment(); }));
})();
