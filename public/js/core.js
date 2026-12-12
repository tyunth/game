let allStudents = [];
let state = {
    studentId: null, deviceHash: null, mistakes: 0, locked: false,
    currentTopic: null, currentTask: null, hearts: 3, score: 0, targetScore: 5,
    hintsUsed: 0, currentInput: '', currentFactors: [], inputFocus: '',
    startTime: 0, achievements: [], sessionFlags: [], borrowStreak: 0, sniperCount: 0,
    mixedQueue: [], multQueue: [], recQueue: [], divQueue: []
};

let ACH_CATALOG = {};
function loadAchievementsCatalog() {
    const url = state.studentId
        ? `/api/achievements?studentId=${encodeURIComponent(state.studentId)}`
        : '/api/achievements';
    fetch(url).then(r => r.json()).then(list => {
        ACH_CATALOG = {};
        list.forEach(a => { ACH_CATALOG[a.id] = a; });
    }).catch(() => {});
}
function achName(id) { const a = ACH_CATALOG[id]; return a ? `${a.icon} ${a.title}` : id; }

const Logger = {
    send: (action, details = {}) => {
        if (!state.studentId) return;
        fetch('/api/log', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentId: state.studentId, action, details, deviceHash: state.deviceHash })
        }).catch(() => {});
    }
};

function hashDeviceStr(str) {
    let h1 = 0x811c9dc5, h2 = 0xdeadbeef;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 0x01000193);
        h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 16);
}

function collectDevicePayload() {
    const ua = navigator.userAgent || '';
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const screenStr = window.screen ? `${window.screen.width}x${window.screen.height}` : '';
    const viewport = `${window.innerWidth || 0}x${window.innerHeight || 0}`;
    const dpr = window.devicePixelRatio || 1;
    const lang = navigator.language || '';
    const langs = (navigator.languages || []).join(',');
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    const tzOffset = new Date().getTimezoneOffset();
    const touch = navigator.maxTouchPoints || 0;
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const cores = navigator.hardwareConcurrency || 0;
    const memory = navigator.deviceMemory || null;
    const dnt = navigator.doNotTrack || '';
    const standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone);
    const sigSource = [ua, platform, screenStr, dpr, lang, tz, touch, cores, memory].join('|');
    return {
        hash: hashDeviceStr(sigSource),
        ua, platform, screen: screenStr, viewport, dpr,
        lang, langs, tz, tzOffset, touch, coarse,
        cores, memory, dnt, standalone
    };
}

function registerDevice() {
    if (!state.studentId) return;
    const device = collectDevicePayload();
    state.deviceHash = device.hash;
    fetch('/api/device/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: state.studentId, device })
    }).then(r => r.ok ? r.json() : null).then(res => {
        if (res && res.hash) state.deviceHash = res.hash;
    }).catch(() => {});
}

window.addEventListener('pagehide', () => {
    if (!state.studentId || !state.deviceHash || !navigator.sendBeacon) return;
    const payload = new Blob([JSON.stringify({ studentId: state.studentId, deviceHash: state.deviceHash })], { type: 'application/json' });
    navigator.sendBeacon('/api/device/leave', payload);
});

let timerInterval; let taskSeconds = 0;
function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `⏱ ${m}:${s}`;
}
function startTimer() {
    clearInterval(timerInterval); taskSeconds = 0;
    document.getElementById('ui-timer').innerText = formatTime(taskSeconds);
    timerInterval = setInterval(() => { taskSeconds++; document.getElementById('ui-timer').innerText = formatTime(taskSeconds); }, 1000);
}
function stopTimer() { clearInterval(timerInterval); }

