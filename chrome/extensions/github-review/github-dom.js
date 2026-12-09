(() => {
  const hiddenAttribute = "data-ghrg-hidden";
  // React selectors are also used by Refined GitHub; see README for references.
  const cardSelector = '.js-file, .file[data-path], copilot-diff-entry[data-file-path], [class*="diffTargetable"], [data-testid="diff-file"], [data-testid="diff-entry"]';
  const headerSelector = '.file-header, [class*="diff-file-header"], [class*="diffHeaderWrapper"]';
  // New UI toggles report their state in aria-pressed; the legacy UI uses a checkbox.
  const viewedSelector = 'button[aria-label="Viewed"], button[aria-label="Not Viewed"], input.js-reviewed-checkbox';
  // Legacy tree icons are octicon-diff-*, the React tree uses octicon-file-*.
  const statuses = { added: "added", modified: "modified", diff: "modified", removed: "removed", renamed: "renamed", moved: "renamed" };
  // Long enough for GitHub to render lazily loaded diffs above the target.
  const pinDuration = 2000;
  let cancelPin = null;
  function pathOf(element) {
    const attribute = element.getAttribute("data-path") || element.getAttribute("data-file-path") ||
      element.getAttribute("data-tagsearch-path") ||
      element.querySelector("[data-path]")?.getAttribute("data-path") ||
      element.querySelector("[data-file-path]")?.getAttribute("data-file-path");
    if (attribute) return attribute;
    const code = element.querySelector('[class*="file-name"] code');
    if (!code) return null;
    const rename = code.querySelector(".sr-only")?.textContent.split(" renamed to ", 2)[1];
    return (rename || code.textContent).replace(/[\u200e\u200f]/g, "").trim();
  }
  function statusOf(row) {
    if (!row) return null;
    if (row.getAttribute("data-file-deleted") === "true") return "removed";
    for (const icon of row.querySelectorAll("svg")) {
      const match = icon.getAttribute("class")?.match(/\bocticon-(?:diff|file)-(added|modified|diff|removed|renamed|moved)\b/);
      if (match) return statuses[match[1]];
    }
    return null;
  }
  function collect(document) {
    const entries = new Map();
    function add(path, values) {
      if (!path || typeof path !== "string") return;
      const entry = entries.get(path) || { path, cards: new Set(), links: new Set(), generated: false, status: null, viewed: null, viewedControl: null };
      if (values.card) entry.cards.add(values.card);
      if (values.link) entry.links.add(values.link);
      entry.generated ||= !!values.generated;
      entry.status ||= values.status || null;
      if (values.control && !entry.viewedControl) {
        entry.viewedControl = values.control;
        entry.viewed = values.control.matches("input") ? values.control.checked : values.control.getAttribute("aria-pressed") === "true";
      }
      entries.set(path, entry);
    }
    for (const card of document.querySelectorAll(cardSelector)) {
      if (card.closest("#ghrg-panel")) continue;
      // A file's nested path label is not a second diff container.
      if (card.parentElement?.closest(cardSelector)) continue;
      const path = pathOf(card);
      if (!path) continue;
      const header = card.querySelector(headerSelector);
      const generatedSelector = '[data-generated="true"], [data-is-generated="true"], [data-file-generated="true"]';
      const generated = card.matches(generatedSelector) || !!card.querySelector(generatedSelector) ||
        [...(header?.querySelectorAll('[title], [aria-label], .Label') || [])].some(el =>
          /^(generated|generated file)$/i.test(el.getAttribute("title") || el.getAttribute("aria-label") || el.textContent.trim()));
      add(path, { card, generated, status: statusOf(header), control: card.querySelector(viewedSelector) });
    }
    for (const link of document.querySelectorAll('a[href*="#diff-"], ul[aria-label="File Tree"] a[href*="#"]')) {
      if (link.closest("#ghrg-panel") || link.closest(cardSelector)) continue;
      let url;
      try { url = new URL(link.href, document.location.href); } catch { continue; }
      if (url.origin !== document.location.origin || url.pathname !== document.location.pathname) continue;
      let target;
      try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch { continue; }
      const card = target?.matches(cardSelector) ? target : target?.closest(cardSelector);
      const row = link.closest('[role="treeitem"], li');
      const path = pathOf(link) || (card && pathOf(card)) || (target && pathOf(target)) ||
        row?.querySelector("[data-filterable-item-text]")?.textContent.trim() ||
        link.getAttribute("title") || link.getAttribute("aria-label") || link.textContent.trim();
      add(path, { link, status: statusOf(row) });
    }
    return [...entries.values()].sort((a, b) => a.path.localeCompare(b.path));
  }
  function nativeTree(document) {
    return document.querySelector('ul[aria-label="File Tree"]') ||
      document.querySelector('li[class*="file-tree-row"]')?.closest('[role="tree"]') || null;
  }
  function filter(document, entries, classify, hidden) {
    // Restore first so rule changes and paths removed by SPA navigation recover.
    restore(document);
    for (const entry of entries) {
      if (!hidden.has(classify(entry.path, entry.generated))) continue;
      for (const card of entry.cards) card.setAttribute(hiddenAttribute, "");
      for (const link of entry.links) {
        // Hide only this row, never a directory containing other files.
        const row = link.closest('[role="treeitem"], li');
        const target = row && row.querySelectorAll('a[href*="#"]').length === 1 &&
          !row.querySelector('[role="group"], ul') ? row : link;
        target.setAttribute(hiddenAttribute, "");
      }
    }
  }
  function restore(document) {
    document.querySelectorAll(`[${hiddenAttribute}]`).forEach(element => element.removeAttribute(hiddenAttribute));
  }
  function anchorOf(link) {
    try { return decodeURIComponent(new URL(link.href, link.ownerDocument.location.href).hash.slice(1)) || null; } catch { return null; }
  }
  // Sticky file headers stick right below GitHub's sticky page header, so their `top` is the visible offset.
  function stickyOffset(card) {
    const header = card.querySelector(headerSelector);
    const style = header && card.ownerDocument.defaultView.getComputedStyle(header);
    return style?.position === "sticky" ? parseFloat(style.top) || 0 : 0;
  }
  function scrollerOf(element) {
    const document = element.ownerDocument;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const overflow = document.defaultView.getComputedStyle(parent).overflowY;
      if ((overflow === "auto" || overflow === "scroll") && parent.scrollHeight > parent.clientHeight) return parent;
    }
    return document.scrollingElement || document.documentElement;
  }
  // GitHub renders diffs lazily, so content above the target keeps growing after the jump.
  // Keep the target aligned until rendering settles or the user scrolls by themselves.
  function pin(document, resolve) {
    const window = document.defaultView;
    const frame = window.requestAnimationFrame ? callback => window.requestAnimationFrame(callback) : callback => window.setTimeout(callback, 16);
    const events = ["wheel", "touchstart", "keydown", "mousedown"];
    const deadline = Date.now() + pinDuration;
    let active = true;
    const stop = () => {
      active = false;
      events.forEach(type => window.removeEventListener(type, stop, true));
      if (cancelPin === stop) cancelPin = null;
    };
    events.forEach(type => window.addEventListener(type, stop, { capture: true, passive: true }));
    cancelPin = stop;
    const align = () => {
      if (!active) return;
      const target = resolve();
      if (target) {
        const scroller = scrollerOf(target);
        const base = scroller === (document.scrollingElement || document.documentElement) ? 0 : scroller.getBoundingClientRect().top;
        const delta = target.getBoundingClientRect().top - base - stickyOffset(target);
        if (Math.abs(delta) >= 1) scroller.scrollBy({ top: delta, behavior: "instant" });
      }
      if (Date.now() < deadline) frame(align); else stop();
    };
    align();
  }
  function navigate(document, entry) {
    cancelPin?.();
    const link = [...entry.links].find(element => element.isConnected);
    const card = [...entry.cards].find(element => element.isConnected);
    const anchor = card && (card.id ? card : card.querySelector('[id^="diff-"]'));
    const id = (link && anchorOf(link)) || anchor?.id || null;
    if (link) link.click();
    else if (!card) return;
    else if (id) document.defaultView.history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    // React may replace the diff element, so look it up again on every frame.
    pin(document, () => {
      const target = id && document.getElementById(id);
      if (target) return target.matches(cardSelector) ? target : target.closest(cardSelector) || target;
      return card?.isConnected ? card : null;
    });
  }
  globalThis.GitHubReviewDOM = { collect, nativeTree, filter, restore, navigate };
})();
