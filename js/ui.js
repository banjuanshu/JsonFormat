// Shared controls for the editor, viewer and options page.
function uiIcon(name) {
    const paths = {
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

function treeCopyText(row, source, action, keep) {
    if (action === "all") return prettyJson(source, 0, keep).text;
    const path = [];
    while (row.parentElement.matches("li")) {
        const item = row.parentElement;
        const key = row.querySelector(":scope > .property");
        const index = () => Array.prototype.indexOf.call(item.parentElement.children, item);
        path.unshift(key ? (keep ? key.textContent : JSON.parse(key.textContent)) : index());
        row = item.parentElement.parentElement;
    }
    const name = path.at(-1);
    if (action === "key") return keep ? name.slice(1, -1) : name;
    const root = parseForOutput(source, keep);
    const value = path.reduce((parent, key) => parent[key], root);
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
            button.disabled = action === "key" && !row.querySelector(":scope > .property");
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
        output.innerHTML = jsonToHTML(value, output.classList.contains("keep-escapes"));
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

function initOutput(pane, getSource) {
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
    const renderTree = initTree(pane, getSource);
    const modes = toolbar.querySelector(".view-modes");
    if (modes) toolbar.prepend(modes);
    const folds = toolbar.querySelector(".fold-tools");
    const notice = document.createElement("div");
    notice.className = "output-notice";
    notice.setAttribute("role", "status");
    pane.before(notice);
    let value, converted;
    const copy = initCopy(() => {
        if (pane.hidden) return getSource();
        return converted ?? prettyJson(getSource(), 0, keep.checked).text;
    });

    function render(next, reset = false) {
        hideMediaPreview();
        value = next;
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
        if (json || value === undefined) {
            renderTree(value !== undefined && keep.checked ? parseForOutput(getSource(), true) : value, reset);
            return;
        }
        renderTree(undefined, reset);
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
        pane.scrollTo(0, 0);
    };
    return render;
}

function imageSize(bytes) {
    if (!Number.isSafeInteger(bytes) || bytes <= 0) return "Unknown";
    if (bytes < 1024) return bytes + " B";
    const power = Math.min(3, Math.floor(Math.log2(bytes) / 10));
    const unit = ["B", "KiB", "MiB", "GiB"][power];
    return (bytes / (1024 ** power)).toFixed(2) + " " + unit + " (" + bytes.toLocaleString() + " B)";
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

async function showImageDetails(preview, image, link, signal, position) {
    const width = image.naturalWidth, height = image.naturalHeight;
    let filename = link.pathname.split("/").pop();
    try { filename = decodeURIComponent(filename); } catch { /* Keep malformed URL escapes as written. */ }

    const title = document.createElement("strong");
    title.textContent = filename;
    const details = document.createElement("dl");
    function field(label, value) {
        const key = document.createElement("dt");
        const data = document.createElement("dd");
        key.textContent = label;
        data.textContent = value;
        details.append(key, data);
        return data;
    }
    // Resource Timing reports the file size after HTTP decompression, without headers.
    const resource = performance.getEntriesByName(image.src, "resource").findLast(entry => entry.initiatorType === "img");
    const bytes = resource?.decodedBodySize;
    const mime = resource?.contentType;
    field("Dimensions", width && height ? width + " × " + height + " px" : "Unknown");
    const size = field("File size", imageSize(bytes));
    const type = field("Type", mime || "Unknown");
    if (width && height) {
        let gcd = width, remainder = height;
        while (remainder) [gcd, remainder] = [remainder, gcd % remainder];
        field("Ratio", width / gcd + ":" + height / gcd + " · " + (width * height).toLocaleString() + " pixels");
    }
    field("Source", link.host);
    preview.replaceChildren(image, title, details, imageActions(image, filename, position));
    position();
    if (bytes && mime) return;

    try {
        const response = await fetch(image.src, {
            method: "HEAD", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal
        });
        if (signal.aborted || !response.ok) return;
        const headers = response.headers;
        const contentType = headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
        if (contentType && !contentType.startsWith("image/") && contentType !== "application/octet-stream") return;
        if (!mime && contentType) type.textContent = contentType;
        if (!bytes) size.textContent = imageSize(Number(headers.get("Content-Length")));
        const modified = Date.parse(headers.get("Last-Modified"));
        if (Number.isFinite(modified)) field("Modified", new Date(modified).toLocaleString());
        position();
    } catch { /* A blocked or unsupported HEAD request must not interrupt the preview. */ }
}

let hideMediaPreview = () => {};
let previewLink;
function bindMediaPreview(pane) {
    pane.addEventListener("mouseover", event => {
        const link = event.target.closest("a");
        if (!link || link === previewLink || !/\.(?:avif|bmp|gif|ico|jpe?g|png|svg|webp|mp4)$/i.test(link.pathname)) return;
        hideMediaPreview();
        previewLink = link;
        hideMediaPreview = close;
        const preview = document.createElement("div");
        preview.className = "image-preview";
        const request = new AbortController();
        const { signal } = request;
        const video = /\.mp4$/i.test(link.pathname);
        const media = video ? document.createElement("video") : new Image();
        let leaveTimer;
        function position() {
            const rect = link.getBoundingClientRect();
            preview.style.left = Math.max(6, Math.min(event.clientX - 24, innerWidth - preview.offsetWidth - 8)) + "px";
            const height = preview.offsetHeight;
            const top = rect.bottom + height <= innerHeight - 6 ? rect.bottom : rect.top - height;
            preview.style.top = Math.max(6, Math.min(top, innerHeight - height - 6)) + "px";
        }
        const timer = setTimeout(() => {
            if (!link.isConnected || !link.matches(":hover")) return close();
            document.body.append(preview);
            if (video) {
                media.controls = true;
                media.muted = true;
                media.autoplay = true;
                media.playsInline = true;
                media.onloadedmetadata = position;
                preview.append(media);
            } else {
                preview.textContent = "Loading image…";
                media.referrerPolicy = "no-referrer";
                media.alt = "Image preview";
                media.onload = () => showImageDetails(preview, media, link, signal, position);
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
            media.onload = media.onloadedmetadata = media.onerror = null;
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
        link.addEventListener("mousedown", close, { signal });
        pane.addEventListener("scroll", close, { signal });
        document.addEventListener("visibilitychange", close, { signal });
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && !document.fullscreenElement) close();
        }, { signal });
    });
}
