window.TOPICS['mixed_add_sub'] = {
    id: 'mixed_add_sub',
    tasksPerSession: 3,
    theory: '<b>Сложение и вычитание смешанных чисел:</b><br>• Складываем отдельно целые части и отдельно дробные.<br>• При вычитании: если дробная часть первого числа меньше дробной части второго, <b>займи 1 у целой части</b> (например: 4 2/9 = 3 + 1 + 2/9 = 3 11/9).<br>• Если вычитаешь дробь из целого числа, распиши его как смешанное (5 = 4 7/7).',
    generate() {
        if (!state.mixedQueue || state.mixedQueue.length === 0) {
            const subPool = ['whole_sub', 'mixed_sub_borrow'];
            const subType = subPool[randomInt(0, subPool.length - 1)];
            state.mixedQueue = ['mixed_frac', 'mixed_add_carry', subType].sort(() => Math.random() - 0.5);
        }
        const mode = state.mixedQueue.pop();
        let w1 = 0, n1 = 0, d1 = 1, w2 = 0, n2 = 0, d2 = 1, isAdd = true, needsBorrow = false;

        if (mode === 'mixed_frac') {
            [d1, d2] = pickGoodDenominators(24);
            w1 = randomInt(2, 6); w2 = 0;
            isAdd = Math.random() > 0.5;
            n1 = randomInt(1, d1 - 1); n2 = randomInt(1, d2 - 1);
            if (!isAdd && (n1 / d1) < (n2 / d2)) [n1, d1, n2, d2] = [n2, d2, n1, d1];
        } else if (mode === 'whole_sub') {
            isAdd = false; needsBorrow = true;
            d2 = randomInt(3, 12); n2 = randomInt(1, d2 - 1);
            w2 = randomInt(1, 4); w1 = w2 + randomInt(2, 4);
            n1 = 0; d1 = d2;
        } else if (mode === 'mixed_add_carry') {
            [d1, d2] = pickGoodDenominators(24);
            w1 = randomInt(1, 5); w2 = randomInt(1, 5);
            n1 = randomInt(Math.ceil(d1 / 2), d1 - 1);
            n2 = randomInt(Math.ceil(d2 / 2), d2 - 1);
            isAdd = true;
        } else {
            [d1, d2] = pickGoodDenominators(24);
            w2 = randomInt(1, 4); w1 = w2 + randomInt(2, 4);
            n1 = randomInt(1, Math.max(1, Math.floor(d1 / 2)));
            n2 = randomInt(Math.min(d2 - 1, Math.floor(d2 / 2) + 1), d2 - 1);
            if ((n1 / d1) >= (n2 / d2)) { n1 = 1; n2 = d2 - 1; }
            isAdd = false; needsBorrow = true;
        }

        const lcm = (d1 * d2) / getGCD(d1, d2);
        const sameDen = (d1 === d2);
        const op = isAdd ? '+' : '−';

        const fmtLeft = fmtMixedHTML(w1, n1, d1);
        const fmtRight = fmtMixedHTML(w2, n2, d2);
        const startPhase = sameDen ? (needsBorrow ? 'borrow' : 'final') : 'den';

        return {
            mode, w1, n1, d1, w2, n2, d2, lcm, isAdd, op, needsBorrow,
            phase: startPhase,
            commonDen: sameDen ? d1 : null,
            curN1: sameDen ? n1 : null,
            curN2: sameDen ? n2 : null,
            userN1: null, userN2: null, lockN1: false, lockN2: false,
            userFinW: null, userFinN: null, userFinD: null,
            rawW: 0, rawN: 0, rawD: 1,
            text: isAdd ? 'Вычисли сумму:' : 'Вычисли разность:',
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div id="mx-toast" style="display:none; background:#fef9e7; border:1px solid #f39c12; color:#b9770e; padding:8px 12px; border-radius:10px; font-size:0.85rem; margin-bottom:10px; text-align:center;"></div>
                <div id="mx-expr" class="frac-block" style="font-size:2.1rem; flex-wrap:wrap; justify-content:center; gap:8px;">
                    ${fmtLeft} <span>${op}</span> ${fmtRight}
                </div>
                <div id="mx-work" style="margin-top:15px; width:100%; display:flex; flex-direction:column; align-items:center;"></div>
            </div>`,
            hint: needsBorrow
                ? `Дробная часть первого числа меньше второго. Займи 1 у целого числа ${w1}: получится ${w1 - 1} целых и добавится знаменатель в числитель.`
                : `Сначала приведи дробные части к общему знаменателю ${lcm}, затем посчитай отдельно целые и дробные части.`
        };
    },
    render(t) {
        const box = document.getElementById('mx-work');
        state.currentInput = '';

        if (t.phase === 'den') {
            box.innerHTML = `<div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px;">Шаг 1: Общий знаменатель для ${t.d1} и ${t.d2}</div>
                <div class="input-active" id="inp-mx-den" style="width:75px; height:50px; font-size:1.8rem; display:flex; align-items:center; justify-content:center; border:2px dashed var(--primary); border-radius:10px;">?</div>`;
        } else if (t.phase === 'nums') {
            // Без лишних кликов: если знаменатель не изменился, числитель уже подставлен
            t.lockN1 = (t.commonDen === t.d1);
            t.lockN2 = (t.commonDen === t.d2);
            t.userN1 = t.lockN1 ? t.n1 : null;
            t.userN2 = t.lockN2 ? t.n2 : null;
            state.inputFocus = !t.lockN1 ? 'n1' : 'n2';

            const w1Html = t.w1 > 0 ? `<span class="frac-whole">${t.w1}</span>` : '';
            const w2Html = t.w2 > 0 ? `<span class="frac-whole">${t.w2}</span>` : '';

            const n1Box = t.lockN1
                ? `<div class="frac-num" style="min-width:50px; min-height:42px; font-size:1.6rem; color:var(--text);">${t.n1}</div>`
                : `<div class="input-num ${state.inputFocus === 'n1' ? 'input-active' : ''}" id="inp-mx-n1" onclick="setMixedFocus('n1')" style="min-width:50px; min-height:42px; font-size:1.6rem;">?</div>`;
            const n2Box = t.lockN2
                ? `<div class="frac-num" style="min-width:50px; min-height:42px; font-size:1.6rem; color:var(--text);">${t.n2}</div>`
                : `<div class="input-num ${state.inputFocus === 'n2' ? 'input-active' : ''}" id="inp-mx-n2" onclick="setMixedFocus('n2')" style="min-width:50px; min-height:42px; font-size:1.6rem;">?</div>`;

            box.innerHTML = `<div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px;">Шаг 2: Приведи к знаменателю ${t.commonDen}</div>
                <div class="frac-block" style="font-size:2rem;">
                    ${w1Html}<span class="frac-part">${n1Box}<div class="frac-den">${t.commonDen}</div></span>
                    <span style="margin:0 8px;">${t.op}</span>
                    ${w2Html}<span class="frac-part">${n2Box}<div class="frac-den">${t.commonDen}</div></span>
                </div>`;
        } else if (t.phase === 'borrow') {
            const leftStr = t.n1 > 0 ? `${t.w1} <span class="frac-part"><span class="frac-num">${t.curN1}</span><span class="frac-den">${t.commonDen}</span></span>` : `${t.w1}`;
            box.innerHTML = `<div style="font-size:0.95rem; color:#d35400; font-weight:bold; margin-bottom:8px;">Занимаем 1 у целого числа ${t.w1}:</div>
                <div class="frac-block" style="font-size:2rem;">
                    ${leftStr} <span style="margin:0 10px;">=</span>
                    <span class="frac-whole">${t.w1 - 1}</span>
                    <span class="frac-part"><div class="input-num input-active" id="inp-mx-borrow" style="min-width:55px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.commonDen}</div></span>
                </div>`;
        } else if (t.phase === 'final') {
            t.userFinW = null; t.userFinN = null; t.userFinD = null;
            state.inputFocus = 'fw';
            const leftPreview = fmtMixedHTML(t.w1, t.curN1, t.commonDen);
            const rightPreview = fmtMixedHTML(t.w2, t.curN2, t.commonDen);

            box.innerHTML = `<div class="frac-block" style="font-size:1.8rem; color:var(--primary); margin-bottom:10px; background:#eff6ff; padding:6px 14px; border-radius:12px;">
                    ${leftPreview} <span style="margin:0 8px;">${t.op}</span> ${rightPreview}
                </div>
                <div style="font-size:0.95rem; color:var(--primary); font-weight:bold; margin-bottom:8px;">Посчитай ответ (если целых 0 — введи 0):</div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    <div class="input-whole input-active" id="inp-mx-fw" onclick="setMixedFocus('fw')" style="min-width:55px; min-height:55px; font-size:1.8rem; margin-right:6px;">?</div>
                    <div class="input-frac" style="font-size:1.6rem;">
                        <div class="input-num" id="inp-mx-fn" onclick="setMixedFocus('fn')" style="min-width:50px; min-height:42px;">?</div>
                        <div class="input-den" id="inp-mx-fd" onclick="setMixedFocus('fd')" style="min-width:50px; min-height:42px;">?</div>
                    </div>
                </div>`;
        } else if (t.phase === 'reduce') {
            // Этап А доводки: сначала сокращаем (целая часть зафиксирована!)
            t.userFinN = null; t.userFinD = null;
            state.inputFocus = 'fn';
            const rawPreview = fmtMixedHTML(t.rawW, t.rawN, t.rawD);
            const fixedWhole = t.rawW > 0 ? `<span class="frac-whole" style="font-size:2.2rem;">${t.rawW}</span>` : '';

            box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                    ✅ Считано верно! Сначала сократи дробную часть:
                </div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${rawPreview} <span style="margin:0 10px;">=</span>
                    ${fixedWhole}
                    <div class="input-frac" style="font-size:1.6rem;">
                        <div class="input-num input-active" id="inp-mx-fn" onclick="setMixedFocus('fn')" style="min-width:50px; min-height:42px;">?</div>
                        <div class="input-den" id="inp-mx-fd" onclick="setMixedFocus('fd')" style="min-width:50px; min-height:42px;">?</div>
                    </div>
                </div>`;
        } else if (t.phase === 'mixed') {
            // Этап Б доводки: выделение целой части (знаменатель зафиксирован!)
            t.userFinW = null; t.userFinN = null;
            state.inputFocus = 'fw';
            const rawPreview = fmtMixedHTML(t.rawW, t.rawN, t.rawD);

            box.innerHTML = `<div style="background:#eafaf1; border:1px solid var(--success); color:#1e8449; padding:8px 12px; border-radius:10px; font-size:0.9rem; margin-bottom:10px; text-align:center;">
                    ✅ Теперь выдели целую часть:
                </div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${rawPreview} <span style="margin:0 10px;">=</span>
                    <div class="input-whole input-active" id="inp-mx-fw" onclick="setMixedFocus('fw')" style="min-width:55px; min-height:55px; font-size:1.8rem; margin-right:6px;">?</div>
                    <div class="input-frac" style="font-size:1.6rem;">
                        <div class="input-num" id="inp-mx-fn" onclick="setMixedFocus('fn')" style="min-width:50px; min-height:42px;">?</div>
                        <div class="frac-den" style="min-width:50px; min-height:42px; color:var(--text);">${t.rawD}</div>
                    </div>
                </div>`;
        }
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        if (t.phase === 'den') document.getElementById('inp-mx-den').innerText = state.currentInput;
        else if (t.phase === 'nums') {
            document.getElementById(`inp-mx-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'n1') t.userN1 = parseInt(state.currentInput);
            else t.userN2 = parseInt(state.currentInput);
        } else if (t.phase === 'borrow') {
            document.getElementById('inp-mx-borrow').innerText = state.currentInput;
        } else if (['final', 'reduce', 'mixed'].includes(t.phase)) {
            document.getElementById(`inp-mx-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'fw') t.userFinW = parseInt(state.currentInput);
            if (state.inputFocus === 'fn') t.userFinN = parseInt(state.currentInput);
            if (state.inputFocus === 'fd') t.userFinD = parseInt(state.currentInput);
        }
    },
    onClear(t) {
        const el = document.getElementById(t.phase === 'den' ? 'inp-mx-den' : t.phase === 'borrow' ? 'inp-mx-borrow' : `inp-mx-${state.inputFocus}`);
        if (el) el.innerText = '?';
        if (t.phase === 'nums') {
            if (state.inputFocus === 'n1' && !t.lockN1) t.userN1 = null;
            if (state.inputFocus === 'n2' && !t.lockN2) t.userN2 = null;
        }
        if (['final', 'reduce', 'mixed'].includes(t.phase)) {
            if (state.inputFocus === 'fw') t.userFinW = null;
            if (state.inputFocus === 'fn') t.userFinN = null;
            if (state.inputFocus === 'fd') t.userFinD = null;
        }
    },
    onEnter(t) {
        const val = state.currentInput;
        if (t.phase === 'den') {
            const d = parseInt(val);
            if (!d || d < t.lcm || d % t.d1 !== 0 || d % t.d2 !== 0) return handleResult(false, val);
            t.commonDen = d;
            if (d > t.lcm) {
                const toast = document.getElementById('mx-toast');
                toast.style.display = 'block';
                toast.innerText = `💡 Можно было взять ${t.lcm}, но с ${d} тоже решим!`;
            }
            t.phase = 'nums';
            this.render(t);
            return;
        }
        if (t.phase === 'nums') {
            if (t.userN1 === null || t.userN2 === null) {
                if (t.userN1 !== null && t.userN2 === null) setMixedFocus('n2');
                return;
            }
            const exp1 = t.n1 * (t.commonDen / t.d1), exp2 = t.n2 * (t.commonDen / t.d2);
            if (t.userN1 !== exp1 || t.userN2 !== exp2) return handleResult(false, `${t.userN1}, ${t.userN2}`);
            t.curN1 = exp1; t.curN2 = exp2;
            t.phase = (!t.isAdd && t.curN1 < t.curN2) ? 'borrow' : 'final';
            this.render(t);
            return;
        }
        if (t.phase === 'borrow') {
            const b = parseInt(val);
            const expected = t.curN1 + t.commonDen;
            if (b !== expected) { state.borrowStreak = 0; return handleResult(false, val); }
            state.borrowStreak++;
            if (state.borrowStreak >= 3 && !state.sessionFlags.includes('accountant')) state.sessionFlags.push('accountant');
            t.w1 -= 1; t.curN1 = expected;
            t.phase = 'final';
            this.render(t);
            return;
        }
        if (t.phase === 'final') {
            if (t.userFinW === null || t.userFinN === null || t.userFinD === null) {
                if (t.userFinW !== null && t.userFinN === null) setMixedFocus('fn');
                else if (t.userFinN !== null && t.userFinD === null) setMixedFocus('fd');
                return;
            }
            if (t.userFinD === 0) return handleResult(false, '0');

            const expectedTotalNum = t.isAdd
                ? ((t.w1 + t.w2) * t.commonDen + t.curN1 + t.curN2)
                : ((t.w1 - t.w2) * t.commonDen + t.curN1 - t.curN2);
            const userTotalNum = t.userFinW * t.userFinD + t.userFinN;
            if (userTotalNum * t.commonDen !== expectedTotalNum * t.userFinD) {
                return handleResult(false, `${t.userFinW} ${t.userFinN}/${t.userFinD}`);
            }

            t.rawW = t.userFinW; t.rawN = t.userFinN; t.rawD = t.userFinD;
            const g = getGCD(t.rawN, t.rawD);

            if (t.rawN > 0 && g > 1) {
                t.phase = 'reduce';
                this.render(t);
                return;
            }
            if (t.rawN >= t.rawD) {
                t.phase = 'mixed';
                this.render(t);
                return;
            }
            return handleResult(true, `${t.rawW} ${t.rawN}/${t.rawD}`);
        }
        if (t.phase === 'reduce') {
            if (t.userFinN === null || t.userFinD === null) {
                if (t.userFinN !== null && t.userFinD === null) setMixedFocus('fd');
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
            return handleResult(true, `${t.rawW} ${t.rawN}/${t.rawD}`);
        }
        if (t.phase === 'mixed') {
            if (t.userFinW === null || t.userFinN === null) {
                if (t.userFinW !== null && t.userFinN === null) setMixedFocus('fn');
                return;
            }
            const expW = t.rawW + Math.floor(t.rawN / t.rawD);
            const expN = t.rawN % t.rawD;
            const isOk = (t.userFinW === expW && t.userFinN === expN);
            return handleResult(isOk, `${t.userFinW} ${t.userFinN}/${t.rawD}`);
        }
    },
    getErrorEl(t) {
        return document.getElementById(t.phase === 'den' ? 'inp-mx-den' : t.phase === 'borrow' ? 'inp-mx-borrow' : `inp-mx-${state.inputFocus}`);
    },
    onReveal(t) {
        const total = t.isAdd
            ? ((t.w1 + t.w2) * t.lcm + t.n1 * (t.lcm / t.d1) + t.n2 * (t.lcm / t.d2))
            : ((t.w1 - t.w2) * t.lcm + t.n1 * (t.lcm / t.d1) - t.n2 * (t.lcm / t.d2));
        const g = getGCD(total, t.lcm), rn = total / g, rd = t.lcm / g;
        const w = Math.floor(rn / rd), rem = rn % rd;
        document.getElementById('ui-retry').innerText = `Правильный ответ: ${rem === 0 ? w : (w > 0 ? `${w} ${rem}/${rd}` : `${rem}/${rd}`)}`;
    }
};

function setMixedFocus(f) {
    state.inputFocus = f; state.currentInput = '';
    document.querySelectorAll('#mx-work .input-active').forEach(e => e.classList.remove('input-active'));
    const el = document.getElementById('inp-mx-' + f);
    if (el) el.classList.add('input-active');
}