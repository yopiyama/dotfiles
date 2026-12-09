(() => {
  const rules = globalThis.GitHubReviewRules;
  const dom = globalThis.GitHubReviewDOM;
  let currentPage = "";
  let repository = null;
  let classify = rules.classifier();
  let entries = [];
  let panel;
  let groups;
  let status;
  // Noisy categories start hidden; each one has its own toggle in the panel.
  const hideable = [["generated", "生成ファイル"], ["locks", "ロックファイル"]];
  let toggles = new Map();
  let nativeToggle;
  let signature = "";
  let scheduled = false;
  let version = 0;
  const expanded = new Map();
  // Panel rows by path, so Viewed state updates without rebuilding the tree.
  const rows = new Map();
  // Last seen Viewed state; GitHub may unmount diffs that scrolled far away.
  const viewedCache = new Map();
  const nativeKey = "nativeTree";
  const nativeHidden = "data-ghrg-native-hidden";
  // Octicons (MIT) used by GitHub's own file tree.
  const icons = {
    chevron: "M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z",
    directory: "M1.75 1A1.75 1.75 0 0 0 0 2.75v10.5C0 14.216.784 15 1.75 15h12.5A1.75 1.75 0 0 0 16 13.25v-8.5A1.75 1.75 0 0 0 14.25 3H7.5a.25.25 0 0 1-.2-.1l-.9-1.2C6.07 1.26 5.55 1 5 1H1.75Z",
    added: "M2.75 1h10.5c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25V2.75C1 1.784 1.784 1 2.75 1Zm10.5 1.5H2.75a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25ZM8 4a.75.75 0 0 1 .75.75v2.5h2.5a.75.75 0 0 1 0 1.5h-2.5v2.5a.75.75 0 0 1-1.5 0v-2.5h-2.5a.75.75 0 0 1 0-1.5h2.5v-2.5A.75.75 0 0 1 8 4Z",
    modified: "M13.25 1c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25V2.75C1 1.784 1.784 1 2.75 1ZM2.75 2.5a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25ZM8 10a2 2 0 1 1-.001-3.999A2 2 0 0 1 8 10Z",
    removed: "M13.25 1c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25V2.75C1 1.784 1.784 1 2.75 1ZM2.75 2.5a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25Zm8.5 6.25h-6.5a.75.75 0 0 1 0-1.5h6.5a.75.75 0 0 1 0 1.5Z",
    renamed: "M13.25 1c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 15H2.75A1.75 1.75 0 0 1 1 13.25V2.75C1 1.784 1.784 1 2.75 1ZM2.75 2.5a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25Zm9.03 6.03-3.25 3.25a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.97-1.97H4.75a.75.75 0 0 1 0-1.5h4.69L7.47 5.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018l3.25 3.25a.75.75 0 0 1 0 1.06Z"
  };
  const statusNames = { added: "追加", modified: "変更", removed: "削除", renamed: "リネーム" };

  function icon(name, className, label) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("class", `ghrg-icon ${className}`);
    if (label) {
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", label);
      const title = document.createElementNS(svg.namespaceURI, "title");
      title.textContent = label;
      svg.append(title);
    } else svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", icons[name]);
    svg.append(path);
    return svg;
  }

  function createPanel(request) {
    panel = document.createElement("aside");
    panel.id = "ghrg-panel";
    panel.setAttribute("aria-label", "レビュー用ファイル一覧");
    const details = document.createElement("details");
    details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = "Review groups";
    details.append(summary);
    const controls = document.createElement("div");
    controls.className = "ghrg-controls";
    function checkbox(name, onChange) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.addEventListener("change", onChange);
      label.append(input, ` ${name}`);
      controls.append(label);
      return input;
    }
    toggles = new Map(hideable.map(([key, name]) => [key, checkbox(`${name}を表示`, () => update(true))]));
    nativeToggle = checkbox("標準ツリーを表示", () => {
      applyNative();
      chrome.storage.local.set({ [nativeKey]: nativeToggle.checked })
        .catch(error => console.warn("GitHub Review Groups: 設定を保存できません", error));
    });
    const settings = document.createElement("button");
    settings.type = "button";
    settings.className = "ghrg-settings";
    settings.textContent = "分類設定";
    settings.addEventListener("click", async () => {
      settings.disabled = true;
      try {
        const response = await chrome.runtime.sendMessage({ type: "open-settings", repository });
        if (!response?.ok) throw new Error("Could not open settings");
      } catch {
        status.textContent = "設定を開けません。拡張機能と PR のタブを再読み込みしてください。";
      } finally { settings.disabled = false; }
    });
    controls.append(settings);
    status = document.createElement("p");
    status.className = "ghrg-status";
    status.setAttribute("role", "status");
    groups = document.createElement("nav");
    groups.setAttribute("aria-label", "分類した変更ファイル");
    details.append(controls, status, groups);
    panel.append(details);
    document.body.append(panel);
    chrome.storage.local.get(nativeKey).then(stored => {
      if (request !== version) return;
      nativeToggle.checked = stored[nativeKey] === true;
      applyNative();
    }, error => console.warn("GitHub Review Groups: 設定を取得できません", error));
  }

  // The native tree stays in the DOM so its links keep working for navigation.
  function applyNative() {
    const hide = !nativeToggle.checked;
    dom.nativeTree(document)?.toggleAttribute(nativeHidden, hide);
    panel.classList.toggle("ghrg-native-hidden", hide);
  }

  function buildTree(members) {
    const root = { dirs: new Map(), files: [] };
    for (const entry of members) {
      const parts = entry.path.split("/");
      const file = parts.pop();
      let node = root;
      for (const part of parts) {
        if (!node.dirs.has(part)) node.dirs.set(part, { dirs: new Map(), files: [] });
        node = node.dirs.get(part);
      }
      node.files.push([file, entry]);
    }
    return root;
  }

  // Like GitHub's tree: directories first, and chains of single-directory folders collapse into one row.
  function renderTree(list, node, key, prefix, depth) {
    for (let [name, child] of [...node.dirs].sort(([a], [b]) => a.localeCompare(b))) {
      while (!child.files.length && child.dirs.size === 1) {
        const [[next, grandchild]] = child.dirs;
        name += `/${next}`;
        child = grandchild;
      }
      const path = prefix + name;
      const state = `${key}:${path}`;
      const item = document.createElement("li");
      item.className = "ghrg-dir";
      const details = document.createElement("details");
      details.open = expanded.get(state) ?? true;
      details.addEventListener("toggle", () => { if (details.isConnected) expanded.set(state, details.open); });
      const summary = document.createElement("summary");
      summary.title = path;
      summary.style.setProperty("--ghrg-depth", depth);
      const label = document.createElement("span");
      label.className = "ghrg-label";
      label.textContent = name;
      summary.append(icon("chevron", "ghrg-chevron"), icon("directory", "ghrg-directory"), label);
      const sub = document.createElement("ul");
      renderTree(sub, child, key, `${path}/`, depth + 1);
      details.append(summary, sub);
      item.append(details);
      list.append(item);
    }
    for (const [name, entry] of node.files.sort(([a], [b]) => a.localeCompare(b))) list.append(fileRow(name, entry, depth));
  }

  function fileRow(name, entry, depth) {
    const row = document.createElement("li");
    row.className = "ghrg-file";
    row.style.setProperty("--ghrg-depth", depth);
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "ghrg-viewed";
    checkbox.setAttribute("aria-label", `${entry.path} を Viewed にする`);
    checkbox.addEventListener("change", () => {
      // GitHub owns the Viewed state; the sidebar only forwards the click.
      const control = entries.find(e => e.path === entry.path)?.viewedControl;
      if (control?.isConnected) control.click();
      schedule();
    });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghrg-file-name";
    button.textContent = name;
    button.title = entry.path;
    button.addEventListener("click", () => {
      const latest = entries.find(e => e.path === entry.path);
      if (latest) dom.navigate(document, latest);
    });
    row.append(checkbox, button);
    if (entry.status) row.append(icon(entry.status, `ghrg-file-status ghrg-file-status-${entry.status}`, statusNames[entry.status]));
    rows.set(entry.path, { row, checkbox });
    return row;
  }

  function syncViewed() {
    for (const entry of entries) {
      if (entry.viewedControl) viewedCache.set(entry.path, entry.viewed);
      const view = rows.get(entry.path);
      if (!view) continue;
      const viewed = viewedCache.get(entry.path) === true;
      view.checkbox.checked = viewed;
      view.checkbox.disabled = !entry.viewedControl;
      view.checkbox.title = entry.viewedControl ? "Viewed を切り替える" : "差分が読み込まれていないため切り替えできません";
      view.row.classList.toggle("ghrg-is-viewed", viewed);
    }
  }

  function update(force = false) {
    if (!panel?.isConnected) return;
    const tree = dom.nativeTree(document);
    // Insert only our node. Keep GitHub's own tree and React-owned nodes intact.
    if (tree && !tree.contains(panel)) {
      if (panel.nextElementSibling !== tree) tree.before(panel);
      panel.classList.add("ghrg-docked");
    }
    applyNative();
    entries = dom.collect(document);
    const hidden = new Set(hideable.map(([key]) => key).filter(key => !toggles.get(key).checked));
    dom.filter(document, entries, classify, hidden);
    const nextSignature = JSON.stringify([[...hidden], entries.map(e => [e.path, classify(e.path, e.generated), e.status])]);
    if (force || signature !== nextSignature) {
      signature = nextSignature;
      render(hidden);
    }
    syncViewed();
  }

  function render(hidden) {
    const counts = hideable.map(([key, name]) => `${name} ${entries.filter(e => classify(e.path, e.generated) === key).length}` +
      (hidden.has(key) ? "（非表示）" : ""));
    status.textContent = entries.length
      ? [`${entries.length} ファイルを検出`, ...counts].join(" / ")
      : "変更ファイルを検出できません。GitHub 標準の一覧を利用してください。";
    groups.replaceChildren();
    rows.clear();
    for (const [key, name] of rules.groups) {
      const members = entries.filter(e => classify(e.path, e.generated) === key);
      if (!members.length || hidden.has(key)) continue;
      const group = document.createElement("details");
      group.className = "ghrg-group";
      group.open = expanded.get(key) ?? !toggles.has(key);
      group.addEventListener("toggle", () => { if (group.isConnected) expanded.set(key, group.open); });
      const summary = document.createElement("summary");
      summary.textContent = `${name}（${members.length}）`;
      const list = document.createElement("ul");
      renderTree(list, buildTree(members), key, "", 0);
      group.append(summary, list);
      groups.append(group);
    }
  }

  async function refresh() {
    scheduled = false;
    const page = location.pathname;
    const nextRepository = rules.repository(page);
    if (page !== currentPage || !panel?.isConnected) {
      const request = ++version;
      currentPage = page;
      repository = nextRepository;
      dom.restore(document);
      document.querySelectorAll(`[${nativeHidden}]`).forEach(element => element.removeAttribute(nativeHidden));
      panel?.remove();
      panel = null;
      entries = [];
      signature = "";
      expanded.clear();
      rows.clear();
      viewedCache.clear();
      if (!repository) return;
      classify = rules.classifier();
      createPanel(request);
      update(true);
      const key = `rules:${repository}`;
      try {
        const stored = await chrome.storage.local.get(key);
        if (request !== version) return;
        classify = rules.classifier(stored[key]);
        update(true);
      } catch (error) { console.warn("GitHub Review Groups: 設定を取得できません", error); }
      return;
    }
    if (nextRepository) update();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(refresh, 100);
  }
  const observer = new MutationObserver(records => {
    // Ignore our own rendering and visibility attributes to avoid feedback loops.
    if (records.some(record => !record.target.closest?.("#ghrg-panel"))) schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["data-path", "data-file-path", "data-generated", "data-is-generated", "data-file-generated", "href",
      "aria-pressed", "data-file-user-viewed"] });
  // The legacy Viewed checkbox changes only its property, which MutationObserver cannot see.
  document.addEventListener("change", event => { if (!event.target.closest?.("#ghrg-panel")) schedule(); }, true);
  document.addEventListener("turbo:load", schedule);
  document.addEventListener("turbo:render", schedule);
  window.addEventListener("popstate", schedule);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const key = `rules:${repository}`;
    if (changes[nativeKey] && panel?.isConnected) {
      nativeToggle.checked = changes[nativeKey].newValue === true;
      applyNative();
    }
    if (changes[key]) {
      classify = rules.classifier(changes[key].newValue);
      update(true);
    }
  });
  schedule();
})();
