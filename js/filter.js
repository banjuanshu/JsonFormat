// Keep matching branches for display, and collect the decoded values in source order.
function filterFields(root, path, escapedRoot) {
    const parts = path.split('.').map(part => part.trim());
    const values = [];
    function visit(node, depth, literal) {
        if (!isCollection(node)) return;
        if (Array.isArray(node)) {
            const items = [];
            for (let i = 0; i < node.length; i++) {
                const item = visit(node[i], depth, literal?.[i]);
                if (item !== undefined) items.push(item);
            }
            return items.length ? items : undefined;
        }
        const field = parts[depth];
        if (!Object.hasOwn(node, field)) return;
        let key = literal ? JSON.stringify(field) : field;
        if (literal && !Object.hasOwn(literal, key)) {
            key = Object.keys(literal).find(k => JSON.parse(k) === field);
        }
        if (depth === parts.length - 1) {
            values.push(node[field]);
            return { [key]: literal ? literal[key] : node[field] };
        }
        const child = visit(node[field], depth + 1, literal?.[key]);
        if (child !== undefined) return { [key]: child };
    }
    const result = parts.every(Boolean) ? visit(root, 0, escapedRoot) ?? [] : [];
    let source = JSON.stringify(result);
    // Undo the extra quoting from parseForOutput(raw, true) for the filtered source.
    if (escapedRoot) source = source.replace(/"(?:\\.|[^"\\])*"/g, token => JSON.parse(token));
    return { values, source, value: escapedRoot ? parseForOutput(source) : result };
}

function isFieldName(name) {
    return name && name === name.trim() && !/[.\r\n]/.test(name);
}

// Prefer a nested example and skip array indices, just as the filter does.
function exampleFieldPath(node) {
    if (!isCollection(node)) return '';
    if (Array.isArray(node)) {
        for (const item of node) {
            const path = exampleFieldPath(item);
            if (path) return path;
        }
        return '';
    }
    let first = '';
    for (const key of Object.keys(node)) {
        if (!isFieldName(key)) continue;
        first ||= key;
        const child = exampleFieldPath(node[key]);
        if (child) return key + '.' + child;
    }
    return first;
}

// A field can first appear in any item of an array.
function fieldNames(root, parent) {
    const parts = parent ? parent.split('.').map(part => part.trim()) : [];
    const names = new Set();
    function visit(node, depth) {
        if (!isCollection(node)) return;
        if (Array.isArray(node)) {
            for (const item of node) visit(item, depth);
        } else if (depth === parts.length) {
            for (const key of Object.keys(node)) names.add(key);
        } else if (Object.hasOwn(node, parts[depth])) {
            visit(node[parts[depth]], depth + 1);
        }
    }
    visit(root, 0);
    return [...names].filter(isFieldName);
}

