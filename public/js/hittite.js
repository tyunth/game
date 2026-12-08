let hittiteState = {
    adminMode: false,
    answered: false,
    selectedX: null,
    selectedY: null,
    heatVisible: true,
    heatData: null,
    // Параметры зума и сдвига
    scale: 1,
    tx: 0,
    ty: 0,
    isDragging: false,
    moved: false,
    dragStartX: 0,
    dragStartY: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    listenersBound: false
};

function bindHittiteInteractions() {
    if (hittiteState.listenersBound) return;
    hittiteState.listenersBound = true;

    const wrap = document.getElementById('hittite-map-wrap');
    if (!wrap) return;

    // Зум колёсиком мыши к курсору
    wrap.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = wrap.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const delta = e.deltaY < 0 ? 0.35 : -0.35;
        zoomHittiteAt(delta, cx, cy);
    }, { passive: false });

    // Мышь: перетаскивание и клик
    wrap.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        hittiteState.isDragging = true;
        hittiteState.moved = false;
        hittiteState.dragStartX = e.clientX - hittiteState.tx;
        hittiteState.dragStartY = e.clientY - hittiteState.ty;
        wrap.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
        if (!hittiteState.isDragging) return;
        const nx = e.clientX - hittiteState.dragStartX;
        const ny = e.clientY - hittiteState.dragStartY;
        if (Math.abs(nx - hittiteState.tx) > 5 || Math.abs(ny - hittiteState.ty) > 5) {
            hittiteState.moved = true;
        }
        hittiteState.tx = nx;
        hittiteState.ty = ny;
        applyHittiteTransform();
    });

    window.addEventListener('mouseup', (e) => {
        if (!hittiteState.isDragging) return;
        hittiteState.isDragging = false;
        wrap.style.cursor = 'grab';
        if (!hittiteState.moved) {
            handleHittiteTap(e.clientX, e.clientY);
        }
    });

    // Сенсорный экран: 1 палец — перетаскивание / тап, 2 пальца — pinch-to-zoom
    wrap.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            const t = e.touches[0];
            hittiteState.isDragging = true;
            hittiteState.moved = false;
            hittiteState.dragStartX = t.clientX - hittiteState.tx;
            hittiteState.dragStartY = t.clientY - hittiteState.ty;
        } else if (e.touches.length === 2) {
            hittiteState.isDragging = false;
            hittiteState.moved = true;
            hittiteState.pinchStartDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            hittiteState.pinchStartScale = hittiteState.scale;
        }
    }, { passive: false });

    wrap.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (e.touches.length === 1 && hittiteState.isDragging) {
            const t = e.touches[0];
            const nx = t.clientX - hittiteState.dragStartX;
            const ny = t.clientY - hittiteState.dragStartY;
            if (Math.abs(nx - hittiteState.tx) > 6 || Math.abs(ny - hittiteState.ty) > 6) {
                hittiteState.moved = true;
            }
            hittiteState.tx = nx;
            hittiteState.ty = ny;
            applyHittiteTransform();
        } else if (e.touches.length === 2 && hittiteState.pinchStartDist > 0) {
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const rect = wrap.getBoundingClientRect();
            const midX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
            const midY = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;
            const targetScale = hittiteState.pinchStartScale * (dist / hittiteState.pinchStartDist);
            zoomHittiteAt(targetScale - hittiteState.scale, midX, midY);
        }
    }, { passive: false });

    wrap.addEventListener('touchend', (e) => {
        if (hittiteState.isDragging && !hittiteState.moved && e.changedTouches.length === 1) {
            const t = e.changedTouches[0];
            handleHittiteTap(t.clientX, t.clientY);
        }
        hittiteState.isDragging = false;
    });
}

