const CHESS_FILES = 'abcdefgh';

const CHESS_INITIAL_PIECES = {
    g1: 'K', h5: 'Q', d3: 'R', e7: 'N', a2: 'P', b2: 'P', f2: 'P', g2: 'P', h2: 'P',
    h8: 'k', c7: 'q', a8: 'r', b6: 'n', a7: 'p', b7: 'p', f7: 'p', g7: 'p', h7: 'p'
};

const CHESS_SVG = {
    K: `<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/><path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none"/></g></svg>`,
    Q: `<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.6"/><circle cx="14" cy="9" r="2.6"/><circle cx="22.5" cy="8" r="2.6"/><circle cx="31" cy="9" r="2.6"/><circle cx="39" cy="12" r="2.6"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>`,
    R: `<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none"/></g></svg>`,
    B: `<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none"/></g></svg>`,
    N: `<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><circle cx="15" cy="15.5" r="1" fill="#1e293b"/></g></svg>`,
    P: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    k: `<svg viewBox="0 0 45 45"><g fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" fill="none" stroke-width="2"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/><path d="M20 8h5" fill="none" stroke-width="2"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="#e2e8f0" stroke-width="1.2"/></g></svg>`,
    q: `<svg viewBox="0 0 45 45"><g fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.6"/><circle cx="14" cy="9" r="2.6"/><circle cx="22.5" cy="8" r="2.6"/><circle cx="31" cy="9" r="2.6"/><circle cx="39" cy="12" r="2.6"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/><path d="M11 29.5c7-1.5 16-1.5 23 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="#e2e8f0" stroke-width="1.2"/></g></svg>`,
    r: `<svg viewBox="0 0 45 45"><g fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12zM14 29.5v-13h17v13H14zM14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/><path d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" fill="none" stroke="#e2e8f0" stroke-width="1"/></g></svg>`,
    b: `<svg viewBox="0 0 45 45"><g fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="#e2e8f0" stroke-width="1.2"/></g></svg>`,
    n: `<svg viewBox="0 0 45 45"><g fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/><circle cx="15" cy="15.5" r="1" fill="#e2e8f0" stroke="none"/></g></svg>`,
    p: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#1e293b" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round"/></svg>`
};

let chessState = {
    board: null,
    phase: 1,       // 1 = 1-й ход белых, 2 = 2-й ход белых, 3 = решена
    selected: null, // 'h5'
    legalTargets: [],
    lastMove: null, // ['h5', 'h7']
    mateSquare: null,
    locked: false,
    solvedBefore: false,
    attempts: 0,
    resetTimer: null
};

function chessParseInitial() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (const [sq, p] of Object.entries(CHESS_INITIAL_PIECES)) {
        const f = CHESS_FILES.indexOf(sq[0]);
        const r = parseInt(sq[1], 10) - 1;
        b[r][f] = p;
    }
    return b;
}

function chessCloneBoard(b) {
    return b.map(row => row.slice());
}

function chessIsWhite(p) {
    return !!(p && p === p.toUpperCase());
}

function chessInBounds(r, f) {
    return r >= 0 && r < 8 && f >= 0 && f < 8;
}

function chessAttackedBy(b, tr, tf, byWhite) {
    const pr = byWhite ? tr - 1 : tr + 1;
    for (const df of [-1, 1]) {
        if (chessInBounds(pr, tf + df) && b[pr][tf + df] === (byWhite ? 'P' : 'p')) return true;
    }
    for (const [dr, df] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        if (chessInBounds(tr + dr, tf + df) && b[tr + dr][tf + df] === (byWhite ? 'N' : 'n')) return true;
    }
    for (let dr = -1; dr <= 1; dr++) for (let df = -1; df <= 1; df++) {
        if ((dr || df) && chessInBounds(tr + dr, tf + df) && b[tr + dr][tf + df] === (byWhite ? 'K' : 'k')) return true;
    }
    for (const [dr, df] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        let r = tr + dr, f = tf + df;
        while (chessInBounds(r, f)) {
            const p = b[r][f];
            if (p) {
                if (chessIsWhite(p) === byWhite && (p.toUpperCase() === 'R' || p.toUpperCase() === 'Q')) return true;
                break;
            }
            r += dr; f += df;
        }
    }
    for (const [dr, df] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
        let r = tr + dr, f = tf + df;
        while (chessInBounds(r, f)) {
            const p = b[r][f];
            if (p) {
                if (chessIsWhite(p) === byWhite && (p.toUpperCase() === 'B' || p.toUpperCase() === 'Q')) return true;
                break;
            }
            r += dr; f += df;
        }
    }
    return false;
}

