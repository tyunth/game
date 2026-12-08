// --- ПРОЙДЕННЫЙ МАТЕРИАЛ (АРХИВ) ---

window.TOPICS['factor'] = {
    id: 'factor',
    keyboard: 'prime',
    theory: '<b>Простое число</b> — делится только на 1 и само на себя (2, 3, 5, 7, 11, 13...).<br><br><b>Пример: разложим 12</b><br>12 : 2 = 6; 6 : 2 = 3; 3 : 3 = 1.<br><i>Ответ: 12 = 2 × 2 × 3</i>',
    generate() {
        const smallPrimes = [2, 3, 5, 7, 11, 13, 17, 19];
        let num = 0, factors = [], guard = 0;
        do {
            const count = 2 + randomInt(0, 2);
            factors = [];
            for (let i = 0; i < count; i++) factors.push(smallPrimes[randomInt(0, smallPrimes.length - 1)]);
            num = factors.reduce((x, p) => x * p, 1);
        } while ((num < 12 || num > 250) && ++guard < 80);
        return { text: `Разложи ${num}`, factors, hint: `Начни делить ${num} с самых маленьких простых чисел (2, 3, 5).` };
    },
    onClear() { state.currentFactors = []; updateDisplay(); }
};

function appendFactor(num) { if (state.locked) return; state.currentFactors.push(num); updateDisplay(); }
function checkFactorAnswer() {
    if (state.locked || !state.currentFactors.length) return;
    const userAns = [...state.currentFactors].sort((a, b) => a - b).join(',');
    const trueAns = [...state.currentTask.factors].sort((a, b) => a - b).join(',');
    handleResult(userAns === trueAns, userAns);
}

window.TOPICS['nod'] = {
    id: 'nod',
    theory: '<b>НОД (Наибольший общий делитель)</b> — самое большое число, на которое оба числа делятся без остатка.',
    generate() {
        const r = Math.random();
        let a, b, hint;
        if (r < 0.15) {
            let guard = 0;
            do { a = randomInt(5, 99); b = randomInt(5, 99); } while (getGCD(a, b) !== 1 && ++guard < 60);
            hint = 'У этих чисел нет общих делителей, кроме единицы!';
        } else if (r < 0.35) {
            const ans = randomInt(2, 12);
            a = ans; b = ans * randomInt(2, 7);
            if (Math.random() > 0.5) [a, b] = [b, a];
            hint = 'Большее делится на меньшее без остатка? Значит, меньшее и есть НОД.';
        } else {
            const ans = randomInt(2, 12);
            let u1 = randomInt(1, 9), u2 = randomInt(1, 9), guard = 0;
            while ((getGCD(u1, u2) !== 1 || u1 === u2) && ++guard < 60) u2 = randomInt(1, 9);
            a = ans * u1; b = ans * u2;
            hint = 'Разложи оба числа на простые множители и перемножь общие.';
        }
        return { text: `НОД(${a}, ${b})`, answer: getGCD(a, b), hint };
    }
};

window.TOPICS['nok'] = {
    id: 'nok',
    theory: '<b>НОК (Наименьшее общее кратное)</b> — самое маленькое число, которое делится на оба числа без остатка.',
    generate() {
        const r = Math.random();
        let a, b, hint;
        if (r < 0.15) {
            let guard = 0;
            do { a = randomInt(4, 45); b = randomInt(4, 45); } while (getGCD(a, b) !== 1 && ++guard < 60);
            hint = 'У этих чисел нет общих делителей. Их НОК равен их произведению!';
        } else if (r < 0.35) {
            a = randomInt(3, 12); b = a * randomInt(2, 7);
            if (Math.random() > 0.5) [a, b] = [b, a];
            hint = 'Большее число уже делится на меньшее — оно и есть НОК.';
        } else {
            const base = randomInt(2, 9);
            let u1 = randomInt(2, 7), u2 = randomInt(2, 7), guard = 0;
            while ((getGCD(u1, u2) !== 1 || u1 === u2) && ++guard < 60) u2 = randomInt(2, 7);
            a = base * u1; b = base * u2;
            hint = 'Выпиши множители большего числа и добавь недостающие от меньшего.';
        }
        return { text: `НОК(${a}, ${b})`, answer: (a * b) / getGCD(a, b), hint };
    }
};

