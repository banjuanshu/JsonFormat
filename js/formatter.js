// Re-space validated tokens so large integers, escapes and key order stay intact.
function prettyJson(raw, caret = 0, keepEscapes = true) {
    let text = "", previous = "", depth = 0, position = 0;
    for (const match of raw.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)) {
        let token = match[0];
        if (!keepEscapes && token.includes("\\")) token = JSON.stringify(JSON.parse(token));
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

function htmlEncode(t) {
    return t != null ? t.toString().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;") : '';
}

function decorateWithSpan(value, className) {
    return '<span class="' + className + '">' + htmlEncode(value) + '</span>';
}

function colorSwatch(value) {
    const color = value.trim();
    // Only preview complete, standalone colors, never CSS variables or inherited values.
    if (!/^(?:#[\da-f]{3,8}|[a-z]{3,20}|(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color)\([^()]+\))$/i.test(color) ||
        /^(?:currentcolor|inherit|initial|revert|unset)$/i.test(color) || !CSS.supports("color", color)) return "";
    return '<svg class="color-swatch" aria-hidden="true"><rect width="100%" height="100%" fill="' +
        htmlEncode(color) + '"/></svg>';
}

function valueToHTML(value, literal) {
    var valueType = typeof value, output = "";
    if (value == null)
        output += decorateWithSpan("null", "type-null");
    else if (valueType == "number")
        output += decorateWithSpan(value, "type-number");
    else if (valueType == "string")
        if (/^https?:\/\/[^\s]+$/i.test(value))
            output += decorateWithSpan('"', "type-string") + '<a href="' + htmlEncode(value) + '" target="_blank" rel="noopener noreferrer">' + htmlEncode((literal ?? JSON.stringify(value)).slice(1, -1)) + '</a>' + decorateWithSpan('"', "type-string");
        else if (describeIp(value))
            output += '<span class="type-string" data-ip="' + htmlEncode(value) + '">' + htmlEncode(literal ?? JSON.stringify(value)) + '</span>';
        else
            output += colorSwatch(value) + decorateWithSpan(literal ?? JSON.stringify(value), "type-string");
    else if (valueType == "boolean")
        output += decorateWithSpan(value, "type-boolean");
    else if (typeof value === 'object') {
        if (Array.isArray(value)) return value.length ? '[...]' : '[]';
        return Object.keys(value).length ? '{...}' : '{}';
    }
    return output;
}

function leafToHTML(value, keepEscapes) {
    if (JSON.isRawJSON?.(value)) return decorateWithSpan(value.rawJSON, "type-number");
    if (keepEscapes && typeof value === "string") return valueToHTML(JSON.parse(value), value);
    if (isCollection(value)) return Array.isArray(value) ? "[ ]" : "{ }";
    return valueToHTML(value);
}

function jsonToHTML(json, keepEscapes) {
    function render(value) {
        if (!isCollection(value)) return leafToHTML(value, keepEscapes);
        const array = Array.isArray(value);
        const keys = Object.keys(value);
        if (!keys.length) return array ? "[ ]" : "{ }";
        let html = '<div class="collapser"></div>' + (array ? "[" : "{") +
            '<span class="ellipsis"></span><ul class="' + (array ? "array" : "obj") + ' collapsible">';
        keys.forEach((key, i) => {
            html += '<li><div class="hoverable">';
            if (!array) html += decorateWithSpan(keepEscapes ? key : JSON.stringify(key), "property") + ": ";
            html += render(value[key]) + (i < keys.length - 1 ? "," : "") + "</div></li>";
        });
        return html + "</ul>" + (array ? "]" : "}");
    }
    return '<div id="json">' + render(json) + "</div>";
}
