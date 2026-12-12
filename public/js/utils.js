window.TOPICS = window.TOPICS || {};

function getGCD(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    return b === 0 ? a : getGCD(b, a % b);
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function fmtMixedHTML(w, n, d) {
    if (n === 0) return `<span class="frac-whole">${w}</span>`;
    if (w > 0) {
        return `<span class="frac-whole">${w}</span><span class="frac-part"><span class="frac-num">${n}</span><span class="frac-den">${d}</span></span>`;
    }
    return `<span class="frac-part"><span class="frac-num">${n}</span><span class="frac-den">${d}</span></span>`;
}

function generateFractionSVG(numerator, denominator, type, interactive = false) {
    let svg = '';
    if (type === 'circle') {
        svg = `<svg viewBox="-100 -100 200 200" style="width:100%; height:100%; transform: rotate(-90deg);">`;
        for (let i = 0; i < denominator; i++) {
            const startAngle = (i / denominator) * Math.PI * 2;
            const endAngle = ((i + 1) / denominator) * Math.PI * 2;
            const x1 = Math.cos(startAngle) * 98, y1 = Math.sin(startAngle) * 98;
            const x2 = Math.cos(endAngle) * 98, y2 = Math.sin(endAngle) * 98;
            const largeArc = denominator === 1 ? 1 : 0;
            const filled = (!interactive && i < numerator) ? 'filled' : '';
            const path = `M 0 0 L ${x1} ${y1} A 98 98 0 ${largeArc} 1 ${x2} ${y2} Z`;
            svg += `<path d="${path}" class="svg-part ${filled}" ${interactive ? 'onclick="this.classList.toggle(\'filled\')"' : ''}></path>`;
        }
        svg += `</svg>`;
    } else {
        const w = 200, h = 60, partW = w / denominator;
        svg = `<svg viewBox="0 0 ${w} ${h}" style="width:100%; height:100%;">`;
        for (let i = 0; i < denominator; i++) {
            const filled = (!interactive && i < numerator) ? 'filled' : '';
            svg += `<rect x="${i * partW}" y="0" width="${partW}" height="${h}" class="svg-part ${filled}" ${interactive ? 'onclick="this.classList.toggle(\'filled\')"' : ''}></rect>`;
        }
        svg += `</svg>`;
    }
    return svg;
}

function pickGoodDenominators(maxLcm = 60) {
    const pool = [6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 28, 30, 32, 36, 40, 42, 45, 48, 60].filter(x => x <= maxLcm);
    const lcm = pool[randomInt(0, pool.length - 1)];
    const divs = [];
    for (let i = 2; i < lcm; i++) if (lcm % i === 0) divs.push(i);
    for (let attempt = 0; attempt < 50; attempt++) {
        const d1 = divs[randomInt(0, divs.length - 1)];
        const d2 = (Math.random() < 0.2) ? lcm : divs[randomInt(0, divs.length - 1)];
        if (d1 !== d2 && (d1 * d2) / getGCD(d1, d2) === lcm) return [d1, d2, lcm];
    }
    return [4, 6, 12];
}

// Общие хелперы для многошаговых тем с дробями (mixed_add, mult_full, div_full)
const FracHelper = {
    setFocus(workId, prefix, field) {
        state.inputFocus = field;
        state.currentInput = '';
        document.querySelectorAll(`#${workId} .input-active`).forEach(e => e.classList.remove('input-active'));
        const el = document.getElementById(`${prefix}-${field}`);
        if (el) el.classList.add('input-active');
    },

    formatReduced(totalNum, den) {
        const g = getGCD(totalNum, den);
        const rn = totalNum / g, rd = den / g;
        const w = Math.floor(rn / rd), rem = rn % rd;
        if (rem === 0) return `${w}`;
        return w > 0 ? `${w} ${rem}/${rd}` : `${rem}/${rd}`;
    },

    renderReduce(t, box, { workId, prefix, title }) {
        t.userFinN = null;
        t.userFinD = null;
        state.inputFocus = 'fn';
        const rawW = t.rawW || 0;
        const rawPreview = fmtMixedHTML(rawW, t.rawN, t.rawD);
        const fixedWhole = rawW > 0 ? `<span class="frac-whole" style="font-size:2.2rem;">${rawW}</span>` : '';

        box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                ${title}
            </div>
            <div class="frac-block" style="font-size:2rem; align-items:center;">
                ${rawPreview} <span style="margin:0 10px;">=</span>
                ${fixedWhole}
                <div class="input-frac" style="font-size:1.6rem;">
                    <div class="input-num input-active" id="${prefix}-fn" onclick="FracHelper.setFocus('${workId}','${prefix}','fn')" style="min-width:52px; min-height:44px;">?</div>
                    <div class="input-den" id="${prefix}-fd" onclick="FracHelper.setFocus('${workId}','${prefix}','fd')" style="min-width:52px; min-height:44px;">?</div>
                </div>
            </div>`;
    },

    renderMixed(t, box, { workId, prefix }) {
        const exactWhole = (t.rawN % t.rawD === 0);
        const rawW = t.rawW || 0;
        const rawPreview = fmtMixedHTML(rawW, t.rawN, t.rawD);
        t.userFinW = null;
        t.userFinN = exactWhole ? 0 : null;
        state.inputFocus = 'fw';

        if (exactWhole) {
            box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                    ✅ Числитель делится на знаменатель нацело! Введи целое число:
                </div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${rawPreview} <span style="margin:0 10px;">=</span>
                    <div class="input-whole input-active" id="${prefix}-fw" style="min-width:60px; min-height:52px; font-size:1.8rem;">?</div>
                </div>`;
        } else {
            box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                    ✅ Теперь выдели целую часть:
                </div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${rawPreview} <span style="margin:0 10px;">=</span>
                    <div class="input-whole input-active" id="${prefix}-fw" onclick="FracHelper.setFocus('${workId}','${prefix}','fw')" style="min-width:55px; min-height:52px; font-size:1.7rem; margin-right:6px;">?</div>
                    <div class="input-frac" style="font-size:1.5rem;">
                        <div class="input-num" id="${prefix}-fn" onclick="FracHelper.setFocus('${workId}','${prefix}','fn')" style="min-width:48px; min-height:40px;">?</div>
                        <div class="frac-den" style="min-width:48px; min-height:40px; color:var(--text);">${t.rawD}</div>
                    </div>
                </div>`;
        }
    },

    onFinalNum(t, prefix) {
        const el = document.getElementById(`${prefix}-${state.inputFocus}`);
        if (el) el.innerText = state.currentInput;
        if (state.inputFocus === 'fw') t.userFinW = parseInt(state.currentInput);
        if (state.inputFocus === 'fn') t.userFinN = parseInt(state.currentInput);
        if (state.inputFocus === 'fd') t.userFinD = parseInt(state.currentInput);
    },

    onFinalClear(t, prefix, allowClearDen = true) {
        const el = document.getElementById(`${prefix}-${state.inputFocus}`);
        if (el) el.innerText = '?';
        if (state.inputFocus === 'fw') t.userFinW = null;
        if (state.inputFocus === 'fn') t.userFinN = null;
        if (state.inputFocus === 'fd' && allowClearDen) t.userFinD = null;
    },

    enterReduce(t, topic, workId, prefix) {
        if (t.userFinN === null || t.userFinD === null) {
            if (t.userFinN !== null && t.userFinD === null) this.setFocus(workId, prefix, 'fd');
            return;
        }
        const g = getGCD(t.rawN, t.rawD);
        const expN = t.rawN / g, expD = t.rawD / g;
        if (t.userFinN !== expN || t.userFinD !== expD) return handleResult(false, `${t.userFinN}/${t.userFinD}`);

        t.rawN = expN;
        t.rawD = expD;
        if (t.rawN >= t.rawD) {
            t.phase = 'mixed';
            topic.render(t);
            return;
        }
        const rawW = t.rawW || 0;
        const ansStr = rawW > 0 ? `${rawW} ${expN}/${expD}` : `${expN}/${expD}`;
        return handleResult(true, ansStr);
    },

    enterMixed(t, workId, prefix) {
        const rawW = t.rawW || 0;
        const expW = rawW + Math.floor(t.rawN / t.rawD);
        const expN = t.rawN % t.rawD;
        if (expN === 0) {
            if (t.userFinW === null) return;
            return handleResult(t.userFinW === expW, `${t.userFinW}`);
        }
        if (t.userFinW === null || t.userFinN === null) {
            if (t.userFinW !== null && t.userFinN === null) this.setFocus(workId, prefix, 'fn');
            return;
        }
        const isOk = (t.userFinW === expW && t.userFinN === expN);
        return handleResult(isOk, `${t.userFinW} ${t.userFinN}/${t.rawD}`);
    },

    trackCrossSniper(a, b, div) {
        if (div === getGCD(a, b)) {
            state.sniperCount = (state.sniperCount || 0) + 1;
            if (state.sniperCount >= 3 && !state.sessionFlags.includes('cross_sniper')) {
                state.sessionFlags.push('cross_sniper');
            }
        }
    },

    getPhaseHint(t) {
        if (!t) return '';
        if (t.phase === 'convert') return 'Переведи смешанное число в неправильную дробь: целое × знаменатель + числитель.';
        if (t.phase === 'flip') return 'Замени деление на умножение и переверни вторую дробь (для натурального числа n это 1/n).';
        if (t.phase === 'cross') return 'Нажми на одно верхнее и одно нижнее число, затем введи их общий делитель.';
        if (t.phase === 'mul_raw') {
            return (t.state && t.state.d0 === 1 && t.state.d1 === 1)
                ? 'В знаменателе осталась 1 — просто перемножь числители!'
                : 'Перемножь оставшиеся числа: числитель на числитель, знаменатель на знаменатель.';
        }
        if (t.phase === 'reduce') return `Найди общий делитель для ${t.rawN} и ${t.rawD} и сократи дробь.`;
        if (t.phase === 'mixed') {
            return (t.rawN % t.rawD === 0)
                ? `Раздели ${t.rawN} на ${t.rawD} нацело.`
                : `Раздели ${t.rawN} на ${t.rawD}: частное — целая часть, остаток — в числитель.`;
        }
        return t.hint || '';
    }
};