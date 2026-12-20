// Shared controls for the editor, viewer and options page.
function uiIcon(name) {
    const paths = {
        moon: 'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',
        sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
        copy: 'M11 9h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 2-2M15 6V5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2h1',
        key: 'M10 14a5 5 0 1 1 2 2l-5 5H3v-4zM17 7h.01',
        expand: 'm6 9 6-6 6 6M6 15l6 6 6-6',
        collapse: 'm6 3 6 6 6-6M6 21l6-6 6 6',
        history: 'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
        file: 'M14 2H6Q4 2 4 4v16q0 2 2 2h12q2 0 2-2V8ZM14 2v6h6M8 12h8m-8 4h5',
        right: 'm9 6 6 6-6 6',
        close: 'M6 6l12 12M6 18 18 6',
        tree: 'M3 3h6v6H3zM14 3h7v6h-7zM14 15h7v6h-7zM9 6h5M6 9v7q0 2 2 2h6',
        code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[name] + '"/></svg>';
}

function writeClipboard(text) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
    // HTTP API responses may not expose the Clipboard API.
    const field = document.createElement("textarea");
    field.value = text;
    field.className = "copy-buffer";
    document.body.append(field);
    try {
        field.select();
        if (!document.execCommand("copy")) throw new Error("Copy failed");
    } finally {
        field.remove();
    }
}

function initCopy(getCopyText) {
    const toolbar = document.getElementById('editor-toolbar');
    toolbar.insertAdjacentHTML('beforeend',
        '<button id="btn-copy" class="primary" title="Copy JSON">' +
        uiIcon('copy') + '<span aria-live="polite">Copy JSON</span></button>');
    const copy = document.getElementById('btn-copy');
    let timer;
    copy.onclick = async () => {
        const label = copy.querySelector('span');
        clearTimeout(timer);
        try {
            await writeClipboard(getCopyText());
            copy.dataset.result = 'success';
            label.textContent = 'Copied!';
        } catch {
            copy.dataset.result = 'error';
            label.textContent = 'Copy failed';
        }
        timer = setTimeout(() => {
            copy.removeAttribute('data-result');
            label.textContent = 'Copy JSON';
        }, 1500);
    };
    return copy;
}

function treeCopyText(row, source, action) {
    if (action === "all") return prettyJson(source).text;
    const path = [];
    while (row.parentElement.matches("li")) {
        const item = row.parentElement;
        const key = row.querySelector(":scope > .property");
        path.unshift(key ? JSON.parse(key.textContent) : Array.prototype.indexOf.call(item.parentElement.children, item));
        row = item.parentElement.parentElement;
    }
    const name = path.at(-1);
    if (action === "key") return name;
    // Read the source, including folded children, without rounding long numeric IDs.
    const root = JSON.parse(source, (_, value, context) =>
        typeof value === "number" && context?.source && JSON.rawJSON ? JSON.rawJSON(context.source) : value);
    const value = path.reduce((parent, key) => parent[key], root);
    if (action === "value" && typeof value === "string") return value;
    const node = action === "node" && typeof name === "string" ? { [name]: value } : value;
    return JSON.stringify(node, null, 4);
}

function bindTreeCopy(pane, getSource) {
    pane.addEventListener("contextmenu", event => {
        const row = event.target.closest("#json, .hoverable");
        if (!row || event.shiftKey || row.closest(".diff-gap")) return;
        event.preventDefault();
        const menu = document.createElement("div");
        menu.className = "tree-copy-menu";
        menu.popover = "auto";
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", "Copy JSON");
        for (const [action, icon, label] of [
            ["value", "copy", "Copy value"], ["key", "key", "Copy key"],
            ["node", "tree", "Copy node JSON"], ["all", "file", "Copy all JSON"]
        ]) {
            const button = document.createElement("button");
            button.dataset.action = action;
            button.setAttribute("role", "menuitem");
            button.innerHTML = uiIcon(icon) + label;
            button.disabled = action === "key" && !row.querySelector(":scope > .property");
            button.onclick = async () => {
                try {
                    await writeClipboard(treeCopyText(row, getSource(), action));
                    button.textContent = "Copied!";
                    button.dataset.result = "success";
                } catch {
                    button.textContent = "Copy failed";
                    button.dataset.result = "error";
                }
                setTimeout(close, 650);
            };
            menu.append(button);
        }
        const close = () => {
            if (menu.matches(":popover-open")) menu.hidePopover();
        };
        const { scrollTop, scrollLeft } = pane;
        const onScroll = () => {
            if (pane.scrollTop !== scrollTop || pane.scrollLeft !== scrollLeft) close();
        };
        menu.onkeydown = e => {
            if (e.key === "Escape" && menu.matches(":popover-open")) e.stopPropagation();
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            const items = Array.from(menu.querySelectorAll("button:enabled"));
            const next = items.indexOf(e.target) + (e.key === "ArrowUp" ? -1 : 1);
            items[(next + items.length) % items.length].focus();
        };
        menu.ontoggle = e => {
            if (e.newState === "closed") {
                pane.removeEventListener("scroll", onScroll);
                menu.remove();
            }
        };
        document.body.append(menu);
        menu.showPopover();
        menu.style.left = Math.max(0, Math.min(event.clientX + 3, innerWidth - menu.offsetWidth - 6)) + "px";
        menu.style.top = Math.max(0, Math.min(event.clientY + 3, innerHeight - menu.offsetHeight - 6)) + "px";
        menu.firstElementChild.focus({ preventScroll: true });
        pane.addEventListener("scroll", onScroll);
    });
}

