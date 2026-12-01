(() => {
    const EXT_ID = 'st_after_hours';
    const PROMPT_KEY = 'after_hours_core_v4';
    const PROMPT_VERSION = 3;

    const DEFAULT_PROMPT = `[AFTER HOURS — СПЕЦИФИКАЦИЯ МОДУЛЯ]
Ты — AFTER HOURS, компактный универсальный трекер состояния ролевой игры.

КРИТИЧЕСКИЙ ПОРЯДОК ВЫПОЛНЕНИЯ:
1. Если активен блок размышлений / Chain-of-Thought (например, <think>...</think> или нумерованные шаги анализа), ты ОБЯЗАН полностью завершить все размышления и закрыть тег </think> ПЕРВЫМ ДЕЛОМ.
2. НИКОГДА не выводи <AFTERHOURS> до или внутри блока размышлений <think>.
3. Сразу ПОСЛЕ закрытия </think>, в самом начале видимого ролевого ответа, выведи ровно один блок <AFTERHOURS>, а затем продолжай обычный текст ролевого поста.

<AFTERHOURS>
<div class="ah-section"><div class="ah-heading">📍 СЦЕНА</div><div class="ah-body">Локация: ...<br>Время: ...</div></div>
<div class="ah-section"><div class="ah-heading">👤 ПЕРСОНАЖИ</div><div class="ah-body">Имя: ... | Действие: ... | Эмоция: ... | Состояние: ...</div></div>
<div class="ah-section"><div class="ah-heading">♡ СВЯЗЬ</div><div class="ah-body">Пара: ... ↔ ... | Динамика: ...</div></div>
<div class="ah-section"><div class="ah-heading">⌛ ТАЙМЛАЙН</div><div class="ah-body">Недавние значимые события</div></div>
<div class="ah-section"><div class="ah-heading">♫ АТМОСФЕРА</div><div class="ah-body">Настроение: ... | Звуки: ...</div></div>
<details class="ah-private"><summary>🔒 ЛИЧНЫЙ ДОСТУП</summary><div class="ah-body">Персонаж: ... | Мысли: ... | Желания: ...</div></details>
</AFTERHOURS>

ПРАВИЛА:
- ЯЗЫК: Всегда пиши ВСЕ значения полей, описания, действия, эмоции, события, мысли, желания и сам ролевой пост строго на РУССКОМ языке (или на языке текущего диалога с пользователем, если ролевая явно ведётся на другом языке). Никогда самопроизвольно не переходи на английский.
- Адаптируйся к любому сеттингу, жанру и персонажам.
- Включай только важных присутствующих персонажей и актуальную информацию текущей сцены.
- Никогда не придумывай действия, внешность, мысли, эмоции, намерения, реплики или физическое состояние персонажа пользователя. Используй только факты, явно установленные пользователем.
- Сохраняй преемственность сцены. Обновляй только то, что изменилось.
- Не выдумывай факты. Опускай неясную или нерелевантную информацию.
- Держи блок компактным — в идеале 150–250 токенов или меньше.
- Таймлайн: максимум 3 значимых недавних события.
- Полностью пропускай пустые секции. Никогда не оставляй заглушки («...», «Н/Д») и не дублируй неизменившуюся воду.
- Секция ЛИЧНЫЙ ДОСТУП содержит актуальные скрытые мысли и желания только персонажей под управлением ИИ. Никогда не пиши туда мысли персонажа пользователя.
- Используй точную HTML-структуру и классы, показанные выше. Все HTML-теги должны быть корректно закрыты.
- Используй <br> для переноса строк внутри секций. Никакого Markdown, звёздочек, обратных кавычек или блоков кода внутри <AFTERHOURS>.
- Не добавляй пояснений или комментариев от лица ИИ внутри блока.
- Выводи блок <AFTERHOURS> строго после завершения всех шагов размышлений, непосредственно перед художественным текстом поста.`;

    // Старые английские промпты (v1 / v2) для безопасной авто-миграции без затирания кастомных промптов пользователя
    const LEGACY_PROMPT_MARKERS = [
        'You are AFTER HOURS, a compact universal roleplay state tracker.'
    ];

    const defaultSettings = {
        enabled: true,
        openLatest: false,
        theme: 'moonlight',
        injectPrompt: false,
        promptPosition: 0, // 0 = IN_PROMPT (System Prompt), 1 = IN_CHAT (на глубине Depth)
        promptDepth: 2,
        promptVersion: PROMPT_VERSION,
        promptText: DEFAULT_PROMPT
    };

    function parseDepth(val, fallback = 2) {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.min(20, Math.floor(n)) : fallback;
    }

    function getSettings() {
        const ctx = SillyTavern.getContext();
        let changed = false;

        if (!ctx.extensionSettings[EXT_ID]) {
            ctx.extensionSettings[EXT_ID] = Object.assign({}, defaultSettings);
            changed = true;
        }

        const s = ctx.extensionSettings[EXT_ID];
        for (const k of Object.keys(defaultSettings)) {
            if (s[k] === undefined) {
                s[k] = defaultSettings[k];
                changed = true;
            }
        }

        s.promptDepth = parseDepth(s.promptDepth, 2);

        // Авто-обновление старого дефолтного английского промпта до v3 (русская версия)
        if ((s.promptVersion || 1) < PROMPT_VERSION) {
            const currentPrompt = String(s.promptText || '').trim();
            const isLegacyDefault = !currentPrompt || LEGACY_PROMPT_MARKERS.some(m => currentPrompt.includes(m));
            if (isLegacyDefault) {
                s.promptText = DEFAULT_PROMPT;
            }
            if (s.promptPosition === undefined) {
                s.promptPosition = 0;
            }
            s.promptVersion = PROMPT_VERSION;
            changed = true;
        }

        if (changed) {
            ctx.saveSettingsDebounced?.();
        }
        return s;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    const KV_LABEL_TRANSLATIONS = {
        'location': 'Локация',
        'place': 'Место',
        'setting': 'Место',
        'time': 'Время',
        'date': 'Дата',
        'weather': 'Погода',
        'mood': 'Настроение',
        'tone': 'Тон',
        'vibe': 'Атмосфера',
        'sound': 'Звуки',
        'sounds': 'Звуки',
        'audio': 'Звуки',
        'scent': 'Запахи',
        'smell': 'Запахи',
        'lighting': 'Свет',
        'light': 'Свет'
    };

    function localizeKvLabel(rawKey) {
        const trimmed = String(rawKey || '').trim();
        const lower = trimmed.toLowerCase();
        return KV_LABEL_TRANSLATIONS[lower] || trimmed;
    }

    function parsePipeFields(line) {
        const parts = line.split('|').map(s => s.trim()).filter(Boolean);
        const fields = {};
        const extras = [];
        for (const part of parts) {
            const idx = part.indexOf(':');
            if (idx !== -1) {
                const key = part.slice(0, idx).trim().toLowerCase();
                const val = part.slice(idx + 1).trim();
                if (key && key.length <= 24) {
                    fields[key] = val;
                } else {
                    extras.push(part);
                }
            } else {
                extras.push(part);
            }
        }
        return { fields, extras };
    }

    function pick(fields, keys) {
        for (const k of keys) {
            if (fields[k]) return fields[k];
        }
        return null;
    }

    function parseAfterHours(rawInner) {
        const cleaned = rawInner
            .replace(/[«»“”„]/g, '"')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/div>\s*<div[^>]*class=["']?ah-body["']?[^>]*>/gi, '\n')
            .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, '\n[PRIVATE]\n')
            .replace(/<details[^>]*class=["']?ah-private["']?[^>]*>/gi, '\n')
            .replace(/<\/?(div|details|span|p)[^>]*>/gi, '\n');

        const lines = cleaned.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const sections = [];
        let current = null;

        const matchers = [
            { type: 'scene', regex: /^(?:📍\s*)?(?:СЦЕНА|SCENE)$/i, title: '📍 СЦЕНА' },
            { type: 'characters', regex: /^(?:👤\s*)?(?:ПЕРСОНАЖИ|CHARACTERS)$/i, title: '👤 ПЕРСОНАЖИ' },
            { type: 'connection', regex: /^(?:[♡❤️💞]\s*)?(?:СВЯЗЬ|СВЯЗИ|CONNECTION|CONNECTIONS)$/i, title: '♡ СВЯЗЬ' },
            { type: 'timeline', regex: /^(?:[⌛⏳]\s*)?(?:ТАЙМЛАЙН|ХРОНИКА|СОБЫТИЯ|TIMELINE)$/i, title: '⌛ ТАЙМЛАЙН' },
            { type: 'atmosphere', regex: /^(?:[♫♪🌌]\s*)?(?:АТМОСФЕРА|ATMOSPHERE)$/i, title: '♫ АТМОСФЕРА' },
            {
                type: 'private',
                regex: /^(?:\[PRIVATE\]|🔒\s*PRIVATE(?:\s*ACCESS)?|🔒?\s*ЛИЧНЫЙ\s*ДОСТУП|🔒\s*ПРИВАТ(?:НО|НЫЙ\s*ДОСТУП)?)$/i,
                title: '🔒 ЛИЧНЫЙ ДОСТУП'
            }
        ];

        for (const line of lines) {
            const m = matchers.find(h => h.regex.test(line));
            if (m) {
                current = { type: m.type, title: m.title, lines: [] };
                sections.push(current);
            } else if (current) {
                current.lines.push(line);
            } else {
                current = { type: 'scene', title: '📍 СЦЕНА', lines: [line] };
                sections.push(current);
            }
        }
        return sections;
    }

    function buildAfterHoursHtml(rawInner, isOpen, isPrivateOpen = false) {
        const settings = getSettings();
        const theme = settings.theme || 'moonlight';
        const sections = parseAfterHours(rawInner);
        const mainSections = sections.filter(s => s.type !== 'private');
        const privateSections = sections.filter(s => s.type === 'private');

        let bodyHtml = '';
        let timePreview = '';

        for (const sec of mainSections) {
            if (!sec.lines.length) continue;

            if (sec.type === 'scene' || sec.type === 'atmosphere') {
                let rowsHtml = '';
                for (const line of sec.lines) {
                    const subParts = line.includes('|') ? line.split('|').map(s => s.trim()).filter(Boolean) : [line];
                    for (const sub of subParts) {
                        const idx = sub.indexOf(':');
                        const rawKey = idx !== -1 ? sub.slice(0, idx).trim() : '';
                        // Защита от двоеточий внутри обычных предложений (ключ должен быть коротким словом/словосочетанием)
                        if (idx !== -1 && rawKey.length > 0 && rawKey.length <= 22 && !/[.!?]/.test(rawKey)) {
                            const k = localizeKvLabel(rawKey);
                            const v = sub.slice(idx + 1).trim();
                            if (sec.type === 'scene' && /^(?:время|time)$/i.test(rawKey) && v) {
                                const clockMatch = v.match(/\b\d{1,2}:\d{2}\b/);
                                timePreview = clockMatch ? clockMatch[0] : (v.length <= 18 ? v : v.slice(0, 16) + '…');
                            }
                            rowsHtml += `<div class="ah-kv-row"><span class="ah-kv-label">${escapeHtml(k)}</span><span class="ah-kv-val">${escapeHtml(v)}</span></div>`;
                        } else {
                            rowsHtml += `<div class="ah-kv-row"><span class="ah-kv-val">${escapeHtml(sub)}</span></div>`;
                        }
                    }
                }
                bodyHtml += `<div class="ah-section"><div class="ah-section-title">${sec.title}</div><div class="ah-card">${rowsHtml}</div></div>`;
            } else if (sec.type === 'characters') {
                let cardsHtml = '';
                for (const line of sec.lines) {
                    const { fields, extras } = parsePipeFields(line);
                    const name = pick(fields, ['имя', 'name', 'персонаж', 'character']) || extras[0] || 'Персонаж';
                    const action = pick(fields, ['действие', 'action', 'действия', 'занятие']);
                    const emotion = pick(fields, ['эмоция', 'эмоции', 'emotion', 'emotions', 'настроение']);
                    const state = pick(fields, ['состояние', 'state', 'status', 'вид', 'статус']);

                    let pillsHtml = '';
                    if (emotion) pillsHtml += `<span class="ah-pill ah-pill-emotion">✦ ${escapeHtml(emotion)}</span>`;
                    if (state) pillsHtml += `<span class="ah-pill ah-pill-state">● ${escapeHtml(state)}</span>`;

                    cardsHtml += `<div class="ah-card">
                        <div class="ah-char-header"><span class="ah-char-name">${escapeHtml(name)}</span></div>
                        ${pillsHtml ? `<div class="ah-pills">${pillsHtml}</div>` : ''}
                        ${action ? `<div class="ah-char-action">${escapeHtml(action)}</div>` : ''}
                    </div>`;
                }
                bodyHtml += `<div class="ah-section"><div class="ah-section-title">${sec.title}</div>${cardsHtml}</div>`;
            } else if (sec.type === 'connection') {
                let connHtml = '';
                for (const line of sec.lines) {
                    const { fields, extras } = parsePipeFields(line);
                    const pair = pick(fields, ['пара', 'pair', 'связь', 'персонажи']);
                    const dyn = pick(fields, ['динамика', 'dynamic', 'статус', 'отношения']) || extras.join(' ');
                    connHtml += `<div class="ah-card">
                        ${pair ? `<div class="ah-pair-badge">${escapeHtml(pair)}</div>` : ''}
                        ${dyn ? `<div class="ah-conn-dynamic">${escapeHtml(dyn)}</div>` : `<div class="ah-conn-dynamic">${escapeHtml(line)}</div>`}
                    </div>`;
                }
                bodyHtml += `<div class="ah-section"><div class="ah-section-title">${sec.title}</div>${connHtml}</div>`;
            } else if (sec.type === 'timeline') {
                const items = sec.lines
                    .map(l => l.replace(/^[•\-–*]\s*/, ''))
                    .map(l => `<div class="ah-timeline-item">${escapeHtml(l)}</div>`)
                    .join('');
                bodyHtml += `<div class="ah-section"><div class="ah-section-title">${sec.title}</div><div class="ah-card"><div class="ah-timeline-list">${items}</div></div></div>`;
            }
        }

        for (const priv of privateSections) {
            if (!priv.lines.length) continue;
            let privCards = '';
            for (const line of priv.lines) {
                const { fields } = parsePipeFields(line);
                const name = pick(fields, ['персонаж', 'character', 'имя', 'name']);
                const thoughts = pick(fields, ['мысли', 'thoughts', 'думает']);
                const desires = pick(fields, ['желания', 'desires', 'желание', 'цель', 'хочет', 'мотив']);

                if (name || thoughts || desires) {
                    privCards += `<div class="ah-card">
                        ${name ? `<div class="ah-char-name">${escapeHtml(name)}</div>` : ''}
                        ${thoughts ? `<div class="ah-secret-row"><span class="ah-secret-tag">💭 Мысли:</span>${escapeHtml(thoughts)}</div>` : ''}
                        ${desires ? `<div class="ah-secret-row"><span class="ah-secret-tag">💕 Желания:</span>${escapeHtml(desires)}</div>` : ''}
                    </div>`;
                } else {
                    privCards += `<div class="ah-card"><div class="ah-secret-row">${escapeHtml(line)}</div></div>`;
                }
            }

            bodyHtml += `<details class="ah-private"${isPrivateOpen ? ' open' : ''}>
                <summary class="ah-private-summary">
                    <span><span class="ah-lock-closed">🔒</span><span class="ah-lock-open">🔓</span> ЛИЧНЫЙ ДОСТУП</span>
                    <span class="ah-chevron">⌄</span>
                </summary>
                <div class="ah-private-body">${privCards}</div>
            </details>`;
        }

        return `<details class="ah-root" data-ah-theme="${escapeHtml(theme)}"${isOpen ? ' open' : ''}>
            <summary class="ah-summary">
                <span class="ah-title-left"><span class="ah-moon">☾</span> AFTER HOURS</span>
                <span class="ah-status-right">
                    ${timePreview ? `<span class="ah-time-preview">${escapeHtml(timePreview)}</span>` : ''}
                    <span class="ah-pulse-dot"></span>
                    <span>СТАТУС</span>
                    <span class="ah-chevron">⌄</span>
                </span>
            </summary>
            <div class="ah-divider"></div>
            <div class="ah-content">${bodyHtml}</div>
        </details>`;
    }

    function stripThinkingForExtraction(raw) {
        return String(raw || '')
            // Срезаем всё до последнего закрывающего </think>, чтобы не парсить черновики внутри мыслей
            .replace(/^[\s\S]*<\/(?:think|thinking|thought)>\s*/i, '')
            // Срезаем парные блоки <think>...</think>
            .replace(/<(?:think|thinking|thought)>[\s\S]*?<\/(?:think|thinking|thought)>\s*/gi, '')
            // Срезаем только явные англоязычные CoT-шаги в самом начале сообщения перед <AFTERHOURS>, не трогая обычный текст
            .replace(/^\s*(?:#+\s*)?1\.\s*Input\s*&\s*Anchor[\s\S]*?(?=<AFTERHOURS>)/i, '');
    }

    function stripAfterHoursFromRawMessage(raw) {
        const text = String(raw || '');
        // Не вырезаем <AFTERHOURS> внутри <think>...</think>, удаляем только реальный блок в видимой части ответа
        const thinkCloseRegex = /<\/(?:think|thinking|thought)>/gi;
        let lastThinkEnd = 0;
        let m;
        while ((m = thinkCloseRegex.exec(text)) !== null) {
            lastThinkEnd = m.index + m[0].length;
        }

        const head = text.slice(0, lastThinkEnd);
        let tail = text.slice(lastThinkEnd);

        // Удаляем закрытые блоки <AFTERHOURS>...</AFTERHOURS> и возможный незакрытый хвост при стриминге
        tail = tail
            .replace(/^\s*(?:#+\s*)?1\.\s*Input\s*&\s*Anchor[\s\S]*?(?=<AFTERHOURS>)/i, '')
            .replace(/<AFTERHOURS>[\s\S]*?<\/AFTERHOURS>\s*/gi, '')
            .replace(/<AFTERHOURS>[\s\S]*$/i, '');

        return head + tail;
    }

    function extractRealAfterHours(cleanedText) {
        const allMatches = [...cleanedText.matchAll(/<AFTERHOURS>\s*([\s\S]*?)\s*<\/AFTERHOURS>/gi)];
        if (!allMatches.length) return null;
        const last = allMatches[allMatches.length - 1];
        return last[1].replace(/^[\s\S]*<AFTERHOURS>\s*/i, '');
    }

    function removeRawAfterHoursFromDom(mesEl) {
        // На случай если ST отрендерил сырой <AFTERHOURS> или <div class="ah-section"> напрямую в DOM
        mesEl.querySelectorAll('afterhours').forEach(el => el.remove());
    }

    function processMessage(mesId) {
        const settings = getSettings();
        const ctx = SillyTavern.getContext();
        const id = Number(mesId);
        if (Number.isNaN(id) || !ctx.chat || !ctx.chat[id]) return;

        const msg = ctx.chat[id];
        if (msg.is_user) return;

        const rawMes = String(msg.mes || '');
        const withoutThink = stripThinkingForExtraction(rawMes);
        const ahInner = extractRealAfterHours(withoutThink);
        const hasStreamingOpenTag = ahInner === null && /<AFTERHOURS>/i.test(withoutThink);

        const mesEl = document.querySelector(`.mes[mesid="${id}"] .mes_text`);
        if (!mesEl) return;

        const existingRoot = mesEl.querySelector('.ah-root');
        const wasRootOpen = existingRoot ? existingRoot.hasAttribute('open') : null;
        const wasPrivOpen = existingRoot?.querySelector('.ah-private')?.hasAttribute('open') || false;

        // Если рендер выключен — убираем карточку и оставляем чистый отформатированный пост (с сохранением <think> блока ST)
        if (!settings.enabled) {
            if (existingRoot) {
                existingRoot.remove();
            }
            if ((ahInner !== null || hasStreamingOpenTag) && typeof ctx.messageFormatting === 'function') {
                const cleanRaw = stripAfterHoursFromRawMessage(rawMes);
                mesEl.innerHTML = ctx.messageFormatting(
                    cleanRaw,
                    msg.name,
                    Boolean(msg.is_system),
                    Boolean(msg.is_user),
                    id
                );
            }
            return;
        }

        // Пока идёт стриминг незакрытого <AFTERHOURS>, прячем сырой тег из видимого текста
        if (ahInner === null) {
            if (hasStreamingOpenTag && typeof ctx.messageFormatting === 'function') {
                const cleanRaw = stripAfterHoursFromRawMessage(rawMes);
                mesEl.innerHTML = ctx.messageFormatting(
                    cleanRaw,
                    msg.name,
                    Boolean(msg.is_system),
                    Boolean(msg.is_user),
                    id
                );
            }
            return;
        }

        const isLatest = id === ctx.chat.length - 1;
        const shouldOpenRoot = wasRootOpen !== null ? wasRootOpen : Boolean(settings.openLatest && isLatest);
        const ahHtml = buildAfterHoursHtml(ahInner, shouldOpenRoot, wasPrivOpen);

        if (typeof ctx.messageFormatting === 'function') {
            const cleanRaw = stripAfterHoursFromRawMessage(rawMes);
            const formattedProse = ctx.messageFormatting(
                cleanRaw,
                msg.name,
                Boolean(msg.is_system),
                Boolean(msg.is_user),
                id
            );
            mesEl.innerHTML = ahHtml + formattedProse;
            return;
        }

        removeRawAfterHoursFromDom(mesEl);
        if (existingRoot) {
            existingRoot.outerHTML = ahHtml;
            return;
        }
        const firstDetails = mesEl.querySelector('details');
        if (firstDetails && firstDetails.textContent.includes('AFTER HOURS')) {
            firstDetails.outerHTML = ahHtml;
            return;
        }
        mesEl.insertAdjacentHTML('afterbegin', ahHtml);
    }

    function processAllMessages() {
        document.querySelectorAll('.mes').forEach(el => {
            const id = el.getAttribute('mesid');
            if (id !== null) processMessage(id);
        });
    }

    function syncExtensionPrompt() {
        const ctx = SillyTavern.getContext();
        if (typeof ctx.setExtensionPrompt !== 'function') return;
        const settings = getSettings();
        if (settings.injectPrompt && settings.promptText.trim()) {
            const pos = Number(settings.promptPosition) === 1 ? 1 : 0; // 0 = IN_PROMPT, 1 = IN_CHAT
            const depth = parseDepth(settings.promptDepth, 2);
            // Передаём role = 0 (SYSTEM), чтобы инжект работал предсказуемо в Chat Completion
            ctx.setExtensionPrompt(
                PROMPT_KEY,
                settings.promptText.trim(),
                pos,
                depth,
                false,
                0
            );
        } else {
            ctx.setExtensionPrompt(PROMPT_KEY, '', 0, 0, false, 0);
        }
    }

    function mountSettingsUi() {
        const container = document.getElementById('extensions_settings');
        if (!container || document.getElementById('ah_settings_block')) return;

        const settings = getSettings();
        const ctx = SillyTavern.getContext();

        const html = `
        <div id="ah_settings_block" class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>☾ AFTER HOURS — Core v4</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <label class="checkbox_label" style="margin-top:8px;">
                    <input id="ah_enabled" type="checkbox" ${settings.enabled ? 'checked' : ''}>
                    <span>Включить Liquid Glass рендер</span>
                </label>
                <label class="checkbox_label" style="margin-top:6px;">
                    <input id="ah_open_latest" type="checkbox" ${settings.openLatest ? 'checked' : ''}>
                    <span>Раскрывать блок в последнем сообщении</span>
                </label>
                <div style="margin-top:8px;">
                    <small>Цветовая тема стекла: </small>
                    <select id="ah_theme_select" class="text_pole" style="margin-top:4px;width:100%;">
                        <option value="moonlight" ${(settings.theme || 'moonlight') === 'moonlight' ? 'selected' : ''}>❄️ Moonlight (Лунный лёд)</option>
                        <option value="crimson" ${settings.theme === 'crimson' ? 'selected' : ''}>🍷 Crimson Noir (Тёмный рубин)</option>
                        <option value="violet" ${settings.theme === 'violet' ? 'selected' : ''}>🔮 Violet Afterglow (Ночной аметист)</option>
                        <option value="amber" ${settings.theme === 'amber' ? 'selected' : ''}>🥃 Amber Warmth (Тёплый янтарь)</option>
                        <option value="emerald" ${settings.theme === 'emerald' ? 'selected' : ''}>🌿 Emerald Mist (Изумрудный туман)</option>
                    </select>
                </div>
                <hr>
                <label class="checkbox_label">
                    <input id="ah_inject_prompt" type="checkbox" ${settings.injectPrompt ? 'checked' : ''}>
                    <span>Авто-инжект промпта AFTER HOURS</span>
                </label>
                <div style="margin-top:6px;">
                    <small>Позиция инжекта: </small>
                    <select id="ah_prompt_pos" class="text_pole" style="margin-top:4px;width:100%;">
                        <option value="0" ${Number(settings.promptPosition) === 0 ? 'selected' : ''}>В системном промпте (как тоггл пресета — не ломает думалку)</option>
                        <option value="1" ${Number(settings.promptPosition) === 1 ? 'selected' : ''}>В чате на глубине (In-Chat @ Depth)</option>
                    </select>
                </div>
                <div id="ah_depth_wrap" style="margin-top:6px;display:${Number(settings.promptPosition) === 1 ? 'block' : 'none'};">
                    <small>Глубина (Depth): </small>
                    <input id="ah_prompt_depth" class="text_pole" type="number" min="0" max="20" value="${parseDepth(settings.promptDepth, 2)}" style="width:70px;display:inline-block;">
                </div>
                <textarea id="ah_prompt_text" class="text_pole" rows="6" style="margin-top:8px;width:100%;font-size:12px;">${escapeHtml(settings.promptText)}</textarea>
                <div style="margin-top:6px;display:flex;justify-content:flex-end;">
                    <div id="ah_reset_prompt" class="menu_button" style="width:auto;padding:4px 10px;font-size:11px;cursor:pointer;">Сбросить промпт по умолчанию (RU)</div>
                </div>
            </div>
        </div>`;

        container.insertAdjacentHTML('beforeend', html);

        document.getElementById('ah_enabled')?.addEventListener('change', (e) => {
            settings.enabled = e.target.checked;
            ctx.saveSettingsDebounced?.();
            processAllMessages();
        });
        document.getElementById('ah_open_latest')?.addEventListener('change', (e) => {
            settings.openLatest = e.target.checked;
            ctx.saveSettingsDebounced?.();
            processAllMessages();
        });
        document.getElementById('ah_theme_select')?.addEventListener('change', (e) => {
            settings.theme = e.target.value || 'moonlight';
            ctx.saveSettingsDebounced?.();
            document.querySelectorAll('.ah-root').forEach(el => {
                el.setAttribute('data-ah-theme', settings.theme);
            });
        });
        document.getElementById('ah_inject_prompt')?.addEventListener('change', (e) => {
            settings.injectPrompt = e.target.checked;
            ctx.saveSettingsDebounced?.();
            syncExtensionPrompt();
        });
        document.getElementById('ah_prompt_pos')?.addEventListener('change', (e) => {
            settings.promptPosition = Number(e.target.value) === 1 ? 1 : 0;
            const wrap = document.getElementById('ah_depth_wrap');
            if (wrap) wrap.style.display = settings.promptPosition === 1 ? 'block' : 'none';
            ctx.saveSettingsDebounced?.();
            syncExtensionPrompt();
        });
        document.getElementById('ah_prompt_depth')?.addEventListener('change', (e) => {
            const d = parseDepth(e.target.value, 2);
            e.target.value = String(d);
            settings.promptDepth = d;
            ctx.saveSettingsDebounced?.();
            syncExtensionPrompt();
        });
        document.getElementById('ah_prompt_text')?.addEventListener('input', (e) => {
            settings.promptText = e.target.value;
            ctx.saveSettingsDebounced?.();
            syncExtensionPrompt();
        });
        document.getElementById('ah_reset_prompt')?.addEventListener('click', () => {
            settings.promptText = DEFAULT_PROMPT;
            settings.promptVersion = PROMPT_VERSION;
            const ta = document.getElementById('ah_prompt_text');
            if (ta) ta.value = DEFAULT_PROMPT;
            ctx.saveSettingsDebounced?.();
            syncExtensionPrompt();
        });
    }

    jQuery(() => {
        const ctx = SillyTavern.getContext();
        const { eventSource, event_types } = ctx;

        mountSettingsUi();
        syncExtensionPrompt();
        setTimeout(processAllMessages, 500);

        if (event_types.CHARACTER_MESSAGE_RENDERED) {
            eventSource.on(event_types.CHARACTER_MESSAGE_RENDERED, (id) => processMessage(id));
        }
        if (event_types.USER_MESSAGE_RENDERED) {
            eventSource.on(event_types.USER_MESSAGE_RENDERED, (id) => processMessage(id));
        }
        if (event_types.MESSAGE_UPDATED) {
            eventSource.on(event_types.MESSAGE_UPDATED, (id) => processMessage(id));
        }
        if (event_types.MESSAGE_SWIPED) {
            eventSource.on(event_types.MESSAGE_SWIPED, (id) => processMessage(id));
        }
        if (event_types.CHAT_CHANGED) {
            eventSource.on(event_types.CHAT_CHANGED, () => {
                syncExtensionPrompt();
                setTimeout(processAllMessages, 150);
            });
        }
    });
})();
