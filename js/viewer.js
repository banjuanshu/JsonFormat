
function formatTime(dateInput) {
    var date = new Date(dateInput);
    var y = date.getFullYear();
    var m = ('0' + (date.getMonth() + 1)).slice(-2);
    var d = ('0' + date.getDate()).slice(-2);
    var h = ('0' + date.getHours()).slice(-2);
    var i = ('0' + date.getMinutes()).slice(-2);
    var s = ('0' + date.getSeconds()).slice(-2);
    return y + '-' + m + '-' + d + ' ' + h + ':' + i + ':' + s;
}

// --- Diff Logic ---

function buildDiffTree(left, right, keyName) {
    var leftType = getType(left), rightType = getType(right);
    var node = { key: keyName, leftVal: left, rightVal: right, status: 'equal', children: null, type: 'primitive' };

    if (right === undefined) {
        node.status = 'left-only'; 
        if (leftType === 'object' || leftType === 'array') { node.type = leftType; node.children = buildChildren(left, undefined, leftType); }
    } else if (left === undefined) {
        node.status = 'right-only';
        if (rightType === 'object' || rightType === 'array') { node.type = rightType; node.children = buildChildren(undefined, right, rightType); }
    } else if (leftType !== rightType) {
        node.status = 'changed';
    } else if (leftType === 'object' || leftType === 'array') {
        node.type = leftType; node.children = buildChildren(left, right, leftType);
    } else {
        if (left !== right) node.status = 'changed';
    }
    return node;
}

function getType(val) {
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (Array.isArray(val)) return 'array';
    return typeof val;
}

function buildChildren(left, right, type) {
    var children = [];
    if (type === 'array') {
        var len = Math.max(left ? left.length : 0, right ? right.length : 0);
        for (var i = 0; i < len; i++) children.push(buildDiffTree(left ? left[i] : undefined, right ? right[i] : undefined, i));
    } else {
        var leftKeys = left ? Object.keys(left) : [], rightKeys = right ? Object.keys(right) : [];
        const keys = new Set([...leftKeys, ...rightKeys]);
        for (const key of keys) {
            const a = left && Object.hasOwn(left, key) ? left[key] : undefined;
            const b = right && Object.hasOwn(right, key) ? right[key] : undefined;
            children.push(buildDiffTree(a, b, key));
        }
    }
    return children;
}

// Both sides include the same rows. A missing value occupies a hidden row,
// so the next key stays aligned even when a whole subtree is folded.
function renderSingleSideDiff(node, side, isLast, isRoot) {
    const left = side === 'left';
    const value = left ? node.leftVal : node.rightVal;
    const missing = left ? 'right-only' : 'left-only';
    const status = node.status === missing ? 'diff-gap' : {
        'left-only': 'diff-added', 'right-only': 'diff-removed', changed: 'diff-changed'
    }[node.status] || '';
    let html = '<div class="hoverable ' + status + '">';
    if (typeof node.key === 'string') html += decorateWithSpan(JSON.stringify(node.key), 'property') + ': ';
    if (node.children) {
        const array = node.type === 'array';
        const visible = node.children.filter(child => child.status !== missing);
        const last = visible[visible.length - 1];
        if (node.children.length && !isRoot) {
            const label = typeof node.key === 'number' ? 'Item ' + (node.key + 1) : node.key;
            html += '<button class="collapser" aria-expanded="true" aria-label="' + htmlEncode(label) + '"></button>';
        }
        html += (array ? '[' : '{') + '<span class="ellipsis" data-count="' + visible.length + '"></span>';
        html += '<ul class="collapsible">';
        for (const child of node.children) {
            html += '<li>' + renderSingleSideDiff(child, side, child === last, false) + '</li>';
        }
        html += '</ul>' + (array ? ']' : '}');
    } else {
        html += value && typeof value === 'object' ? htmlEncode(JSON.stringify(value)) : valueToHTML(value);
    }
    return html + (isLast || isRoot ? '' : ',') + '</div>';
}

function saveHistory(jsonObj) {
    try {
        var key = "json_viewer_history", history = JSON.parse(localStorage.getItem(key) || "[]");
        var newItem = { name: document.title || "Unknown File", time: new Date().getTime(), url: window.location.href, content: jsonObj };
        if (window.location.protocol !== 'file:' && window.location.pathname) {
             var parts = window.location.pathname.split('/');
             newItem.name = parts[parts.length - 1] || window.location.host;
        }
        history.unshift(newItem);
        if (history.length > 17) history = history.slice(0, 17);
        localStorage.setItem(key, JSON.stringify(history));
    } catch (e) { }
}

