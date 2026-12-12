const adminState = {
    weekOffset: 0,
    overview: null,
    sortKey: 'class_name',
    sortDir: 1,
    sessionsMode: 'all',
    sessionsStudentId: null,
    currentSessions: []
};

function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

async function apiJson(url, options = {}) {
    const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
    return data;
}

function openAdminModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeAdminModal(id) {
    document.getElementById(id).classList.remove('active');
}

function changeWeek(delta) {
    const next = adminState.weekOffset + delta;
    if (next > 0) return;
    adminState.weekOffset = next;
    loadOverview();
}

async function loadOverview() {
    const data = await apiJson(`/api/admin/overview?weekOffset=${adminState.weekOffset}`);
    adminState.overview = data;

    const m = data.mondayStr;
    document.getElementById('weekLabel').innerText = `Неделя с ${m.slice(8, 10)}.${m.slice(5, 7)}`;
    document.getElementById('nextWeekBtn').disabled = (adminState.weekOffset >= 0);

    document.getElementById('dashboardStats').innerHTML =
        `Сегодня сыграло: <b>${data.playedToday}</b> из <b>${data.totalStudents}</b> учеников (не считая тестовых)`;

    // Обновляем селекты классов (с сохранением текущего фильтра)
    const classNames = [...new Set(data.classes.map(c => c.name))].sort();
    const classFilter = document.getElementById('classFilter');
    const prevCls = classFilter.value;
    classFilter.innerHTML = '<option value="">Все классы</option>' +
        classNames.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    classFilter.value = classNames.includes(prevCls) ? prevCls : '';

    const sessClass = document.getElementById('sessFilterClass');
    const prevSessCls = sessClass.value;
    sessClass.innerHTML = '<option value="">Все классы</option>' +
        classNames.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    sessClass.value = classNames.includes(prevSessCls) ? prevSessCls : '';

    const anaClass = document.getElementById('analyticsClass');
    if (anaClass) {
        const prevAnaCls = anaClass.value;
        anaClass.innerHTML = '<option value="">Все классы</option>' +
            classNames.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        anaClass.value = classNames.includes(prevAnaCls) ? prevAnaCls : '';
    }

    // Заполняем селекты в уже добавленных строках добавления учеников
    const optsHtml = data.classes.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
    document.querySelectorAll('#addRows select').forEach(sel => {
        const cur = sel.value;
        sel.innerHTML = optsHtml;
        if (cur) sel.value = cur;
    });

    renderTable();
}

function computeWeekSummary(student) {
    const { weekDays, activeTopics, topicNames } = adminState.overview;
    const byDay = student.week_days || {};
    let weekHtml = '';
    let uniqueGoldsWeek = 0;
    let activeDays = 0;
    let fullActualDays = 0;

    weekDays.forEach(dateStr => {
        const dayData = byDay[dateStr];
        if (!dayData || !Object.keys(dayData).length) return;
        activeDays++;
        const isFullActual = activeTopics.length > 0 && activeTopics.every(tid => dayData[tid] === 'gold');
        if (isFullActual) fullActualDays++;

        const dayItems = Object.entries(dayData).map(([topic, medal]) => {
            if (medal === 'gold') uniqueGoldsWeek++;
            return `${medal === 'gold' ? '🥇' : '🥈'} ${esc(topicNames[topic] || topic)}`;
        });
        const fmtDate = `${dateStr.slice(8, 10)}.${dateStr.slice(5, 7)}`;
        weekHtml += `<div style="margin-bottom:4px;"><b>${fmtDate}${isFullActual ? ' ✅' : ''}:</b> ${dayItems.join(', ')}</div>`;
    });

    const weekScore = uniqueGoldsWeek * 100 + activeDays;
    return { weekHtml, uniqueGoldsWeek, activeDays, fullActualDays, weekScore };
}

function setSort(key) {
    if (adminState.sortKey === key) {
        adminState.sortDir *= -1;
    } else {
        adminState.sortKey = key;
        adminState.sortDir = (key === 'class_name' || key === 'name') ? 1 : -1;
    }
    renderTable();
}

