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