function loadHistoryList() {
    const list = document.getElementById('history-list');
    list.replaceChildren();
    let records = [];
    try {
        const saved = JSON.parse(localStorage.getItem('json_viewer_history') || '[]');
        if (Array.isArray(saved)) records = saved;
    } catch { /* History may be unavailable on this origin. */ }
    document.getElementById('history-count').textContent = records.length;
    document.getElementById('clear-history-btn').disabled = !records.length;
    if (!records.length) {
        list.innerHTML = '<p>No history for this site.</p>';
        return;
    }
    records.forEach((item, index) => {
        const entry = document.createElement('button');
        entry.className = 'history-item';
        entry.title = 'Compare with ' + item.url;
        entry.innerHTML = '<span class="file-icon">' + uiIcon('file') + '</span>' +
            '<span class="history-info"><span class="history-title"><b>' + htmlEncode(item.name) + '</b>' +
            (index === 0 ? '<span class="current-badge">Current</span>' : '') + '</span>' +
            '<span class="history-url">' + htmlEncode(item.url) + '</span>' +
            '<time>' + formatTime(item.time) + '</time></span>' + uiIcon('right');
        entry.onclick = () => showDiff(item, entry);
        list.appendChild(entry);
    });
}

function initHistory() {
    const panel = document.getElementById('right-panel');
    const toggle = document.getElementById('panel-toggle');
    const history = document.getElementById('history-toggle');
    const list = document.getElementById('history-list');
    const handle = document.getElementById('resize-handle');
    const key = 'json_viewer_right_panel_collapsed';
    const narrow = matchMedia('(max-width: 740px)');
    function setCollapsed(collapsed) {
        panel.classList.toggle('collapsed', collapsed);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        toggle.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
        toggle.setAttribute('aria-label', toggle.title);
        document.getElementById('level').options[0].text = collapsed ? 'Level' : 'Expand to level';
        history.setAttribute('aria-expanded', String(!collapsed && !list.hidden));
        history.title = collapsed || list.hidden ? 'Show history' : 'Hide history';
    }
    panel.style.width = localStorage.getItem('json_viewer_width') || '304px';
    const restorePanel = () => setCollapsed(narrow.matches || localStorage.getItem(key) === 'true');
    restorePanel();
    narrow.onchange = restorePanel;
    document.getElementById('open-filter').onclick = () => {
        setCollapsed(false);
        document.getElementById('field-path').focus();
    };
    toggle.onclick = () => {
        setCollapsed(!panel.classList.contains('collapsed'));
        if (!narrow.matches) localStorage.setItem(key, panel.classList.contains('collapsed'));
    };
    history.onclick = () => {
        list.hidden = !panel.classList.contains('collapsed') && !list.hidden;
        setCollapsed(false);
        if (!list.hidden) history.scrollIntoView({block: 'nearest'});
    };
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && narrow.matches && !panel.classList.contains('collapsed') &&
            !panel.closest('[hidden]') && !document.querySelector(':popover-open')) {
            setCollapsed(true);
            toggle.focus();
        }
    });
    document.getElementById('clear-history-btn').onclick = () => {
        if (confirm('Clear all history for this site?')) {
            localStorage.removeItem('json_viewer_history');
            loadHistoryList();
        }
    };

    handle.onpointerdown = event => {
        const start = event.clientX;
        const width = panel.offsetWidth;
        handle.setPointerCapture(event.pointerId);
        handle.onpointermove = move => panel.style.width = Math.max(268, width + start - move.clientX) + 'px';
    };
    handle.onlostpointercapture = () => {
        handle.onpointermove = null;
        panel.style.width = panel.offsetWidth + 'px';
        localStorage.setItem('json_viewer_width', panel.style.width);
    };
    loadHistoryList();
}

