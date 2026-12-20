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
const renderTree = initTree(output);
const copy = initCopy(() => prettyJson(input.value).text);
initTheme();

// Re-space validated tokens so large integers, escapes and key order stay intact.
function prettyJson(raw, caret = 0) {
    let text = "", previous = "", depth = 0, position = 0;
    for (const match of raw.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)) {
        const token = match[0];
        const opened = previous === "{" || previous === "[";
        const closing = token === "}" || token === "]";
        if (closing) depth--;
        if (previous === ":") text += " ";
        if (previous === "," || opened !== closing) text += "\n" + "    ".repeat(depth);
        if (match.index < caret) position = text.length + Math.min(caret - match.index, token.length);
        text += token;
        if (token === "{" || token === "[") depth++;
        previous = token;
    }
    return { text, position };
}

function syncLines() {
    lines.scrollTop = input.scrollTop;
}

function updateLines() {
    const lineCount = input.value.split("\n").length;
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
            currentJson = JSON.parse(raw);
        } catch (error) {
            errorMsg.textContent = error.message;
        }
    }

    const valid = currentJson !== undefined;
    try {
        renderTree(currentJson, blank || fromLink);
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
    copy.disabled = format.disabled = !valid;
    copy.removeAttribute("data-result");
    copy.querySelector("span").textContent = "Copy JSON";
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
input.addEventListener("scroll", syncLines);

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
