initTheme();

const example = document.getElementById('example');
for (const preview of document.querySelectorAll('.preview')) {
    preview.setAttribute('aria-hidden', 'true');
    preview.appendChild(example.content.cloneNode(true));
}

const statusMessage = document.getElementById('status');
let timer;
document.querySelector('fieldset').onchange = async event => {
    clearTimeout(timer);
    try {
        await saveTheme(event.target.value);
        statusMessage.textContent = window.chrome?.storage ? 'Theme saved.' : 'Preview only.';
        timer = setTimeout(() => statusMessage.textContent = '', 1500);
    } catch {
        applyTheme(document.body.classList.contains('theme-dark') ? 'dark' : 'light');
        statusMessage.textContent = 'Could not save the theme.';
    }
};