function showDiff(item, trigger) {
    const main = document.getElementById('main-container');
    const comparison = document.createElement('div');
    comparison.id = 'diff-view';
    comparison.className = 'workspace';
    const diff = buildDiffTree(JSON.parse(currentSource), item.content);
    function column(side, title, url) {
        const actions = side === 'left'
            ? '<div class="legend"><span class="diff-added">+ Added</span><span class="diff-removed">− Removed</span><span class="diff-changed">~ Changed</span></div>'
            : '<button class="diff-close-btn">' + uiIcon('close') + 'Close</button>';
        return '<section class="panel"><div class="diff-header"><b title="' + htmlEncode(url) + '">' +
            title + '</b>' + actions + '<span title="' + htmlEncode(url) + '">' + htmlEncode(url) + '</span></div>' +
            '<div class="tree-pane diff-container"><div class="diff-tree">' +
            renderSingleSideDiff(diff, side, true, true) + '</div></div></section>';
    }
    comparison.innerHTML = column('left', 'Current', location.href) +
        column('right', 'History · ' + formatTime(item.time), item.url);
    main.hidden = true;
    document.body.appendChild(comparison);
    const close = comparison.querySelector('.diff-close-btn');
    close.focus();
    const onEscape = event => { if (event.key === 'Escape') close.click(); };
    document.addEventListener('keydown', onEscape);
    close.onclick = () => {
        document.removeEventListener('keydown', onEscape);
        hideMediaPreview();
        comparison.remove();
        main.hidden = false;
        trigger.focus({preventScroll: true});
    };
    const panes = comparison.querySelectorAll('.diff-container');
    const buttons = Array.from(panes, pane => Array.from(pane.querySelectorAll('.collapser')));
    let syncing;
    panes.forEach((pane, i) => {
        numberTree(pane, pane.querySelector(".diff-tree > .hoverable"));
        bindTreeCopy(pane, () => i === 0 ? currentSource : JSON.stringify(item.content));
        bindTreeClicks(pane, button => {
            const index = buttons[i].indexOf(button);
            const collapse = !button.parentElement.classList.contains('collapsed');
            for (const side of buttons) setCollapsed(side[index], collapse);
        });
        pane.onscroll = () => {
            if (pane === syncing) return;
            const other = panes[1 - i];
            syncing = other;
            other.scrollTop = pane.scrollTop;
            other.scrollLeft = pane.scrollLeft;
            requestAnimationFrame(() => { syncing = null; });
        };
    });
}

function renderRaw(source, raw) {
    const lines = raw.split("\n");
    source.style.setProperty("--digits", String(lines.length).length);
    const fragment = document.createDocumentFragment();
    lines.forEach((text, index) => {
        const line = document.createElement("span");
        line.dataset.line = index + 1;
        line.textContent = text + (index === lines.length - 1 ? "" : "\n");
        fragment.append(line);
    });
    source.append(fragment);
}

// Arrays fan out without consuming a path segment. Keep the final field name.
function filterFields(root, path, escaped) {
    const parts = path.split('.').map(part => part.trim());
    const matches = [];
    let multiple = false;
    function visit(node, depth) {
        if (!isCollection(node)) return;
        if (Array.isArray(node)) {
            multiple = true;
            for (const item of node) visit(item, depth);
            return;
        }
        const field = parts[depth];
        let key = escaped ? JSON.stringify(field) : field;
        if (!Object.hasOwn(node, key)) {
            if (!escaped) return;
            key = Object.keys(node).find(k => k.includes('\\') && JSON.parse(k) === field);
            if (key === undefined) return;
        }
        if (depth === parts.length - 1) matches.push({ [key]: node[key] });
        else visit(node[key], depth + 1);
    }
    if (parts.every(Boolean)) visit(root, 0);
    const result = multiple ? matches : matches[0] ?? [];
    let source = JSON.stringify(result);
    // Undo the extra quoting from parseForOutput(raw, true) for the filtered source.
    if (escaped) source = source.replace(/"(?:\\.|[^"\\])*"/g, token => JSON.parse(token));
    return { count: matches.length, source, value: escaped ? parseForOutput(source) : result };
}