window.onload = () => {
    loadAchievementsCatalog();
    fetch('/api/topics-config').then(r => r.json()).then(cfg => {
        if (cfg && cfg.topicNames) Object.assign(topicNames, cfg.topicNames);
    }).catch(() => {});
    fetch('/api/students').then(res => res.json()).then(data => {
        allStudents = data;
        const classSet = new Set(data.map(s => s.class_name).filter(c => c));
        const classSelect = document.getElementById('class-select');
        classSet.forEach(c => classSelect.innerHTML += `<option value="${c}">${c}</option>`);

        const saved = localStorage.getItem('studentId');
        if (saved && allStudents.find(s => s.id === saved)) {
            state.studentId = saved;
            loadAchievementsCatalog();
            registerDevice();
            Logger.send('login', { auto: true });
            fetchTopicStats();
            loadProgress();
            showScreen('map-screen');
        }
    });
};

function filterStudents() {
    const cls = document.getElementById('class-select').value;
    const studSelect = document.getElementById('student-select');
    studSelect.innerHTML = '<option value="" disabled selected>Выбери свое имя</option>';
    allStudents.filter(s => s.class_name === cls).forEach(s => {
        studSelect.innerHTML += `<option value="${s.id}">${s.name}${s.is_test ? ' · тест' : ''}</option>`;
    });
    studSelect.disabled = false;
}

function login() {
    const sId = document.getElementById('student-select').value;
    if (!sId) return alert('Выбери имя!');
    state.studentId = sId;
    localStorage.setItem('studentId', sId);

    const params = new URLSearchParams(window.location.search);
    const pinger = params.get('ping');
    if (pinger && pinger !== sId) {
        fetch('/api/claim-ping', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fromId: pinger, toId: sId })
        }).then(r => r.json()).then(res => {
            if (res.success) alert(res.message);
            window.history.replaceState({}, document.title, window.location.pathname);
            proceedLogin();
        });
    } else {
        proceedLogin();
    }
}

function proceedLogin() {
    loadAchievementsCatalog();
    registerDevice();
    Logger.send('login', { auto: false });
    fetchTopicStats();
    loadProgress();
    showScreen('map-screen');
}

let topicStats = {};
const topicNames = {
    factor: 'Множители', nod: 'НОД', nok: 'НОК', fraction_basics: 'Дроби',
    mixed_to_improper: 'В неправильную', improper_to_mixed: 'Выделение целого',
    fraction_equiv: 'Новый знаменатель', fraction_compare: 'Сравнение дробей',
    fraction_simplify: 'Простое сокращение', fraction_simplify_hard: 'Сокращение дробей',
    fraction_mult_cross: 'Умножение (Крест)', fraction_add_sub: 'Сложение и вычитание',
    mixed_add_sub: 'Смешанные числа (+ / −)', fraction_mult_full: 'Умножение дробей',
    fraction_reciprocal: 'Взаимно-обратные дроби', fraction_div_full: 'Деление дробей'
};

function fetchTopicStats() {
    fetch('/api/topic-stats').then(r => r.json()).then(d => topicStats = d).catch(() => {});
}

function clickTopic(id) {
    const topicObj = window.TOPICS[id];
    const target = (topicObj && topicObj.tasksPerSession) || 5;
    const stat = topicStats[id] || { winrate: 0, avgScore: 0 };
    document.getElementById('ti-title').innerText = topicNames[id] || id;
    document.getElementById('ti-stats').innerHTML = `Примеров в сессии: <b>${target}</b><br>Средний балл школы: <b>${stat.avgScore}</b><br>Побеждают: <b>${stat.winrate}%</b> учеников<br><br>Сможешь лучше?`;
    document.getElementById('ti-start-btn').onclick = () => { closeTopicModal(); selectTopic(id); };
    document.getElementById('topic-info-modal').classList.add('active');
}
function closeTopicModal() { document.getElementById('topic-info-modal').classList.remove('active'); }

