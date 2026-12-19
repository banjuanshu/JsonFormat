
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
    const toggle = document.getElementById('history-toggle');
    const handle = document.getElementById('resize-handle');
    const key = 'json_viewer_right_panel_collapsed';
    const narrow = matchMedia('(max-width: 740px)');
    const setCollapsed = collapsed => {
        panel.classList.toggle('collapsed', collapsed);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        toggle.title = collapsed ? 'Show history' : 'Hide history';
    };
    panel.style.width = localStorage.getItem('json_viewer_width') || '324px';
    const restorePanel = () => setCollapsed(narrow.matches || localStorage.getItem(key) !== 'false');
    restorePanel();
    narrow.onchange = restorePanel;
    toggle.onclick = () => {
        setCollapsed(!panel.classList.contains('collapsed'));
        if (!narrow.matches) localStorage.setItem(key, panel.classList.contains('collapsed'));
    };
    document.getElementById('close-history').onclick = () => {
        toggle.click();
        document.getElementById('viewer-actions').focus();
    };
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
        handle.onpointermove = move => panel.style.width = Math.max(234, width + start - move.clientX) + 'px';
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
    const diff = buildDiffTree(currentJSON, item.content);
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
        comparison.remove();
        main.hidden = false;
        trigger.focus({preventScroll: true});
    };
    const panes = comparison.querySelectorAll('.diff-container');
    const buttons = Array.from(panes, pane => Array.from(pane.querySelectorAll('.collapser')));
    let syncing;
    panes.forEach((pane, i) => {
        pane.onclick = event => {
            const target = event.target.closest('.collapser, .ellipsis');
            if (!target) return;
            const node = target.parentElement;
            const index = buttons[i].indexOf(node.querySelector(':scope > .collapser'));
            const collapse = !node.classList.contains('collapsed');
            for (const side of buttons) {
                side[index].parentElement.classList.toggle('collapsed', collapse);
                side[index].setAttribute('aria-expanded', String(!collapse));
            }
        };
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

let currentJSON;
function load() {
    const raw = document.body.innerText;
    if (!/^\s*[\[{]/.test(raw)) return;
    try { currentJSON = JSON.parse(raw); } catch { return; }

    injectCustomCss('css/json-core.css');
    injectCustomCss('css/json.css');
    saveHistory(currentJSON);
    document.body.innerHTML =
        '<main class="workspace" id="main-container">' +
        '<section class="panel" id="json-container">' +
        '<button id="viewer-actions" popovertarget="editor-toolbar" aria-label="JSON tools" title="JSON tools">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="3.5" d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button>' +
        '<div popover id="editor-toolbar">' +
        '<div class="view-modes"><button id="parsed" aria-pressed="true">Formatted</button>' +
        '<button id="raw" aria-pressed="false">Raw</button></div>' +
        '<button id="history-toggle" aria-label="History" aria-controls="right-panel">' +
        uiIcon('history') + '<span>History</span></button><button id="btn-theme"></button></div>' +
        '<div class="tree-pane" id="json-content"></div><pre id="raw-json" hidden></pre></section>' +
        '<aside id="right-panel"><div id="resize-handle"></div><div class="panel">' +
        '<div class="toolbar"><h2>' + uiIcon('history') + 'History <span id="history-count"></span></h2>' +
        '<button id="clear-history-btn">Clear all</button>' +
        '<button id="close-history" aria-label="Hide history" title="Hide history">' + uiIcon('close') +
        '</button></div><div id="history-list"></div></div></aside></main>';

    const tree = document.getElementById('json-content');
    const source = document.getElementById('raw-json');
    initTree(tree)(currentJSON);
    initCopy(() => tree.hidden ? raw : JSON.stringify(currentJSON, null, 4));
    initTheme();
    const parsedBtn = document.getElementById('parsed');
    const rawBtn = document.getElementById('raw');
    const tools = document.getElementById('editor-toolbar');
    tools.addEventListener('click', event => {
        if (event.target.closest('.view-modes button, .fold-tools button, #history-toggle')) tools.hidePopover();
    });
    tools.addEventListener('change', () => tools.hidePopover());
    function switchView(isRaw) {
        if (isRaw && !source.textContent) source.textContent = raw;
        source.hidden = !isRaw;
        tree.hidden = isRaw;
        parsedBtn.setAttribute('aria-pressed', String(!isRaw));
        rawBtn.setAttribute('aria-pressed', String(isRaw));
        tools.classList.toggle('raw-mode', isRaw);
    }
    parsedBtn.onclick = () => switchView(false);
    rawBtn.onclick = () => switchView(true);
    initHistory();
}

function injectCustomCss(cssPath) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL(cssPath);
    document.head.appendChild(link);
}

load();