let currentSource;
function load() {
    // For raw responses, reading textContent avoids laying out a multi-megabyte line.
    const raw = /json|^text\/plain$/.test(document.contentType)
        ? document.body.textContent : document.body.innerText;
    if (!/^\s*[\[{]/.test(raw)) return;
    let currentJSON;
    try { currentJSON = parseForOutput(raw); } catch { return; }

    currentSource = raw;
    // Video elements have no per-element referrerPolicy.
    const referrer = document.createElement("meta");
    referrer.name = "referrer";
    referrer.content = "no-referrer";
    document.head.append(referrer);
    injectCustomCss('css/json-core.css');
    injectCustomCss('css/json.css');
    saveHistory(currentJSON);
    document.body.innerHTML =
        '<main class="workspace" id="main-container">' +
        '<section class="panel" id="json-container">' +
        '<div class="tree-pane" id="json-content"></div><pre id="raw-json" hidden></pre></section>' +
        '<aside id="right-panel" aria-label="JSON tools"><div id="resize-handle"></div><div class="panel">' +
        '<div class="side-heading"><h2>' + uiIcon('braces') + 'JSON tools</h2>' +
        '<button id="btn-theme"></button><button id="panel-toggle" aria-controls="editor-toolbar">' + uiIcon('panel') + '</button></div>' +
        '<div id="editor-toolbar" role="group" aria-label="Format and copy">' +
        '<div class="view-modes" role="group" aria-label="View">' +
        '<button id="parsed" aria-label="Formatted" title="Formatted" aria-pressed="true">' + uiIcon('tree') + '<span>Formatted</span></button>' +
        '<button id="raw" aria-label="Raw" title="Raw" aria-pressed="false">' + uiIcon('code') + '<span>Raw</span></button></div>' +
        '<div class="field-filter">' +
        '<button id="open-filter" title="Filter by field" aria-label="Filter by field">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M6 12h12M10 19h4"/></svg></button>' +
        '<label for="field-path">Filter by field <span id="filter-count" role="status"></span></label>' +
        '<input id="field-path" type="search" placeholder="content.videoList.id" autocomplete="off" spellcheck="false">' +
        '</div></div>' +
        '<div class="history-heading"><button id="history-toggle" aria-label="History" aria-controls="history-list">' +
        uiIcon('history') + '<span>History</span><span id="history-count"></span>' + uiIcon('right') + '</button>' +
        '<button id="clear-history-btn">Clear all</button></div>' +
        '<div id="history-list"></div></div></aside></main>';

    const tree = document.getElementById('json-content');
    const source = document.getElementById('raw-json');
    const filter = document.getElementById('field-path');
    const count = document.getElementById('filter-count');
    let filtered, escapedJSON, activePath = '', timer;
    const renderOutput = initOutput(tree, () => tree.hidden ? raw : filtered?.source ?? raw);
    initTheme();
    const parsedBtn = document.getElementById('parsed');
    const rawBtn = document.getElementById('raw');
    function switchView(isRaw) {
        if (isRaw && !source.firstChild) renderRaw(source, raw);
        source.hidden = !isRaw;
        tree.hidden = isRaw;
        filter.parentElement.hidden = isRaw;
        parsedBtn.setAttribute('aria-pressed', String(!isRaw));
        rawBtn.setAttribute('aria-pressed', String(isRaw));
        renderOutput(isRaw ? currentJSON : filtered?.value ?? currentJSON);
    }
    function applyFilter() {
        clearTimeout(timer);
        const path = filter.value.trim();
        if (activePath === path) return;
        activePath = path;
        if (path) {
            if (!escapedJSON && raw.includes('\\')) escapedJSON = parseForOutput(raw, true);
            filtered = filterFields(escapedJSON ?? currentJSON, path, !!escapedJSON);
            count.textContent = filtered.count ? filtered.count.toLocaleString() +
                (filtered.count === 1 ? ' match' : ' matches') : 'No matches';
        } else {
            filtered = escapedJSON = undefined;
            count.textContent = '';
        }
        renderOutput(filtered?.value ?? currentJSON, true);
        tree.scrollTo(0, 0);
    }
    filter.oninput = event => {
        clearTimeout(timer);
        if (event.isComposing) return;
        if (filter.value) timer = setTimeout(applyFilter, 180);
        else applyFilter();
    };
    filter.oncompositionend = filter.onchange = applyFilter;
    filter.onkeydown = event => {
        // Keep shortcuts such as Select All inside the field, even for virtual trees.
        if (event.key === 'Escape' && !filter.value && !event.isComposing) return;
        event.stopPropagation();
        if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
        event.preventDefault();
        if (event.key === 'Escape') filter.value = '';
        applyFilter();
    };
    parsedBtn.onclick = () => switchView(false);
    rawBtn.onclick = () => switchView(true);
    switchView(false);
    initHistory();
}

function injectCustomCss(cssPath) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL(cssPath);
    document.head.appendChild(link);
}

load();