function renderTable() {
    const data = adminState.overview;
    if (!data) return;
    const clsFilter = document.getElementById('classFilter').value.toLowerCase();
    const search = document.getElementById('searchInput').value.trim().toLowerCase();
    const hideTest = document.getElementById('hideTestToggle').checked;
    const reqDays = Math.max(1, data.activeTopics.length);

    let list = data.students.filter(s => {
        if (hideTest && s.effective_test) return false;
        if (clsFilter && s.class_name.toLowerCase() !== clsFilter) return false;
        if (search && !s.name.toLowerCase().includes(search) && !s.id.toLowerCase().includes(search)) return false;
        return true;
    }).map(s => ({ ...s, _week: computeWeekSummary(s) }));

    list.sort((a, b) => {
        const k = adminState.sortKey;
        const dir = adminState.sortDir;
        if (k === 'week_score') return (a._week.weekScore - b._week.weekScore) * dir;
        if (k === 'streak' || k === 'total_gold' || k === 'total_games') return ((a[k] || 0) - (b[k] || 0)) * dir;
        const va = String(a[k] || '');
        const vb = String(b[k] || '');
        const cmp = va.localeCompare(vb, 'ru');
        return (cmp !== 0 ? cmp : a.name.localeCompare(b.name, 'ru')) * dir;
    });

    const tbody = document.getElementById('studentsTbody');
    tbody.innerHTML = list.map(r => {
        const status = r.today_status === 'gold' ? '✅' : (r.today_status === 'silver' ? '☑️' : '❌');
        const w = r._week;
        const gradeBadge = w.fullActualDays >= reqDays
            ? '<span style="color:#16a34a; background:#dcfce7; padding:2px 6px; border-radius:4px; font-size:0.82rem; margin-left:6px;">Оценка: 10</span>'
            : (w.fullActualDays > 0 ? `<span style="color:#2563eb; background:#dbeafe; padding:2px 6px; border-radius:4px; font-size:0.8rem; margin-left:6px;">Зачёт: ${w.fullActualDays}/${reqDays}</span>` : '');

        const weekCell = w.weekHtml
            ? `<details>
                 <summary>Полных дн.: <b>${w.fullActualDays}/${reqDays}</b> | Всего: ${w.activeDays} дн. (${w.uniqueGoldsWeek} 🥇) ${gradeBadge}</summary>
                 <div class="day-details">${w.weekHtml}</div>
               </details>`
            : '<span style="color:#94a3b8; font-size:0.85rem;">Нет активности</span>';

        const devCell = r.device_hash
            ? `<button type="button" class="btn-sm js-dev-sessions" data-hash="${esc(r.device_hash)}" title="Показать прохождения с этого устройства">
                 <code>${esc(r.device_hash.slice(0, 8))}</code>${r.device_suspicious ? ' ⚠️' : ''}
               </button>`
            : '—';

        return `<tr style="${r.effective_test ? 'opacity:.55;' : ''}">
            <td class="status">${status}</td>
            <td>${esc(r.class_name || '-')}${r.effective_test ? ' 🧪' : ''}</td>
            <td style="text-align:left;"><b>${esc(r.name)}</b> <small style="color:var(--muted);">(${esc(r.id)})</small></td>
            <td>${weekCell}</td>
            <td>${r.streak}</td>
            <td>${r.total_gold}</td>
            <td>${r.total_games}</td>
            <td>${devCell}</td>
            <td>
                <div class="actions-cell">
                    <button type="button" class="btn-sm js-stud-sessions" data-id="${esc(r.id)}" data-name="${esc(r.name)}">📊 Прохождения</button>
                    <button type="button" class="btn-sm js-stud-logs" data-id="${esc(r.id)}" data-name="${esc(r.name)}">📜 Логи</button>
                    <button type="button" class="btn-sm js-stud-edit" data-id="${esc(r.id)}">✏️ Изменить</button>
                    <button type="button" class="btn-sm btn-danger js-stud-del" data-id="${esc(r.id)}" data-name="${esc(r.name)}">🗑 Удалить</button>
                </div>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="9" style="padding:18px; color:var(--muted);">Никого не найдено</td></tr>';
}

document.getElementById('studentsTbody').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.classList.contains('js-dev-sessions')) openDeviceSessions(btn.dataset.hash);
    else if (btn.classList.contains('js-stud-sessions')) openStudentSessions(btn.dataset.id, btn.dataset.name);
    else if (btn.classList.contains('js-stud-logs')) openStudentLogs(btn.dataset.id, btn.dataset.name);
    else if (btn.classList.contains('js-stud-edit')) openEditStudent(btn.dataset.id);
    else if (btn.classList.contains('js-stud-del')) deleteStudent(btn.dataset.id, btn.dataset.name);
});

function addStudentRow() {
    const div = document.getElementById('addRows');
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:8px; margin-bottom:6px; flex-wrap:wrap; align-items:center;';
    const classes = adminState.overview ? adminState.overview.classes : [];
    const opts = classes.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
    row.innerHTML = `<input type="text" placeholder="Логин (a1)">
        <input type="text" placeholder="Фамилия Имя">
        <select>${opts}</select>
        <label style="display:flex; align-items:center; gap:4px;"><input type="checkbox"> тест</label>`;
    div.appendChild(row);
}

document.getElementById('addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = [];
    document.querySelectorAll('#addRows > div').forEach(row => {
        const inputs = row.querySelectorAll('input[type=text]');
        const sel = row.querySelector('select');
        const chk = row.querySelector('input[type=checkbox]');
        const id = inputs[0].value.trim();
        const name = inputs[1].value.trim();
        if (id && name) items.push({ id, name, class_name: sel ? sel.value : '', is_test: !!(chk && chk.checked) });
    });
    if (!items.length) return alert('Заполните логин и имя хотя бы для одного ученика');
    try {
        await apiJson('/api/admin/students/bulk', { method: 'POST', body: JSON.stringify({ items }) });
        document.getElementById('addRows').innerHTML = '';
        addStudentRow();
        await loadOverview();
    } catch (err) {
        alert(err.message);
    }
});

function openEditStudent(id) {
    const s = adminState.overview.students.find(x => x.id === id);
    if (!s) return;
    document.getElementById('editStudentTitle').innerText = `Ученик: ${s.id}`;
    document.getElementById('editStudentId').value = s.id;
    document.getElementById('editStudentName').value = s.name;
    document.getElementById('editStudentTest').checked = !!s.is_test;

    const sel = document.getElementById('editStudentClass');
    sel.innerHTML = adminState.overview.classes.map(c =>
        `<option value="${esc(c.name)}">${esc(c.name)}${c.is_test ? ' (тест)' : ''}</option>`
    ).join('');
    sel.value = s.class_name || '';
    openAdminModal('edit-student-modal');
}

document.getElementById('editStudentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editStudentId').value;
    const name = document.getElementById('editStudentName').value.trim();
    const class_name = document.getElementById('editStudentClass').value;
    const is_test = document.getElementById('editStudentTest').checked;
    try {
        await apiJson(`/api/admin/students/${encodeURIComponent(id)}`, {
            method: 'PUT',
            body: JSON.stringify({ name, class_name, is_test })
        });
        closeAdminModal('edit-student-modal');
        await loadOverview();
    } catch (err) {
        alert(err.message);
    }
});

async function deleteStudent(id, name) {
    if (!confirm(`Удалить ученика ${name} (${id}) и всю его историю?`)) return;
    try {
        await apiJson(`/api/admin/students/${encodeURIComponent(id)}`, { method: 'DELETE' });
        await loadOverview();
    } catch (err) {
        alert(err.message);
    }
}

// --- ПРОХОЖДЕНИЯ И УДАЛЕНИЕ ---

function openStudentSessions(studentId, studentName) {
    adminState.sessionsMode = 'student';
    adminState.sessionsStudentId = studentId;
    document.getElementById('sessions-modal-title').innerText = `📊 Прохождения: ${studentName}`;
    document.getElementById('sessFilterDate').value = '';
    document.getElementById('sessFilterDevice').value = '';
    document.getElementById('sessFilterClass').value = '';
    openAdminModal('sessions-modal');
    loadFilteredSessions();
}

function openAllSessionsModal() {
    adminState.sessionsMode = 'all';
    adminState.sessionsStudentId = null;
    document.getElementById('sessions-modal-title').innerText = '📋 Прохождения (проверка античита)';
    document.getElementById('sessFilterDate').value = adminState.overview ? adminState.overview.today : '';
    document.getElementById('sessFilterDevice').value = '';
    document.getElementById('sessFilterClass').value = '';
    openAdminModal('sessions-modal');
    loadFilteredSessions();
}

function openDeviceSessions(deviceHash) {
    closeAdminModal('devices-modal');
    adminState.sessionsMode = 'all';
    adminState.sessionsStudentId = null;
    document.getElementById('sessions-modal-title').innerText = `📱 Прохождения с устройства ${deviceHash.slice(0, 8)}`;
    document.getElementById('sessFilterDate').value = adminState.overview ? adminState.overview.today : '';
    document.getElementById('sessFilterDevice').value = deviceHash;
    document.getElementById('sessFilterClass').value = '';
    openAdminModal('sessions-modal');
    loadFilteredSessions();
}

async function loadFilteredSessions() {
    const params = new URLSearchParams();
    const d = document.getElementById('sessFilterDate').value;
    const dh = document.getElementById('sessFilterDevice').value.trim();
    const cls = document.getElementById('sessFilterClass').value;
    if (adminState.sessionsMode === 'student' && adminState.sessionsStudentId) {
        params.set('studentId', adminState.sessionsStudentId);
    }
    if (d) params.set('date', d);
    if (dh) params.set('deviceHash', dh);
    if (cls) params.set('className', cls);

    try {
        const data = await apiJson(`/api/admin/sessions?${params.toString()}`);
        adminState.currentSessions = data.sessions || [];
        renderSessionsRows();
    } catch (err) {
        alert(err.message);
    }
}

function renderSessionsRows() {
    const topicNames = (adminState.overview && adminState.overview.topicNames) || {};
    const tbody = document.getElementById('sessionsTbody');
    document.getElementById('sessSelectAll').checked = false;

    tbody.innerHTML = adminState.currentSessions.map(s => `<tr>
        <td><input type="checkbox" class="sess-chk" value="${s.id}" onchange="updateSelectedSessionsCount()"></td>
        <td>${esc(s.date)}</td>
        <td style="text-align:left;">${esc(s.student_name || s.student_id)}</td>
        <td>${esc(s.class_name || '—')}</td>
        <td>${esc(topicNames[s.topic_id] || s.topic_id)}</td>
        <td>${s.medal === 'gold' ? '🥇' : '🥈'}</td>
        <td>${s.score ?? '—'}${s.hints_used ? ` (💡${s.hints_used})` : ''}</td>
        <td>${s.device_hash ? `<code>${esc(s.device_hash.slice(0, 8))}</code>` : '—'}</td>
        <td><button type="button" class="btn-sm btn-danger" onclick="deleteOneSession(${s.id})">🗑</button></td>
    </tr>`).join('') || '<tr><td colspan="9" style="padding:16px; color:var(--muted);">Прохождений не найдено</td></tr>';
    updateSelectedSessionsCount();
}

function toggleSelectAllSessions(checked) {
    document.querySelectorAll('.sess-chk').forEach(ch => { ch.checked = checked; });
    updateSelectedSessionsCount();
}

function updateSelectedSessionsCount() {
    const cnt = document.querySelectorAll('.sess-chk:checked').length;
    document.getElementById('sessSelectedCount').innerText = cnt;
}

async function deleteOneSession(id) {
    if (!confirm('Удалить это прохождение? Пересчитаются рейтинг класса, XP и стрик ученика.')) return;
    try {
        await apiJson(`/api/admin/sessions/${id}`, { method: 'DELETE' });
        await Promise.all([loadFilteredSessions(), loadOverview()]);
    } catch (err) {
        alert(err.message);
    }
}

async function bulkDeleteSessions() {
    const ids = [...document.querySelectorAll('.sess-chk:checked')].map(ch => Number(ch.value));
    if (!ids.length) return alert('Выбери хотя бы одно прохождение');
    if (!confirm(`Удалить выбранные прохождения (${ids.length} шт.)? Пересчитаются рейтинг классов, XP и стрики.`)) return;
    try {
        await apiJson('/api/admin/sessions/bulk-delete', {
            method: 'POST',
            body: JSON.stringify({ ids })
        });
        await Promise.all([loadFilteredSessions(), loadOverview()]);
    } catch (err) {
        alert(err.message);
    }
}

// --- ЛОГИ ---

function formatAlmatyTime(ts) {
    if (!ts) return '—';
    const iso = ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z';
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return ts;
    return dt.toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' });
}

async function openStudentLogs(studentId, studentName) {
    document.getElementById('logs-modal-title').innerText = `📜 Логи: ${studentName} (${studentId})`;
    openAdminModal('logs-modal');
    const tbody = document.getElementById('logsTbody');
    tbody.innerHTML = '<tr><td colspan="5">Загрузка...</td></tr>';

    try {
        const data = await apiJson(`/api/admin/students/${encodeURIComponent(studentId)}/logs`);
        const rows = data.logs || [];
        tbody.innerHTML = rows.map(r => {
            const d = r.details || {};
            const mark = d.correct === true ? '✅' : (d.correct === false ? '❌' : '');
            const timeTxt = d.timeSec !== undefined ? `${d.timeSec} сек` : '—';
            const phaseTxt = d.phase ? ` [${d.phase}]` : '';
            const detailTxt = d.input !== undefined && d.input !== ''
                ? `${d.input}${d.topic ? ` (${d.topic}${phaseTxt})` : ''}`
                : (d.topic ? `${d.topic}${phaseTxt}${d.medal ? ' · ' + d.medal : ''}` : JSON.stringify(d));
            return `<tr class="${r.suspicious ? 'cheat-row' : ''}">
                <td>${esc(formatAlmatyTime(r.created_at))}</td>
                <td>${esc(r.action)} ${mark}</td>
                <td>${esc(timeTxt)} ${r.suspicious ? '🚩' : ''}</td>
                <td style="text-align:left; word-break:break-word;">${esc(detailTxt || '—')}</td>
                <td>${r.device_hash ? `<code>${esc(r.device_hash.slice(0, 8))}</code>` : '—'}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="5" style="padding:16px; color:var(--muted);">Логов пока нет</td></tr>';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="color:var(--danger);">${esc(err.message)}</td></tr>`;
    }
}

// --- УСТРОЙСТВА ---

async function openDevicesModal() {
    openAdminModal('devices-modal');
    const tbody = document.getElementById('devicesTbody');
    tbody.innerHTML = '<tr><td colspan="6">Загрузка...</td></tr>';

    try {
        const data = await apiJson('/api/admin/devices');
        document.getElementById('devicesThresholdNote').innerText =
            `Порог подозрения: ${data.threshold} разных учеников с одного устройства за день (тестовые не учитываются).`;
        const list = data.devices || [];
        tbody.innerHTML = list.map(x => {
            const who = (x.names || []).map(n => `${n.name} (${n.cls || '-'})`).join(', ');
            return `<tr class="${x.warn ? 'warn-row' : ''}">
                <td><code>${esc(x.hash.slice(0, 8))}</code>${x.warn ? ' ⚠️' : ''}</td>
                <td>${esc(x.description)}</td>
                <td>${x.count}${x.overlap ? ' · пересечение по времени' : ''}</td>
                <td style="text-align:left;">${esc(who)}</td>
                <td>${esc(x.screen)}</td>
                <td><button type="button" class="btn-sm js-dev-sessions" data-hash="${esc(x.hash)}">Прохождения</button></td>
            </tr>`;
        }).join('') || '<tr><td colspan="6" style="padding:16px; color:var(--muted);">Данных об устройствах за сегодня пока нет</td></tr>';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="color:var(--danger);">${esc(err.message)}</td></tr>`;
    }
}

document.getElementById('devicesTbody').addEventListener('click', (e) => {
    const btn = e.target.closest('.js-dev-sessions');
    if (btn) openDeviceSessions(btn.dataset.hash);
});

async function purgeDevices() {
    if (!confirm('Удалить всю статистику устройств и отпечатки из логов и сессий?')) return;
    try {
        await apiJson('/api/admin/devices/purge', { method: 'POST' });
        await Promise.all([openDevicesModal(), loadOverview()]);
    } catch (err) {
        alert(err.message);
    }
}

// --- КЛАССЫ ---

function openClassesModal() {
    renderClassesList();
    openAdminModal('classes-modal');
}

function renderClassesList() {
    const list = (adminState.overview && adminState.overview.classes) || [];
    document.getElementById('classesList').innerHTML = list.map(c => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid #e2e8f0; border-radius:8px;">
            <b>${esc(c.name)}</b>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:0.9rem;">
                <input type="checkbox" class="js-class-test" data-name="${esc(c.name)}" ${c.is_test ? 'checked' : ''}> тестовый класс
            </label>
        </div>
    `).join('') || '<div style="color:var(--muted);">Классов пока нет</div>';
}

document.getElementById('classesList').addEventListener('change', (e) => {
    const chk = e.target.closest('.js-class-test');
    if (chk) toggleTestClass(chk.dataset.name, chk.checked);
});

async function toggleTestClass(name, isTest) {
    try {
        await apiJson(`/api/admin/classes/${encodeURIComponent(name)}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_test: isTest })
        });
        await loadOverview();
        renderClassesList();
    } catch (err) {
        alert(err.message);
    }
}

document.getElementById('addClassForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = document.getElementById('newClassName');
    const class_name = inp.value.trim();
    if (!class_name) return;
    try {
        await apiJson('/api/admin/classes', { method: 'POST', body: JSON.stringify({ class_name }) });
        inp.value = '';
        await loadOverview();
        renderClassesList();
    } catch (err) {
        alert(err.message);
    }
});

// --- АНАЛИТИКА ОШИБОК ПО ФАЗАМ ---

const PHASE_LABELS = {
    convert: 'Перевод в неправильную дробь',
    flip: 'Переворот делителя / обратная дробь',
    cross: 'Сокращение крест-накрест',
    mul_raw: 'Перемножение остатков',
    reduce: 'Финальное сокращение',
    mixed: 'Выделение целой части',
    den: 'Поиск общего знаменателя',
    nums: 'Приведение числителей',
    borrow: 'Заём 1 у целого числа',
    sum: 'Сложение / вычитание числителей',
    final: 'Вычисление результата',
    answer: 'Прямой ввод ответа'
};

function openAnalyticsModal() {
    openAdminModal('analytics-modal');
    loadErrorAnalytics();
}

async function loadErrorAnalytics() {
    const cls = document.getElementById('analyticsClass').value;
    const days = document.getElementById('analyticsDays').value;
    const tbody = document.getElementById('analyticsTbody');
    const sumEl = document.getElementById('analyticsSummary');
    sumEl.innerText = 'Загрузка...';
    tbody.innerHTML = '';

    const params = new URLSearchParams({ days });
    if (cls) params.set('className', cls);

    try {
        const data = await apiJson(`/api/admin/error-analytics?${params.toString()}`);
        const rateAll = data.totalAnswers ? Math.round((data.totalMistakes / data.totalAnswers) * 100) : 0;
        sumEl.innerText = `Ошибок: ${data.totalMistakes} из ${data.totalAnswers} (${rateAll}%)`;
        tbody.innerHTML = (data.items || []).map(it => {
            const color = it.errorRate >= 40 ? '#dc2626' : (it.errorRate >= 20 ? '#d97706' : '#16a34a');
            return `<tr>
                <td style="text-align:left;"><b>${esc(it.topicTitle)}</b></td>
                <td style="text-align:left;">${esc(PHASE_LABELS[it.phase] || it.phase)}</td>
                <td><b>${it.mistakes}</b></td>
                <td>${it.total}</td>
                <td style="font-weight:bold; color:${color};">${it.errorRate}%</td>
            </tr>`;
        }).join('') || '<tr><td colspan="5" style="padding:16px; color:var(--muted);">Пока недостаточно данных по ответам</td></tr>';
    } catch (err) {
        sumEl.innerText = err.message;
    }
}

// --- ДЕКАДА ШАХМАТ ---

async function openChessAdminModal() {
    openAdminModal('chess-admin-modal');
    const tbody = document.getElementById('chessAdminTbody');
    const sumEl = document.getElementById('chessAdminSummary');
    sumEl.innerText = 'Загрузка...';
    tbody.innerHTML = '';
    try {
        const data = await apiJson('/api/admin/chess');
        sumEl.innerText = `Решили задачу: ${data.totalSolved} из ${data.totalTried} попробовавших`;
        tbody.innerHTML = (data.results || []).map(r => `<tr>
            <td style="text-align:left;">${esc(r.name || r.student_id)}</td>
            <td>${esc(r.class_name || '—')}</td>
            <td>${r.solved ? '✅ Решена' : '⏳ В процессе'}</td>
            <td>${r.attempts || 0}</td>
        </tr>`).join('') || '<tr><td colspan="4" style="padding:16px; color:var(--muted);">Пока нет попыток</td></tr>';
    } catch (err) {
        sumEl.innerText = err.message;
    }
}

// Инициализация
loadOverview().then(() => addStudentRow()).catch(err => {
    document.getElementById('dashboardStats').innerText = `Ошибка загрузки: ${err.message}`;
});