function initFieldSuggestions(input, applyFilter) {
    const list = document.getElementById('field-options');
    let root, example, parent, names, selected, timer;
    function close() {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }
    function select(option) {
        selected?.setAttribute('aria-selected', 'false');
        selected = option;
        selected.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', selected.id);
        selected.scrollIntoView({ block: 'nearest' });
    }
    function suggest() {
        close();
        const path = input.value.trim();
        const dot = path.lastIndexOf('.');
        const prefix = path.slice(dot + 1).trimStart();
        const nextParent = dot < 0 ? '' : path.slice(0, dot);
        if (path.startsWith('.') || path.includes('..')) return;
        if (parent !== nextParent) {
            parent = nextParent;
            names = fieldNames(root, parent);
        }
        const lower = prefix.toLowerCase();
        const choices = names.filter(name => name.toLowerCase().startsWith(lower));
        if (!choices.length || choices.includes(prefix)) return;
        list.replaceChildren();
        for (const name of choices.slice(0, 20)) {
            const option = document.createElement('div');
            option.id = 'field-option-' + list.childElementCount;
            option.setAttribute('role', 'option');
            option.textContent = name;
            option.onclick = () => complete(name);
            list.append(option);
        }
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        select(list.firstElementChild);
    }
    function complete(name, prefix = parent) {
        input.value = prefix ? prefix + '.' + name : name;
        input.setSelectionRange(input.value.length, input.value.length);
        close();
        applyFilter();
    }
    list.onmousedown = event => event.preventDefault();
    input.onblur = close;
    input.onchange = applyFilter;
    input.oninput = input.oncompositionend = event => {
        clearTimeout(timer);
        if (event.isComposing) return close();
        if (!input.value) {
            close();
            return applyFilter();
        }
        suggest();
        // Keep the last tree visible while a partial segment is being completed.
        if (list.hidden) timer = setTimeout(applyFilter, 180);
    };
    input.onkeydown = event => {
        // Keep Select All in the field even for virtual trees.
        const key = event.key;
        if (key === 'Escape' && !input.value && list.hidden && !event.isComposing) return;
        event.stopPropagation();
        if (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
        if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            if (list.hidden) return suggest();
            const next = key === 'ArrowDown' ? selected.nextElementSibling : selected.previousElementSibling;
            select(next || (key === 'ArrowDown' ? list.firstElementChild : list.lastElementChild));
        } else if (!list.hidden && (key === 'Tab' || key === 'Enter')) {
            event.preventDefault();
            complete(selected.textContent);
        } else if (key === 'Tab' && !input.value && example) {
            event.preventDefault();
            complete(example, '');
        } else if (key === 'Enter' || key === 'Escape') {
            event.preventDefault();
            clearTimeout(timer);
            close();
            if (key === 'Escape') input.value = '';
            applyFilter();
        }
    };
    return value => {
        clearTimeout(timer);
        close();
        root = value;
        parent = names = undefined;
        example = exampleFieldPath(root);
        input.placeholder = example || 'Enter a field path';
        input.value = '';
    };
}

function downloadValues(values, path, lines) {
    const text = values.map(value => typeof value === 'string' ? value : JSON.stringify(value))
        .join(lines ? '\n' : ',');
    const link = document.createElement('a');
    link.download = path.replace(/[\\/:*?"<>|]/g, '_') + (lines ? '-lines.txt' : '-comma.txt');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function initFieldFilter(getSource, onFilter) {
    document.querySelector('.field-filter').insertAdjacentHTML('beforeend',
        '<label for="field-path">Filter by field <span id="filter-count" role="status"></span></label>' +
        '<input id="field-path" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" ' +
        'aria-controls="field-options" autocomplete="off" spellcheck="false">' +
        '<div id="field-options" role="listbox" aria-label="Matching fields" hidden></div>' +
        '<div id="field-downloads" hidden>' +
        '<button id="download-comma" title="Download comma-separated values">' + uiIcon('download') + '<span>Comma list</span></button>' +
        '<button id="download-lines" title="Download one value per line">' + uiIcon('download') + '<span>One per line</span></button></div>');
    const filter = document.getElementById('field-path');
    const count = document.getElementById('filter-count');
    const downloads = document.getElementById('field-downloads');
    let currentJSON, filtered, escapedJSON, activePath = '';
    function applyFilter() {
        const path = filter.value.trim();
        if (activePath === path) return;
        activePath = path;
        if (path) {
            const raw = getSource();
            if (!escapedJSON && raw.includes('\\')) escapedJSON = parseForOutput(raw, true);
            filtered = filterFields(currentJSON, path, escapedJSON);
            const size = filtered.values.length;
            count.textContent = size ? size.toLocaleString() +
                (size === 1 ? ' match' : ' matches') : 'No matches';
        } else {
            filtered = escapedJSON = undefined;
            count.textContent = '';
        }
        downloads.hidden = !filtered?.values.length;
        onFilter(filtered);
    }
    const setSuggestions = initFieldSuggestions(filter, applyFilter);
    document.getElementById('download-comma').onclick = () => downloadValues(filtered.values, activePath, false);
    document.getElementById('download-lines').onclick = () => downloadValues(filtered.values, activePath, true);
    return value => {
        currentJSON = value;
        filtered = escapedJSON = undefined;
        activePath = count.textContent = '';
        downloads.hidden = true;
        setSuggestions(value);
    };
}