function chessInCheck(b, whiteKing) {
    const k = whiteKing ? 'K' : 'k';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        if (b[r][f] === k) return chessAttackedBy(b, r, f, !whiteKing);
    }
    return false;
}

function chessGenLegalMovesFrom(b, fromSq) {
    const f = CHESS_FILES.indexOf(fromSq[0]);
    const r = parseInt(fromSq[1], 10) - 1;
    const p = b[r][f];
    if (!p || !chessIsWhite(p)) return [];
    const t = p.toUpperCase();
    const res = [];

    const pushIfLegal = (nr, nf) => {
        const nb = chessCloneBoard(b);
        nb[nr][nf] = p;
        nb[r][f] = null;
        if (!chessInCheck(nb, true)) res.push(CHESS_FILES[nf] + (nr + 1));
    };

    if (t === 'P') {
        if (chessInBounds(r + 1, f) && !b[r + 1][f]) {
            pushIfLegal(r + 1, f);
            if (r === 1 && !b[r + 2][f]) pushIfLegal(r + 2, f);
        }
        for (const df of [-1, 1]) {
            if (chessInBounds(r + 1, f + df) && b[r + 1][f + df] && !chessIsWhite(b[r + 1][f + df])) {
                pushIfLegal(r + 1, f + df);
            }
        }
    } else if (t === 'N') {
        for (const [dr, df] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nf = f + df;
            if (chessInBounds(nr, nf) && (!b[nr][nf] || !chessIsWhite(b[nr][nf]))) pushIfLegal(nr, nf);
        }
    } else if (t === 'K') {
        for (let dr = -1; dr <= 1; dr++) for (let df = -1; df <= 1; df++) {
            if (!dr && !df) continue;
            const nr = r + dr, nf = f + df;
            if (chessInBounds(nr, nf) && (!b[nr][nf] || !chessIsWhite(b[nr][nf]))) pushIfLegal(nr, nf);
        }
    } else {
        const dirs = [];
        if (t === 'R' || t === 'Q') dirs.push([1,0],[-1,0],[0,1],[0,-1]);
        if (t === 'B' || t === 'Q') dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
        for (const [dr, df] of dirs) {
            let nr = r + dr, nf = f + df;
            while (chessInBounds(nr, nf)) {
                if (!b[nr][nf]) pushIfLegal(nr, nf);
                else {
                    if (!chessIsWhite(b[nr][nf])) pushIfLegal(nr, nf);
                    break;
                }
                nr += dr; nf += df;
            }
        }
    }
    return res;
}

function chessApplyMove(b, fromSq, toSq) {
    const ff = CHESS_FILES.indexOf(fromSq[0]), fr = parseInt(fromSq[1], 10) - 1;
    const tf = CHESS_FILES.indexOf(toSq[0]), tr = parseInt(toSq[1], 10) - 1;
    const nb = chessCloneBoard(b);
    nb[tr][tf] = nb[fr][ff];
    nb[fr][ff] = null;
    return nb;
}

function chessSetStatus(html, bg = '#f8fafc', border = '#e2e8f0', color = 'var(--text)') {
    const box = document.getElementById('chess-status-box');
    if (!box) return;
    box.style.background = bg;
    box.style.borderColor = border;
    box.style.color = color;
    box.innerHTML = html;
}