window.TOPICS['fraction_basics'] = {
    id: 'fraction_basics',
    theory: '<b>Дробь</b> показывает, на сколько частей разделили целое (знаменатель) и сколько таких частей взяли (числитель).',
    generate() {
        const den = randomInt(3, 10);
        const num = randomInt(1, den - 1);
        const shape = Math.random() > 0.5 ? 'circle' : 'rect';
        if (Math.random() > 0.5) {
            return {
                mode: 'constructor',
                text: `Закрась <span class="frac-block"><span class="frac-part"><span class="frac-num">${num}</span><span class="frac-den">${den}</span></span></span> фигуры`,
                svg: generateFractionSVG(num, den, shape, true),
                answer: num,
                hint: `Нажми на ${num} частей из ${den}, чтобы их закрасить.`
            };
        }
        return {
            mode: 'read',
            text: 'Какая часть фигуры закрашена?',
            svg: generateFractionSVG(num, den, shape, false),
            answer: { num, den },
            userNum: null, userDen: null,
            hint: 'Посчитай, сколько всего кусочков (вниз) и сколько закрашено (вверх).'
        };
    },
    render(t, { svgCont, ansCont }) {
        svgCont.innerHTML = t.svg;
        if (t.mode === 'constructor') {
            document.getElementById('keyboard-standard').style.display = 'none';
            ansCont.innerHTML = `<button class="btn" style="margin-top:10px; width:150px;" onclick="checkAnswer()">Готово</button>`;
        } else {
            state.inputFocus = 'num';
            ansCont.innerHTML = `<div class="input-frac"><div class="input-num input-active" id="inp-read-num" onclick="setReadFocus('num')">?</div><div class="input-den" id="inp-read-den" onclick="setReadFocus('den')">?</div></div>`;
        }
    },
    onNum(t, num) {
        if (t.mode !== 'read') return;
        if (state.currentInput.length < 2) state.currentInput += num;
        document.getElementById(`inp-read-${state.inputFocus}`).innerText = state.currentInput;
        if (state.inputFocus === 'num') t.userNum = parseInt(state.currentInput);
        else t.userDen = parseInt(state.currentInput);
    },
    onClear(t) {
        if (t.mode !== 'read') return;
        document.getElementById(`inp-read-${state.inputFocus}`).innerText = '?';
        if (state.inputFocus === 'num') t.userNum = null; else t.userDen = null;
    },
    onEnter(t) {
        if (t.mode === 'constructor') {
            const filled = document.querySelectorAll('.svg-part.filled').length;
            return handleResult(filled === t.answer, filled);
        }
        if (!t.userNum || !t.userDen) {
            if (t.userNum && !t.userDen) setReadFocus('den');
            return;
        }
        handleResult(t.userNum === t.answer.num && t.userDen === t.answer.den, `${t.userNum}/${t.userDen}`);
    },
    onReveal(t) {
        if (t.mode === 'constructor') {
            document.getElementById('ui-retry').innerText = `Надо было закрасить ровно ${t.answer} кус.`;
        } else {
            document.getElementById('inp-read-num').innerText = t.answer.num;
            document.getElementById('inp-read-den').innerText = t.answer.den;
        }
    }
};

function setReadFocus(field) {
    state.inputFocus = field; state.currentInput = '';
    document.querySelectorAll('.input-active').forEach(el => el.classList.remove('input-active'));
    const el = document.getElementById(`inp-read-${field}`);
    if (el) el.classList.add('input-active');
}