function openPingModal() {
    document.getElementById('ping-modal').classList.add('active');
    document.getElementById('ping-list').innerHTML = '<i>Ищем спящих...</i>';
    fetch(`/api/sleeping-friends/${state.studentId}`).then(r => r.json()).then(friends => {
        if (!friends.length) {
            document.getElementById('ping-list').innerHTML = 'Все твои одноклассники уже в игре! 🔥';
            return;
        }
        const baseUrl = window.location.href.split('?')[0];
        document.getElementById('ping-list').innerHTML = friends.map(f => {
            const link = `${baseUrl}?ping=${state.studentId}`;
            const msgText = `Эй, ${f.name}! Заходи в игру, нам нужны очки класса!`;
            const tgLink = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msgText)}`;
            const waLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(msgText + ' ' + link)}`;
            return `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; padding:8px; background:#f4f7f9; border-radius:8px;">
                <span style="font-weight:bold; font-size:0.95rem;">${f.name}</span>
                <div style="display:flex; gap:6px;">
                    <a href="${tgLink}" target="_blank" style="text-decoration:none; background:#0088cc; color:white; padding:6px 10px; border-radius:6px; font-size:0.85rem; font-weight:bold;">TG</a>
                    <a href="${waLink}" target="_blank" style="text-decoration:none; background:#25D366; color:white; padding:6px 10px; border-radius:6px; font-size:0.85rem; font-weight:bold;">WA</a>
                    <button style="padding:6px 10px; border:none; background:#cbd5e1; color:#333; border-radius:6px; cursor:pointer; font-size:0.85rem; font-weight:bold;" onclick="copyPing(this, '${msgText} ${link}')" title="Скопировать ссылку">📋</button>
                </div>
            </div>`;
        }).join('');
    });
}
function closePingModal() { document.getElementById('ping-modal').classList.remove('active'); }
function copyPing(btn, text) {
    navigator.clipboard.writeText(text);
    btn.innerText = 'Скопировано!';
    btn.style.background = 'var(--success)';
    setTimeout(() => { btn.innerText = '📋'; btn.style.background = '#cbd5e1'; }, 2000);
}

function logout() { localStorage.removeItem('studentId'); state.studentId = null; showScreen('login-screen'); }