function clampHittitePan() {
    const wrap = document.getElementById('hittite-map-wrap');
    if (!wrap) return;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    const maxTx = 0;
    const minTx = w - w * hittiteState.scale;
    const maxTy = 0;
    const minTy = h - h * hittiteState.scale;
    hittiteState.tx = Math.min(maxTx, Math.max(minTx, hittiteState.tx));
    hittiteState.ty = Math.min(maxTy, Math.max(minTy, hittiteState.ty));
}

function applyHittiteTransform() {
    clampHittitePan();
    const stage = document.getElementById('hittite-stage');
    if (stage) {
        stage.style.transform = `translate(${hittiteState.tx}px, ${hittiteState.ty}px) scale(${hittiteState.scale})`;
    }
    const lbl = document.getElementById('hittite-zoom-label');
    if (lbl) lbl.innerText = `${Math.round(hittiteState.scale * 100)}%`;
}

function zoomHittiteAt(delta, cx, cy) {
    const prevScale = hittiteState.scale;
    const nextScale = Math.min(4.5, Math.max(1, +(prevScale + delta).toFixed(2)));
    if (nextScale === prevScale) return;

    const ratio = nextScale / prevScale;
    hittiteState.tx = cx - (cx - hittiteState.tx) * ratio;
    hittiteState.ty = cy - (cy - hittiteState.ty) * ratio;
    hittiteState.scale = nextScale;
    applyHittiteTransform();
}

function zoomHittite(delta) {
    const wrap = document.getElementById('hittite-map-wrap');
    if (!wrap) return;
    zoomHittiteAt(delta, wrap.clientWidth / 2, wrap.clientHeight / 2);
}

function resetHittiteZoom() {
    hittiteState.scale = 1;
    hittiteState.tx = 0;
    hittiteState.ty = 0;
    applyHittiteTransform();
}

function openHittiteModal() {
    hittiteState.adminMode = false;
    bindHittiteInteractions();
    resetHittiteZoom();
    document.getElementById('hittite-admin-controls').style.display = 'none';
    document.getElementById('hittite-admin-table-wrap').style.display = 'none';
    document.getElementById('hittite-modal').classList.add('active');

    fetch(`/api/hittite-status/${state.studentId}`)
        .then(r => r.json())
        .then(data => {
            if (data.answered && data.guess) {
                hittiteState.answered = true;
                hittiteState.selectedX = data.guess.x;
                hittiteState.selectedY = data.guess.y;
                showHittiteAnsweredState(data.guess.distance_km, false);
            } else {
                hittiteState.answered = false;
                hittiteState.selectedX = null;
                hittiteState.selectedY = null;
                resetHittiteUI();
            }
        });
}

// ВХОД ИЗ АДМИНКИ: сразу открывает тепловую карту всех учеников
function openHittiteAdminView() {
    hittiteState.adminMode = true;
    hittiteState.answered = true;
    bindHittiteInteractions();
    resetHittiteZoom();
    resetHittiteUI();

    document.getElementById('hittite-modal').classList.add('active');
    document.getElementById('hittite-desc').innerHTML = 'Результаты учеников: где находилось <b>Хеттское царство</b>';
    document.getElementById('hittite-admin-controls').style.display = 'flex';
    document.getElementById('hittite-admin-table-wrap').style.display = 'block';
    document.getElementById('hittite-heat-toggle').style.display = 'block';

    const truePin = document.getElementById('hittite-true-pin');
    truePin.style.left = '53.5%';
    truePin.style.top = '30.5%';
    truePin.style.display = 'block';

    fetch('/api/hittite-heatmap')
        .then(r => r.json())
        .then(data => {
            hittiteState.heatData = data;
            hittiteState.heatVisible = true;

            // Заполняем список классов в фильтре
            const select = document.getElementById('hittite-class-filter');
            const classes = [...new Set(data.points.map(p => p.class_name).filter(Boolean))].sort();
            select.innerHTML = `<option value="ALL">Все классы (${data.points.length})</option>` +
                classes.map(c => `<option value="${c}">${c}</option>`).join('');

            renderHittiteAdminFiltered();
        });
}

