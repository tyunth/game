window.TOPICS['fraction_div_full'] = {
    id: 'fraction_div_full',
    tasksPerSession: 3,
    theory: '<b>Деление дробей и смешанных чисел:</b><br>1. Если есть смешанные числа — переведи их в <b>неправильные дроби</b>.<br>2. Замени деление на <b>умножение</b>, а делитель (вторую дробь) <b>переверни</b> (для натурального числа n это 1/n).<br>3. Запиши под общую черту и <b>сократи крест-накрест</b>.<br>4. Перемножь остатки, при необходимости сократи и выдели целую часть.',
    generate() {
        if (!state.divQueue || state.divQueue.length === 0) {
            state.divQueue = ['frac_frac', 'nat_or_mixed_frac', 'mixed_mixed'].sort(() => Math.random() - 0.5);
        }
        const mode = state.divQueue.pop();

        // Исходные числа в условии: (w0, rem0, d0) ÷ (w1, rem1, divD)
        // Неправильные дроби: n0/d0 ÷ divN/divD -> после переворота: (n0/d0) × (n1/d1), где n1 = divD, d1 = divN
        let w0 = 0, rem0 = 0, d0 = 1, n0 = 1;
        let w1 = 0, rem1 = 0, divD = 1, divN = 1;
        let n1 = 1, d1 = 1;

        const pickCoprimePair = (minA, maxA, minB, maxB) => {
            let a = randomInt(minA, maxA), b = randomInt(minB, maxB), g = 0;
            while (getGCD(a, b) !== 1 && ++g < 40) b = randomInt(minB, maxB);
            if (getGCD(a, b) !== 1) return [1, b];
            return [a, b];
        };

        if (mode === 'frac_frac') {
            let guard = 0;
            do {
                const [bN0, bD1] = pickCoprimePair(1, 4, 1, 4);
                const [bN1, bD0] = pickCoprimePair(2, 6, 2, 6);
                const m1 = randomInt(2, 5), m2 = randomInt(2, 5);
                n0 = bN0 * m1; d0 = bD0 * m2;
                n1 = bN1 * m2; d1 = bD1 * m1;
            } while ((n0 >= d0 || d1 >= n1 || d1 < 2) && ++guard < 120);
            if (n0 >= d0 || d1 >= n1 || d1 < 2) { n0 = 3; d0 = 8; d1 = 9; n1 = 16; }
            rem0 = n0;
            divN = d1; divD = n1; rem1 = divN;
        } else if (mode === 'nat_or_mixed_frac') {
            const useNat = Math.random() > 0.5;
            const leftIsSpecial = Math.random() > 0.5;

            if (useNat) {
                const m1 = randomInt(2, 5);
                const [bA, bB] = pickCoprimePair(1, 4, 1, 4);
                if (leftIsSpecial) {
                    // Натуральное ÷ дробь: w0 ÷ (divN / divD)
                    n0 = Math.max(2, bA * m1); d0 = 1; w0 = n0;
                    divN = Math.max(2, bB * m1);
                    divD = divN + randomInt(1, 6);
                    rem1 = divN;
                    n1 = divD; d1 = divN;
                } else {
                    // Дробь ÷ натуральное: (n0 / d0) ÷ w1
                    n0 = bA * m1;
                    d0 = n0 + randomInt(1, 7);
                    rem0 = n0;
                    divN = Math.max(2, bB * m1); divD = 1; w1 = divN;
                    n1 = 1; d1 = divN;
                }
            } else {
                let guard = 0;
                if (leftIsSpecial) {
                    // Смешанное ÷ дробь
                    do {
                        const [bN0, bD1] = pickCoprimePair(2, 7, 1, 4);
                        const [bN1, bD0] = pickCoprimePair(2, 6, 1, 4);
                        const m1 = randomInt(2, 5), m2 = randomInt(2, 5);
                        n0 = bN0 * m1; d0 = bD0 * m2;
                        n1 = bN1 * m2; d1 = bD1 * m1;
                    } while ((d0 < 2 || n0 <= d0 || n0 % d0 === 0 || d1 >= n1 || d1 < 2) && ++guard < 120);
                    if (d0 < 2 || n0 <= d0 || n0 % d0 === 0 || d1 >= n1 || d1 < 2) {
                        n0 = 9; d0 = 4; d1 = 3; n1 = 8;
                    }
                    w0 = Math.floor(n0 / d0); rem0 = n0 % d0;
                    divN = d1; divD = n1; rem1 = divN;
                } else {
                    // Дробь ÷ смешанное
                    do {
                        const [bN0, bD1] = pickCoprimePair(1, 4, 2, 7);
                        const [bN1, bD0] = pickCoprimePair(1, 4, 2, 6);
                        const m1 = randomInt(2, 5), m2 = randomInt(2, 5);
                        n0 = bN0 * m1; d0 = bD0 * m2;
                        n1 = bN1 * m2; d1 = bD1 * m1;
                    } while ((n0 >= d0 || n1 < 2 || d1 <= n1 || d1 % n1 === 0) && ++guard < 120);
                    if (n0 >= d0 || n1 < 2 || d1 <= n1 || d1 % n1 === 0) {
                        n0 = 3; d0 = 8; d1 = 9; n1 = 4;
                    }
                    rem0 = n0;
                    divN = d1; divD = n1;
                    w1 = Math.floor(divN / divD); rem1 = divN % divD;
                }
            }
        } else {
            // Смешанное ÷ смешанное
            let guard = 0;
            do {
                const [bN0, bD1] = pickCoprimePair(2, 7, 2, 7);
                const [bN1, bD0] = pickCoprimePair(1, 4, 1, 4);
                const m1 = randomInt(2, 5), m2 = randomInt(2, 5);
                n0 = bN0 * m1; d0 = bD0 * m2;
                n1 = bN1 * m2; d1 = bD1 * m1;
            } while ((d0 < 2 || n1 < 2 || n0 <= d0 || n0 % d0 === 0 || d1 <= n1 || d1 % n1 === 0) && ++guard < 150);
            if (d0 < 2 || n1 < 2 || n0 <= d0 || n0 % d0 === 0 || d1 <= n1 || d1 % n1 === 0) {
                n0 = 9; d0 = 4; d1 = 3; n1 = 2; // 2 1/4 ÷ 1 1/2
            }
            w0 = Math.floor(n0 / d0); rem0 = n0 % d0;
            divN = d1; divD = n1;
            w1 = Math.floor(divN / divD); rem1 = divN % divD;
        }

        const conv0 = (w0 > 0 && d0 > 1);
        const conv1 = (w1 > 0 && divD > 1);
        const needsConvert = (conv0 || conv1);

        return {
            mode, w0, rem0, d0, w1, rem1, divD, divN, conv0, conv1, needsConvert,
            state: { n0, n1, d0, d1 },
            phase: needsConvert ? 'convert' : 'flip',
            sel: [],
            userConv0: null, userConv1: null,
            userFlipN: null, userFlipD: null,
            userFinW: null, userFinN: null, userFinD: null,
            rawN: null, rawD: null,
            text: 'Выполни деление:',
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div class="frac-block" style="font-size:2.1rem; margin-bottom:12px;">
                    ${fmtMixedHTML(w0, rem0, d0)} <span style="margin:0 10px;">÷</span> ${fmtMixedHTML(w1, rem1, divD)}
                </div>
                <div id="df-work" style="width:100%; display:flex; flex-direction:column; align-items:center;"></div>
            </div>`,
            hint: needsConvert
                ? 'Сначала переведи смешанное число в неправильную дробь: целое × знаменатель + числитель.'
                : 'Замени деление на умножение и переверни вторую дробь (для натурального числа n это 1/n).'
        };
    },
    render(t) {
        const box = document.getElementById('df-work');
        state.currentInput = '';

        const fmtImproper = (num, den, whole) => den === 1
            ? `<span class="frac-whole" style="font-size:2rem;">${whole}</span>`
            : `<span class="frac-part"><span class="frac-num">${num}</span><span class="frac-den">${den}</span></span>`;

        if (t.phase === 'convert') {
            t.userConv0 = t.conv0 ? null : t.state.n0;
            t.userConv1 = t.conv1 ? null : t.divN;
            state.inputFocus = t.conv0 ? 'c0' : 'c1';

            const f0 = t.conv0
                ? `<span class="frac-part"><div class="input-num ${state.inputFocus === 'c0' ? 'input-active' : ''}" id="inp-df-c0" onclick="setDivFullFocus('c0')" style="min-width:52px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.d0}</div></span>`
                : fmtImproper(t.state.n0, t.d0, t.w0);

            const f1 = t.conv1
                ? `<span class="frac-part"><div class="input-num ${state.inputFocus === 'c1' ? 'input-active' : ''}" id="inp-df-c1" onclick="setDivFullFocus('c1')" style="min-width:52px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.divD}</div></span>`
                : fmtImproper(t.divN, t.divD, t.w1);

            box.innerHTML = `<div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px;">Шаг 1: Переведи смешанное число в неправильную дробь</div>
                <div class="frac-block" style="font-size:2rem;">
                    ${f0} <span style="margin:0 10px;">÷</span> ${f1}
                </div>`;
        } else if (t.phase === 'flip') {
            t.userFlipN = null;
            t.userFlipD = null;
            state.inputFocus = 'fn';
            const stepNum = t.needsConvert ? 2 : 1;
            const leftHtml = fmtImproper(t.state.n0, t.state.d0, t.w0);
            const rightBefore = t.needsConvert
                ? `<div style="font-size:1.3rem; color:var(--primary); margin-bottom:8px; background:#eff6ff; padding:4px 12px; border-radius:10px; display:inline-flex; align-items:center; gap:6px;">
                       ${fmtImproper(t.state.n0, t.state.d0, t.w0)} <span>÷</span> ${fmtImproper(t.divN, t.divD, t.w1)}
                   </div>`
                : '';

            box.innerHTML = `${rightBefore}
                <div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px; text-align:center;">Шаг ${stepNum}: Замени деление на умножение и переверни делитель</div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${leftHtml}
                    <span style="margin:0 10px;">×</span>
                    <div class="input-frac" style="font-size:1.7rem;">
                        <div class="input-num input-active" id="inp-df-fn" onclick="setDivFullFocus('fn')" style="min-width:52px; min-height:44px;">?</div>
                        <div class="input-den" id="inp-df-fd" onclick="setDivFullFocus('fd')" style="min-width:52px; min-height:44px;">?</div>
                    </div>
                </div>`;
        } else if (t.phase === 'cross') {
            const canReduce = !(getGCD(t.state.n0, t.state.d0) === 1 && getGCD(t.state.n0, t.state.d1) === 1 && getGCD(t.state.n1, t.state.d0) === 1 && getGCD(t.state.n1, t.state.d1) === 1);
            if (!canReduce) {
                t.phase = 'mul_raw';
                this.render(t);
                return;
            }
            const denHtml = t.state.d0 === 1
                ? `<span class="cross-el" id="df-d1" onclick="selDivCross('d1')">${t.state.d1}</span>`
                : (t.state.d1 === 1
                    ? `<span class="cross-el" id="df-d0" onclick="selDivCross('d0')">${t.state.d0}</span>`
                    : `<span class="cross-el" id="df-d0" onclick="selDivCross('d0')">${t.state.d0}</span> × <span class="cross-el" id="df-d1" onclick="selDivCross('d1')">${t.state.d1}</span>`);

            box.innerHTML = `<div style="font-size:0.9rem; color:var(--muted); margin-bottom:10px; text-align:center;">Нажми на верхнее и нижнее число, чтобы сократить</div>
                <div class="frac-block" style="font-size:2.4rem; margin-bottom:10px; white-space:nowrap;">
                    <span class="frac-part"><span class="frac-num">
                        <span class="cross-el" id="df-n0" onclick="selDivCross('n0')">${t.state.n0}</span> × <span class="cross-el" id="df-n1" onclick="selDivCross('n1')">${t.state.n1}</span>
                    </span><span class="frac-den">${denHtml}</span></span>
                </div>
                <div id="df-cross-action" style="display:none; font-size:1rem; color:var(--primary); font-weight:bold; text-align:center;">
                    На сколько сократим?<br>
                    <div class="input-active" id="inp-df-div" style="margin:8px auto; width:70px; height:48px; font-size:1.7rem; display:flex; justify-content:center; align-items:center; border:2px dashed var(--primary); border-radius:10px; background:#eff6ff;">?</div>
                </div>`;
        } else if (t.phase === 'mul_raw') {
            const isWholeOnly = (t.state.d0 === 1 && t.state.d1 === 1);
            if (isWholeOnly) {
                t.userFinW = null; t.userFinN = 0; t.userFinD = 1;
                state.inputFocus = 'fw';
                box.innerHTML = `<div style="font-size:0.95rem; color:var(--success); font-weight:bold; margin-bottom:8px;">В знаменателе осталась 1! Перемножь числители:</div>
                    <div class="frac-block" style="font-size:2.2rem; align-items:center;">
                        <span>${t.state.n0} × ${t.state.n1}</span>
                        <span style="margin:0 10px;">=</span>
                        <div class="input-whole input-active" id="inp-df-fw" style="min-width:65px; min-height:55px; font-size:1.9rem;">?</div>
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
                            <div class="input-num input-active" id="inp-df-fn" onclick="setDivFullFocus('fn')" style="min-width:55px; min-height:46px;">?</div>
                            <div class="input-den" id="inp-df-fd" onclick="setDivFullFocus('fd')" style="min-width:55px; min-height:46px;">?</div>
                        </div>
                    </div>`;
            }
        } else if (t.phase === 'reduce') {
            FracHelper.renderReduce(t, box, {
                workId: 'df-work',
                prefix: 'inp-df',
                title: '✅ Умножено верно! Сначала сократи дробь:'
            });
        } else if (t.phase === 'mixed') {
            FracHelper.renderMixed(t, box, { workId: 'df-work', prefix: 'inp-df' });
        }
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        if (t.phase === 'convert') {
            document.getElementById(`inp-df-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'c0') t.userConv0 = parseInt(state.currentInput, 10);
            else t.userConv1 = parseInt(state.currentInput, 10);
        } else if (t.phase === 'flip') {
            document.getElementById(`inp-df-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'fn') t.userFlipN = parseInt(state.currentInput, 10);
            else t.userFlipD = parseInt(state.currentInput, 10);
        } else if (t.phase === 'cross') {
            document.getElementById('inp-df-div').innerText = state.currentInput;
        } else if (['mul_raw', 'reduce', 'mixed'].includes(t.phase)) {
            FracHelper.onFinalNum(t, 'inp-df');
        }
    },
    onClear(t) {
        if (t.phase === 'convert') {
            const el = document.getElementById(`inp-df-${state.inputFocus}`);
            if (el) el.innerText = '?';
            if (state.inputFocus === 'c0' && t.conv0) t.userConv0 = null;
            if (state.inputFocus === 'c1' && t.conv1) t.userConv1 = null;
        } else if (t.phase === 'flip') {
            const el = document.getElementById(`inp-df-${state.inputFocus}`);
            if (el) el.innerText = '?';
            if (state.inputFocus === 'fn') t.userFlipN = null;
            else t.userFlipD = null;
        } else if (t.phase === 'cross') {
            const el = document.getElementById('inp-df-div');
            if (el) el.innerText = '?';
        } else if (['mul_raw', 'reduce', 'mixed'].includes(t.phase)) {
            FracHelper.onFinalClear(t, 'inp-df', true);
        }
    },
    onEnter(t) {
        const val = state.currentInput;
        if (t.phase === 'convert') {
            if (t.userConv0 === null || t.userConv1 === null) {
                if (t.userConv0 !== null && t.userConv1 === null) setDivFullFocus('c1');
                return;
            }
            if (t.userConv0 !== t.state.n0 || t.userConv1 !== t.divN) return handleResult(false, `${t.userConv0}, ${t.userConv1}`);
            t.phase = 'flip';
            this.render(t);
            return;
        }
        if (t.phase === 'flip') {
            if (t.userFlipN === null || t.userFlipD === null) {
                if (t.userFlipN !== null && t.userFlipD === null) setDivFullFocus('fd');
                return;
            }
            if (t.userFlipN !== t.state.n1 || t.userFlipD !== t.state.d1) {
                return handleResult(false, `${t.userFlipN}/${t.userFlipD}`);
            }
            t.phase = 'cross';
            this.render(t);
            return;
        }
        if (t.phase === 'cross') {
            if (t.sel.length !== 2 || !val) return;
            const div = parseInt(val, 10);
            if (!div || div <= 1) return handleResult(false, val);
            const p0 = t.sel[0], p1 = t.sel[1];
            if (t.state[p0] % div !== 0 || t.state[p1] % div !== 0) return handleResult(false, val);

            FracHelper.trackCrossSniper(t.state[p0], t.state[p1], div);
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
                if (t.userFinN !== null && t.userFinD === null) setDivFullFocus('fd');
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
            return FracHelper.enterReduce(t, this, 'df-work', 'inp-df');
        }
        if (t.phase === 'mixed') {
            return FracHelper.enterMixed(t, 'df-work', 'inp-df');
        }
    },
    getHint(t) {
        return FracHelper.getPhaseHint(t);
    },
    getErrorEl(t) {
        return document.getElementById(t.phase === 'cross' ? 'inp-df-div' : `inp-df-${state.inputFocus}`);
    },
    onReveal(t) {
        const ansStr = FracHelper.formatReduced(t.state.n0 * t.state.n1, t.state.d0 * t.state.d1);
        document.getElementById('ui-retry').innerText = `Правильный ответ: ${ansStr}`;
    }
};

function setDivFullFocus(f) {
    FracHelper.setFocus('df-work', 'inp-df', f);
}

function selDivCross(id) {
    const t = state.currentTask;
    if (!t || t.phase !== 'cross') return;
    const el = document.getElementById('df-' + id);
    if (t.sel.includes(id)) {
        t.sel = t.sel.filter(x => x !== id);
        el.classList.remove('selected');
        document.getElementById('df-cross-action').style.display = 'none';
        return;
    }
    const isNum = id.startsWith('n');
    if (isNum && t.sel.some(x => x.startsWith('n'))) return;
    if (!isNum && t.sel.some(x => x.startsWith('d'))) return;
    t.sel.push(id); el.classList.add('selected');
    if (t.sel.length === 2) {
        document.getElementById('df-cross-action').style.display = 'block';
        state.currentInput = '';
        document.getElementById('inp-df-div').innerText = '?';
    }
}