window.TOPICS['fraction_simplify'] = {
    id: 'fraction_simplify',
    theory: '<b>Сокращение дробей:</b> деление числителя и знаменателя на их общий делитель.',
    generate() {
        let num, den;
        do { num = randomInt(1, 9); den = randomInt(2, 10); } while (num >= den || getGCD(num, den) !== 1);
        const div = randomInt(2, 6);
        return {
            mode: 'read',
            text: 'Сократи дробь:',
            svg: `<div class="frac-block" style="font-size:3rem;"><span class="frac-part"><span class="frac-num">${num * div}</span><span class="frac-den">${den * div}</span></span><span style="margin:0 15px;">=</span></div>`,
            answer: { num, den }, userNum: null, userDen: null,
            hint: `Раздели числитель и знаменатель на ${div}.`
        };
    },
    render: window.TOPICS['fraction_basics'].render,
    onNum: window.TOPICS['fraction_basics'].onNum,
    onClear: window.TOPICS['fraction_basics'].onClear,
    onEnter: window.TOPICS['fraction_basics'].onEnter,
    onReveal: window.TOPICS['fraction_basics'].onReveal
};

window.TOPICS['mixed_to_improper'] = {
    id: 'mixed_to_improper',
    theory: 'Умножь целое на знаменатель и прибавь числитель.',
    generate() {
        const whole = randomInt(2, 9), den = randomInt(3, 9), num = randomInt(1, den - 1);
        return {
            text: 'Переведи в неправильную дробь:',
            answer: whole * den + num,
            html: `<div class="frac-block"><span class="frac-whole">${whole}</span><span class="frac-part"><span class="frac-num">${num}</span><span class="frac-den">${den}</span></span><span style="margin:0 10px;">=</span><div class="input-frac"><div class="input-num input-active" id="inp-improper-num">?</div><div class="input-den">${den}</div></div></div>`,
            hint: `Умножь ${whole} на ${den} и прибавь ${num}.`
        };
    },
    onNum(t, num) { if (state.currentInput.length < 3) state.currentInput += num; document.getElementById('inp-improper-num').innerText = state.currentInput; },
    onClear() { document.getElementById('inp-improper-num').innerText = '?'; },
    getErrorEl() { return document.getElementById('inp-improper-num'); },
    onReveal(t) { document.getElementById('inp-improper-num').innerText = t.answer; }
};

window.TOPICS['improper_to_mixed'] = {
    id: 'improper_to_mixed',
    theory: 'Раздели числитель на знаменатель: частное — целая часть, остаток — числитель.',
    generate() {
        const whole = randomInt(2, 8), den = randomInt(3, 9), rem = randomInt(1, den - 1);
        return {
            text: 'Выдели целую часть:',
            answer1: whole, answer2: rem, step: 1,
            html: `<div class="frac-block"><span class="frac-part"><span class="frac-num">${whole * den + rem}</span><span class="frac-den">${den}</span></span><span style="margin:0 10px;">=</span><div class="input-frac" style="flex-direction:row;"><div class="input-whole input-active" id="inp-mixed-whole" style="margin-right:5px;">?</div><div class="input-frac" style="font-size:1.5rem;"><div class="input-num" id="inp-mixed-rem" style="min-width:40px; min-height:40px; opacity:0.5;">?</div><div class="input-den" style="min-width:40px; min-height:40px;">${den}</div></div></div></div>`,
            hint: `Раздели ${whole * den + rem} на ${den}.`
        };
    },
    onNum(t, num) {
        if (state.currentInput.length < 2) state.currentInput += num;
        document.getElementById(t.step === 1 ? 'inp-mixed-whole' : 'inp-mixed-rem').innerText = state.currentInput;
    },
    onClear(t) { document.getElementById(t.step === 1 ? 'inp-mixed-whole' : 'inp-mixed-rem').innerText = '?'; },
    onEnter(t) {
        if (!state.currentInput) return;
        const vInt = parseInt(state.currentInput);
        if (t.step === 1) {
            if (vInt === t.answer1) {
                t.step = 2; state.currentInput = '';
                document.getElementById('inp-mixed-whole').classList.remove('input-active');
                const remEl = document.getElementById('inp-mixed-rem');
                remEl.classList.add('input-active'); remEl.style.opacity = '1';
                return;
            }
            return handleResult(false, state.currentInput);
        }
        handleResult(vInt === t.answer2, state.currentInput);
    },
    getErrorEl(t) { return document.getElementById(t.step === 1 ? 'inp-mixed-whole' : 'inp-mixed-rem'); },
    onReveal(t) {
        document.getElementById('inp-mixed-whole').innerText = t.answer1;
        const remEl = document.getElementById('inp-mixed-rem');
        remEl.innerText = t.answer2; remEl.style.opacity = '1';
    }
};

