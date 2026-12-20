// Keep special-purpose addresses local, including mapped and transition addresses.
// https://www.iana.org/assignments/iana-ipv4-special-registry/
// https://www.iana.org/assignments/iana-ipv6-special-registry/
function ipv4Type(ip) {
    const [a, b, c] = ip.split('.').map(Number);
    if (ip === '0.0.0.0') return 'Unspecified';
    if (ip === '255.255.255.255') return 'Broadcast';
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Private';
    if (a === 127) return 'Loopback';
    if (a === 169 && b === 254) return 'Link-local';
    if (a === 100 && b >= 64 && b <= 127) return 'Shared (CGNAT)';
    if (a >= 224 && a < 240) return 'Multicast';
    if (a === 0 || a >= 240) return 'Reserved';
    if (a === 198 && (b === 18 || b === 19)) return 'Benchmarking';
    const prefix = [a, b, c].join('.');
    if (['192.0.2', '198.51.100', '203.0.113'].includes(prefix)) return 'Documentation';
    if (['192.0.0', '192.31.196', '192.52.193', '192.88.99', '192.175.48'].includes(prefix)) return 'Special purpose';
    return 'Public';
}

function ipv6Type(ip, groups) {
    if (ip === '::') return 'Unspecified';
    if (ip === '::1') return 'Loopback';
    if (groups.slice(0, 5).every(n => n === 0) && groups[5] === 0xffff) return 'IPv4-mapped';
    const [a, b, c] = groups;
    if ((a & 0xfe00) === 0xfc00) return 'Unique local';
    if ((a & 0xffc0) === 0xfe80) return 'Link-local';
    if ((a & 0xff00) === 0xff00) return 'Multicast';
    if ((a === 0x2001 && b === 0xdb8) || (a === 0x3fff && b < 0x1000)) return 'Documentation';
    if ((a & 0xe000) !== 0x2000 || (a === 0x2001 && b < 0x200) || a === 0x2002 ||
        (a === 0x2620 && b === 0x4f && c === 0x8000)) return 'Special purpose';
    return 'Public';
}

function describeIp(value) {
    if (typeof value !== 'string' || value.length > 45) return;
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) {
        if (value.split('.').some(part => Number(part) > 255 || String(Number(part)) !== part)) return;
        return { ip: value, version: 'IPv4', type: ipv4Type(value) };
    }
    if (!value.includes(':') || !/^[\da-f:.]+$/i.test(value)) return;
    try {
        // The browser validates IPv6 and normalizes compressed forms without making a request.
        const ip = new URL('http://[' + value + ']/').hostname.slice(1, -1);
        const [head, tail] = ip.split('::');
        const groups = head ? head.split(':') : [];
        const end = tail ? tail.split(':') : [];
        while (groups.length + end.length < 8) groups.push('0');
        groups.push(...end);
        const expanded = groups.map(part => part.padStart(4, '0')).join(':');
        return { ip, version: 'IPv6', type: ipv6Type(ip, groups.map(part => parseInt(part, 16))), expanded };
    } catch { return; }
}

const ipCache = new Map();
async function lookupIp(ip) {
    if (describeIp(ip)?.type !== 'Public') return;
    if (ipCache.has(ip)) return ipCache.get(ip);
    const response = await fetch('https://json.001024.com/ipquery?ip=' + ip, {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) return;
    const data = await response.json();
    if (data.ip !== ip) return;
    if (ipCache.size >= 128) ipCache.delete(ipCache.keys().next().value);
    ipCache.set(ip, data);
    return data;
}
