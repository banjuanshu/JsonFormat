// Shared controls for the editor, viewer and options page.
function uiIcon(name) {
    const paths = {
        info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.2',
        panel: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M15 4v16M8 9l3 3-3 3',
        braces: 'M9 3H7a2 2 0 0 0-2 2v4l-2 3 2 3v4a2 2 0 0 0 2 2h2M15 3h2a2 2 0 0 1 2 2v4l2 3-2 3v4a2 2 0 0 1-2 2h-2',
        moon: 'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',
        sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
        copy: 'M11 9h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 2-2M15 6V5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2h1',
        download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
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
            label.textContent = copy.title;
        }, 1500);
    };
    return copy;
}

const windowRows = new WeakMap();

function treeCopyText(row, source, action, keep) {
    if (action === "all") return prettyJson(source, 0, keep).text;
    const record = windowRows.get(row);
    const path = [];
    while (!record && row.parentElement.matches("li")) {
        const item = row.parentElement;
        const key = row.querySelector(":scope > .property");
        const index = () => Array.prototype.indexOf.call(item.parentElement.children, item);
        path.unshift(key ? (keep ? key.textContent : JSON.parse(key.textContent)) : index());
        row = item.parentElement.parentElement;
    }
    const name = record ? record.key : path.at(-1);
    if (action === "key") return keep ? name.slice(1, -1) : name;
    const value = record ? record.value : path.reduce((parent, key) => parent[key], parseForOutput(source, keep));
    if (action === "value" && typeof value === "string") return keep ? value.slice(1, -1) : value;
    const node = action === "node" && typeof name === "string" ? { [name]: value } : value;
    const json = JSON.stringify(node, null, 4);
    return keep ? json.replace(/"(?:\\.|[^"\\])*"/g, token => JSON.parse(token)) : json;
}