window.TOPICS['fraction_equiv'] = {
    id: 'fraction_equiv',
    theory: 'Умножь числитель на то же число, на которое умножили знаменатель.',
    generate() {
        const den1 = randomInt(2, 9), num1 = randomInt(1, den1 - 1), mult = randomInt(2, 6);
        return {
            text: 'Приведи к новому знаменателю:',
            answer: num1 * mult,
            html: `<div class="frac-block"><span class="frac-part"><span class="frac-num">${num1}</span><span class="frac-den">${den1}</span></span><span style="margin:0 10px;">=</span><div class="input-frac"><div class="input-num input-active" id="inp-equiv-num">?</div><div class="input-den">${den1 * mult}</div></div></div>`,
            hint: `Умножь числитель ${num1} на ${mult}.`
        };
    },
    onNum(t, num) { if (state.currentInput.length < 3) state.currentInput += num; document.getElementById('inp-equiv-num').innerText = state.currentInput; },
    onClear() { document.getElementById('inp-equiv-num').innerText = '?'; },
    getErrorEl() { return document.getElementById('inp-equiv-num'); },
    onReveal(t) { document.getElementById('inp-equiv-num').innerText = t.answer; }
};

window.TOPICS['fraction_compare'] = {
    id: 'fraction_compare',
    keyboard: 'compare',
    theory: 'Приведи дроби к общему знаменателю и сравни числители.',
    generate() {
        const den1 = randomInt(2, 5), num1 = randomInt(1, den1 - 1), mult = randomInt(2, 4);
        const den2 = den1 * mult, num2 = randomInt(1, den2 - 1);
        const l = num1 / den1, r = num2 / den2;
        return {
            text: 'Сравни числа:',
            answer: l < r ? '<' : (l > r ? '>' : '='),
            html: `<div class="frac-block" style="gap:15px; font-size:2.5rem;"><span class="frac-part"><span class="frac-num">${num1}</span><span class="frac-den">${den1}</span></span><div class="input-active" style="width:50px; height:50px; display:flex; align-items:center; justify-content:center; border:2px dashed var(--primary); border-radius:8px; font-size:2rem; background:#eff6ff;" id="inp-compare">?</div><span class="frac-part"><span class="frac-num">${num2}</span><span class="frac-den">${den2}</span></span></div>`,
            hint: `Приведи первую дробь к знаменателю ${den2}.`
        };
    },
    getErrorEl() { return document.getElementById('inp-compare'); },
    onReveal(t) { document.getElementById('inp-compare').innerText = t.answer; }
};

function submitCompare(val) {
    if (state.locked) return;
    document.getElementById('inp-compare').innerText = val;
    handleResult(val === state.currentTask.answer, val);
}