function updateLevelUI(xp) {
    const currentXp = xp || 0;
    const lvl = Math.floor(Math.sqrt(currentXp / 100)) + 1;
    const xpForCurrent = 100 * Math.pow(lvl - 1, 2);
    const xpForNext = 100 * Math.pow(lvl, 2);
    const progressPct = ((currentXp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100;

    const lvlEl = document.getElementById('ui-level');
    const barEl = document.getElementById('ui-xp-bar');
    const textEl = document.getElementById('ui-xp-text');
    if (lvlEl) lvlEl.innerText = `⭐ ${lvl}`;
    if (barEl) barEl.style.width = `${progressPct}%`;
    if (textEl) textEl.innerText = `${currentXp} / ${xpForNext} XP`;
}

function loadProgress() {
    fetch(`/api/student-progress/${state.studentId}`).then(res => res.json()).then(data => {
        const streakEl = document.getElementById('ui-streak');
        if (streakEl) streakEl.innerText = `🔥 ${data.streak ?? 0}`;
        updateLevelUI(data.xp);
        state.achievements = data.achievements;

        Object.keys(window.TOPICS).forEach(topic => {
            const badge = document.getElementById(`streak-${topic}`);
            if (badge) badge.innerText = `🔥 ${data.topicStreaks[topic] || 0}`;
        });

        document.querySelectorAll('.topic-done').forEach(el => el.remove());
        data.todayTopics.forEach(t => {
            const node = document.getElementById('node-' + t.topic);
            if (node && !node.querySelector('.topic-done')) {
                node.innerHTML += `<div class="topic-done">${t.medal === 'gold' ? '🥇' : '🥈'}</div>`;
            }
        });
        loadTeamStandings();
    });
}

function loadTeamStandings() {
    fetch('/api/team-standings').then(res => res.json()).then(data => {
        const box = document.getElementById('team-rows');
        const wk = document.getElementById('team-week');
        if (!box) return;
        if (wk && data.weekStart) wk.innerText = `неделя с ${data.weekStart.slice(8)}.${data.weekStart.slice(5, 7)}`;

        const me = allStudents.find(s => s.id === state.studentId);
        const myClass = me ? me.class_name : null;
        const teams = data.teams || [];
        const maxPoints = Math.max(...teams.map(t => t.points), 1);

        box.innerHTML = teams.map((t, i) => {
            const pct = Math.max(0, Math.min(100, Math.round(t.points / maxPoints * 100)));
            return `<div class="team-row ${t.class_name === myClass ? 'mine' : ''}">
                <span class="team-name">${i === 0 && t.points > 0 ? '👑 ' : ''}${t.class_name}</span>
                <span class="team-bar"><i style="width:${pct}%"></i></span>
                <span class="team-points" style="width: auto; margin-left: 8px;">${t.points} <small>очк.</small></span>
            </div>
            <div class="team-note">играли на этой неделе: ${t.scored} из ${t.students}</div>`;
        }).join('') || '<div class="team-note">Пока нет данных</div>';
    }).catch(() => {});
}

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

const recentTasks = {};
function taskSignature(task) {
    if (!task) return '';
    return task.key || (task.html ? `${task.text}|${task.html}` : task.text);
}
function generateTask(topicId) {
    const list = recentTasks[topicId] || (recentTasks[topicId] = []);
    let task = window.TOPICS[topicId].generate();
    let sig = taskSignature(task);
    for (let i = 0; i < 12 && list.includes(sig); i++) {
        task = window.TOPICS[topicId].generate();
        sig = taskSignature(task);
    }
    list.push(sig);
    if (list.length > 150) list.shift();
    return task;
}

// --- ДИСПЕТЧЕР ИГРОВОГО ПРОЦЕССА ---

function selectTopic(id) {
    const topic = window.TOPICS[id];
    if (!topic) return;
    state.currentTopic = topic;
    state.targetScore = topic.tasksPerSession || 5;
    state.hearts = 3; state.score = 0; state.hintsUsed = 0;
    state.sessionFlags = []; state.borrowStreak = 0; state.sniperCount = 0; state.mixedQueue = []; state.multQueue = []; state.recQueue = []; state.divQueue = [];

    Logger.send('session_start', { topic: id, targetScore: state.targetScore });
    updateHearts();
    document.getElementById('ui-score').innerText = `0/${state.targetScore}`;
    showScreen('game-screen');
    startTimer();
    nextTask();
}

function nextTask() {
    state.currentInput = ''; state.currentFactors = []; state.startTime = Date.now();
    state.mistakes = 0; state.locked = false;

    const svgCont = document.getElementById('ui-svg-container');
    const ansCont = document.getElementById('ui-answer');
    svgCont.innerHTML = ''; ansCont.innerHTML = ''; ansCont.style.border = 'none';
    clearReveal();

    const topic = state.currentTopic;
    state.currentTask = generateTask(topic.id);
    const t = state.currentTask;
    document.getElementById('ui-task').innerHTML = t.text;

    document.querySelectorAll('.numpad').forEach(n => n.style.display = 'none');
    const kb = topic.keyboard || 'standard';
    if (kb !== 'none') {
        const kbEl = document.getElementById(`keyboard-${kb}`);
        if (kbEl) kbEl.style.display = 'grid';
    }

	if (t.html) {
        ansCont.innerHTML = t.html;
    }
    if (topic.render) {
        topic.render(t, { svgCont, ansCont });
    } else if (!t.html) {
        ansCont.style.borderBottom = '3px solid var(--primary)';
        updateDisplay();
    }
}

function appendNum(num) {
    if (state.locked) return;
    const topic = state.currentTopic;
    if (topic && topic.onNum) {
        topic.onNum(state.currentTask, num);
        return;
    }
    if (state.currentInput.length < 5) state.currentInput += num;
    updateDisplay();
}

function clearAnswer() {
    if (state.locked) return;
    state.currentInput = '';
    const topic = state.currentTopic;
    if (topic && topic.onClear) {
        topic.onClear(state.currentTask);
        return;
    }
    state.currentFactors = [];
    updateDisplay();
}

function backspaceAnswer() {
    if (state.locked) return;
    const topic = state.currentTopic;
    if (topic && topic.id === 'factor') {
        state.currentFactors.pop();
        updateDisplay();
        return;
    }
    if (!state.currentInput) {
        clearAnswer();
        return;
    }
    const nextVal = state.currentInput.slice(0, -1);
    if (!nextVal) {
        clearAnswer();
        return;
    }
    if (topic && topic.onNum) {
        state.currentInput = nextVal.slice(0, -1);
        topic.onNum(state.currentTask, nextVal.slice(-1));
        return;
    }
    state.currentInput = nextVal;
    updateDisplay();
}

function checkAnswer() {
    if (state.locked) return;
    const topic = state.currentTopic;
    if (topic && topic.onEnter) {
        topic.onEnter(state.currentTask);
        return;
    }
    if (!state.currentInput) return;
    handleResult(parseInt(state.currentInput) === state.currentTask.answer, state.currentInput);
}

function updateDisplay() {
    const d = document.getElementById('ui-answer');
    d.classList.remove('error', 'correct');
    d.innerText = state.currentTopic.id === 'factor'
        ? (state.currentFactors.length ? state.currentFactors.join(' × ') : '?')
        : (state.currentInput || '?');
}

let shakeTimer = null;
function shakeElement(el) {
    if (!el) el = document.getElementById('ui-answer');
    clearTimeout(shakeTimer);
    state.locked = true;
    el.classList.add('error-shake');
    document.getElementById('ui-retry').innerText = 'Попробуй ещё раз';
    shakeTimer = setTimeout(() => {
        el.classList.remove('error-shake');
        state.locked = false;
        state.currentInput = '';
        clearAnswer();
    }, 600);
}

function handleResult(isCorrect, val, customErrEl = null) {
    const timeSec = state.startTime ? +((Date.now() - state.startTime) / 1000).toFixed(1) : 0;
    const t = state.currentTask;
    Logger.send('answer_submit', {
        topic: state.currentTopic && state.currentTopic.id,
        phase: (t && t.phase) || null,
        mode: (t && t.mode) || null,
        correct: !!isCorrect,
        timeSec,
        input: val !== undefined && val !== null ? String(val) : ''
    });

    if (isCorrect) {
        state.score++;
        document.getElementById('ui-score').innerText = `${state.score}/${state.targetScore}`;
        if (state.score >= state.targetScore) endSession('gold');
        else nextTask();
        return;
    }
    state.mistakes++; state.hearts--; updateHearts();
    if (state.hearts <= 0 || state.mistakes >= 2) {
        showCorrectAnswer();
        return;
    }
    const errEl = customErrEl || (state.currentTopic.getErrorEl && state.currentTopic.getErrorEl(state.currentTask)) || document.getElementById('ui-answer');
    shakeElement(errEl);
}

let revealTimer = null;
function clearReveal() {
    clearTimeout(shakeTimer);
    if (revealTimer) { clearInterval(revealTimer); revealTimer = null; }
    const btn = document.getElementById('btn-next');
    if (btn) btn.style.display = 'none';
    const r = document.getElementById('ui-retry');
    if (r) r.innerText = '';
}

function showCorrectAnswer() {
    state.locked = true;
    document.getElementById('ui-retry').innerText = 'Разбери пример, потом идём дальше';
    const topic = state.currentTopic;
    const t = state.currentTask;

    if (topic && topic.onReveal) {
        topic.onReveal(t);
    } else {
        const d = document.getElementById('ui-answer');
        d.classList.add('correct');
        d.innerText = 'Правильный ответ: ' + (t.factors ? t.factors.join(' × ') : t.answer);
    }

    const btn = document.getElementById('btn-next');
    btn.style.display = 'block';
    let left = 7; btn.textContent = `Дальше (${left})`;
    clearInterval(revealTimer);
    revealTimer = setInterval(() => {
        left--;
        if (left <= 0) { nextAfterReveal(); return; }
        btn.textContent = `Дальше (${left})`;
    }, 1000);
}

function nextAfterReveal() {
    clearReveal();
    if (state.hearts <= 0) endSession('silver');
    else nextTask();
}

function updateHearts() {
    document.getElementById('ui-hearts').innerText = '❤️'.repeat(state.hearts) + '🖤'.repeat(3 - Math.max(0, state.hearts));
}

function markUsedRef() {
    if (!state.sessionFlags.includes('used_ref')) state.sessionFlags.push('used_ref');
}
function showTheoryModal() {
    markUsedRef();
    Logger.send('show_theory', { topic: state.currentTopic && state.currentTopic.id });
    openGenericModal('Правило', state.currentTopic.theory);
}
function showHint() {
    state.hintsUsed++;
    const t = state.currentTask;
    const topic = state.currentTopic;
    Logger.send('show_hint', { topic: topic && topic.id, phase: (t && t.phase) || null });
    const hintText = (topic && typeof topic.getHint === 'function')
        ? topic.getHint(t)
        : (t && typeof t.hint === 'function' ? t.hint(t) : (t && t.hint) || '');
    openGenericModal('Умная подсказка', hintText);
}

function showAchievements() {
    const owned = state.achievements || [];
    const ids = Object.keys(ACH_CATALOG);
    const total = ids.length || owned.length;
    const cards = ids.map(id => {
        const a = ACH_CATALOG[id];
        const got = owned.includes(id);
        const desc = (!got && a.secret) ? 'Секретное достижение — описание откроется после получения.' : a.desc;
        return `<div style="padding:10px; border-radius:8px; margin-bottom:6px; background:${got ? '#eafaf0' : '#f1f3f5'}; border:1px solid ${got ? '#2ecc71' : '#dee2e6'};">
            <div style="font-weight:bold;">${got ? a.icon : '🔒'} ${a.title}</div>
            <div style="font-size:0.85rem; color:#666;">${desc}</div>
        </div>`;
    }).join('');
    const head = `<div style="margin-bottom:10px; font-weight:bold;">Получено: ${owned.length} из ${total}</div>`;
    openGenericModal('Твои награды', head + (cards || '<i>Список наград пуст</i>'));
}

function showPrimesTable() {
    markUsedRef();
    Logger.send('open_primes_table', { topic: state.currentTopic.id });
    const primes = [2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97];
    let rows = '';
    for (let i = 0; i < primes.length; i += 5) {
        rows += '<tr>' + primes.slice(i, i + 5).map(p => `<td style="padding:6px; text-align:center; border:1px solid #ddd;">${p}</td>`).join('') + '</tr>';
    }
    openGenericModal('🔢 Таблица простых чисел', `<table style="width:100%; border-collapse:collapse;">${rows}</table>`);
}

function showMultTable() {
    markUsedRef();
    Logger.send('open_mult_table', { topic: state.currentTopic.id });
    let html = '<div style="overflow:auto;"><table style="width:100%; border-collapse:collapse; font-size:0.9rem; text-align:center;">';
    html += '<tr><th style="padding:5px; background:#eaf1fb; border:1px solid #cbd5e1;">×</th>';
    for (let j = 1; j <= 10; j++) html += `<th style="padding:5px; background:#eaf1fb; border:1px solid #cbd5e1;">${j}</th>`;
    html += '</tr>';
    for (let i = 1; i <= 10; i++) {
        html += `<tr><th style="padding:5px; background:#eaf1fb; border:1px solid #cbd5e1;">${i}</th>`;
        for (let j = 1; j <= 10; j++) {
            html += `<td style="padding:5px; border:1px solid #e2e8f0;${i === j ? ' background:#fdecec; font-weight:bold;' : ''}">${i * j}</td>`;
        }
        html += '</tr>';
    }
    openGenericModal('✖️ Таблица умножения', html + '</table></div>');
}

function openCalculator() {
    const firstTime = !localStorage.getItem('calcTried');
    if (firstTime) localStorage.setItem('calcTried', '1');
    Logger.send('open_calculator', { topic: state.currentTopic.id, firstTime });
    openGenericModal('🧮 Калькулятор',
        '<div style="text-align:center; color:var(--danger); font-weight:bold; font-size:1.4rem; margin:10px 0;">ЗАПРЕЩЕНКА!</div>' +
        '<div style="text-align:center;">Калькулятором пользоваться нельзя</div>');
}

function openGenericModal(title, textHTML) {
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-text').innerHTML = textHTML;
    document.getElementById('generic-modal').classList.add('active');
}
function closeModal() { document.getElementById('generic-modal').classList.remove('active'); }
function goToMap() { stopTimer(); clearReveal(); loadProgress(); showScreen('map-screen'); }

function endSession(medal) {
    stopTimer(); clearReveal();
    Logger.send('session_end', {
        topic: state.currentTopic && state.currentTopic.id,
        medal,
        score: state.score,
        targetScore: state.targetScore,
        hintsUsed: state.hintsUsed,
        hearts: state.hearts
    });
    showScreen('result-screen');
    document.getElementById('ui-medal').innerText = medal === 'gold' ? '🥇' : '🥈';
    document.getElementById('ui-result-title').innerText = medal === 'gold' ? 'Победа!' : 'Тренировка окончена';
    document.getElementById('ui-result-score').innerText = `Правильных ответов: ${state.score}/${state.targetScore}`;

    const achEl = document.getElementById('ui-result-ach');
    if (achEl) achEl.innerHTML = '';

    fetch('/api/save-result', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            studentId: state.studentId, topicId: state.currentTopic.id, medal,
            score: state.score, hintsUsed: state.hintsUsed, hearts: state.hearts,
            deviceHash: state.deviceHash, sessionFlags: state.sessionFlags
        })
    }).then(r => r.json()).then(resp => {
        if (resp.earnedXp !== undefined) {
            const xpMsg = resp.earnedXp === 100 ? `+${resp.earnedXp} XP (Супер!)` : `+${resp.earnedXp} XP`;
            document.getElementById('ui-result-xp').innerText = xpMsg;
            updateLevelUI(resp.newXp);
        }
        if (achEl && resp.newAchievements && resp.newAchievements.length) {
            const names = resp.newAchievements.map(k => ACH_CATALOG[k] ? `${ACH_CATALOG[k].icon} ${ACH_CATALOG[k].title}` : k);
            achEl.innerHTML = '🏆 Новые награды: ' + names.join(', ');
            state.achievements = (state.achievements || []).concat(resp.newAchievements);
            loadAchievementsCatalog();
        }
    }).catch(() => {});
}

