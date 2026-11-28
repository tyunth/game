window.TOPICS['fraction_mult_full'] = {
    id: 'fraction_mult_full',
    tasksPerSession: 3,
    theory: '<b>Умножение дробей и смешанных чисел:</b><br>1. Если есть смешанные числа — переведи их в неправильные дроби.<br>2. Если есть натуральное число — оно идёт сразу в числитель.<br>3. Запиши под общую черту и <b>сократи крест-накрест</b>.<br>4. Перемножь остатки, при необходимости сократи и выдели целую часть.',
    generate() {
        if (!state.multQueue || state.multQueue.length === 0) {
            state.multQueue = ['frac_frac', 'nat_mixed', 'mixed_mixed'].sort(() => Math.random() - 0.5);
        }
        const mode = state.multQueue.pop();

        let w0 = 0, rem0 = 0, d0 = 1, w1 = 0, rem1 = 0, d1 = 1;
        let n0 = 1, n1 = 1;

        if (mode === 'frac_frac') {
            let bN0 = randomInt(1, 5), bD1 = randomInt(1, 5); while (getGCD(bN0, bD1) !== 1) bD1 = randomInt(1, 5);
            let bN1 = randomInt(1, 5), bD0 = randomInt(1, 5); while (getGCD(bN1, bD0) !== 1) bD0 = randomInt(1, 5);
            const m1 = randomInt(2, 5), m2 = randomInt(2, 5);
            d0 = bD0 * m2; d1 = bD1 * m1;
            n0 = bN0 * m1; n1 = bN1 * m2;
            if (n0 >= d0) n0 = Math.max(1, d0 - 1);
            if (n1 >= d1) n1 = Math.max(1, d1 - 1);
            rem0 = n0; rem1 = n1;
        } else if (mode === 'nat_mixed') {
            const m1 = randomInt(2, 5);
            const bN0 = randomInt(1, 5);
            let bD1 = randomInt(2, 5); while (getGCD(bN0, bD1) !== 1) bD1 = randomInt(2, 5);
            d0 = 1; n0 = bN0 * m1; w0 = n0;
            d1 = bD1 * m1;
            n1 = d1 + randomInt(1, d1 - 1);
            w1 = Math.floor(n1 / d1); rem1 = n1 % d1;
            if (Math.random() > 0.5) {
                [w0, rem0, d0, n0, w1, rem1, d1, n1] = [w1, rem1, d1, n1, w0, rem0, d0, n0];
            }
        } else {
            // Смешанное * смешанное: гарантируем ненулевой остаток (rem > 0) и сокращение крест-накрест
            let guard = 0;
            do {
                let bN0 = randomInt(1, 5), bD1 = randomInt(2, 5); while (getGCD(bN0, bD1) !== 1) bD1 = randomInt(2, 5);
                let bN1 = randomInt(1, 5), bD0 = randomInt(2, 5); while (getGCD(bN1, bD0) !== 1) bD0 = randomInt(2, 5);
                const m1 = randomInt(2, 5), m2 = randomInt(2, 5);

                d0 = bD0 * m2;
                n0 = bN0 * m1;
                if (n0 <= d0) n0 += d0 * randomInt(1, 2);
                w0 = Math.floor(n0 / d0); rem0 = n0 % d0;

                d1 = bD1 * m1;
                n1 = bN1 * m2;
                if (n1 <= d1) n1 += d1 * randomInt(1, 2);
                w1 = Math.floor(n1 / d1); rem1 = n1 % d1;
            } while ((rem0 === 0 || rem1 === 0) && ++guard < 60);
        }

        const conv0 = (w0 > 0 && d0 > 1);
        const conv1 = (w1 > 0 && d1 > 1);
        const needsConvert = (conv0 || conv1);

        const fmtFactor = (w, rem, d) => {
            if (d === 1) return `<span class="frac-whole">${w}</span>`;
            if (w > 0) return `<span class="frac-whole">${w}</span><span class="frac-part"><span class="frac-num">${rem}</span><span class="frac-den">${d}</span></span>`;
            return `<span class="frac-part"><span class="frac-num">${rem}</span><span class="frac-den">${d}</span></span>`;
        };

        return {
            mode, w0, rem0, d0, w1, rem1, d1, conv0, conv1,
            state: { n0, n1, d0, d1 },
            phase: needsConvert ? 'convert' : 'cross',
            sel: [],
            userConv0: null, userConv1: null,
            userFinW: null, userFinN: null, userFinD: null,
            rawN: null, rawD: null,
            text: 'Выполни умножение:',
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div class="frac-block" style="font-size:2.1rem; margin-bottom:12px;">
                    ${fmtFactor(w0, rem0, d0)} <span style="margin:0 10px;">×</span> ${fmtFactor(w1, rem1, d1)}
                </div>
                <div id="mf-work" style="width:100%; display:flex; flex-direction:column; align-items:center;"></div>
            </div>`,
            hint: needsConvert
                ? 'Переведи смешанное число в неправильную дробь: целое × знаменатель + числитель.'
                : 'Нажми на любое верхнее и любое нижнее число, чтобы сократить их на общий делитель.'
        };
    },
    render(t) {
        const box = document.getElementById('mf-work');
        state.currentInput = '';

        if (t.phase === 'convert') {
            t.userConv0 = t.conv0 ? null : t.state.n0;
            t.userConv1 = t.conv1 ? null : t.state.n1;
            state.inputFocus = t.conv0 ? 'c0' : 'c1';

            const f0 = t.conv0
                ? `<span class="frac-part"><div class="input-num ${state.inputFocus === 'c0' ? 'input-active' : ''}" id="inp-mf-c0" onclick="setMultFullFocus('c0')" style="min-width:52px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.d0}</div></span>`
                : (t.d0 === 1 ? `<span class="frac-whole" style="font-size:2rem;">${t.w0}</span>` : `<span class="frac-part"><span class="frac-num">${t.state.n0}</span><span class="frac-den">${t.d0}</span></span>`);

            const f1 = t.conv1
                ? `<span class="frac-part"><div class="input-num ${state.inputFocus === 'c1' ? 'input-active' : ''}" id="inp-mf-c1" onclick="setMultFullFocus('c1')" style="min-width:52px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.d1}</div></span>`
                : (t.d1 === 1 ? `<span class="frac-whole" style="font-size:2rem;">${t.w1}</span>` : `<span class="frac-part"><span class="frac-num">${t.state.n1}</span><span class="frac-den">${t.d1}</span></span>`);

            box.innerHTML = `<div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px;">Шаг 1: Переведи смешанное число в неправильную дробь</div>
                <div class="frac-block" style="font-size:2rem;">
                    ${f0} <span style="margin:0 10px;">×</span> ${f1}
                </div>`;
        } else if (t.phase === 'cross') {
            const canReduce = !(getGCD(t.state.n0, t.state.d0) === 1 && getGCD(t.state.n0, t.state.d1) === 1 && getGCD(t.state.n1, t.state.d0) === 1 && getGCD(t.state.n1, t.state.d1) === 1);
            if (!canReduce) {
                t.phase = 'mul_raw';
                this.render(t);
                return;
            }
            const denHtml = t.state.d0 === 1
                ? `<span class="cross-el" id="mf-d1" onclick="selMultCross('d1')">${t.state.d1}</span>`
                : (t.state.d1 === 1
                    ? `<span class="cross-el" id="mf-d0" onclick="selMultCross('d0')">${t.state.d0}</span>`
                    : `<span class="cross-el" id="mf-d0" onclick="selMultCross('d0')">${t.state.d0}</span> × <span class="cross-el" id="mf-d1" onclick="selMultCross('d1')">${t.state.d1}</span>`);

            box.innerHTML = `<div style="font-size:0.9rem; color:var(--muted); margin-bottom:10px; text-align:center;">Нажми на верхнее и нижнее число, чтобы сократить</div>
                <div class="frac-block" style="font-size:2.4rem; margin-bottom:10px; white-space:nowrap;">
                    <span class="frac-part"><span class="frac-num">
                        <span class="cross-el" id="mf-n0" onclick="selMultCross('n0')">${t.state.n0}</span> × <span class="cross-el" id="mf-n1" onclick="selMultCross('n1')">${t.state.n1}</span>
                    </span><span class="frac-den">${denHtml}</span></span>
                </div>
                <div id="mf-cross-action" style="display:none; font-size:1rem; color:var(--primary); font-weight:bold; text-align:center;">
                    На сколько сократим?<br>
                    <div class="input-active" id="inp-mf-div" style="margin:8px auto; width:70px; height:48px; font-size:1.7rem; display:flex; justify-content:center; align-items:center; border:2px dashed var(--primary); border-radius:10px; background:#eff6ff;">?</div>
                </div>`;
        } else if (t.phase === 'mul_raw') {
            const isWholeOnly = (t.state.d0 === 1 && t.state.d1 === 1);
            if (isWholeOnly) {
                // В знаменателе осталась 1 -> показываем одно поле ввода только для целой части
                t.userFinW = null; t.userFinN = 0; t.userFinD = 1;
                state.inputFocus = 'fw';
                box.innerHTML = `<div style="font-size:0.95rem; color:var(--success); font-weight:bold; margin-bottom:8px;">В знаменателе осталась 1! Перемножь числители:</div>
                    <div class="frac-block" style="font-size:2.2rem; align-items:center;">
                        <span>${t.state.n0} × ${t.state.n1}</span>
                        <span style="margin:0 10px;">=</span>
                        <div class="input-whole input-active" id="inp-mf-fw" style="min-width:65px; min-height:55px; font-size:1.9rem;">?</div>
                    </div>`;
            } else {
                t.userFinN = null; t.userFinD = null;
                state.inputFocus = 'fn';
                const denText = t.state.d0 === 1 ? `${t.state.d1}` : (t.state.d1 === 1 ? `${t.state.d0}` : `${t.state.d0} × ${t.state.d1}`);
                box.innerHTML = `<div style="font-size:0.95rem; color:var(--success); font-weight:bold; margin-bottom:8px;">Перемножь остатки:</div>
                    <div class="frac-block" style="font-size:2.2rem;">
                        <span class="frac-part"><span class="frac-num">${t.state.n0} × ${t.state.n1}</span><span class="frac-den">${denText}</span></span>
                        <span style="margin:0 10px;">=</span>
                        <div class="input-frac" style="font-size:1.8rem;">
                            <div class="input-num input-active" id="inp-mf-fn" onclick="setMultFullFocus('fn')" style="min-width:55px; min-height:46px;">?</div>
                            <div class="input-den" id="inp-mf-fd" onclick="setMultFullFocus('fd')" style="min-width:55px; min-height:46px;">?</div>
                        </div>
                    </div>`;
            }
        } else if (t.phase === 'reduce') {
            t.userFinN = null; t.userFinD = null;
            state.inputFocus = 'fn';
            box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                    ✅ Умножено верно! Сначала сократи дробь:
                </div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    <span class="frac-part"><span class="frac-num">${t.rawN}</span><span class="frac-den">${t.rawD}</span></span>
                    <span style="margin:0 10px;">=</span>
                    <div class="input-frac" style="font-size:1.6rem;">
                        <div class="input-num input-active" id="inp-mf-fn" onclick="setMultFullFocus('fn')" style="min-width:52px; min-height:44px;">?</div>
                        <div class="input-den" id="inp-mf-fd" onclick="setMultFullFocus('fd')" style="min-width:52px; min-height:44px;">?</div>
                    </div>
                </div>`;
        } else if (t.phase === 'mixed') {
            const exactWhole = (t.rawN % t.rawD === 0);
            t.userFinW = null; t.userFinN = exactWhole ? 0 : null;
            state.inputFocus = 'fw';

            if (exactWhole) {
                // Делится нацело -> одно поле ввода только для целой части
                box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                        ✅ Числитель делится на знаменатель нацело! Введи целое число:
                    </div>
                    <div class="frac-block" style="font-size:2rem; align-items:center;">
                        <span class="frac-part"><span class="frac-num">${t.rawN}</span><span class="frac-den">${t.rawD}</span></span>
                        <span style="margin:0 10px;">=</span>
                        <div class="input-whole input-active" id="inp-mf-fw" style="min-width:60px; min-height:52px; font-size:1.8rem;">?</div>
                    </div>`;
            } else {
                box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                        ✅ Теперь выдели целую часть:
                    </div>
                    <div class="frac-block" style="font-size:2rem; align-items:center;">
                        <span class="frac-part"><span class="frac-num">${t.rawN}</span><span class="frac-den">${t.rawD}</span></span>
                        <span style="margin:0 10px;">=</span>
                        <div class="input-whole input-active" id="inp-mf-fw" onclick="setMultFullFocus('fw')" style="min-width:52px; min-height:52px; font-size:1.7rem; margin-right:6px;">?</div>
                        <div class="input-frac" style="font-size:1.5rem;">
                            <div class="input-num" id="inp-mf-fn" onclick="setMultFullFocus('fn')" style="min-width:48px; min-height:40px;">?</div>
                            <div class="frac-den" style="min-width:48px; min-height:40px; color:var(--text);">${t.rawD}</div>
                        </div>
                    </div>`;
            }
        }
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        if (t.phase === 'convert') {
            document.getElementById(`inp-mf-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'c0') t.userConv0 = parseInt(state.currentInput);
            else t.userConv1 = parseInt(state.currentInput);
        } else if (t.phase === 'cross') {
            document.getElementById('inp-mf-div').innerText = state.currentInput;
        } else if (['mul_raw', 'reduce', 'mixed'].includes(t.phase)) {
            document.getElementById(`inp-mf-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'fw') t.userFinW = parseInt(state.currentInput);
            if (state.inputFocus === 'fn') t.userFinN = parseInt(state.currentInput);
            if (state.inputFocus === 'fd') t.userFinD = parseInt(state.currentInput);
        }
    },
    onClear(t) {
        const el = document.getElementById(t.phase === 'cross' ? 'inp-mf-div' : `inp-mf-${state.inputFocus}`);
        if (el) el.innerText = '?';
        if (t.phase === 'convert') {
            if (state.inputFocus === 'c0' && t.conv0) t.userConv0 = null;
            if (state.inputFocus === 'c1' && t.conv1) t.userConv1 = null;
        }
        if (['mul_raw', 'reduce', 'mixed'].includes(t.phase)) {
            if (state.inputFocus === 'fw') t.userFinW = null;
            if (state.inputFocus === 'fn') t.userFinN = null;
            if (state.inputFocus === 'fd') t.userFinD = null;
        }
    },
    onEnter(t) {
        const val = state.currentInput;
        if (t.phase === 'convert') {
            if (t.userConv0 === null || t.userConv1 === null) {
                if (t.userConv0 !== null && t.userConv1 === null) setMultFullFocus('c1');
                return;
            }
            if (t.userConv0 !== t.state.n0 || t.userConv1 !== t.state.n1) return handleResult(false, `${t.userConv0}, ${t.userConv1}`);
            t.phase = 'cross';
            this.render(t);
            return;
        }
        if (t.phase === 'cross') {
            const div = parseInt(val);
            if (!div || div <= 1 || t.sel.length !== 2) return handleResult(false, val);
            const p0 = t.sel[0], p1 = t.sel[1];
            if (t.state[p0] % div !== 0 || t.state[p1] % div !== 0) return handleResult(false, val);

            t.state[p0] /= div; t.state[p1] /= div;
            t.sel = []; state.currentInput = '';
            this.render(t);
            return;
        }
        if (t.phase === 'mul_raw') {
            const expN = t.state.n0 * t.state.n1, expD = t.state.d0 * t.state.d1;
            if (expD === 1) {
                if (t.userFinW === null) return;
                return handleResult(t.userFinW === expN, `${t.userFinW}`);
            }

            if (t.userFinN === null || t.userFinD === null) {
                if (t.userFinN !== null && t.userFinD === null) setMultFullFocus('fd');
                return;
            }
            if (t.userFinN !== expN || t.userFinD !== expD) return handleResult(false, `${t.userFinN}/${t.userFinD}`);

            t.rawN = expN; t.rawD = expD;
            const g = getGCD(t.rawN, t.rawD);
            if (g > 1) {
                t.phase = 'reduce';
                this.render(t);
                return;
            }
            if (t.rawN >= t.rawD) {
                t.phase = 'mixed';
                this.render(t);
                return;
            }
            return handleResult(true, `${expN}/${expD}`);
        }
        if (t.phase === 'reduce') {
            if (t.userFinN === null || t.userFinD === null) {
                if (t.userFinN !== null && t.userFinD === null) setMultFullFocus('fd');
                return;
            }
            const g = getGCD(t.rawN, t.rawD);
            const expN = t.rawN / g, expD = t.rawD / g;
            if (t.userFinN !== expN || t.userFinD !== expD) return handleResult(false, `${t.userFinN}/${t.userFinD}`);

            t.rawN = expN; t.rawD = expD;
            if (t.rawN >= t.rawD) {
                t.phase = 'mixed';
                this.render(t);
                return;
            }
            return handleResult(true, `${expN}/${expD}`);
        }
        if (t.phase === 'mixed') {
            const expW = Math.floor(t.rawN / t.rawD), expN = t.rawN % t.rawD;
            if (expN === 0) {
                if (t.userFinW === null) return;
                return handleResult(t.userFinW === expW, `${t.userFinW}`);
            }
            if (t.userFinW === null || t.userFinN === null) {
                if (t.userFinW !== null && t.userFinN === null) setMultFullFocus('fn');
                return;
            }
            const isOk = (t.userFinW === expW && t.userFinN === expN);
            return handleResult(isOk, `${t.userFinW} ${t.userFinN}/${t.rawD}`);
        }
    },
    getErrorEl(t) {
        return document.getElementById(t.phase === 'cross' ? 'inp-mf-div' : `inp-mf-${state.inputFocus}`);
    },
    onReveal(t) {
        const rawN = t.state.n0 * t.state.n1, rawD = t.state.d0 * t.state.d1;
        const g = getGCD(rawN, rawD), rn = rawN / g, rd = rawD / g;
        const w = Math.floor(rn / rd), rem = rn % rd;
        const ansStr = rem === 0 ? `${w}` : (w > 0 ? `${w} ${rem}/${rd}` : `${rem}/${rd}`);
        document.getElementById('ui-retry').innerText = `Правильный ответ: ${ansStr}`;
    }
};

function setMultFullFocus(f) {
    state.inputFocus = f; state.currentInput = '';
    document.querySelectorAll('#mf-work .input-active').forEach(e => e.classList.remove('input-active'));
    const el = document.getElementById('inp-mf-' + f);
    if (el) el.classList.add('input-active');
}

function selMultCross(id) {
    const t = state.currentTask;
    if (!t || t.phase !== 'cross') return;
    const el = document.getElementById('mf-' + id);
    if (t.sel.includes(id)) {
        t.sel = t.sel.filter(x => x !== id);
        el.classList.remove('selected');
        document.getElementById('mf-cross-action').style.display = 'none';
        return;
    }
    const isNum = id.startsWith('n');
    if (isNum && t.sel.some(x => x.startsWith('n'))) return;
    if (!isNum && t.sel.some(x => x.startsWith('d'))) return;
    t.sel.push(id); el.classList.add('selected');
    if (t.sel.length === 2) {
        document.getElementById('mf-cross-action').style.display = 'block';
        state.currentInput = '';
        document.getElementById('inp-mf-div').innerText = '?';
    }
}