function renderHittiteAdminFiltered() {
    if (!hittiteState.heatData) return;
    const filter = document.getElementById('hittite-class-filter').value;
    const filtered = filter === 'ALL'
        ? hittiteState.heatData.points
        : hittiteState.heatData.points.filter(p => p.class_name === filter);

    document.getElementById('hittite-admin-count').innerText = `Ответов: ${filtered.length}`;

    // Отрисовываем тепловую карту по выбранному фильтру
    drawHeatmapCanvas(filtered);

    // Сортируем таблицу от самых точных к самым далёким
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const sorted = [...filtered].sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
    const tbody = document.getElementById('hittite-admin-tbody');
    tbody.innerHTML = sorted.map(p => {
        const badgeColor = p.distance_km <= 250 ? '#1e8449' : (p.distance_km <= 650 ? '#b9770e' : '#64748b');
        return `<tr style="border-top:1px solid #e2e8f0;">
            <td style="padding:6px 10px; font-weight:500;">${esc(p.name || 'Без имени')}</td>
            <td style="padding:6px 10px; color:var(--muted);">${esc(p.class_name || '—')}</td>
            <td style="padding:6px 10px; font-weight:bold; color:${badgeColor};">~${p.distance_km} км</td>
        </tr>`;
    }).join('') || '<tr><td colspan="3" style="padding:10px; text-align:center; color:var(--muted);">Пока нет ответов</td></tr>';
}

function closeHittiteModal() {
    document.getElementById('hittite-modal').classList.remove('active');
}

function resetHittiteUI() {
    document.getElementById('hittite-desc').innerHTML = 'Нажми на карту там, где, по твоему мнению, находилось <b>Хеттское царство</b>:';
    document.getElementById('hittite-user-pin').style.display = 'none';
    document.getElementById('hittite-true-pin').style.display = 'none';
    document.getElementById('hittite-result-box').style.display = 'none';
    document.getElementById('hittite-submit-btn').style.display = 'none';
    document.getElementById('hittite-heat-toggle').style.display = 'none';
    const canvas = document.getElementById('hittite-heat-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}

function handleHittiteTap(clientX, clientY) {
    if (hittiteState.answered || hittiteState.adminMode) return;
    const wrap = document.getElementById('hittite-map-wrap');
    const rect = wrap.getBoundingClientRect();

    // Пересчитываем координаты клика с учётом текущего зума и сдвига
    const stageX = (clientX - rect.left - hittiteState.tx) / hittiteState.scale;
    const stageY = (clientY - rect.top - hittiteState.ty) / hittiteState.scale;

    const xPct = +((stageX / rect.width) * 100).toFixed(2);
    const yPct = +((stageY / rect.height) * 100).toFixed(2);
    if (xPct < 0 || xPct > 100 || yPct < 0 || yPct > 100) return;

    hittiteState.selectedX = xPct;
    hittiteState.selectedY = yPct;

    const pin = document.getElementById('hittite-user-pin');
    pin.style.left = `${xPct}%`;
    pin.style.top = `${yPct}%`;
    pin.style.display = 'block';

    document.getElementById('hittite-submit-btn').style.display = 'block';
}

function submitHittiteGuess() {
    if (hittiteState.answered || hittiteState.selectedX === null) return;
    const btn = document.getElementById('hittite-submit-btn');
    btn.disabled = true;

    fetch('/api/hittite-guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            studentId: state.studentId,
            x: hittiteState.selectedX,
            y: hittiteState.selectedY
        })
    })
    .then(r => r.json())
    .then(res => {
        btn.disabled = false;
        if (!res.success) return;
        hittiteState.answered = true;
        const unlocked = Array.isArray(res.newAchievements) ? res.newAchievements : [];
        if (unlocked.length && typeof state !== 'undefined') {
            state.achievements = [...new Set([...(state.achievements || []), ...unlocked])];
        }
        if (res.isNew && typeof loadProgress === 'function') loadProgress();
        showHittiteAnsweredState(res.distanceKm, res.isNew, unlocked);
    })
    .catch(() => { btn.disabled = false; });
}