function bindTreeCopy(pane, getSource) {
    pane.addEventListener("contextmenu", event => {
        const row = event.target.closest("#json, .hoverable, .converted");
        const converted = row?.classList.contains("converted");
        if (converted && !window.getSelection().isCollapsed) return;
        if (!row || event.shiftKey || row.closest(".diff-gap")) return;
        event.preventDefault();
        const menu = document.createElement("div");
        menu.className = "tree-copy-menu";
        menu.popover = "auto";
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", converted ? "Copy " + row.dataset.format : "Copy JSON");
        for (const [action, icon, label] of converted ? [["all", "copy", "Copy " + row.dataset.format]] : [
            ["value", "copy", "Copy value"], ["key", "key", "Copy key"],
            ["node", "tree", "Copy node JSON"], ["all", "file", "Copy all JSON"]
        ]) {
            const button = document.createElement("button");
            button.dataset.action = action;
            button.setAttribute("role", "menuitem");
            button.innerHTML = uiIcon(icon) + label;
            button.disabled = action === "key" && typeof windowRows.get(row)?.key !== "string" && !row.querySelector(":scope > .property");
            button.onclick = async () => {
                try {
                    await writeClipboard(converted ? row.textContent : treeCopyText(row, getSource(), action, pane.classList.contains("keep-escapes")));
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
    bindMediaPreview(pane);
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

// Opening and closing lines share a record. Its end index lets folding skip a
// whole subtree while preserving the line numbers of the expanded document.
function indexJson(value, keep) {
    const rows = [], branches = [];
    let maxDepth = 0;
    function visit(value, key, depth, parentPath, comma) {
        const row = { value, key, depth, comma };
        rows.push(row);
        if (!isCollection(value)) return;
        const array = Array.isArray(value);
        const keys = array ? value : Object.keys(value);
        if (!keys.length) return;
        const label = typeof key === "string" && !keep ? JSON.stringify(key) : key;
        row.path = depth === 1 ? "$" : parentPath + "[" + label + "]";
        const unit = array ? "item" : "key";
        row.summary = keys.length + " " + unit + (keys.length === 1 ? "" : "s");
        maxDepth = Math.max(maxDepth, depth);
        branches.push(row);
        for (let i = 0; i < keys.length; i++) {
            const child = array ? i : keys[i];
            visit(value[child], child, depth + 1, row.path, i < keys.length - 1);
        }
        row.end = rows.length;
        rows.push(row);
    }
    visit(value, undefined, 1, "", false);
    return { rows, branches, maxDepth, keep };
}

function setupBranch(button, row, collapsed) {
    const name = row.depth === 1 ? "Root" : typeof row.key === "number" ? "Item " + (row.key + 1) : row.key;
    button.dataset.depth = row.depth;
    button.dataset.path = row.path;
    button.setAttribute("aria-label", name + ", " + row.summary);
    button.setAttribute("aria-expanded", String(!collapsed));
}

// Keep DOM size proportional to the viewport even for hundreds of thousands of lines.
function windowedTree(pane, index, getSource, visible) {
    const { rows, keep } = index;
    const tree = document.createElement("div");
    tree.id = "json";
    tree.className = "windowed";
    const gutter = document.createElement("div");
    gutter.className = "line-numbers";
    gutter.setAttribute("aria-hidden", "true");
    gutter.style.setProperty("--digits", String(rows.length).length);
    const numbers = document.createElement("div");
    gutter.append(numbers);
    pane.append(tree, gutter);
    const lineHeight = 24; // Matches the tree CSS, which may still be loading in the viewer.
    let count = 0, first = 0, last = 0;
    function draw() {
        const top = Math.min(count - 1, Math.floor(pane.scrollTop / lineHeight));
        const bottom = top + Math.ceil(Math.min(pane.clientHeight, innerHeight) / lineHeight) + 1;
        if ((first === 0 || first + 12 < top) && (last === count || last > bottom + 12)) return;
        first = Math.max(0, top - 40);
        last = Math.min(count, bottom + 40);
        const fragment = document.createDocumentFragment();
        const lines = [];
        for (let i = first; i < last; i++) {
            const line = visible[i];
            const row = rows[line];
            const { value, key, end, depth } = row;
            const closing = end === line;
            const el = document.createElement("div");
            el.className = "hoverable";
            el.style.setProperty("--indent", depth - 1);
            windowRows.set(el, row);
            lines.push(line + 1);
            const array = Array.isArray(value);
            let html = "";
            if (!closing && typeof key === "string") {
                html = decorateWithSpan(keep ? key : JSON.stringify(key), "property") + ": ";
            }
            if (closing) {
                html = array ? "]" : "}";
            } else if (end !== undefined) {
                html += '<button class="collapser"></button>' + (array ? "[" : "{");
                if (row.collapsed) {
                    el.classList.add("collapsed");
                    html += '<span class="ellipsis" data-count="' + row.summary + '"></span>' + (array ? "]" : "}");
                }
            } else {
                html += leafToHTML(value, keep);
            }
            if (row.comma && (closing || row.collapsed || end === undefined)) html += ",";
            el.innerHTML = html;
            if (end !== undefined && !closing) setupBranch(el.querySelector("button"), row, row.collapsed);
            fragment.append(el);
        }
        numbers.style.paddingTop = tree.style.paddingTop = first * lineHeight + "px";
        numbers.textContent = lines.join("\n");
        tree.replaceChildren(fragment);
    }
    function selectAll(event) {
        if (pane.id !== "json-content" || pane.closest("[hidden]")) return;
        if ((event.ctrlKey || event.metaKey) && event.key === "a") {
            event.preventDefault();
            window.getSelection().selectAllChildren(tree);
        }
    }
    function copyAll(event) {
        const selection = window.getSelection();
        if (selection.isCollapsed || !event.clipboardData || pane.closest("[hidden]")) return;
        const range = selection.getRangeAt(0);
        const wholeTree = range.startContainer === tree && range.startOffset === 0 &&
            range.endContainer === tree && range.endOffset === tree.childNodes.length;
        if (!wholeTree && !selection.containsNode(tree, false)) return;
        event.preventDefault();
        event.clipboardData.setData("text/plain", prettyJson(getSource(), 0, keep).text);
    }
    const observer = new ResizeObserver(draw);
    observer.observe(pane);
    pane.addEventListener("scroll", draw);
    document.addEventListener("keydown", selectAll);
    document.addEventListener("copy", copyAll);
    return {
        refresh(visibleCount) {
            count = visibleCount;
            numbers.style.paddingTop = tree.style.paddingTop = "0px";
            numbers.style.height = tree.style.height = count * lineHeight + "px";
            first = last = 0;
            draw();
        },
        dispose() {
            observer.disconnect();
            pane.removeEventListener("scroll", draw);
            document.removeEventListener("keydown", selectAll);
            document.removeEventListener("copy", copyAll);
        }
    };
}

function initTree(output, getSource, showVisible) {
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

    let nodes = [], index, windowed, visible;
    let depthLimit = Infinity;
    const manualFolds = new Map();

    function applyFolds() {
        for (const branch of index.branches) {
            branch.collapsed = manualFolds.get(branch.path) ?? (branch.depth > depthLimit);
        }
        nodes.forEach((button, i) => setCollapsed(button, index.branches[i].collapsed));
        let count = 0;
        for (let line = 0; line < index.rows.length; line++) {
            visible[count++] = line;
            if (index.rows[line].collapsed) line = index.rows[line].end;
        }
        windowed?.refresh(count);
        showVisible(visible.subarray(0, count));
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
        const focus = button === document.activeElement;
        applyFolds();
        if (focus && windowed) {
            const buttons = output.querySelectorAll(".collapser");
            Array.from(buttons).find(item => item.dataset.path === button.dataset.path)?.focus({ preventScroll: true });
        }
    });

    expand.onclick = () => expandTo(Infinity);
    collapse.onclick = () => expandTo(0);
    level.onchange = () => expandTo(Number(level.value));

    return function renderTree(value, nextIndex, reset = false) {
        if (reset) {
            depthLimit = Infinity;
            manualFolds.clear();
        }
        windowed?.dispose();
        windowed = null;
        nodes = [];
        level.length = 1;
        level.value = "";
        output.replaceChildren();
        expand.disabled = collapse.disabled = level.disabled = true;
        index = nextIndex;
        visible = value === undefined ? null : new Uint32Array(index.rows.length);
        if (value === undefined) return;
        if (index.rows.length >= 10000) {
            windowed = windowedTree(output, index, getSource, visible);
        } else {
            output.innerHTML = jsonToHTML(value, index.keep);
            numberTree(output, output.firstElementChild);
            output.querySelectorAll(".collapser").forEach((icon, i) => {
                const branch = index.branches[i];
                const button = document.createElement("button");
                button.className = "collapser";
                setupBranch(button, branch, false);
                icon.parentElement.querySelector(":scope > .ellipsis").dataset.count = branch.summary;
                icon.replaceWith(button);
                nodes.push(button);
            });
        }
        for (let i = 1; i <= index.maxDepth; i++) {
            level.add(new Option("Level " + i, i));
        }
        applyFolds();
        expand.disabled = collapse.disabled = level.disabled = index.branches.length === 0;
    };
}

function addDetailsButton(toolbar, info) {
    const button = document.createElement("button");
    button.id = "btn-details";
    button.title = "JSON details";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = uiIcon("info");
    const details = document.createElement("div");
    details.id = "json-details";
    details.popover = "auto";
    details.innerHTML = "<h2>JSON details</h2>";
    details.append(info);
    button.popoverTargetElement = details;
    toolbar.append(button, details);
    function position() {
        const rect = button.getBoundingClientRect();
        details.style.right = innerWidth - rect.right + "px";
        const above = rect.bottom + 150 > innerHeight && rect.top > 150;
        details.style.top = above ? "auto" : rect.bottom + 8 + "px";
        details.style.bottom = above ? innerHeight - rect.top + 8 + "px" : "auto";
    }
    details.onbeforetoggle = position;
    window.addEventListener("resize", position);
    return button;
}

function initOutput(pane, getSource, onLineMap) {
    const toolbar = document.getElementById("editor-toolbar");
    const controls = document.createElement("div");
    controls.className = "output-controls";
    controls.innerHTML =
        '<select id="output-format" aria-label="Output format" title="Output format">' +
        '<option>JSON</option><option>XML</option><option>YAML</option><option>TOML</option></select>' +
        '<label title="Keep original JSON escapes"><input id="keep-escapes" aria-label="Keep escapes" type="checkbox" autocomplete="off">' +
        '<span>Keep escapes</span></label>';
    toolbar.prepend(controls);
    const selector = controls.querySelector("select");
    const keep = controls.querySelector("input");
    const info = document.createElement("dl");
    info.className = "json-info";
    info.setAttribute("aria-label", "JSON details");
    info.innerHTML = '<div><dt>Lines</dt><dd></dd></div><div hidden><dt>Visible</dt><dd></dd></div>' +
        '<div><dt>Size</dt><dd></dd></div>';
    const [total, visible, size] = info.querySelectorAll("dd");
    let index;
    const renderTree = initTree(pane, getSource, rows => {
        visible.parentElement.hidden = rows.length === index.rows.length;
        visible.textContent = rows.length.toLocaleString();
        onLineMap?.(rows, index.rows.length);
    });
    const modes = toolbar.querySelector(".view-modes");
    if (modes) toolbar.prepend(info, modes);
    const folds = toolbar.querySelector(".fold-tools");
    const notice = document.createElement("div");
    notice.className = "output-notice";
    notice.setAttribute("role", "status");
    pane.before(notice);
    let value, converted, treeValue;
    const copy = initCopy(() => {
        if (pane.hidden) return getSource();
        return converted ?? prettyJson(getSource(), 0, keep.checked).text;
    });

    const detailsButton = modes ? null : addDetailsButton(toolbar, info);
    function render(next, reset = false) {
        hideMediaPreview();
        if (reset || value !== next || typeof next === "string" || index?.keep !== keep.checked) {
            treeValue = next !== undefined && keep.checked ? parseForOutput(getSource(), true) : next;
            index = next === undefined ? null : indexJson(treeValue, keep.checked);
        }
        value = next;
        if (detailsButton) {
            detailsButton.disabled = !index;
            if (!index) detailsButton.popoverTargetElement.hidePopover();
        }
        visible.parentElement.hidden = true;
        if (index) total.textContent = index.rows.length.toLocaleString();
        const format = selector.value;
        const json = format === "JSON";
        keep.disabled = !json || pane.hidden;
        folds.inert = keep.disabled;
        pane.classList.toggle("keep-escapes", keep.checked);
        copy.title = "Copy " + (pane.hidden ? "JSON" : format);
        copy.querySelector("span").textContent = copy.title;
        copy.removeAttribute("data-result");
        copy.disabled = value === undefined;
        notice.textContent = "";
        converted = undefined;
        if (pane.hidden) return;
        if (!json || value === undefined) onLineMap?.(null);
        if (json || value === undefined) {
            renderTree(treeValue, index, reset);
            return;
        }
        renderTree(undefined, null, reset);
        try {
            const result = convertJson(value, format);
            converted = result.text;
            notice.textContent = result.notice || "";
            const code = document.createElement("pre");
            code.className = "converted";
            code.dataset.format = format;
            code.textContent = converted;
            const lines = document.createElement("div");
            lines.className = "line-numbers";
            lines.setAttribute("aria-hidden", "true");
            const count = converted.split("\n").length;
            lines.style.setProperty("--digits", String(count).length);
            lines.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
            pane.append(code, lines);
        } catch (error) {
            copy.disabled = true;
            notice.textContent = error.message;
        }
    }
    controls.onchange = () => {
        if (pane.hidden) document.getElementById("parsed").click();
        else render(value);
        if (onLineMap) pane.scrollLeft = 0;
        else pane.scrollTo(0, 0);
    };
    return (next, reset = false) => {
        if (next !== undefined) {
            const bytes = new Blob([getSource()]).size;
            size.textContent = formatBytes(bytes, false);
            size.title = "Original JSON · " + bytes.toLocaleString() + " bytes";
        }
        render(next, reset);
    };
}

function formatBytes(bytes, exact = true) {
    if (bytes < 1024) return bytes + " B";
    const power = Math.min(3, Math.floor(Math.log2(bytes) / 10));
    const unit = ["B", "KiB", "MiB", "GiB"][power];
    return (bytes / (1024 ** power)).toFixed(2) + " " + unit + (exact ? " (" + bytes.toLocaleString() + " B)" : "");
}

function imageActions(image, filename, position) {
    const actions = document.createElement("div");
    actions.className = "image-actions";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    let original;
    function getOriginal() {
        // Only a user action may need another GET. Share it between copy and download.
        return original ??= fetch(image.src, { referrerPolicy: "no-referrer" }).then(response => {
            const type = response.headers.get("Content-Type");
            if (!response.ok || (type && !/^(image\/|application\/octet-stream\b)/i.test(type))) {
                throw new Error("Image unavailable");
            }
            return response.blob();
        }).catch(error => {
            original = null;
            throw error;
        });
    }
    async function png() {
        let source = image;
        let url;
        try {
            // A cross-origin <img> taints a canvas. Decode a readable copy when permitted.
            if (new URL(image.src).origin !== location.origin) {
                const blob = await getOriginal();
                if (blob.type === "image/png") return blob;
                source = new Image();
                source.src = url = URL.createObjectURL(blob);
                await source.decode();
            }
            const canvas = document.createElement("canvas");
            canvas.width = source.naturalWidth;
            canvas.height = source.naturalHeight;
            canvas.getContext("2d").drawImage(source, 0, 0);
            return await new Promise((resolve, reject) => {
                canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed")));
            });
        } finally {
            if (url) URL.revokeObjectURL(url);
        }
    }
    function action(icon, label, run, success, fallback) {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = uiIcon(icon) + label;
        button.onclick = async () => {
            button.disabled = true;
            status.textContent = "";
            try {
                await run();
                status.textContent = success;
            } catch {
                status.textContent = "Right-click the image and choose “" + fallback + "”.";
            } finally {
                button.disabled = false;
                if (actions.isConnected) position();
            }
        };
        actions.append(button);
    }
    action("copy", "Copy image", () => navigator.clipboard.write([
        new ClipboardItem({ "image/png": png() })
    ]), "Copied!", "Copy image");
    action("download", "Download", async () => {
        const blob = await getOriginal();
        const anchor = document.createElement("a");
        anchor.download = filename.replace(/[\\/]/g, "_");
        anchor.href = URL.createObjectURL(blob);
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
    }, "Download started", "Save image as…");
    actions.append(status);
    return actions;
}

function videoDuration(duration) {
    if (!Number.isFinite(duration)) return "Unknown";
    const seconds = Math.round(duration);
    const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
    if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
    return parts.map(part => String(part).padStart(2, "0")).join(":");
}

function detailFields(details) {
    return function field(label, value) {
        const key = document.createElement("dt");
        const data = document.createElement("dd");
        key.textContent = label;
        data.textContent = value;
        details.append(key, data);
        return data;
    };
}

async function showMediaDetails(preview, media, link, filename, signal, position) {
    const video = media instanceof HTMLVideoElement;
    const width = video ? media.videoWidth : media.naturalWidth;
    const height = video ? media.videoHeight : media.naturalHeight;
    try { filename = decodeURIComponent(filename); } catch { /* Keep malformed URL escapes as written. */ }

    const title = document.createElement("strong");
    title.textContent = filename;
    const details = document.createElement("dl");
    const field = detailFields(details);
    // A video range request only reports the size of the downloaded segment.
    const resource = performance.getEntriesByName(media.src, "resource")
        .findLast(entry => entry.initiatorType === (video ? "video" : "img"));
    const bytes = (!video || resource?.responseStatus === 200) ? resource?.decodedBodySize : undefined;
    const mime = resource?.contentType;
    field("Dimensions", width && height ? width + " × " + height + " px" : "Unknown");
    if (video) field("Duration", videoDuration(media.duration));
    const size = field("File size", "Unknown");
    const bitrate = video && field("Avg. bitrate", "Unknown");
    const type = field("Type", mime || "Unknown");
    if (width && height) {
        let gcd = width, remainder = height;
        while (remainder) [gcd, remainder] = [remainder, gcd % remainder];
        field("Ratio", width / gcd + ":" + height / gcd + " · " + (width * height).toLocaleString() + " pixels");
    }
    field("Source", link.host);
    // Keep the playing video attached so adding details never restarts playback.
    if (!video) preview.replaceChildren(media);
    preview.append(title, details);
    if (!video) preview.append(imageActions(media, filename, position));
    function updateSize(length) {
        if (!Number.isSafeInteger(length) || length <= 0) return;
        size.textContent = formatBytes(length);
        if (video && Number.isFinite(media.duration) && media.duration > 0) {
            const kbps = Math.round(length * 8 / media.duration / 1000);
            bitrate.textContent = kbps.toLocaleString() + " kbps";
        }
    }
    updateSize(bytes);
    position();
    if (bytes && mime) return;

    try {
        const response = await fetch(media.src, {
            method: "HEAD", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal
        });
        if (signal.aborted || !response.ok) return;
        const headers = response.headers;
        const contentType = headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
        if (contentType && !contentType.startsWith(video ? "video/" : "image/") && contentType !== "application/octet-stream") return;
        if (!mime && contentType) type.textContent = contentType;
        if (!bytes) {
            const length = response.status === 206
                ? headers.get("Content-Range")?.match(/\/(\d+)$/)?.[1] : headers.get("Content-Length");
            updateSize(Number(length));
        }
        const modified = Date.parse(headers.get("Last-Modified"));
        if (Number.isFinite(modified)) field("Modified", new Date(modified).toLocaleString());
        position();
    } catch { /* A blocked or unsupported HEAD request must not interrupt the preview. */ }
}

async function showIpDetails(preview, address, signal, position) {
    const { ip, type, version } = address;
    preview.classList.add("ip-preview");
    const title = document.createElement("strong");
    title.textContent = ip;
    const details = document.createElement("dl");
    const field = detailFields(details);
    field("Address", version + " · " + type);
    if (address.expanded && address.expanded !== ip) field("Expanded", address.expanded);
    preview.append(title, details);
    const status = document.createElement("div");
    status.textContent = type === "Public" ? "Looking up location…" : "Local classification · No lookup sent";
    preview.append(status);
    position();
    if (type !== "Public") return;
    let data;
    try {
        data = window.chrome?.runtime?.id
            ? await chrome.runtime.sendMessage({ type: "ip-details", ip })
            : await lookupIp(ip);
    } catch { /* Keep the local details if the lookup is unavailable. */ }
    if (signal.aborted) return;
    if (data) {
        status.remove();
        const location = [...new Set([data.country, data.region, data.city].filter(Boolean))];
        field("Location", location.join(" · ") || "Unknown");
        field("ISP", data.isp || "Unknown");
        if (data.latitude && data.longitude) field("Approx. lat/lon", data.latitude + ", " + data.longitude);
    } else {
        status.textContent = "Location unavailable";
    }
    position();
}

let hideMediaPreview = () => {};
let previewLink;
function bindMediaPreview(pane) {
    pane.addEventListener("mouseover", openPreview);
    // Scrolling can dismiss a preview without the pointer leaving the IP.
    pane.addEventListener("mousemove", event => {
        if (!event.buttons && event.target !== previewLink && event.target.hasAttribute("data-ip")) openPreview(event);
    });
    pane.addEventListener("click", event => {
        if (event.detail === 1 && event.target.hasAttribute("data-ip")) openPreview(event);
    });
    function openPreview(event) {
        const link = event.target.closest("a, [data-ip]");
        if (!link || link === previewLink) return;
        let address, filename, video;
        if (link.hasAttribute("data-ip")) {
            address = describeIp(link.dataset.ip);
            if (!address) return;
        } else {
            video = /\.mp4$/i.test(link.pathname);
            // Match CDN variants such as photo.jpg/p1032_l5 without altering the request URL.
            filename = video ? link.pathname.split("/").pop()
                : link.pathname.match(/\/([^/]*\.(?:avif|bmp|gif|ico|jpe?g|png|svg|webp))(?:\/p\d+_[a-z]\d+)?$/i)?.[1];
            if (!filename) return;
        }
        hideMediaPreview();
        previewLink = link;
        hideMediaPreview = close;
        const preview = document.createElement("div");
        preview.className = "image-preview";
        const request = new AbortController();
        const { signal } = request;
        const media = address ? null : video ? document.createElement("video") : new Image();
        let leaveTimer;
        function position() {
            const rect = link.getBoundingClientRect();
            preview.style.left = Math.max(6, Math.min(event.clientX - 24, innerWidth - preview.offsetWidth - 8)) + "px";
            const height = preview.offsetHeight;
            const top = rect.bottom + height <= innerHeight - 6 ? rect.bottom : rect.top - height;
            preview.style.top = Math.max(6, Math.min(top, innerHeight - height - 6)) + "px";
        }
        const timer = setTimeout(() => {
            // HTML responses without a doctype use quirks mode, where bare :hover skips spans.
            if (!link.isConnected || !link.matches("a:hover, [data-ip]:hover")) return close();
            document.body.append(preview);
            if (address) return showIpDetails(preview, address, signal, position);
            const showDetails = () => showMediaDetails(preview, media, link, filename, signal, position);
            if (video) {
                media.controls = true;
                media.muted = true;
                media.autoplay = true;
                media.playsInline = true;
                media.onloadedmetadata = showDetails;
                preview.append(media);
            } else {
                preview.textContent = "Loading image…";
                media.referrerPolicy = "no-referrer";
                media.alt = "Image preview";
                media.onload = showDetails;
            }
            position();
            media.onerror = () => {
                preview.textContent = video ? "Video unavailable" : "Image unavailable";
                position();
            };
            media.src = link.href;
        }, 250);
        function close() {
            clearTimeout(timer);
            clearTimeout(leaveTimer);
            request.abort();
            if (media) media.onload = media.onloadedmetadata = media.onerror = null;
            if (video && media.hasAttribute("src")) {
                media.pause();
                media.removeAttribute("src");
                media.load();
            }
            preview.remove();
            previewLink = null;
            hideMediaPreview = () => {};
        }
        // Allow the pointer to travel between the link and preview in either direction.
        for (const element of [link, preview]) {
            element.addEventListener("mouseenter", () => clearTimeout(leaveTimer), { signal });
            element.addEventListener("mouseleave", () => {
                if (!preview.isConnected) return close();
                leaveTimer = setTimeout(close, 250);
            }, { signal });
        }
        link.addEventListener("mousedown", e => {
            if (!address || e.button !== 0 || e.detail > 1) close();
        }, { signal });
        pane.addEventListener("scroll", close, { signal });
        document.addEventListener("visibilitychange", close, { signal });
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && !document.fullscreenElement) close();
        }, { signal });
    }
}