function renderChessBoard() {
    const grid = document.getElementById('chess-board');
    if (!grid || !chessState.board) return;

    let html = '';
    for (let r = 7; r >= 0; r--) {
        for (let f = 0; f < 8; f++) {
            const sq = CHESS_FILES[f] + (r + 1);
            const isLight = (r + f) % 2 === 1;
            const piece = chessState.board[r][f];
            const isSelected = chessState.selected === sq;
            const isTarget = chessState.legalTargets.includes(sq);
            const isLast = chessState.lastMove && (chessState.lastMove[0] === sq || chessState.lastMove[1] === sq);
            const isMateSq = chessState.mateSquare === sq;

            let bg = isLight ? '#f0d9b5' : '#b58863';
            if (isLast) bg = isLight ? '#f7ec7d' : '#dac34b';
            if (isSelected) bg = '#7dd3fc';
            if (isMateSq) bg = '#ef4444';

            const fileLabel = r === 0 ? `<span style="position:absolute; right:2px; bottom:1px; font-size:0.62rem; font-weight:bold; opacity:0.65; color:${isLight ? '#7c5a3c' : '#f7e5cb'}; pointer-events:none;">${CHESS_FILES[f]}</span>` : '';
            const rankLabel = f === 0 ? `<span style="position:absolute; left:2px; top:1px; font-size:0.62rem; font-weight:bold; opacity:0.65; color:${isLight ? '#7c5a3c' : '#f7e5cb'}; pointer-events:none;">${r + 1}</span>` : '';

            let marker = '';
            if (isTarget) {
                marker = piece
                    ? `<span style="position:absolute; inset:3px; border:3px solid rgba(16,185,129,0.85); border-radius:50%; pointer-events:none;"></span>`
                    : `<span style="position:absolute; width:28%; height:28%; border-radius:50%; background:rgba(16,185,129,0.75); pointer-events:none;"></span>`;
            }

            const pieceHtml = piece
                ? `<div style="width:86%; height:86%; display:flex; align-items:center; justify-content:center; pointer-events:none;">${CHESS_SVG[piece]}</div>`
                : '';

            html += `<div onclick="onChessSquareClick('${sq}')" style="position:relative; width:100%; height:100%; background:${bg}; display:flex; align-items:center; justify-content:center; cursor:pointer; user-select:none;">
                ${rankLabel}${fileLabel}${pieceHtml}${marker}
            </div>`;
        }
    }
    grid.innerHTML = html;
}

function setupChessStart(keepMessage = false) {
    clearTimeout(chessState.resetTimer);
    chessState.board = chessParseInitial();
    chessState.phase = 1;
    chessState.selected = null;
    chessState.legalTargets = [];
    chessState.lastMove = null;
    chessState.mateSquare = null;
    chessState.locked = false;
    if (!keepMessage) {
        chessSetStatus('Ход белых — найди <b>мат в 2 хода</b>! Нажми на фигуру, затем на клетку, куда хочешь пойти.');
    }
    renderChessBoard();
}

function setupChessPhase2() {
    clearTimeout(chessState.resetTimer);
    let b = chessApplyMove(chessParseInitial(), 'h5', 'h7');
    b = chessApplyMove(b, 'h8', 'h7');
    chessState.board = b;
    chessState.phase = 2;
    chessState.selected = null;
    chessState.legalTargets = [];
    chessState.lastMove = ['h8', 'h7'];
    chessState.mateSquare = null;
    chessState.locked = false;
    renderChessBoard();
}

function setupChessSolvedBoard() {
    clearTimeout(chessState.resetTimer);
    let b = chessApplyMove(chessParseInitial(), 'h5', 'h7');
    b = chessApplyMove(b, 'h8', 'h7');
    b = chessApplyMove(b, 'd3', 'h3');
    chessState.board = b;
    chessState.phase = 3;
    chessState.selected = null;
    chessState.legalTargets = [];
    chessState.lastMove = ['d3', 'h3'];
    chessState.mateSquare = 'h7';
    chessState.locked = true;
    renderChessBoard();
}

function openChessModal() {
    document.getElementById('chess-modal').classList.add('active');
    setupChessStart(false);

    if (!state.studentId) return;
    fetch(`/api/chess-status/${encodeURIComponent(state.studentId)}`)
        .then(r => r.json())
        .then(data => {
            chessState.solvedBefore = !!data.solved;
            chessState.attempts = data.attempts || 0;
            const retryBtn = document.getElementById('chess-replay-btn');
            if (data.solved) {
                setupChessSolvedBoard();
                chessSetStatus(
                    '✅ <b>Задача решена!</b> Знаменитый «Мат Анастасии»: <b>1. Ф×h7+ Кр×h7 2. Лh3#</b>.',
                    '#eafaf1', '#2ecc71', '#1e8449'
                );
                if (retryBtn) retryBtn.style.display = 'inline-block';
            } else {
                if (retryBtn) retryBtn.style.display = 'none';
            }
        })
        .catch(() => {});
}

function closeChessModal() {
    clearTimeout(chessState.resetTimer);
    document.getElementById('chess-modal').classList.remove('active');
}

function replayChessPuzzle() {
    const retryBtn = document.getElementById('chess-replay-btn');
    if (retryBtn) retryBtn.style.display = 'none';
    setupChessStart(false);
}

