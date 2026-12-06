let hittiteState = {
    answered: false,
    selectedX: null,
    selectedY: null,
    heatVisible: true,
    heatData: null
};

function openHittiteModal() {
    document.getElementById('hittite-modal').classList.add('active');
    const wrap = document.getElementById('hittite-map-wrap');
    wrap.onclick = onHittiteMapClick;

    // Проверяем, отвечал ли уже этот ученик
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
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function onHittiteMapClick(e) {
    if (hittiteState.answered) return;
    const wrap = document.getElementById('hittite-map-wrap');
    const rect = wrap.getBoundingClientRect();
    const xPct = +(((e.clientX - rect.left) / rect.width) * 100).toFixed(2);
    const yPct = +(((e.clientY - rect.top) / rect.height) * 100).toFixed(2);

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
        if (res.isNew) loadProgress(); // Обновляем XP на верхней панели
        showHittiteAnsweredState(res.distanceKm, res.isNew);
    })
    .catch(() => { btn.disabled = false; });
}

function showHittiteAnsweredState(distanceKm, isNew) {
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
    const resBox = document.getElementById('hittite-result-box');
    resBox.innerHTML = `<div>${verdict}</div>${xpNote}`;
    resBox.style.display = 'block';

    loadAndDrawHeatmap();
}

function loadAndDrawHeatmap() {
    fetch('/api/hittite-heatmap')
        .then(r => r.json())
        .then(data => {
            hittiteState.heatData = data;
            hittiteState.heatVisible = true;
            drawHeatmapCanvas();
        });
}

function drawHeatmapCanvas() {
    const canvas = document.getElementById('hittite-heat-canvas');
    const img = document.getElementById('hittite-img');
    if (!canvas || !img || !hittiteState.heatData) return;

    const w = img.clientWidth || 600;
    const h = img.clientHeight || 350;
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (!hittiteState.heatVisible) return;

    const radius = Math.max(18, Math.round(w * 0.045));
    hittiteState.heatData.points.forEach(pt => {
        const px = (pt.x / 100) * w;
        const py = (pt.y / 100) * h;

        const grad = ctx.createRadialGradient(px, py, 2, px, py, radius);
        grad.addColorStop(0, 'rgba(231, 76, 60, 0.55)');
        grad.addColorStop(0.5, 'rgba(243, 156, 18, 0.28)');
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
    drawHeatmapCanvas();
}