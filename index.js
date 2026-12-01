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

    const LEGACY_PROMPT_MARKERS = [
        'You are AFTER HOURS, a compact universal roleplay state tracker.'
    ];

    const defaultSettings = {
        enabled: true,
        openLatest: false,
        showAvatars: true,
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

    function unescapeHtml(str) {
        return String(str || '')
            .replace(/&quot;/gi, '"')
            .replace(/&#39;|&apos;/gi, "'")
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&amp;/gi, '&');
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

    function getInitial(name) {
        const match = String(name || '').trim().match(/[\p{L}\p{N}]/u);
        return match ? match[0].toUpperCase() : '✦';
    }

    function resolveAvatarUrl(charName) {
        if (!charName) return null;
        const norm = String(charName).trim().toLowerCase();
        if (!norm || norm === 'персонаж' || norm === 'character') return null;

        // 1. Поиск по отрендеренным сообщениям чата (поддерживает обычные чаты, группы и персоны юзера)
        const mesNodes = document.querySelectorAll('#chat .mes[ch_name]');
        for (let i = mesNodes.length - 1; i >= 0; i--) {
            const node = mesNodes[i];
            const chName = (node.getAttribute('ch_name') || '').trim().toLowerCase();
            if (!chName) continue;
            if (
                chName === norm ||
                chName.startsWith(norm + ' ') ||
                norm.startsWith(chName + ' ')
            ) {
                const src = node.querySelector('.avatar img')?.getAttribute('src');
                if (src) return src;
            }
        }

        // 2. Фолбэк через контекст SillyTavern
        const ctx = SillyTavern.getContext();
        const name2 = String(ctx?.name2 || '').trim().toLowerCase();
        if (name2 && (name2 === norm || name2.startsWith(norm + ' ') || norm.startsWith(name2 + ' '))) {
            const charObj = ctx?.characters?.[ctx?.characterId];
            if (charObj?.avatar) {
                return `/characters/${encodeURIComponent(charObj.avatar)}`;
            }
        }

        const name1 = String(ctx?.name1 || '').trim().toLowerCase();
        if (name1 && (name1 === norm || name1.startsWith(norm + ' ') || norm.startsWith(name1 + ' '))) {
            const userSrc = document.querySelector('#chat .mes[is_user="true"] .avatar img')?.getAttribute('src');
            if (userSrc) return userSrc;
        }

        return null;
    }

    function buildAvatarHtml(name, showAvatars) {
        if (!showAvatars) return '';
        const initial = getInitial(name);
        const url = resolveAvatarUrl(name);
        if (url) {
            return `<span class="ah-avatar">
                <img class="ah-avatar-img" src="${escapeHtml(url)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';">
                <span class="ah-avatar-fallback" style="display:none;">${escapeHtml(initial)}</span>
            </span>`;
        }
        return `<span class="ah-avatar"><span class="ah-avatar-fallback">${escapeHtml(initial)}</span></span>`;
    }

    function detectConnectionTone(text) {
        const s = String(text || '').toLowerCase();
        if (/(конфликт|напряж|злост|гнев|ревн|спор|вражд|опасн|угроз|соперн|искр|противостоян|conflict|tension|anger|jealous|danger|threat|rival)/i.test(s)) {
            return { tone: 'tension', icon: '⚡' };
        }
        if (/(холод|отчужд|дистанц|недовер|страх|неловк|закрыт|осторожн|лед|лёд|cold|distan|distrust|awkward|fear)/i.test(s)) {
            return { tone: 'cold', icon: '❄️' };
        }
        if (/(тепл|тёпл|нежн|романт|флирт|страст|влечен|любов|близост|довери|симпат|забот|привязан|warm|tender|romanc|flirt|passion|love|trust|affection)/i.test(s)) {
            return { tone: 'warm', icon: '♡' };
        }
        return { tone: 'neutral', icon: '♡' };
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
        const cleaned = unescapeHtml(
            String(rawInner || '')
                .replace(/[«»“”„]/g, '"')
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/<\/div>\s*<div[^>]*class=["']?ah-body["']?[^>]*>/gi, '\n')
                .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, '\n[PRIVATE]\n')
                .replace(/<details[^>]*class=["']?ah-private["']?[^>]*>/gi, '\n')
                .replace(/<\/?(div|details|span|p)[^>]*>/gi, '\n')
        );

        const lines = cleaned.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const sections = [];
        let current = null;

        const matchers = [
            { type: 'scene', regex: /^(?:📍\s*)?(?:СЦЕНА|SCENE)$/i, title: '📍 СЦЕНА' },
            { type: 'characters', regex: /^(?:👤\s*)?(?:ПЕРСОНАЖИ|CHARACTERS)$/i, title: '👤 ПЕРСОНАЖИ' },
            { type: 'connection', regex: /^(?:[♡❤️💞⚡]\s*)?(?:СВЯЗЬ|СВЯЗИ|CONNECTION|CONNECTIONS)$/i, title: '♡ СВЯЗЬ' },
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

    function sectionsToEditableText(rawInner) {
        const sections = parseAfterHours(rawInner);
        return sections
            .filter(s => s.lines.length > 0)
            .map(s => `${s.title}\n${s.lines.join('\n')}`)
            .join('\n\n');
    }

    function editableTextToCanonicalHtml(editableText) {
        const sections = parseAfterHours(editableText);
        const out = [];
        for (const sec of sections) {
            if (!sec.lines.length) continue;
            const body = sec.lines.map(l => escapeHtml(l)).join('<br>');
            if (sec.type === 'private') {
                out.push(`<details class="ah-private"><summary>🔒 ЛИЧНЫЙ ДОСТУП</summary><div class="ah-body">${body}</div></details>`);
            } else {
                out.push(`<div class="ah-section"><div class="ah-heading">${sec.title}</div><div class="ah-body">${body}</div></div>`);
            }
        }
        return `<AFTERHOURS>\n${out.join('\n')}\n</AFTERHOURS>`;
    }

    function renderKvSection(sec, onMeta) {
        let rowsHtml = '';
        for (const line of sec.lines) {
            const subParts = line.includes('|') ? line.split('|').map(s => s.trim()).filter(Boolean) : [line];
            for (const sub of subParts) {
                const idx = sub.indexOf(':');
                const rawKey = idx !== -1 ? sub.slice(0, idx).trim() : '';
                if (idx !== -1 && rawKey.length > 0 && rawKey.length <= 22 && !/[.!?]/.test(rawKey)) {
                    const k = localizeKvLabel(rawKey);
                    const v = sub.slice(idx + 1).trim();
                    if (onMeta) onMeta(rawKey, v);
                    rowsHtml += `<div class="ah-kv-row"><span class="ah-kv-label">${escapeHtml(k)}</span><span class="ah-kv-val">${escapeHtml(v)}</span></div>`;
                } else {
                    rowsHtml += `<div class="ah-kv-row"><span class="ah-kv-val">${escapeHtml(sub)}</span></div>`;
                }
            }
        }
        return `<div class="ah-section"><div class="ah-section-title">${sec.title}</div><div class="ah-card ah-card-fill">${rowsHtml}</div></div>`;
    }

    function buildAfterHoursHtml(rawInner, isOpen, isPrivateOpen = false, mesId = null) {
        const settings = getSettings();
        const theme = settings.theme || 'moonlight';
        const showAvatars = settings.showAvatars !== false;
        const sections = parseAfterHours(rawInner);
        const mainSections = sections.filter(s => s.type !== 'private' && s.lines.length > 0);
        const privateSections = sections.filter(s => s.type === 'private' && s.lines.length > 0);

        let locationPreview = '';
        let timePreview = '';

        const sceneSections = mainSections.filter(s => s.type === 'scene');
        const atmosphereSections = mainSections.filter(s => s.type === 'atmosphere');
        const otherSections = mainSections.filter(s => s.type !== 'scene' && s.type !== 'atmosphere');

        // 1. Bento-сетка из Сцены и Атмосферы (2 колонки на ПК, 1 на мобильных)
        const bentoBlocks = [];
        for (const sec of sceneSections) {
            bentoBlocks.push(renderKvSection(sec, (rawKey, v) => {
                if (!v) return;
                if (!locationPreview && /^(?:локация|место|location|place|setting)$/i.test(rawKey)) {
                    const cleanLoc = v.split(/[|;—–]/)[0].trim();
                    locationPreview = cleanLoc.length <= 22 ? cleanLoc : cleanLoc.slice(0, 20).trim() + '…';
                }
                if (!timePreview && /^(?:время|time)$/i.test(rawKey)) {
                    const clockMatch = v.match(/\b\d{1,2}:\d{2}\b/);
                    timePreview = clockMatch ? clockMatch[0] : (v.length <= 16 ? v : v.slice(0, 14).trim() + '…');
                }
            }));
        }
        for (const sec of atmosphereSections) {
            bentoBlocks.push(renderKvSection(sec, null));
        }

        let bodyHtml = '';
        if (bentoBlocks.length > 0) {
            bodyHtml += `<div class="ah-bento-grid">${bentoBlocks.join('')}</div>`;
        }

        // 2. Остальные секции (Персонажи, Связь, Таймлайн)
        for (const sec of otherSections) {
            if (sec.type === 'characters') {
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
                        <div class="ah-char-header">
                            <div class="ah-char-identity">
                                ${buildAvatarHtml(name, showAvatars)}
                                <span class="ah-char-name">${escapeHtml(name)}</span>
                            </div>
                        </div>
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
                    const { tone, icon } = detectConnectionTone(dyn || line);

                    const pairParts = pair
                        ? pair.split(/\s*(?:↔|<->|⟷|—|–|\s-\s|\/|&|\+)\s*/).map(s => s.trim()).filter(Boolean)
                        : [];

                    let pairHtml = '';
                    if (pairParts.length === 2) {
                        pairHtml = `<div class="ah-pair-connector">
                            <span class="ah-pair-node">${escapeHtml(pairParts[0])}</span>
                            <span class="ah-pair-line"><span class="ah-pair-spark">${icon}</span></span>
                            <span class="ah-pair-node">${escapeHtml(pairParts[1])}</span>
                        </div>`;
                    } else if (pair) {
                        pairHtml = `<div class="ah-pair-badge">${icon} ${escapeHtml(pair)}</div>`;
                    }

                    connHtml += `<div class="ah-card ah-conn-card" data-ah-tone="${tone}">
                        ${pairHtml}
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

        // 3. Секретный блок ЛИЧНЫЙ ДОСТУП в стиле дневника
        for (const priv of privateSections) {
            let privCards = '';
            for (const line of priv.lines) {
                const { fields } = parsePipeFields(line);
                const name = pick(fields, ['персонаж', 'character', 'имя', 'name']);
                const thoughts = pick(fields, ['мысли', 'thoughts', 'думает']);
                const desires = pick(fields, ['желания', 'desires', 'желание', 'цель', 'хочет', 'мотив']);

                if (name || thoughts || desires) {
                    privCards += `<div class="ah-card ah-secret-card">
                        ${name ? `<div class="ah-char-identity">${buildAvatarHtml(name, showAvatars)}<span class="ah-char-name">${escapeHtml(name)}</span></div>` : ''}
                        ${thoughts ? `<div class="ah-secret-quote ah-secret-thoughts"><span class="ah-secret-tag">💭 Мысли</span><div class="ah-secret-text">${escapeHtml(thoughts)}</div></div>` : ''}
                        ${desires ? `<div class="ah-secret-quote ah-secret-desires"><span class="ah-secret-tag">💕 Желания</span><div class="ah-secret-text">${escapeHtml(desires)}</div></div>` : ''}
                    </div>`;
                } else {
                    privCards += `<div class="ah-card ah-secret-card"><div class="ah-secret-quote"><div class="ah-secret-text">${escapeHtml(line)}</div></div></div>`;
                }
            }

            bodyHtml += `<details class="ah-private"${isPrivateOpen ? ' open' : ''}>
                <summary class="ah-private-summary">
                    <span class="ah-private-title"><span class="ah-lock-closed">🔒</span><span class="ah-lock-open">🔓</span> ЛИЧНЫЙ ДОСТУП</span>
                    <span class="ah-chevron">⌄</span>
                </summary>
                <div class="ah-private-body">${privCards}</div>
            </details>`;
        }

        // 4. Инлайн-редактор карточки (по кнопке ✎)
        const editableText = sectionsToEditableText(rawInner);
        const editorHtml = mesId !== null ? `
            <div class="ah-editor-panel" style="display:none;">
                <div class="ah-editor-header">✎ Быстрое редактирование статуса</div>
                <textarea class="ah-editor-textarea" rows="7" spellcheck="false">${escapeHtml(editableText)}</textarea>
                <div class="ah-editor-actions">
                    <button type="button" class="ah-btn ah-editor-cancel">Отмена</button>
                    <button type="button" class="ah-btn ah-btn-primary ah-editor-save">Сохранить</button>
                </div>
            </div>` : '';

        return `<details class="ah-root" data-ah-theme="${escapeHtml(theme)}"${mesId !== null ? ` data-ah-mesid="${mesId}"` : ''}${isOpen ? ' open' : ''}>
            <summary class="ah-summary">
                <span class="ah-title-left"><span class="ah-moon">☾</span> AFTER HOURS</span>
                <span class="ah-status-right">
                    ${locationPreview ? `<span class="ah-meta-chip ah-loc-preview" title="${escapeHtml(locationPreview)}">📍 ${escapeHtml(locationPreview)}</span>` : ''}
                    ${timePreview ? `<span class="ah-meta-chip ah-time-preview">${escapeHtml(timePreview)}</span>` : ''}
                    ${mesId !== null ? `<button type="button" class="ah-edit-btn" title="Быстрое редактирование блока">✎</button>` : ''}
                    <span class="ah-pulse-dot"></span>
                    <span class="ah-status-label">СТАТУС</span>
                    <span class="ah-chevron">⌄</span>
                </span>
            </summary>
            <div class="ah-divider"></div>
            <div class="ah-content">
                ${editorHtml}
                <div class="ah-sections-wrap">${bodyHtml}</div>
            </div>
        </details>`;
    }

    function stripThinkingForExtraction(raw) {
        return String(raw || '')
            .replace(/^[\s\S]*<\/(?:think|thinking|thought)>\s*/i, '')
            .replace(/<(?:think|thinking|thought)>[\s\S]*?<\/(?:think|thinking|thought)>\s*/gi, '')
            .replace(/^\s*(?:#+\s*)?1\.\s*Input\s*&\s*Anchor[\s\S]*?(?=<AFTERHOURS>)/i, '');
    }

    function stripAfterHoursFromRawMessage(raw) {
        const text = String(raw || '');
        const thinkCloseRegex = /<\/(?:think|thinking|thought)>/gi;
        let lastThinkEnd = 0;
        let m;
        while ((m = thinkCloseRegex.exec(text)) !== null) {
            lastThinkEnd = m.index + m[0].length;
        }

        const head = text.slice(0, lastThinkEnd);
        let tail = text.slice(lastThinkEnd);

        tail = tail
            .replace(/^\s*(?:#+\s*)?1\.\s*Input\s*&\s*Anchor[\s\S]*?(?=<AFTERHOURS>)/i, '')
            .replace(/<AFTERHOURS>[\s\S]*?<\/AFTERHOURS>\s*/gi, '')
            .replace(/<AFTERHOURS>[\s\S]*$/i, '');

        return head + tail;
    }

    function replaceAfterHoursInRawMessage(raw, newBlockHtml) {
        const text = String(raw || '');
        const thinkCloseRegex = /<\/(?:think|thinking|thought)>/gi;
        let lastThinkEnd = 0;
        let m;
        while ((m = thinkCloseRegex.exec(text)) !== null) {
            lastThinkEnd = m.index + m[0].length;
        }

        const head = text.slice(0, lastThinkEnd);
        const tail = text.slice(lastThinkEnd);

        const matches = [...tail.matchAll(/<AFTERHOURS>[\s\S]*?<\/AFTERHOURS>/gi)];
        if (!matches.length) {
            return head + newBlockHtml + '\n\n' + tail.trimStart();
        }
        const lastMatch = matches[matches.length - 1];
        const startIdx = lastMatch.index;
        const endIdx = startIdx + lastMatch[0].length;
        return head + tail.slice(0, startIdx) + newBlockHtml + tail.slice(endIdx);
    }

    function extractRealAfterHours(cleanedText) {
        const allMatches = [...cleanedText.matchAll(/<AFTERHOURS>\s*([\s\S]*?)\s*<\/AFTERHOURS>/gi)];
        if (!allMatches.length) return null;
        const last = allMatches[allMatches.length - 1];
        return last[1].replace(/^[\s\S]*<AFTERHOURS>\s*/i, '');
    }

    function removeRawAfterHoursFromDom(mesEl) {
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
        const ahHtml = buildAfterHoursHtml(ahInner, shouldOpenRoot, wasPrivOpen, id);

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

    function bindCardInteractions() {
        if (window.__ahInteractionsBound) return;
        window.__ahInteractionsBound = true;

        document.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.ah-edit-btn');
            if (editBtn) {
                e.preventDefault();
                e.stopPropagation();
                const root = editBtn.closest('.ah-root');
                if (!root) return;
                if (!root.hasAttribute('open')) root.setAttribute('open', '');
                const panel = root.querySelector('.ah-editor-panel');
                const sectionsWrap = root.querySelector('.ah-sections-wrap');
                if (panel && sectionsWrap) {
                    const isHidden = panel.style.display === 'none';
                    panel.style.display = isHidden ? 'flex' : 'none';
                    sectionsWrap.style.display = isHidden ? 'none' : '';
                    if (isHidden) {
                        panel.querySelector('.ah-editor-textarea')?.focus();
                    }
                }
                return;
            }

            const cancelBtn = e.target.closest('.ah-editor-cancel');
            if (cancelBtn) {
                e.preventDefault();
                const root = cancelBtn.closest('.ah-root');
                if (!root) return;
                const panel = root.querySelector('.ah-editor-panel');
                const sectionsWrap = root.querySelector('.ah-sections-wrap');
                if (panel) panel.style.display = 'none';
                if (sectionsWrap) sectionsWrap.style.display = '';
                return;
            }

            const saveBtn = e.target.closest('.ah-editor-save');
            if (saveBtn) {
                e.preventDefault();
                const root = saveBtn.closest('.ah-root');
                if (!root) return;
                const mesId = Number(root.getAttribute('data-ah-mesid'));
                const textarea = root.querySelector('.ah-editor-textarea');
                const ctx = SillyTavern.getContext();
                if (Number.isNaN(mesId) || !textarea || !ctx.chat?.[mesId]) return;

                const newBlock = editableTextToCanonicalHtml(textarea.value);
                ctx.chat[mesId].mes = replaceAfterHoursInRawMessage(ctx.chat[mesId].mes, newBlock);
                if (typeof ctx.saveChatDebounced === 'function') {
                    ctx.saveChatDebounced();
                } else if (typeof ctx.saveChatConditional === 'function') {
                    ctx.saveChatConditional();
                }
                processMessage(mesId);
            }
        });
    }

    function syncExtensionPrompt() {
        const ctx = SillyTavern.getContext();
        if (typeof ctx.setExtensionPrompt !== 'function') return;
        const settings = getSettings();
        if (settings.injectPrompt && settings.promptText.trim()) {
            const pos = Number(settings.promptPosition) === 1 ? 1 : 0;
            const depth = parseDepth(settings.promptDepth, 2);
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
                <b>☾ AFTER HOURS — Core v4.1</b>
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
                <label class="checkbox_label" style="margin-top:6px;">
                    <input id="ah_show_avatars" type="checkbox" ${settings.showAvatars !== false ? 'checked' : ''}>
                    <span>Показывать мини-аватарки персонажей</span>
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
        document.getElementById('ah_show_avatars')?.addEventListener('change', (e) => {
            settings.showAvatars = e.target.checked;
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
        bindCardInteractions();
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