function onChessSquareClick(sq) {
    if (chessState.locked || chessState.phase === 3) return;

    const f = CHESS_FILES.indexOf(sq[0]);
    const r = parseInt(sq[1], 10) - 1;
    const clickedPiece = chessState.board[r][f];

    // Клик по допустимому полю назначения — делаем ход
    if (chessState.selected && chessState.legalTargets.includes(sq)) {
        const fromSq = chessState.selected;
        const moveStr = `${fromSq}-${sq}`;
        chessState.selected = null;
        chessState.legalTargets = [];
        chessState.board = chessApplyMove(chessState.board, fromSq, sq);
        chessState.lastMove = [fromSq, sq];
        renderChessBoard();
        handleChessMove(moveStr);
        return;
    }

    // Выбор белой фигуры
    if (clickedPiece && chessIsWhite(clickedPiece)) {
        if (chessState.selected === sq) {
            chessState.selected = null;
            chessState.legalTargets = [];
        } else {
            chessState.selected = sq;
            chessState.legalTargets = chessGenLegalMovesFrom(chessState.board, sq);
        }
        renderChessBoard();
        return;
    }

    chessState.selected = null;
    chessState.legalTargets = [];
    renderChessBoard();
}

function sendChessAttempt(move1, move2) {
    if (!state.studentId) return Promise.resolve(null);
    return fetch('/api/chess-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: state.studentId, move1, move2 })
    }).then(r => r.json()).catch(() => null);
}

function handleChessMove(moveStr) {
    if (chessState.phase === 1) {
        if (moveStr === 'h5-h7') {
            chessState.locked = true;
            chessSetStatus('🔥 <b>1. Ф×h7+!</b> Отличная жертва! Чёрный король вынужден бить...', '#eff6ff', '#3b82f6', '#1d4ed8');
            chessState.resetTimer = setTimeout(() => {
                setupChessPhase2();
                chessSetStatus('Чёрные сыграли <b>1... Кр×h7</b>. Теперь <b>2-й ход белых</b> — поставь мат в 1 ход!', '#eff6ff', '#3b82f6', '#1d4ed8');
            }, 650);
            return;
        }

        chessState.locked = true;
        sendChessAttempt(moveStr, '');
        chessSetStatus('🤔 Не совсем так — чёрные здесь защитятся! Поищи шаг с жертвой, чтобы вскрыть линию «h».', '#fff7ed', '#f59e0b', '#b45309');
        chessState.resetTimer = setTimeout(() => {
            setupChessStart(true);
        }, 1100);
        return;
    }

    if (chessState.phase === 2) {
        if (moveStr === 'd3-h3') {
            chessState.phase = 3;
            chessState.locked = true;
            chessState.mateSquare = 'h7';
            renderChessBoard();

            sendChessAttempt('h5-h7', 'd3-h3').then(res => {
                let extra = '';
                if (res && res.firstTimeSolved) {
                    chessState.solvedBefore = true;
                    extra += `<div style="margin-top:4px; font-weight:bold; color:#16a34a;">+${res.earnedXp} XP за решение задачи!</div>`;
                    if (res.newAchievements && res.newAchievements.length) {
                        state.achievements = [...new Set([...(state.achievements || []), ...res.newAchievements])];
                        const names = res.newAchievements.map(id => typeof achName === 'function' ? achName(id) : id);
                        extra += `<div style="margin-top:4px; font-weight:bold; color:var(--primary);">🏆 Новая награда: ${names.join(', ')}</div>`;
                    }
                    if (typeof loadProgress === 'function') loadProgress();
                }
                chessSetStatus(
                    `🏆 <b>Шах и мат!</b> Это знаменитый «Мат Анастасии» (<b>1. Ф×h7+ Кр×h7 2. Лh3#</b>)!${extra}`,
                    '#eafaf1', '#2ecc71', '#1e8449'
                );
                const retryBtn = document.getElementById('chess-replay-btn');
                if (retryBtn) retryBtn.style.display = 'inline-block';
            });
            return;
        }

        chessState.locked = true;
        sendChessAttempt('h5-h7', moveStr);
        chessSetStatus('Почти! На 2-м ходу можно сразу поставить мат — посмотри на белую ладью!', '#fff7ed', '#f59e0b', '#b45309');
        chessState.resetTimer = setTimeout(() => {
            setupChessPhase2();
        }, 1000);
    }
}
