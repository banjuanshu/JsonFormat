const input = document.getElementById("json-input");
const lines = document.getElementById("lines");
const output = document.getElementById("output-pane");
const errorMsg = document.getElementById("error-msg");
const validation = document.getElementById("validation");
const empty = document.getElementById("empty");
const sample = document.getElementById("btn-sample");
const format = document.getElementById("btn-format");
const clear = document.getElementById("btn-clear");

let currentJson;
let formatting = false;
let lineCount, visibleRows, totalRows;
const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
const lastTop = new Map();
const renderOutput = initOutput(output, () => input.value, (rows, total) => {
    visibleRows = rows;
    totalRows = total;
    // Wait until auto-formatting has updated the input and its line count.
    queueMicrotask(() => syncScroll(input));
});
initTheme();

function syncLines() {
    lines.scrollTop = input.scrollTop;
}

function mappedTop(source, top) {
    const line = Math.floor(top / lineHeight);
    const offset = top % lineHeight;
    if (source === output) return visibleRows[line] * lineHeight + offset;
    // Find the last visible row at or before this line, including a folded parent.
    let low = 0, high = visibleRows.length;
    while (low + 1 < high) {
        const mid = Math.floor((low + high) / 2);
        if (visibleRows[mid] <= line) low = mid;
        else high = mid;
    }
    return low * lineHeight + (visibleRows[low + 1] === line + 1 ? offset : 0);
}

function syncScroll(source) {
    if (currentJson === undefined || !output.firstElementChild) return;
    const target = source === input ? output : input;
    const limit = source.scrollHeight - source.clientHeight;
    const targetLimit = target.scrollHeight - target.clientHeight;
    const top = source.scrollTop;
    if (limit > 0 && targetLimit > 0) {
        if (!visibleRows || totalRows !== lineCount) target.scrollTop = top / limit * targetLimit;
        else if (visibleRows.length < totalRows) target.scrollTop = mappedTop(source, top);
        else target.scrollTop = top >= limit - 1 ? targetLimit : top;
        if (target === input) syncLines();
    }
    // Ignore the resulting scroll event, but allow an immediate scroll in reverse.
    lastTop.set(source, top);
    lastTop.set(target, target.scrollTop);
}

function updateLines() {
    lineCount = input.value.split("\n").length;
    lines.textContent = Array.from({ length: lineCount }, (_, i) => i + 1).join("\n");
    document.getElementById('line-count').textContent = lineCount + (lineCount === 1 ? " line" : " lines");
    const size = new Blob([input.value]).size;
    document.getElementById('size').textContent = size < 1024 ? size + ' B' : (size / 1024).toFixed(1) + ' KB';
    syncLines();
}

function autoFormat(raw, event, wasValid) {
    if (event.isComposing || event.inputType?.startsWith("history")) return;
    // Allow editing whitespace without immediately restoring the indentation.
    if (wasValid && (event.inputType?.startsWith("delete") || /^\s+$/.test(event.data))) return;

    const { text, position } = prettyJson(raw, input.selectionStart);
    if (text !== raw) {
        // Insert escaped text as one undoable edit. Chrome splits insertText per line.
        formatting = true;
        try {
            if (document.activeElement === input && document.execCommand) {
                input.select();
                document.execCommand("insertHTML", false, htmlEncode(text).replace(/\n/g, "<br>"));
            }
            if (input.value !== text) input.value = text;
        } finally {
            formatting = false;
        }
        input.setSelectionRange(position, position);
    }
    if (event.inputType === "insertFromPaste" && event.data === raw) {
        input.setSelectionRange(0, 0);
        input.scrollTo(0, 0);
    }
}

function update(event, fromLink = false) {
    if (formatting) return;
    const raw = input.value;
    const wasValid = currentJson !== undefined;
    currentJson = undefined;
    errorMsg.textContent = "";
    const blank = !raw.trim();
    if (!blank) {
        try {
            currentJson = parseForOutput(raw);
        } catch (error) {
            errorMsg.textContent = error.message;
        }
    }

    const valid = currentJson !== undefined;
    try {
        renderOutput(currentJson, blank || fromLink);
        if (valid && fromLink) input.value = prettyJson(raw).text;
        if (valid && event) autoFormat(raw, event, wasValid);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        output.textContent = "This JSON is too deeply nested to preview.";
    }
    updateLines();
    empty.hidden = valid;
    sample.hidden = !blank;
    empty.querySelector("strong").textContent = blank ? "Your tree will appear here" : "Invalid JSON";
    empty.querySelector("p").textContent = blank
        ? "Paste JSON into the editor or start with a sample."
        : "Fix the input to see the updated tree.";
    validation.className = blank ? "" : valid ? "valid" : "invalid";
    validation.textContent = blank ? "Waiting for input" : valid ? "Valid JSON" : "Invalid JSON";
    input.setAttribute("aria-invalid", String(!blank && !valid));
    clear.disabled = !raw;
    format.disabled = !valid;
}

function setInput(value) {
    input.value = value;
    input.focus();
    input.setSelectionRange(0, 0);
    input.scrollTo(0, 0);
}

clear.onclick = () => {
    setInput("");
    update();
};
format.onclick = () => {
    setInput(prettyJson(input.value).text);
    updateLines();
};
sample.onclick = () => {
    setInput(JSON.stringify({
        project: "JSON Editor",
        version: 1,
        active: true,
        features: ["Format", "Tree view", "Copy"],
        settings: {
            theme: "light",
            editor: { indent: 4, wrap: false }
        },
        notes: null
    }, null, 4));
    update();
};

input.addEventListener("input", update);
input.addEventListener("compositionend", update);
for (const pane of [input, output]) {
    pane.addEventListener("scroll", () => {
        if (lastTop.get(pane) === pane.scrollTop) return;
        if (pane === input) syncLines();
        syncScroll(pane);
    });
}

document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "a" &&
        document.activeElement !== input && output.firstElementChild) {
        event.preventDefault();
        window.getSelection().selectAllChildren(output.firstElementChild);
    }
});

function loadFromHash() {
    const json = new URLSearchParams(location.hash.slice(1)).get("json");
    if (json === null) return update();
    input.value = json;
    update(null, true);
    input.setSelectionRange(0, 0);
    input.scrollTo(0, 0);
    output.scrollTo(0, 0);
}

if (location.protocol === "https:" || location.protocol === "http:") {
    window.addEventListener("hashchange", loadFromHash);
    loadFromHash();
} else {
    update();
}