function initTheme() {
    const button = document.getElementById('btn-theme');
    if (button) {
        button.onclick = () => saveTheme(document.body.classList.contains('theme-dark') ? 'light' : 'dark');
    }
    if (!window.chrome?.storage?.local) {
        let theme;
        try { theme = localStorage.getItem('json-editor-theme'); } catch { /* Storage is optional. */ }
        applyTheme(theme);
        window.addEventListener('storage', event => {
            if (event.key === 'json-editor-theme') applyTheme(event.newValue);
        });
        return;
    }
    applyTheme('light');
    chrome.storage.local.get({theme: 'light'}, items => applyTheme(items.theme));
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'local' && changes.theme) applyTheme(changes.theme.newValue);
    });
}

function applyTheme(theme) {
    const dark = theme === 'dark';
    document.body.classList.toggle('theme-dark', dark);
    const button = document.getElementById('btn-theme');
    if (button) {
        button.innerHTML = uiIcon(dark ? 'sun' : 'moon');
        button.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
        button.setAttribute('aria-label', button.title);
    }
    const radio = document.getElementById(dark ? 'dark' : 'light');
    if (radio) radio.checked = true;
}

async function saveTheme(theme) {
    if (window.chrome?.storage?.local) {
        await chrome.storage.local.set({theme});
    } else {
        try { localStorage.setItem('json-editor-theme', theme); } catch { /* Use this tab only. */ }
    }
    applyTheme(theme);
}

function foldButtonForClick(event) {
    const control = event.target.closest(".collapser, .ellipsis");
    if (control) return control.parentElement.querySelector(":scope > .collapser");

    // The node spans its entire subtree. Only its opening line should toggle it.
    const row = event.target;
    if (!row.matches("#json, .hoverable") || !window.getSelection().isCollapsed) return;
    const button = row.querySelector(":scope > .collapser");
    if (!button) return;
    const { top, bottom } = button.getBoundingClientRect();
    if (event.clientY >= top && event.clientY < bottom) return button;
}

function bindTreeClicks(pane, toggle) {
    pane.addEventListener("dblclick", event => {
        if (!event.target.matches(".type-string, .property")) return;
        const text = event.target.firstChild;
        // URL links have separate one-character spans for their quotes.
        if (text?.nodeType !== Node.TEXT_NODE || text.length < 2) return;
        window.getSelection().setBaseAndExtent(text, 1, text, text.length - 1);
    });
    pane.addEventListener("mousedown", event => {
        // A double click on blank space can select the newline before the next click.
        if (event.button === 0 && event.detail > 1 && foldButtonForClick(event)) {
            event.preventDefault();
        }
    });
    pane.addEventListener("click", event => {
        const button = foldButtonForClick(event);
        if (button) toggle(button);
    });
}

// Mirror each foldable range in the gutter, including its closing bracket.
const foldLines = new WeakMap();

