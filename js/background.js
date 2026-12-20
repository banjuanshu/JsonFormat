importScripts('ip.js');

// Content scripts cannot rely on the response site's cross-origin policy.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== 'ip-details') return;
    lookupIp(message.ip).then(data => reply(data ?? null), () => reply(null));
    return true;
});

chrome.action.onClicked.addListener((tab) => {
    chrome.tabs.create({ url: 'editor.html' });
});

chrome.commands.onCommand.addListener((command) => {
    if (command === "open-editor") {
        chrome.tabs.create({ url: 'editor.html' });
    }
});