window.TOPICS['fraction_mult_cross'] = {
    id: 'fraction_mult_cross',
    theory: 'Сокращай любое верхнее число с любым нижним («крест-накрест») до умножения.',
    generate() {
        let bN0 = randomInt(1, 5), bD1 = randomInt(1, 5); while (getGCD(bN0, bD1) !== 1) bD1 = randomInt(1, 5);
        let bN1 = randomInt(1, 5), bD0 = randomInt(1, 5); while (getGCD(bN1, bD0) !== 1) bD0 = randomInt(1, 5);
        const m1 = randomInt(2, 6), m2 = randomInt(2, 6);
        let n0 = bN0 * m1, d1 = bD1 * m1, n1 = bN1 * m2, d0 = bD0 * m2;
        return {
            text: 'Сократи перед умножением!',
            state: { n0, n1, d0, d1 }, sel: [], phase: 'cross', userNum: null, userDen: null,
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div class="frac-block" style="font-size:2.5rem; margin-bottom:10px;">
                   <span class="frac-part"><span class="frac-num"><span class="cross-el" id="c-n0" onclick="selArchCross('n0')">${n0}</span> × <span class="cross-el" id="c-n1" onclick="selArchCross('n1')">${n1}</span></span><span class="frac-den"><span class="cross-el" id="c-d0" onclick="selArchCross('d0')">${d0}</span> × <span class="cross-el" id="c-d1" onclick="selArchCross('d1')">${d1}</span></span></span>
                </div>
                <div id="cross-action" style="display:none; font-size:1.1rem; color:var(--primary); font-weight:bold;">На сколько сократим?<div class="input-active" id="inp-cross-div" style="margin:10px auto; width:70px; height:50px; font-size:1.8rem; display:flex; justify-content:center; align-items:center; border:2px dashed var(--primary); border-radius:10px;">?</div></div>
                <div id="cross-final" style="display:none; flex-direction:column; align-items:center;">Умножай:<div class="input-frac" style="margin-top:10px;"><div class="input-num input-active" id="c-fin-n" onclick="setArchCrossFocus('num')">?</div><div class="input-den" id="c-fin-d" onclick="setArchCrossFocus('den')">?</div></div></div>
            </div>`,
            hint: 'Выбери верхнее и нижнее число, затем введи их общий делитель.'
        };
    },
    onNum(t, num) {
        if (t.phase === 'cross') {
            if (state.currentInput.length < 2) state.currentInput += num;
            document.getElementById('inp-cross-div').innerText = state.currentInput;
        } else {
            if (state.currentInput.length < 3) state.currentInput += num;
            document.getElementById(`c-fin-${state.inputFocus[0]}`).innerText = state.currentInput;
            if (state.inputFocus === 'num') t.userNum = parseInt(state.currentInput); else t.userDen = parseInt(state.currentInput);
        }
    },
    onClear(t) {
        if (t.phase === 'cross') document.getElementById('inp-cross-div').innerText = '?';
        else { document.getElementById(`c-fin-${state.inputFocus[0]}`).innerText = '?'; if (state.inputFocus === 'num') t.userNum = null; else t.userDen = null; }
    },
    onEnter(t) {
        if (t.phase === 'cross') {
            const div = parseInt(state.currentInput);
            if (!div || div <= 1 || t.sel.length !== 2) return handleResult(false, state.currentInput);
            const [p0, p1] = t.sel;
            if (t.state[p0] % div !== 0 || t.state[p1] % div !== 0) return handleResult(false, state.currentInput);
            t.state[p0] /= div; t.state[p1] /= div;
            t.sel.forEach(p => { const el = document.getElementById('c-' + p); el.innerText = t.state[p]; el.classList.remove('selected'); });
            t.sel = []; state.currentInput = '';
            document.getElementById('inp-cross-div').innerText = '?';
            document.getElementById('cross-action').style.display = 'none';
            if (getGCD(t.state.n0, t.state.d0) === 1 && getGCD(t.state.n0, t.state.d1) === 1 && getGCD(t.state.n1, t.state.d0) === 1 && getGCD(t.state.n1, t.state.d1) === 1) {
                t.phase = 'final'; document.getElementById('cross-final').style.display = 'flex'; setArchCrossFocus('num');
            }
            return;
        }
        if (!t.userNum || !t.userDen) { if (t.userNum && !t.userDen) setArchCrossFocus('den'); return; }
        handleResult(t.userNum === t.state.n0 * t.state.n1 && t.userDen === t.state.d0 * t.state.d1, state.currentInput);
    },
    onReveal(t) {
        document.getElementById('ui-retry').innerText = `Ответ: ${t.state.n0 * t.state.n1}/${t.state.d0 * t.state.d1}`;
    }
};

function selArchCross(id) {
    const t = state.currentTask;
    if (!t || t.phase !== 'cross') return;
    const el = document.getElementById('c-' + id);
    if (t.sel.includes(id)) { t.sel = t.sel.filter(x => x !== id); el.classList.remove('selected'); document.getElementById('cross-action').style.display = 'none'; return; }
    const isNum = id.startsWith('n');
    if ((isNum && t.sel.some(x => x.startsWith('n'))) || (!isNum && t.sel.some(x => x.startsWith('d')))) return;
    t.sel.push(id); el.classList.add('selected');
    if (t.sel.length === 2) { document.getElementById('cross-action').style.display = 'block'; state.currentInput = ''; document.getElementById('inp-cross-div').innerText = '?'; }
}
function setArchCrossFocus(f) {
    state.inputFocus = f; state.currentInput = '';
    document.querySelectorAll('.input-active').forEach(e => e.classList.remove('input-active'));
    document.getElementById(`c-fin-${f[0]}`).classList.add('input-active');
}

window.TOPICS['fraction_add_sub'] = {
    id: 'fraction_add_sub',
    tasksPerSession: 3,
    theory: 'Найди общий знаменатель, приведи числители, сложи или вычти, затем сократи.',
    generate() {
        let [d1, d2, lcm] = pickGoodDenominators();
        const isAdd = Math.random() > 0.45;
        let n1 = randomInt(1, d1 - 1), n2 = randomInt(1, d2 - 1);
        if (!isAdd && (n1 / d1) <= (n2 / d2)) { [n1, d1, n2, d2] = [n2, d2, n1, d1]; }
        const op = isAdd ? '+' : '−';
        return {
            n1, d1, n2, d2, lcm, op, isAdd, phase: 'den',
            chosenDen: null, userNum1: null, userNum2: null, resNum: null, resDen: null, userFinN: null, userFinD: null,
            text: isAdd ? 'Сложи дроби:' : 'Вычти дроби:',
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div id="as-work" class="frac-block" style="font-size:2.2rem; gap:8px;">
                    <span class="frac-part"><span class="frac-num">${n1}</span><span class="frac-den">${d1}</span></span><span>${op}</span>
                    <span class="frac-part"><span class="frac-num">${n2}</span><span class="frac-den">${d2}</span></span><span>=</span>
                    <span class="frac-part"><span class="frac-num" style="color:var(--muted);">?</span><div class="input-active" id="inp-as-den" style="min-width:55px; min-height:45px; border:2px dashed var(--primary); border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:1.8rem;">?</div></span>
                </div>
            </div>`,
            hint: `Общий знаменатель: ${lcm}.`
        };
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        if (t.phase === 'den') document.getElementById('inp-as-den').innerText = state.currentInput;
        else if (t.phase === 'nums') {
            document.getElementById(`inp-as-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'n1') t.userNum1 = parseInt(state.currentInput); else t.userNum2 = parseInt(state.currentInput);
        } else if (t.phase === 'sum') document.getElementById('inp-as-sum').innerText = state.currentInput;
        else {
            document.getElementById(`inp-as-${state.inputFocus}`).innerText = state.currentInput;
            if (state.inputFocus === 'fn') t.userFinN = parseInt(state.currentInput); else t.userFinD = parseInt(state.currentInput);
        }
    },
    onClear(t) {
        const el = document.getElementById(t.phase === 'den' ? 'inp-as-den' : t.phase === 'sum' ? 'inp-as-sum' : `inp-as-${state.inputFocus}`);
        if (el) el.innerText = '?';
        if (t.phase === 'nums') { if (state.inputFocus === 'n1') t.userNum1 = null; else t.userNum2 = null; }
        if (t.phase === 'final') { if (state.inputFocus === 'fn') t.userFinN = null; else t.userFinD = null; }
    },
    onEnter(t) {
        const val = state.currentInput;
        if (t.phase === 'den') {
            const d = parseInt(val);
            if (!d || d < t.lcm || d % t.d1 !== 0 || d % t.d2 !== 0) return handleResult(false, val);
            if (d > t.lcm && !state.sessionFlags.includes('stubborn')) state.sessionFlags.push('stubborn');
            t.chosenDen = d; t.phase = 'nums'; state.currentInput = ''; state.inputFocus = 'n1';
            document.getElementById('as-work').innerHTML = `<span class="frac-part"><div class="input-num input-active" id="inp-as-n1" onclick="setAsFocus('n1')" style="min-width:50px; min-height:42px; font-size:1.6rem;">?</div><div class="frac-den">${d}</div></span><span>${t.op}</span><span class="frac-part"><div class="input-num" id="inp-as-n2" onclick="setAsFocus('n2')" style="min-width:50px; min-height:42px; font-size:1.6rem;">?</div><div class="frac-den">${d}</div></span>`;
            return;
        }
        if (t.phase === 'nums') {
            if (!t.userNum1 || !t.userNum2) { if (t.userNum1 && !t.userNum2) setAsFocus('n2'); return; }
            const exp1 = t.n1 * (t.chosenDen / t.d1), exp2 = t.n2 * (t.chosenDen / t.d2);
            if (t.userNum1 !== exp1 || t.userNum2 !== exp2) return handleResult(false, val);
            t.phase = 'sum'; state.currentInput = '';
            document.getElementById('as-work').innerHTML = `<span class="frac-part"><span class="frac-num">${exp1}</span><span class="frac-den">${t.chosenDen}</span></span><span>${t.op}</span><span class="frac-part"><span class="frac-num">${exp2}</span><span class="frac-den">${t.chosenDen}</span></span><span>=</span><span class="frac-part"><div class="input-num input-active" id="inp-as-sum" style="min-width:55px; min-height:44px; font-size:1.7rem;">?</div><div class="frac-den">${t.chosenDen}</div></span>`;
            return;
        }
        if (t.phase === 'sum') {
            const s = parseInt(val);
            const exp1 = t.n1 * (t.chosenDen / t.d1), exp2 = t.n2 * (t.chosenDen / t.d2);
            const expSum = t.isAdd ? exp1 + exp2 : exp1 - exp2;
            if (s !== expSum) return handleResult(false, val);
            t.resNum = expSum; t.resDen = t.chosenDen;
            if (getGCD(t.resNum, t.resDen) === 1) return handleResult(true, val);
            t.phase = 'final'; state.currentInput = ''; state.inputFocus = 'fn';
            document.getElementById('as-work').innerHTML = `<span class="frac-part"><span class="frac-num">${t.resNum}</span><span class="frac-den">${t.resDen}</span></span><span>=</span><div class="input-frac" style="font-size:1.6rem;"><div class="input-num input-active" id="inp-as-fn" onclick="setAsFocus('fn')" style="min-width:50px; min-height:42px;">?</div><div class="input-den" id="inp-as-fd" onclick="setAsFocus('fd')" style="min-width:50px; min-height:42px;">?</div></div>`;
            return;
        }
        if (!t.userFinN || !t.userFinD) { if (t.userFinN && !t.userFinD) setAsFocus('fd'); return; }
        const g = getGCD(t.resNum, t.resDen);
        handleResult(t.userFinN === t.resNum / g && t.userFinD === t.resDen / g, val);
    },
    onReveal(t) {
        const num = t.isAdd ? (t.n1 * (t.lcm / t.d1) + t.n2 * (t.lcm / t.d2)) : (t.n1 * (t.lcm / t.d1) - t.n2 * (t.lcm / t.d2));
        const g = getGCD(num, t.lcm);
        document.getElementById('ui-retry').innerText = `Ответ: ${num / g}/${t.lcm / g}`;
    }
};

function setAsFocus(f) {
    state.inputFocus = f; state.currentInput = '';
    document.querySelectorAll('#as-work .input-active').forEach(e => e.classList.remove('input-active'));
    document.getElementById(`inp-as-${f}`).classList.add('input-active');
}