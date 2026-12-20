"use strict";
async function preview() {
    function element(selector, root = document) {
        const found = root.querySelector(selector);
        if (!found)
            throw new Error(`Missing preview element: ${selector}`);
        return found;
    }
    function setupBehaviorDemo() {
        // This simulation only edits textarea text in memory. It never reads or writes AGENTS.md.
        const editor = element('#agents-demo');
        const status = element('#behavior-status');
        const reload = element('#behavior-reload');
        const cancel = element('#behavior-cancel');
        const dirtyDot = element('#behavior-dirty');
        const infoButton = element('#behavior-info-button');
        const info = element('#behavior-info');
        const saveDelay = 750;
        const saveTime = 420;
        let baseline = editor.defaultValue.replace(/\r\n/g, '\n');
        let saveTimer;
        let saving = false;
        let confirming = false;
        let reloaded = false;
        const dirty = () => editor.value.replace(/\r\n/g, '\n') !== baseline;
        function update() {
            const modified = dirty();
            dirtyDot.hidden = !modified;
            if (confirming) {
                status.textContent = 'Discard your changes and reload the file?';
                status.dataset.state = 'confirm';
            }
            else if (saving) {
                status.textContent = 'Saving…';
                status.dataset.state = 'saving';
            }
            else if (modified) {
                status.textContent = 'Changes waiting to save…';
                status.dataset.state = 'pending';
            }
            else if (reloaded) {
                status.textContent = 'Sample reloaded';
                status.dataset.state = 'saved';
            }
            else {
                status.textContent = 'Saved';
                status.dataset.state = 'saved';
            }
            cancel.hidden = !confirming;
            reload.disabled = saving;
            reload.textContent = modified || confirming ? 'Discard' : 'Reload';
        }
        function cancelPendingSave() {
            if (saveTimer === undefined)
                return;
            window.clearTimeout(saveTimer);
            saveTimer = undefined;
        }
        function scheduleSave() {
            cancelPendingSave();
            saveTimer = window.setTimeout(() => {
                saveTimer = undefined;
                beginSave();
            }, saveDelay);
        }
        function beginSave() {
            if (saving || confirming || !dirty())
                return;
            const draft = editor.value.replace(/\r\n/g, '\n');
            saving = true;
            reloaded = false;
            update();
            window.setTimeout(() => {
                baseline = draft;
                saving = false;
                if (!confirming && dirty())
                    scheduleSave();
                update();
            }, saveTime);
        }
        editor.addEventListener('input', () => {
            confirming = false;
            reloaded = false;
            if (!saving)
                scheduleSave();
            update();
        });
        reload.addEventListener('click', () => {
            if (saving)
                return;
            if (confirming) {
                confirming = false;
                cancelPendingSave();
                editor.value = baseline;
                reloaded = true;
                update();
                return;
            }
            if (dirty()) {
                confirming = true;
                cancelPendingSave();
                update();
                cancel.focus();
                return;
            }
            cancelPendingSave();
            editor.value = baseline;
            reloaded = true;
            update();
        });
        cancel.addEventListener('click', () => {
            confirming = false;
            if (dirty())
                scheduleSave();
            update();
            reload.focus();
        });
        infoButton.addEventListener('click', () => {
            const expanded = infoButton.getAttribute('aria-expanded') === 'true';
            infoButton.setAttribute('aria-expanded', String(!expanded));
            info.hidden = expanded;
        });
        update();
    }
    function setupThemeToggle() {
        const theme = element('#theme');
        const themeLabel = element('#theme-label');
        theme.onclick = () => {
            const light = document.documentElement.classList.toggle('light');
            themeLabel.textContent = light ? 'Dark theme' : 'Light theme';
            for (const img of document.images)
                img.src = img.src.replace(/-(light|dark)\.svg$/, light ? '-light.svg' : '-dark.svg');
        };
    }
    async function loadPopoverPolyfills() {
        // Feature-detect and load only what this browser actually needs, before initializing popovers.
        if (!('commandForElement' in HTMLButtonElement.prototype)) {
            const polyfill = 'https://esm.run/invokers-polyfill';
            await import(polyfill);
        }
        if (!('popover' in HTMLElement.prototype)) {
            const polyfill = 'https://esm.run/@oddbird/popover-polyfill';
            await import(polyfill);
        }
    }
    function showBottomBarUnavailable() {
        const notice = document.querySelector('#quota-demo-notice');
        if (notice)
            notice.hidden = false;
        for (const button of document.querySelectorAll('#bottom-bar-demo button')) {
            button.disabled = true;
        }
    }
    async function setupBottomBarDemo() {
        const bar = (n) => `<i class="quota-track" aria-hidden="true" style="--v:${n}%;--ink:var(--${n >= 80 ? 'high' : n >= 60 ? 'warn' : 'good'});background:linear-gradient(to right,var(--ink) var(--v),var(--track) var(--v))"></i>`;
        const nativePopover = 'popover' in HTMLElement.prototype;
        const languageControls = element('#quota-language-controls');
        const select = element('#quota-language');
        const tag = (id) => id === 'br' ? 'pt-BR' : id === 'zht' ? 'zh-Hant' : id;
        for (const id of 'es en am ar az bg bn br bs ca cs da de dv dz el et fa fi fo fr he hi hr hu hy id is it ja ka km ko lo lt lv mk mn ms my ne nl no pa pl ro ru si sk sl sq sr sv tg th tk tr uk ur uz vi zh zht'.split(' ')) {
            const lang = tag(id);
            const name = new Intl.DisplayNames([lang], { type: 'language' }).of(lang) ?? lang;
            select.add(new Option(name, id));
        }
        select.value = 'en';
        const renderers = [];
        function anchor(button, panel) {
            button.setAttribute('aria-haspopup', 'dialog');
            button.setAttribute('aria-controls', panel.id);
            button.setAttribute('aria-expanded', 'false');
            const isOpen = () => panel.classList.contains(':popover-open') || (nativePopover && panel.matches(':popover-open'));
            function place() {
                const rect = button.getBoundingClientRect();
                const gap = 6;
                const edge = 6;
                const width = Math.min(280, innerWidth * 0.94);
                const left = Math.max(edge, Math.min(innerWidth - width - edge, rect.left + rect.width / 2 - width / 2));
                const spaceAbove = rect.top - gap - edge;
                const spaceBelow = innerHeight - rect.bottom - gap - edge;
                const below = spaceBelow > spaceAbove;
                panel.style.left = `${left}px`;
                panel.style.right = 'auto';
                if (below) {
                    panel.style.top = `${rect.bottom + gap}px`;
                    panel.style.bottom = 'auto';
                    panel.style.maxHeight = `${Math.max(0, spaceBelow)}px`;
                }
                else {
                    panel.style.top = 'auto';
                    panel.style.bottom = `${innerHeight - rect.top + gap}px`;
                    panel.style.maxHeight = `${Math.max(0, spaceAbove)}px`;
                }
            }
            function reposition() {
                if (!isOpen())
                    return;
                const rect = button.getBoundingClientRect();
                if (rect.bottom <= 0 || rect.top >= innerHeight) {
                    const hide = panel.hidePopover;
                    if (typeof hide === 'function')
                        hide.call(panel);
                    else if (nativePopover)
                        button.click();
                    return;
                }
                place();
            }
            panel.addEventListener('beforetoggle', place);
            panel.addEventListener('toggle', event => {
                const state = event.newState;
                const open = state !== undefined ? state === 'open' : isOpen();
                button.setAttribute('aria-expanded', String(open));
                if (open)
                    place();
            });
            window.addEventListener('resize', reposition);
            window.addEventListener('scroll', reposition, { passive: true });
        }
        const settingsButton = element('#preferences-button');
        const settingsPanel = element('#preferences');
        anchor(settingsButton, settingsPanel);
        anchor(element('#branch-button'), element('#git'));
        const intervals = element('.intervals', settingsPanel);
        const options = [1, 5, 10, 15].map(value => {
            const option = document.createElement('label');
            option.innerHTML = `<input type="radio" name="interval" value="${value}" ${value === 5 ? 'checked' : ''}><span></span>`;
            intervals.append(option);
            return { value, label: element('span', option) };
        });
        renderers.push((t, lang) => {
            const rtl = /^(ar|dv|fa|he|ur)$/.test(lang);
            settingsButton.setAttribute('aria-label', t.preferences);
            settingsPanel.setAttribute('aria-label', t.preferences);
            settingsPanel.lang = settingsButton.lang = lang;
            settingsPanel.dir = settingsButton.dir = rtl ? 'rtl' : 'ltr';
            element('legend', settingsPanel).textContent = t.refreshEvery;
            element('.check-label', settingsPanel).textContent = t.afterReply;
            element('.git-state').textContent = t.gitDirty;
            for (const { value, label } of options) {
                label.textContent = t.minutes.replace('{{minutes}}', new Intl.NumberFormat(lang).format(value));
            }
        });
        const providers = [['Codex', 'openai', [48, 72]], ['Claude', 'anthropic', [32, 54]], ['Go', 'opencode-go', [15, 39, 81]]];
        for (const [name, icon, values] of providers) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'quota-button';
            const panel = document.createElement('section');
            panel.className = 'bar-popover quota-panel';
            panel.id = icon;
            panel.setAttribute('popover', 'auto');
            panel.setAttribute('role', 'dialog');
            button.setAttribute('commandfor', icon);
            button.setAttribute('command', 'toggle-popover');
            let lastUpdated = new Date(2026, 0, 1, 16, 20);
            renderers.push((t, lang) => {
                const displayName = name === 'Go' ? 'OpenCode Go' : name;
                const pct = (n) => new Intl.NumberFormat(lang, { style: 'percent' }).format(n / 100);
                const mode = document.documentElement.classList.contains('light') ? 'light' : 'dark';
                const times = [t.hours.replace('{{hours}}', '2').replace('{{minutes}}', '34'), ...[3, 13].map(d => t.days.replace('{{days}}', String(d)).replace('{{hours}}', '12'))];
                const windows = [name === 'Go' ? t.rolling : t.five, t.weekly, t.monthly];
                const rtl = /^(ar|dv|fa|he|ur)$/.test(lang);
                panel.lang = button.lang = lang;
                panel.dir = button.dir = rtl ? 'rtl' : 'ltr';
                panel.setAttribute('aria-label', displayName);
                button.setAttribute('aria-label', `${name} · ${t.used}: ${pct(values[0])}`);
                button.innerHTML = `<img class="provider-icon" alt="" src="gui/icons/${icon}-${mode}.svg"><span class="status-label">${name}</span>${bar(values[0])}<span class="quota-value">${pct(values[0])}</span>`;
                const formatStamp = () => new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: 'numeric' }).format(lastUpdated);
                panel.innerHTML = `<strong class="panel-title">${displayName} · ${t.used}</strong>` + values.map((n, j) => `<div class="quota-window"><div class="quota-head"><span>${windows[j]}</span><b>${pct(n)}</b></div>${bar(n)}<small>${t.countdown.replace('{{duration}}', times[j])}</small></div>`).join('') + `<div class="panel-footer"><small class="stamp"></small><button class="icon-button refresh-button" type="button"><span class="icon icon-refresh" aria-hidden="true"></span></button></div>`;
                const refresh = element('.refresh-button', panel);
                const stamp = element('.stamp', panel);
                const showStamp = () => { stamp.textContent = `${t.lastUpdated}: ${formatStamp()}`; };
                refresh.title = t.update ?? 'Refresh';
                refresh.setAttribute('aria-label', refresh.title);
                refresh.onclick = () => { lastUpdated = new Date(); showStamp(); };
                showStamp();
            });
            anchor(button, panel);
            settingsButton.before(button);
            document.body.append(panel);
        }
        async function readCatalog(id) {
            const data = await (await fetch(`gui/locales/${id}.json`)).json();
            if (!data || typeof data !== 'object' || Array.isArray(data))
                throw new Error('Invalid preview catalog');
            const messages = {};
            for (const [key, value] of Object.entries(data)) {
                if (typeof value === 'string')
                    messages[key] = value;
            }
            return messages;
        }
        const fallback = {
            countdown: 'Resets in {{duration}}',
            days: '{{days}}d {{hours}}h',
            five: '5-hour',
            hours: '{{hours}}h {{minutes}}m',
            minutes: '{{minutes}}m',
            monthly: 'Monthly',
            rolling: 'Rolling',
            update: 'Refresh',
            used: 'Usage',
            weekly: 'Weekly',
            preferences: 'Usage Tools settings',
            refreshEvery: 'Refresh quotas every',
            afterReply: 'Refresh after a response',
            gitDirty: 'Uncommitted changes',
            lastUpdated: 'Last updated'
        };
        const english = readCatalog('en');
        let catalogsLoaded = false;
        async function translate() {
            const id = select.value;
            try {
                const base = await english;
                const catalog = id === 'en' ? base : { ...base, ...await readCatalog(id) };
                if (id !== select.value)
                    return;
                renderers.forEach(render => render(catalog, tag(id)));
                if (!catalogsLoaded) {
                    catalogsLoaded = true;
                    languageControls.hidden = false;
                }
            }
            catch {
                languageControls.hidden = true;
                renderers.forEach(render => render(fallback, 'en'));
            }
        }
        select.onchange = () => { void translate(); };
        await translate();
    }
    // Behavior and the theme toggle do not depend on polyfills, so start them first.
    setupBehaviorDemo();
    setupThemeToggle();
    try {
        await loadPopoverPolyfills();
    }
    catch {
        showBottomBarUnavailable();
        return;
    }
    try {
        await setupBottomBarDemo();
    }
    catch (error) {
        console.error(error);
        showBottomBarUnavailable();
    }
}
void preview();