// --- НОВОГОДНИЙ ДЕКОР ---
function initSnowfall() {
    const layer = document.getElementById('snow-layer');
    if (!layer || layer.children.length > 0) return;
    const flakes = ['❄', '❅', '❆', '•'];
    for (let i = 0; i < 18; i++) {
        const el = document.createElement('span');
        el.className = 'snowflake';
        el.innerText = flakes[i % flakes.length];
        el.style.left = `${Math.random() * 100}%`;
        el.style.fontSize = `${10 + Math.random() * 12}px`;
        el.style.animationDuration = `${7 + Math.random() * 8}s`;
        el.style.animationDelay = `${-Math.random() * 10}s`;
        layer.appendChild(el);
    }
}

let xmasToastTimer = null;
function tapXmasItem(type) {
    const msgs = {
        tree: [
            '🎄 С наступающим! Пусть все дроби сокращаются с первого раза!',
            '✨ Загадай желание: +100 к устному счёту и ни одной ошибки в знаменателе!'
        ],
        mandarin: [
            '🍊 Запахло Новым годом и каникулами!',
            '🍊 Витамин C для быстрого поиска общего знаменателя!'
        ],
        gift: [
            '🎁 Лучший подарoк учителю — три золотые медали подряд!',
            '🎁 Внутри коробки спрятана пятёрка за четверть!'
        ]
    };
    const pool = msgs[type] || msgs.tree;
    const text = pool[Math.floor(Math.random() * pool.length)];
    const toast = document.getElementById('xmas-toast');
    if (!toast) return;
    toast.innerText = text;
    toast.style.display = 'block';
    clearTimeout(xmasToastTimer);
    xmasToastTimer = setTimeout(() => { toast.style.display = 'none'; }, 3500);

    if (state.studentId && !(state.achievements || []).includes('xmas_spirit')) {
        const key = `xmasTapped_${state.studentId}`;
        let tapped = [];
        try { tapped = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
        if (!tapped.includes(type)) {
            tapped.push(type);
            localStorage.setItem(key, JSON.stringify(tapped));
        }
        if (['gift', 'mandarin', 'tree'].every(k => tapped.includes(k))) {
            fetch('/api/claim-xmas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ studentId: state.studentId })
            }).then(r => r.json()).then(res => {
                if (res && res.newAchievements && res.newAchievements.length) {
                    state.achievements = [...new Set([...(state.achievements || []), ...res.newAchievements])];
                    toast.innerText = `${text}\n🏆 Новая награда: ${achName('xmas_spirit')}!`;
                    toast.style.display = 'block';
                    clearTimeout(xmasToastTimer);
                    xmasToastTimer = setTimeout(() => { toast.style.display = 'none'; }, 4500);
                }
            }).catch(() => {});
        }
    }
}