function showHittiteAnsweredState(distanceKm, isNew, newAchievements = []) {
    document.getElementById('hittite-submit-btn').style.display = 'none';
    document.getElementById('hittite-heat-toggle').style.display = 'block';
    document.getElementById('hittite-desc').innerHTML = 'Твой выбор зафиксирован! Сравни с реальным расположением и ответами других ребят:';

    const userPin = document.getElementById('hittite-user-pin');
    userPin.style.left = `${hittiteState.selectedX}%`;
    userPin.style.top = `${hittiteState.selectedY}%`;
    userPin.style.display = 'block';

    const truePin = document.getElementById('hittite-true-pin');
    truePin.style.left = '53.5%';
    truePin.style.top = '30.5%';
    truePin.style.display = 'block';

    let verdict = '';
    if (distanceKm <= 250) verdict = '🎯 Прямо в яблочко! Ты точно знаешь, где Малая Азия (Анатолия)!';
    else if (distanceKm <= 650) verdict = `👏 Очень близко! Промах всего на ~${distanceKm} км.`;
    else verdict = `🧭 Твоя точка в ~${distanceKm} км от столицы хеттов (Хаттусы).`;

    const xpNote = isNew ? '<div style="color:var(--success); font-weight:bold; margin-top:4px;">+30 XP за участие в декаде!</div>' : '';
    const achNames = newAchievements.map(id => typeof achName === 'function' ? achName(id) : id);
    const achNote = achNames.length ? `<div style="color:var(--primary); font-weight:bold; margin-top:4px;">🏆 Новая награда: ${achNames.join(', ')}</div>` : '';
    const resBox = document.getElementById('hittite-result-box');
    resBox.innerHTML = `<div>${verdict}</div>${xpNote}${achNote}`;
    resBox.style.display = 'block';

    loadAndDrawHeatmap();
}

function loadAndDrawHeatmap() {
    fetch('/api/hittite-heatmap')
        .then(r => r.json())
        .then(data => {
            hittiteState.heatData = data;
            hittiteState.heatVisible = true;
            drawHeatmapCanvas(data.points);
        });
}

function drawHeatmapCanvas(pointsList) {
    const canvas = document.getElementById('hittite-heat-canvas');
    const img = document.getElementById('hittite-img');
    if (!canvas || !img) return;

    const pts = pointsList || (hittiteState.heatData ? hittiteState.heatData.points : []);
    // Высокое внутреннее разрешение канваса, чтобы при 400% зуме пятна не мылились
    const w = 1200;
    const h = Math.round(w * ((img.naturalHeight || 950) / (img.naturalWidth || 1600)));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (!hittiteState.heatVisible) return;

    const radius = Math.round(w * 0.032);
    pts.forEach(pt => {
        const px = (pt.x / 100) * w;
        const py = (pt.y / 100) * h;

        const grad = ctx.createRadialGradient(px, py, 3, px, py, radius);
        grad.addColorStop(0, 'rgba(231, 76, 60, 0.58)');
        grad.addColorStop(0.5, 'rgba(243, 156, 18, 0.3)');
        grad.addColorStop(1, 'rgba(241, 196, 15, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
    });
}

function toggleHittiteHeatmap() {
    hittiteState.heatVisible = !hittiteState.heatVisible;
    const btn = document.getElementById('hittite-heat-toggle');
    btn.innerText = hittiteState.heatVisible ? '🙈 Скрыть тепловую карту' : '🔥 Тепловая карта';
    if (hittiteState.adminMode) renderHittiteAdminFiltered();
    else drawHeatmapCanvas();
}