window.TOPICS['fraction_simplify_hard'] = {
    id: 'fraction_simplify_hard',
    tasksPerSession: 3,
    theory: '<b>Большое сокращение:</b> когда числа большие, не пытайся сразу найти самый большой делитель. Сокращай постепенно (шагами)!<br><br><b>Пример:</b> 168/252.<br>Оба чётные, делим на 2: 84/126.<br>Опять чётные, делим на 2: 42/63.<br>Делятся на 7: 6/9.<br>Делятся на 3: 2/3.',
    generate() {
        let finalNum = randomInt(1, 5);
        let finalDen = randomInt(2, 7);
        while (getGCD(finalNum, finalDen) !== 1 || finalNum === finalDen) {
            finalNum = randomInt(1, 5);
            finalDen = randomInt(2, 7);
        }

        const factors = [2, 2, 3, 3, 5, 7];
        let num = finalNum, den = finalDen;
        for (let i = 0; i < 3; i++) {
            const f = factors[randomInt(0, factors.length - 1)];
            num *= f; den *= f;
        }

        return {
            text: 'Сократи дробь:',
            num, den,
            html: `<div class="frac-block" style="font-size:3rem; transition: transform 0.3s;" id="ui-step-frac">
                      <span class="frac-part"><span class="frac-num">${num}</span><span class="frac-den">${den}</span></span>
                   </div>
                   <div style="margin-top:20px; font-size:1.1rem; color:var(--muted);">
                      На сколько разделим сейчас?<br>
                      <div class="input-active" id="inp-step-div" style="margin:10px auto; width:70px; height:50px; font-size:1.8rem; display:flex; justify-content:center; align-items:center; border:2px dashed var(--primary); border-radius:10px; background:#eff6ff;">?</div>
                   </div>`,
            hint: 'Используй признаки делимости! Если оба числа оканчиваются на чётную цифру — дели на 2. Если на 0 или 5 — дели на 5.'
        };
    },
    onNum(t, num) {
        if (state.currentInput.length < 3) state.currentInput += num;
        document.getElementById('inp-step-div').innerText = state.currentInput;
    },
    onClear() {
        const el = document.getElementById('inp-step-div');
        if (el) el.innerText = '?';
    },
    onEnter(t) {
        const div = parseInt(state.currentInput);
        if (!div || div <= 1 || t.num % div !== 0 || t.den % div !== 0) {
            return handleResult(false, state.currentInput);
        }
        t.steps = (t.steps || 0) + 1;
        t.num /= div; t.den /= div;
        const fracEl = document.getElementById('ui-step-frac');
        fracEl.innerHTML = `<span class="frac-part"><span class="frac-num">${t.num}</span><span class="frac-den">${t.den}</span></span>`;
        fracEl.style.transform = 'scale(1.1)';
        setTimeout(() => { fracEl.style.transform = 'scale(1)'; }, 200);

        state.currentInput = '';
        document.getElementById('inp-step-div').innerText = '?';
        if (getGCD(t.num, t.den) === 1) {
            if (t.steps >= 3 && !state.sessionFlags.includes('tiny_steps')) {
                state.sessionFlags.push('tiny_steps');
            }
            handleResult(true, div);
        }
    },
    getErrorEl() { return document.getElementById('inp-step-div'); },
    onReveal(t) {
        const gcd = getGCD(t.num, t.den);
        document.getElementById('ui-retry').innerText = `Итоговый ответ: ${t.num / gcd}/${t.den / gcd}`;
        document.getElementById('inp-step-div').innerText = '';
    }
};