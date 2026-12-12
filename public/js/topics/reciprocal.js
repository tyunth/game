window.TOPICS['fraction_reciprocal'] = {
    id: 'fraction_reciprocal',
    tasksPerSession: 4,
    theory: '<b>Взаимно-обратные числа</b> — два числа, произведение которых равно 1.<br><br>• Для дроби <b>a/b</b> обратная дробь — <b>b/a</b> (числитель и знаменатель меняются местами).<br>• Для натурального числа <b>n</b> (это n/1) обратное число — <b>1/n</b>.<br>• Для дроби вида <b>1/n</b> обратное число — целое число <b>n</b>.<br>• Для смешанного числа: сначала переведи его в <b>неправильную дробь</b>, а потом переверни!',
    generate() {
        if (!state.recQueue || state.recQueue.length === 0) {
            state.recQueue = ['proper', 'natural', 'unit', 'mixed'].sort(() => Math.random() - 0.5);
        }
        const mode = state.recQueue.pop();

        let w = 0, rem = 0, d = 1;
        let impN = 1, expW = 0, expN = 1, expD = 1;
        let needsConvert = false, needsWholeOnly = false;

        if (mode === 'proper') {
            d = randomInt(3, 12);
            rem = randomInt(2, d - 1);
            while (getGCD(rem, d) !== 1) rem = randomInt(2, d - 1);
            impN = rem;
            expN = d; expD = rem;
        } else if (mode === 'natural') {
            w = randomInt(2, 15);
            impN = w;
            expN = 1; expD = w;
        } else if (mode === 'unit') {
            d = randomInt(2, 15);
            rem = 1; impN = 1;
            needsWholeOnly = true;
            expW = d; expN = 0; expD = 1;
        } else {
            w = randomInt(1, 5);
            d = randomInt(2, 9);
            rem = randomInt(1, d - 1);
            while (getGCD(rem, d) !== 1) rem = randomInt(1, d - 1);
            impN = w * d + rem;
            needsConvert = true;
            expN = d; expD = impN;
        }

        const sourceHtml = fmtMixedHTML(w, rem, d);

        return {
            mode, w, rem, d, impN, expW, expN, expD,
            needsConvert, needsWholeOnly,
            phase: needsConvert ? 'convert' : 'flip',
            userConv: null, userW: null, userN: null, userD: null,
            text: 'Найди взаимно-обратное число:',
            html: `<div style="display:flex; flex-direction:column; align-items:center; width:100%;">
                <div class="frac-block" style="font-size:2.1rem; margin-bottom:12px;">
                    ${sourceHtml}
                </div>
                <div id="rc-work" style="width:100%; display:flex; flex-direction:column; align-items:center;"></div>
            </div>`,
            hint: needsConvert
                ? 'Сначала переведи смешанное число в неправильную дробь: целое × знаменатель + числитель.'
                : (needsWholeOnly
                    ? 'Переверни дробь 1/n: получится целое число n (без знаменателя 1).'
                    : 'Поменяй числитель и знаменатель местами. Для натурального числа n знаменатель равен 1.')
        };
    },
    render(t) {
        const box = document.getElementById('rc-work');
        state.currentInput = '';

        if (t.phase === 'convert') {
            t.userConv = null;
            state.inputFocus = 'c0';
            box.innerHTML = `<div style="font-size:0.95rem; color:var(--muted); margin-bottom:8px;">Шаг 1: Переведи в неправильную дробь</div>
                <div class="frac-block" style="font-size:2rem; align-items:center;">
                    ${fmtMixedHTML(t.w, t.rem, t.d)}
                    <span style="margin:0 10px;">=</span>
                    <span class="frac-part">
                        <div class="input-num input-active" id="inp-rc-c0" style="min-width:54px; min-height:44px; font-size:1.7rem;">?</div>
                        <div class="frac-den" style="color:var(--text);">${t.d}</div>
                    </span>
                </div>`;
            return;
        }

        const leftHtml = t.d === 1
            ? `<span class="frac-whole">${t.w}</span>`
            : `<span class="frac-part"><span class="frac-num">${t.impN}</span><span class="frac-den">${t.d}</span></span>`;
        const stepTitle = t.needsConvert
            ? 'Шаг 2: Переверни неправильную дробь, чтобы произведение было равно 1:'
            : 'Дополни равенство взаимно-обратным числом:';

        if (t.needsWholeOnly) {
            t.userW = null;
            state.inputFocus = 'fw';
            box.innerHTML = `<div style="font-size:0.92rem; color:var(--muted); margin-bottom:8px; text-align:center;">${stepTitle}</div>
                <div class="frac-block" style="font-size:2.1rem; align-items:center;">
                    ${leftHtml}
                    <span style="margin:0 8px;">×</span>
                    <div class="input-whole input-active" id="inp-rc-fw" style="min-width:60px; min-height:52px; font-size:1.8rem;">?</div>
                    <span style="margin:0 8px;">=</span>
                    <span>1</span>
                </div>`;
        } else {
            t.userN = null;
            t.userD = null;
            state.inputFocus = 'fn';
            box.innerHTML = `<div style="font-size:0.92rem; color:var(--muted); margin-bottom:8px; text-align:center;">${stepTitle}</div>
                <div class="frac-block" style="font-size:2.1rem; align-items:center;">
                    ${leftHtml}
                    <span style="margin:0 8px;">×</span>
                    <div class="input-frac" style="font-size:1.7rem;">
                        <div class="input-num input-active" id="inp-rc-fn" onclick="setRecipFocus('fn')" style="min-width:52px; min-height:44px;">?</div>
                        <div class="input-den" id="inp-rc-fd" onclick="setRecipFocus('fd')" style="min-width:52px; min-height:44px;">?</div>
                    </div>
                    <span style="margin:0 8px;">=</span>
                    <span>1</span>
                </div>`;
        }
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        const el = document.getElementById(`inp-rc-${state.inputFocus}`);
        if (el) el.innerText = state.currentInput;
        if (t.phase === 'convert') {
            t.userConv = parseInt(state.currentInput, 10);
        } else if (t.needsWholeOnly) {
            t.userW = parseInt(state.currentInput, 10);
        } else {
            if (state.inputFocus === 'fn') t.userN = parseInt(state.currentInput, 10);
            else t.userD = parseInt(state.currentInput, 10);
        }
    },
    onClear(t) {
        const el = document.getElementById(`inp-rc-${state.inputFocus}`);
        if (el) el.innerText = '?';
        if (t.phase === 'convert') {
            t.userConv = null;
        } else if (t.needsWholeOnly) {
            t.userW = null;
        } else {
            if (state.inputFocus === 'fn') t.userN = null;
            else t.userD = null;
        }
    },
    onEnter(t) {
        if (t.phase === 'convert') {
            if (t.userConv === null) return;
            if (t.userConv !== t.impN) return handleResult(false, `${t.userConv}`);
            t.phase = 'flip';
            this.render(t);
            return;
        }
        if (t.needsWholeOnly) {
            if (t.userW === null) return;
            return handleResult(t.userW === t.expW, `${t.userW}`);
        }
        if (t.userN === null || t.userD === null) {
            if (t.userN !== null && t.userD === null) setRecipFocus('fd');
            return;
        }
        const ok = (t.userN === t.expN && t.userD === t.expD);
        return handleResult(ok, `${t.userN}/${t.userD}`);
    },
    getHint(t) {
        if (t.phase === 'convert') return `Переведи смешанное число в неправильную дробь: ${t.w} × ${t.d} + ${t.rem}.`;
        if (t.needsWholeOnly) return `Переверни дробь 1/${t.d}: получится целое число ${t.d} (без знаменателя 1).`;
        if (t.d === 1) return `Для натурального числа ${t.w} (это ${t.w}/1) обратное число — 1/${t.w}.`;
        return 'Поменяй числитель и знаменатель местами, чтобы произведение было равно 1.';
    },
    getErrorEl() {
        return document.getElementById(`inp-rc-${state.inputFocus}`);
    },
    onReveal(t) {
        const ansStr = t.needsWholeOnly ? `${t.expW}` : `${t.expN}/${t.expD}`;
        document.getElementById('ui-retry').innerText = `Правильный ответ: ${ansStr}`;
    }
};

function setRecipFocus(f) {
    FracHelper.setFocus('rc-work', 'inp-rc', f);
}