function numberTree(pane, root) {
    const gutter = document.createElement("div");
    gutter.className = "line-numbers";
    gutter.setAttribute("aria-hidden", "true");
    let line = 0;
    function visit(row, parent, gap) {
        gap = gap || row.classList.contains("diff-gap");
        parent.append(gap ? "\n" : ++line + "\n");
        const list = row.lastElementChild;
        if (!list?.classList.contains("collapsible")) return;
        const group = document.createElement("span");
        foldLines.set(row, group);
        for (const item of list.children) visit(item.firstElementChild, group, gap);
        group.append(gap ? "\n" : ++line + "\n");
        parent.append(group);
    }
    visit(root, gutter, false);
    gutter.style.setProperty("--digits", String(line).length);
    pane.append(gutter);
}

function setCollapsed(button, collapsed) {
    const row = button.parentElement;
    row.classList.toggle("collapsed", collapsed);
    button.setAttribute("aria-expanded", String(!collapsed));
    foldLines.get(row).hidden = collapsed;
}

function initTree(output, getSource) {
    bindTreeCopy(output, getSource);
    const toolbar = document.getElementById('editor-toolbar');
    const tools = document.createElement('div');
    tools.className = 'fold-tools';
    tools.innerHTML =
        '<button id="btn-expand" aria-label="Expand all" title="Expand all">' + uiIcon('expand') + '<span>Expand all</span></button>' +
        '<button id="btn-collapse" aria-label="Collapse all" title="Collapse all">' + uiIcon('collapse') + '<span>Collapse all</span></button>' +
        '<select id="level" aria-label="Expand to level" title="Expand to level"><option value="" disabled selected>Level</option></select>';
    toolbar.firstElementChild.after(tools);
    const expand = document.getElementById("btn-expand");
    const collapse = document.getElementById("btn-collapse");
    const level = document.getElementById("level");

    let nodes = [];
    let depthLimit = Infinity;
    const manualFolds = new Map();

    function applyFolds() {
        for (const button of nodes) {
            const collapsed = manualFolds.get(button.dataset.path) ?? (button.dataset.depth > depthLimit);
            setCollapsed(button, collapsed);
        }
        level.value = !manualFolds.size && depthLimit > 0 && depthLimit < level.options.length
            ? String(depthLimit) : "";
    }

    function expandTo(depth) {
        depthLimit = depth;
        manualFolds.clear();
        applyFolds();
    }

    bindTreeClicks(output, button => {
        const collapsed = !button.parentElement.classList.contains("collapsed");
        manualFolds.set(button.dataset.path, collapsed);
        setCollapsed(button, collapsed);
        level.value = "";
    });

    expand.onclick = () => expandTo(Infinity);
    collapse.onclick = () => expandTo(0);
    level.onchange = () => expandTo(Number(level.value));

    return function renderTree(value, reset = false) {
        if (reset) {
            depthLimit = Infinity;
            manualFolds.clear();
        }
        nodes = [];
        level.length = 1;
        level.value = "";
        output.replaceChildren();
        expand.disabled = collapse.disabled = level.disabled = true;
        if (value === undefined) return;
        output.innerHTML = jsonToHTML(value, "");
        numberTree(output, output.firstElementChild);
        let maxDepth = 0;
        for (const icon of output.querySelectorAll(".collapser")) {
            const node = icon.parentElement;
            const list = node.querySelector(":scope > ul");
            const parentList = node.closest("ul");
            const parent = parentList?.parentElement.querySelector(":scope > .collapser");
            const depth = parent ? Number(parent.dataset.depth) + 1 : 1;
            maxDepth = Math.max(maxDepth, depth);

            const count = list.childElementCount;
            const isArray = list.classList.contains("array");
            const unit = isArray ? "item" : "key";
            if (isArray) {
                Array.from(list.children).forEach((item, index) => item.dataset.index = index);
            }
            const summary = count + " " + unit + (count === 1 ? "" : "s");
            node.querySelector(":scope > .ellipsis").dataset.count = summary;

            const button = document.createElement("button");
            button.className = "collapser";
            button.dataset.depth = depth;
            // Key names and array indices keep manual folds stable across input edits.
            const key = node.querySelector(":scope > .property")?.textContent;
            const index = Number(node.parentElement.dataset.index);
            button.dataset.path = parent ? parent.dataset.path + "[" + (key ?? index) + "]" : "$";
            const name = parent ? key ?? "Item " + (index + 1) : "Root";
            button.setAttribute("aria-label", name + ", " + summary);
            icon.replaceWith(button);
            nodes.push(button);
        }
        for (let i = 1; i <= maxDepth; i++) {
            level.add(new Option("Level " + i, i));
        }
        applyFolds();
        expand.disabled = collapse.disabled = level.disabled = nodes.length === 0;
    };
}