// Поддержка физической клавиатуры (0–9, Backspace, Enter, Delete/Escape)
document.addEventListener('keydown', (e) => {
    const gameScreen = document.getElementById('game-screen');
    if (!gameScreen || !gameScreen.classList.contains('active')) return;
    if (document.querySelector('.modal-overlay.active')) {
        if (e.key === 'Escape') closeModal();
        return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (state.locked) {
        if (e.key === 'Enter') {
            const nextBtn = document.getElementById('btn-next');
            if (nextBtn && nextBtn.style.display !== 'none') {
                e.preventDefault();
                nextAfterReveal();
            }
        }
        return;
    }

    const topic = state.currentTopic;
    const kb = (topic && topic.keyboard) || 'standard';
    if (kb === 'compare') {
        if (e.key === '<' || e.key === ',') { e.preventDefault(); submitCompare('<'); }
        else if (e.key === '=') { e.preventDefault(); submitCompare('='); }
        else if (e.key === '>' || e.key === '.') { e.preventDefault(); submitCompare('>'); }
        return;
    }
    if (kb === 'prime') {
        if (e.key === 'Backspace') { e.preventDefault(); backspaceAnswer(); }
        else if (e.key === 'Escape' || e.key === 'Delete') { e.preventDefault(); clearAnswer(); }
        else if (e.key === 'Enter') { e.preventDefault(); checkFactorAnswer(); }
        return;
    }
    if (kb === 'standard') {
        if (/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            appendNum(Number(e.key));
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            backspaceAnswer();
        } else if (e.key === 'Escape' || e.key === 'Delete') {
            e.preventDefault();
            clearAnswer();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            checkAnswer();
        }
    }
});

// Запускаем снежинки при загрузке страницы
window.addEventListener('DOMContentLoaded', initSnowfall);