// Keep numeric tokens intact, including IDs outside JavaScript's safe integer range.
function parseForOutput(raw, keepEscapes = false) {
    // Quote each string token (including keys) once more so JSON.parse retains its spelling.
    if (keepEscapes) raw = raw.replace(/"(?:\\.|[^"\\])*"/g, token => JSON.stringify(token));
    return JSON.parse(raw, (_, value, context) =>
        typeof value === "number" && context?.source && JSON.rawJSON ? JSON.rawJSON(context.source) : value);
}

function isCollection(value) {
    return value !== null && typeof value === "object" && !JSON.isRawJSON?.(value);
}

function xmlText(value) {
    if (/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
        throw new Error("XML 1.0 cannot represent one of the characters in this JSON.");
    }
    return htmlEncode(value).replace(/\r/g, "&#13;");
}

function toXml(value, name = "root", indent = "") {
    const valid = /^[\p{L}_][\p{L}\p{N}_.-]*$/u.test(name) && !/^xml/i.test(name);
    const tag = valid ? name : "field";
    const attr = valid ? "" : ' name="' + xmlText(name).replace(/\n/g, "&#10;").replace(/\t/g, "&#9;") + '"';
    const open = indent + "<" + tag + attr;
    if (value === null) return open + ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:nil="true"/>';
    if (!isCollection(value)) {
        const text = typeof value === "string" ? value : JSON.stringify(value);
        return open + ">" + xmlText(text) + "</" + tag + ">";
    }
    const items = Object.entries(value);
    if (!items.length) return open + "/>";
    const children = items.map(([key, child]) => toXml(child, Array.isArray(value) ? "item" : key, indent + "    "));
    return open + ">\n" + children.join("\n") + "\n" + indent + "</" + tag + ">";
}

function quotedText(value) {
    if (/[\uD800-\uDFFF]/u.test(value)) throw new Error("Unpaired Unicode surrogate in string.");
    return JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029]/g,
        ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
}

function toYaml(value, indent = "") {
    if (typeof value === "string") return quotedText(value);
    // YAML 1.1 readers need a decimal point and an explicit exponent sign.
    if (!isCollection(value)) return JSON.stringify(value)
        .replace(/^(-?\d+)[eE]/, "$1.0e").replace(/[eE](?=\d)/, "e+");
    const items = Object.entries(value);
    if (!items.length) return Array.isArray(value) ? "[]" : "{}";
    return items.map(([key, child]) => {
        const plain = /^[a-zA-Z_][\w-]*$/.test(key) && !/^(null|yes|no|on|off|true|false|y|n)$/i.test(key);
        const prefix = Array.isArray(value) ? "-" : (plain ? key : quotedText(key)) + ":";
        const nested = isCollection(child) && Object.keys(child).length;
        return indent + prefix + (nested ? "\n" : " ") + toYaml(child, indent + "  ");
    }).join("\n");
}

function toToml(value) {
    const lines = [];
    const key = name => /^[\w-]+$/.test(name) ? name : quotedText(name);
    const table = v => isCollection(v) && !Array.isArray(v);
    let nulls = 0;
    function inline(v) {
        if (v === null) {
            nulls++;
            return '"null"';
        }
        if (typeof v === "string") return quotedText(v);
        if (Array.isArray(v)) return "[" + v.map(inline).join(", ") + "]";
        if (table(v)) return "{ " + Object.entries(v).map(([k, item]) => key(k) + " = " + inline(item)).join(", ") + " }";
        const text = JSON.stringify(v);
        if (/^-?\d{19,}$/.test(text) && (BigInt(text) < -(2n ** 63n) || BigInt(text) >= 2n ** 63n)) {
            throw new Error("TOML integer outside the signed 64-bit range: " + text);
        }
        return text;
    }
    function section(obj, path) {
        if (path) lines.push("[" + path + "]");
        const entries = Object.entries(obj);
        for (const [name, child] of entries) {
            if (!table(child)) lines.push(key(name) + " = " + inline(child));
        }
        for (const [name, child] of entries) {
            if (!table(child)) continue;
            if (lines.length) lines.push("");
            section(child, path ? path + "." + key(name) : key(name));
        }
    }
    section(table(value) ? value : { root: value }, "");
    const notice = nulls ? 'TOML has no null type. Converted ' + nulls + ' null value' + (nulls === 1 ? '' : 's') + ' to the string "null".' : "";
    return { text: lines.join("\n"), notice };
}

function convertJson(value, format) {
    if (format === "TOML") return toToml(value);
    if (format === "YAML") return { text: toYaml(value) };
    return { text: '<?xml version="1.0" encoding="UTF-8"?>\n' + toXml(value) };
}
