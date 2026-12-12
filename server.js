const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'teacher';
const ADMIN_PASS = process.env.ADMIN_PASS || 'math123';

const adminAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Basic ')) {
        return res.status(401).setHeader('WWW-Authenticate', 'Basic').send('');
    }
    try {
        const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
        const sep = decoded.indexOf(':');
        const user = sep >= 0 ? decoded.slice(0, sep) : '';
        const pass = sep >= 0 ? decoded.slice(sep + 1) : '';
        if (user === ADMIN_USER && pass === ADMIN_PASS) return next();
    } catch (e) {}
    return res.status(401).setHeader('WWW-Authenticate', 'Basic').send('');
};

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Админка: защищаем статический файл авторизацией до express.static
app.get(['/admin', '/admin.html'], adminAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./database.sqlite');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        name TEXT,
        class_name TEXT,
        streak INTEGER DEFAULT 0,
        last_played_date TEXT,
        achievements TEXT DEFAULT '[]'
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id TEXT,
        topic_id TEXT,
        date TEXT,
        medal TEXT,
        score INTEGER,
        hints_used INTEGER DEFAULT 0,
        FOREIGN KEY(student_id) REFERENCES students(id)
    )`);

    // Новая таблица для аналитики
    db.run(`CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id TEXT,
        action TEXT,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    db.run(`CREATE TABLE IF NOT EXISTS topic_progress (
        student_id TEXT,
        topic_id TEXT,
        streak INTEGER DEFAULT 0,
        last_played_date TEXT,
        PRIMARY KEY (student_id, topic_id)
    )`);
	
    // Справочник классов (нужен, чтобы помечать целый класс как тестовый)
    db.run(`CREATE TABLE IF NOT EXISTS classes (
        name TEXT PRIMARY KEY,
        is_test INTEGER DEFAULT 0
    )`);
	
    // Флаг «тестовый» и XP у ученика. ALTER выполняем, только если колонки ещё нет.
    db.all("PRAGMA table_info(students)", (e, cols) => {
        if (!cols) return;
        if (!cols.some(c => c.name === 'is_test')) db.run("ALTER TABLE students ADD COLUMN is_test INTEGER DEFAULT 0");
        if (!cols.some(c => c.name === 'xp')) db.run("ALTER TABLE students ADD COLUMN xp INTEGER DEFAULT 0");
    });
    // Заполняем справочник классов текущими значениями
    db.run("INSERT OR IGNORE INTO classes (name) SELECT DISTINCT class_name FROM students WHERE class_name IS NOT NULL AND class_name != ''");

    // --- Устройства (античит) ---
    db.run(`CREATE TABLE IF NOT EXISTS devices (
        hash TEXT PRIMARY KEY,
        ua TEXT, platform TEXT, screen TEXT, viewport TEXT, dpr REAL,
        lang TEXT, langs TEXT, tz TEXT, tz_offset INTEGER,
        touch INTEGER, coarse INTEGER, cores INTEGER, memory INTEGER,
        dnt TEXT, standalone INTEGER,
        first_seen TEXT, last_seen TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS student_devices (
        student_id TEXT, device_hash TEXT,
        first_seen TEXT, last_seen TEXT, sessions INTEGER DEFAULT 0,
        PRIMARY KEY (student_id, device_hash)
    )`);
	
	// 1. Таблица для кликов по карте (добавь к инициализации БД)
	db.run(`CREATE TABLE IF NOT EXISTS hittite_guesses (
    student_id TEXT PRIMARY KEY,
    x REAL NOT NULL,
    y REAL NOT NULL,
    distance_km INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
	)`);

    // Декада чемпионата мира по шахматам
    db.run(`CREATE TABLE IF NOT EXISTS chess_attempts (
        student_id TEXT PRIMARY KEY,
        solved INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0,
        solved_at TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    // Приглашения друзей (защита от повторного фарма +50 XP)
    db.run(`CREATE TABLE IF NOT EXISTS ping_claims (
        from_id TEXT NOT NULL,
        to_id TEXT NOT NULL,
        claimed_at TEXT DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (from_id, to_id)
    )`);

    // Бэкфилл достижений hittite_seeker и hittite_bullseye для учеников, ответивших на карту ранее
    db.all("SELECT g.student_id, g.distance_km, s.achievements FROM hittite_guesses g JOIN students s ON s.id = g.student_id", [], (err, rows) => {
        if (err || !rows) return;
        rows.forEach(r => {
            let achs = [];
            try { achs = JSON.parse(r.achievements || '[]'); } catch (e) {}
            let changed = false;
            if (!achs.includes('hittite_seeker')) { achs.push('hittite_seeker'); changed = true; }
            if (r.distance_km !== null && r.distance_km <= 250 && !achs.includes('hittite_bullseye')) {
                achs.push('hittite_bullseye'); changed = true;
            }
            if (changed) {
                db.run("UPDATE students SET achievements = ? WHERE id = ?", [JSON.stringify(achs), r.student_id]);
            }
        });
    });

    // Колонка отпечатка в логах и сессиях (ALTER — только если колонки ещё нет)
    db.all("PRAGMA table_info(logs)", (e1, c1) => {
        if (c1 && !c1.some(c => c.name === 'device_hash')) {
            db.run("ALTER TABLE logs ADD COLUMN device_hash TEXT");
        }
    });
    db.all("PRAGMA table_info(sessions)", (e2, c2) => {
        if (c2 && !c2.some(c => c.name === 'device_hash')) {
            db.run("ALTER TABLE sessions ADD COLUMN device_hash TEXT");
        }
    });
});

const ALMATY_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Almaty',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});
const formatAlmatyDate = (d = new Date()) => ALMATY_DATE_FMT.format(d);
const shiftDateStr = (dateStr, deltaDays) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + deltaDays, 12)).toISOString().split('T')[0];
};
const getTodayDate = () => formatAlmatyDate(new Date());
const getYesterdayDate = () => shiftDateStr(getTodayDate(), -1);
function getAlmatyMinutesNow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Almaty',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    }).formatToParts(new Date());
    const h = Number(parts.find(p => p.type === 'hour').value) % 24;
    const m = Number(parts.find(p => p.type === 'minute').value);
    return h * 60 + m;
}

// Выполняет список асинхронных задач и вызывает done, когда все завершены
function runAsync(tasks, done) {
    let left = tasks.length;
    if (!left) return done();
    tasks.forEach(fn => fn(() => { if (--left === 0) done(); }));
};

// Promise-обёртки над sqlite3 + сериализованная очередь транзакций
const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
});
const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows || []));
});
const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID, changes: this.changes });
    });
});
const safeJsonArray = (str) => {
    try {
        const parsed = JSON.parse(str || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
};

let txQueue = Promise.resolve();
function withTx(fn) {
    const run = txQueue.then(async () => {
        await dbRun('BEGIN IMMEDIATE');
        try {
            const res = await fn();
            await dbRun('COMMIT');
            return res;
        } catch (err) {
            await dbRun('ROLLBACK').catch(() => {});
            throw err;
        }
    });
    txQueue = run.catch(() => {});
    return run;
}

// --- ЕДИНЫЙ РЕЕСТР ТЕМ ---
const TOPICS_META = {
    factor:                 { title: 'Множители',               active: false },
    nod:                    { title: 'НОД',                     active: false },
    nok:                    { title: 'НОК',                     active: false },
    fraction_basics:        { title: 'Дроби',                   active: false },
    mixed_to_improper:      { title: 'В неправильную',          active: false },
    improper_to_mixed:      { title: 'Выделение целого',        active: false },
    fraction_equiv:         { title: 'Новый знаменатель',       active: false },
    fraction_compare:       { title: 'Сравнение дробей',        active: false },
    fraction_simplify:      { title: 'Простое сокращение',      active: false },
    fraction_simplify_hard: { title: 'Сокращение дробей',       active: true, jeweler: true },
    fraction_mult_cross:    { title: 'Умножение (Крест)',       active: false },
    fraction_add_sub:       { title: 'Сложение и вычитание',    active: false, jeweler: true },
    mixed_add_sub:          { title: 'Смешанные числа (+ / −)', active: false, jeweler: true },
    fraction_mult_full:     { title: 'Умножение дробей',        active: true, jeweler: true },
    fraction_reciprocal:    { title: 'Взаимно-обратные дроби',  active: true },
    fraction_div_full:      { title: 'Деление дробей',          active: true, jeweler: true }
};
const ACTIVE_TOPICS = Object.keys(TOPICS_META).filter(id => TOPICS_META[id].active);
const ARCHIVE_TOPICS = Object.keys(TOPICS_META).filter(id => !TOPICS_META[id].active);
const JEWELER_TOPICS = Object.keys(TOPICS_META).filter(id => TOPICS_META[id].jeweler);
const TOPIC_NAMES = Object.fromEntries(Object.entries(TOPICS_META).map(([id, m]) => [id, m.title]));

// --- НЕДЕЛЯ И КОМАНДНЫЙ ЗАЧЁТ ---
const MIN_DAYS_FOR_SCORE = 1;  // столько дней нужно, чтобы попасть в зачёт
const TOPICS_COUNT = ACTIVE_TOPICS.length; // количество доступных актуальных тем

// Понедельник выбранной недели + воскресенье + сегодня (по времени Asia/Almaty)
function getWeekInfo(offset = 0) {
    const today = getTodayDate();
    const [y, m, d] = today.split('-').map(Number);
    const now = new Date(Date.UTC(y, m - 1, d + (offset * 7), 12));
    const dow = (now.getUTCDay() + 6) % 7; // 0 = понедельник
    const monday = new Date(now);
    monday.setUTCDate(monday.getUTCDate() - dow);
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    return { 
        monday, 
        mondayStr: monday.toISOString().split('T')[0], 
        sundayStr: sunday.toISOString().split('T')[0],
        today 
    };
}

const ACHIEVEMENTS = {
    socializer:       { icon: '🤝', title: 'Связной',           desc: 'Разбудить одноклассника по ссылке.' },
    first_gold:       { icon: '🥇', title: 'Золотой старт',     desc: 'Получить первую золотую медаль.' },
    flawless:         { icon: '🛡️', title: 'Ни царапины',       desc: 'Золото без единой ошибки и без подсказок.' },
    on_edge:          { icon: '😰', title: 'На волоске',        desc: 'Золото, совершив две ошибки (осталось одно сердечко).' },
    universal:        { icon: '🎓', title: 'Универсал',         desc: 'Золото по всем актуальным темам за один день.' },
    marathon:         { icon: '🏃', title: 'Марафонец',         desc: 'Стрик 7 дней подряд в одной теме.' },
    first_session:    { icon: '🚀', title: 'Первый шаг',        desc: 'Завершить первую тренировку.' },
    no_hints:         { icon: '💡', title: 'Самостоятельный',   desc: 'Завершить тренировку без единой подсказки.' },
    streak_3:         { icon: '🔥', title: 'В ударе',           desc: 'Заниматься 3 дня подряд.' },
    streak_30:        { icon: '🗓️', title: 'Месяц дисциплины',  desc: 'Заниматься 30 дней подряд.' },
    hundred:          { icon: '💯', title: 'Сотник',            desc: 'Сыграть 100 тренировок.' },
    gold_25:          { icon: '🏅', title: 'Золотой запас',     desc: 'Набрать 25 золотых медалей за всё время.' },
    gold_50:          { icon: '👑', title: 'Коллекционер золота', desc: 'Набрать 50 золотых медалей за всё время.' },
    curious:          { icon: '🤔', title: 'Любопытный',        desc: 'Нажать на запрещённый калькулятор.' },
    stubborn:         { icon: '🐂', title: 'Упрямый танк',      desc: 'Решить пример через большой общий знаменатель вместо НОК.' },
    tiny_steps:       { icon: '🐢', title: 'По кусочкам',       desc: 'Сократить одну большую дробь постепенно за 3 и более шага.' },
    cross_sniper:     { icon: '🎯', title: 'Снайпер сокращений', desc: 'Сократить крест-накрест сразу на максимальный НОД 3 раза за одну сессию.' },
    accountant:       { icon: '🏦', title: 'Бухгалтер',         desc: 'Безошибочно занять единицу у целого числа 3 раза за одну сессию.' },
    jeweler:          { icon: '✂️', title: 'Ювелир',            desc: 'Золото в сокращении, сложении/вычитании, умножении или делении без подсказок.' },
    mirror_master:    { icon: '🔄', title: 'Перевёртыш',        desc: 'Пройти «Взаимно-обратные дроби» на золото без ошибок и без подсказок.' },
    div_flawless:     { icon: '➗', title: 'Мастер переворота', desc: 'Пройти «Деление дробей» на золото без единой ошибки.' },
    archive_master:   { icon: '🏛️', title: 'Археолог',          desc: 'Получить золото по 3 разным темам из архива.' },
    bookworm:         { icon: '📖', title: 'Читатель правил',   desc: 'Открыть правило или таблицу в тренировке и взять золото без единой ошибки.' },
    revenge:          { icon: '🔁', title: 'Реванш',            desc: 'Взять золото в теме сразу после тренировки с серебром.' },
    weekend_hero:     { icon: '🗓️', title: 'Без выходных',      desc: 'Взять по золоту и в субботу, и в воскресенье на одной неделе.' },
    early_bird:       { icon: '🌅', title: 'Жаворонок',         desc: 'Завершить тренировку утром с 06:00 до 08:15.', secret: true },
    night_owl:        { icon: '🦉', title: 'Полуночник',        desc: 'Завершить тренировку поздно вечером после 21:00.', secret: true },
    xmas_spirit:      { icon: '🎄', title: 'Новогодний вайб',   desc: 'Нажать на подарок, мандаринку и ёлочку на карте.' },
    hittite_seeker:   { icon: '🗺️', title: 'По следам хеттов',  desc: 'Отметить Хеттское царство на карте.' },
    hittite_bullseye: { icon: '🏹', title: 'В яблочко!',        desc: 'Отметить Хеттское царство с точностью до 250 км.' },
    chess_tactician:  { icon: '♟️', title: 'Гроссмейстер',      desc: 'Решить задачу декады чемпионата мира по шахматам.' }
};

// Правила выдачи: [id, условие]
const ACH_CHECKS = [
    ['first_gold',     c => c.medal === 'gold'],
    ['flawless',       c => c.medal === 'gold' && c.heartsLeft === 3 && c.hints === 0],
    ['on_edge',        c => c.medal === 'gold' && c.heartsLeft === 1],
    ['universal',      c => c.goldTopicsToday >= TOPICS_COUNT],
    ['marathon',       c => c.topicStreak >= 7],
    ['first_session',  c => c.games >= 1],
    ['no_hints',       c => c.hints === 0],
    ['streak_3',       c => c.newStreak >= 3],
    ['streak_30',      c => c.newStreak >= 30],
    ['hundred',        c => c.games >= 100],
    ['gold_25',        c => c.totalGolds >= 25],
    ['gold_50',        c => c.totalGolds >= 50],
    ['curious',        c => c.triedCalculator],
    ['stubborn',       c => c.flags.includes('stubborn')],
    ['tiny_steps',     c => c.flags.includes('tiny_steps')],
    ['cross_sniper',   c => c.flags.includes('cross_sniper')],
    ['accountant',     c => c.flags.includes('accountant')],
    ['jeweler',        c => c.medal === 'gold' && c.hints === 0 && JEWELER_TOPICS.includes(c.topicId)],
    ['mirror_master',  c => c.topicId === 'fraction_reciprocal' && c.medal === 'gold' && c.heartsLeft === 3 && c.hints === 0],
    ['div_flawless',   c => c.topicId === 'fraction_div_full' && c.medal === 'gold' && c.heartsLeft === 3],
    ['archive_master', c => c.archiveGolds >= 3],
    ['bookworm',       c => c.medal === 'gold' && c.heartsLeft === 3 && c.flags.includes('used_ref')],
    ['revenge',        c => c.prevTopicMedal === 'silver' && c.medal === 'gold'],
    ['weekend_hero',   c => c.weekendGoldDays >= 2],
    ['early_bird',     c => c.almatyMins >= 360 && c.almatyMins <= 495],
    ['night_owl',      c => c.almatyMins >= 1260 || c.almatyMins < 300]
];

function evaluateAchievements(ctx, owned) {
    return ACH_CHECKS
        .filter(([id, check]) => !owned.includes(id) && check(ctx))
        .map(([id]) => id);
}

app.get('/api/achievements', (req, res) => {
    const sid = req.query.studentId;
    const buildList = (owned) => Object.entries(ACHIEVEMENTS).map(([id, a]) => ({
        id,
        icon: a.icon,
        title: a.title,
        secret: !!a.secret,
        desc: (a.secret && !owned.includes(id)) ? 'Секретное достижение — описание откроется после получения.' : a.desc
    }));

    if (!sid) return res.json(buildList([]));
    db.get("SELECT achievements FROM students WHERE id = ?", [sid], (err, row) => {
        let owned = [];
        try { owned = JSON.parse((row && row.achievements) || '[]'); } catch (e) {}
        res.json(buildList(owned));
    });
});

app.get('/api/topics-config', (req, res) => {
    res.json({ topics: TOPICS_META, activeTopics: ACTIVE_TOPICS, topicNames: TOPIC_NAMES });
});

// --- API РОУТЫ ---
app.get('/api/students', (req, res) => {
    // Сортируем по логину (id), а показываем имя
    db.all("SELECT id, name, class_name, is_test FROM students ORDER BY class_name, id", [], (err, rows) => {
        res.json(rows);
    });
});

// Командный зачёт классов: +1 очко за золото (не чаще 1 раза в день по каждой теме).
// В зачёт идут только ученики, отыгравшие за неделю не меньше MIN_DAYS_FOR_SCORE дней.
// Командный зачёт классов
app.get('/api/team-standings', (req, res) => {
    const { mondayStr, today } = getWeekInfo();

    const sqlStudents = `
        SELECT s.class_name AS class_name,
               COUNT(DISTINCT sess.date) AS active_days,
               COUNT(DISTINCT CASE WHEN sess.medal = 'gold'
                   THEN sess.student_id || '|' || sess.topic_id || '|' || sess.date END) AS golds
        FROM students s
        LEFT JOIN sessions sess
               ON sess.student_id = s.id
              AND sess.date >= ? AND sess.date <= ?
        WHERE s.class_name IS NOT NULL AND s.class_name != ''
          AND s.is_test = 0
          AND s.class_name NOT IN (SELECT name FROM classes WHERE is_test = 1)
        GROUP BY s.id
    `;

    const sqlClasses = `
        SELECT s.class_name AS class_name, COUNT(*) AS students
        FROM students s
        WHERE s.class_name IS NOT NULL AND s.class_name != ''
          AND s.is_test = 0
          AND s.class_name NOT IN (SELECT name FROM classes WHERE is_test = 1)
        GROUP BY s.class_name
    `;

    let perStudent = [];
    let classSizes = [];

    runAsync([
        next => db.all(sqlStudents, [mondayStr, today], (e, rows) => { perStudent = rows || []; next(); }),
        next => db.all(sqlClasses, [], (e, rows) => { classSizes = rows || []; next(); })
    ], () => {
        const byClass = {};
        const ensure = name => byClass[name] || (byClass[name] = { class_name: name, students: 0, points: 0, scored: 0 });

        classSizes.forEach(r => { ensure(r.class_name).students = r.students; });
        perStudent.forEach(r => {
            const t = ensure(r.class_name);
            // Если ученик заработал золото или просто заходил, он считается активным
            if ((r.golds || 0) > 0 || (r.active_days || 0) > 0) {
                t.points += r.golds || 0;
                t.scored += 1;
            }
        });

        const teams = Object.values(byClass).map(t => ({
            class_name: t.class_name,
            students: t.students,
            points: t.points,
            scored: t.scored
        })).sort((a, b) => b.points - a.points || a.class_name.localeCompare(b.class_name));

        res.json({ weekStart: mondayStr, today, teams });
    });
});

// НОВЫЙ РОУТ ДЛЯ ПРОГРЕССА

app.get('/api/student-progress/:id', (req, res) => {
    const studentId = req.params.id;
    const today = getTodayDate();

    db.get("SELECT achievements, streak, xp FROM students WHERE id = ?", [studentId], (err, student) => {
        if (err || !student) return res.status(404).json({ error: 'Ученик не найден' });

        db.all("SELECT topic_id, medal FROM sessions WHERE student_id = ? AND date = ?", [studentId, today], (err, sessions) => {
            db.all("SELECT topic_id, streak FROM topic_progress WHERE student_id = ?", [studentId], (err, topicStreaks) => {
                
                // Формируем объект вида { factor: 2, nod: 0, nok: 5 }
                const streaksDict = {};
                topicStreaks.forEach(ts => streaksDict[ts.topic_id] = ts.streak);

                // Один правильный ответ клиенту со всеми данными
                res.json({
                    streak: student.streak || 0,
                    xp: student.xp || 0,
                    achievements: JSON.parse(student.achievements || '[]'),
                    todayTopics: sessions.map(s => ({ topic: s.topic_id, medal: s.medal })),
                    topicStreaks: streaksDict
                });
            });
        });
    });
});

app.post('/api/save-result', async (req, res) => {
    const { studentId, topicId, medal, score, hintsUsed, hearts, deviceHash, sessionFlags } = req.body;
    const flags = Array.isArray(sessionFlags) ? sessionFlags : [];
    const today = getTodayDate();
    const yesterday = getYesterdayDate();
    const hints = hintsUsed || 0;
    const heartsLeft = (typeof hearts === 'number') ? hearts : 3;

    try {
        const out = await withTx(async () => {
            const student = await dbGet("SELECT streak, last_played_date, achievements, xp FROM students WHERE id = ?", [studentId]);
            if (!student) return { notFound: true };

            let newStreak = student.streak || 0;
            if (student.last_played_date !== today) {
                newStreak = (student.last_played_date === yesterday) ? newStreak + 1 : 1;
            }

            const currentXp = student.xp || 0;
            const owned = safeJsonArray(student.achievements);

            const prevRow = await dbGet(
                "SELECT medal FROM sessions WHERE student_id = ? AND topic_id = ? ORDER BY id DESC LIMIT 1",
                [studentId, topicId]
            );
            const prevTopicMedal = prevRow ? prevRow.medal : null;

            const rowCount = await dbGet(
                "SELECT COUNT(*) as count FROM sessions WHERE student_id = ? AND topic_id = ? AND date = ? AND medal = 'gold'",
                [studentId, topicId, today]
            );
            const winsToday = rowCount ? rowCount.count : 0;

            let earnedXp = 15;
            if (medal === 'gold') {
                earnedXp = winsToday === 0 ? 100 : (winsToday === 1 ? 50 : 10);
            }
            const newXp = currentXp + earnedXp;

            await dbRun(
                "INSERT INTO sessions (student_id, topic_id, date, medal, score, hints_used, device_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [studentId, topicId, today, medal, score, hints, deviceHash || null]
            );

            const tp = await dbGet(
                "SELECT streak, last_played_date FROM topic_progress WHERE student_id = ? AND topic_id = ?",
                [studentId, topicId]
            );
            let topicStreak = 1;
            if (tp) {
                if (tp.last_played_date === today) topicStreak = tp.streak;
                else if (tp.last_played_date === yesterday) topicStreak = tp.streak + 1;
            }
            await dbRun(
                "INSERT OR REPLACE INTO topic_progress (student_id, topic_id, streak, last_played_date) VALUES (?, ?, ?, ?)",
                [studentId, topicId, topicStreak, today]
            );

            if (deviceHash) {
                await dbRun(
                    "UPDATE student_devices SET sessions = sessions + 1, last_seen = ? WHERE student_id = ? AND device_hash = ?",
                    [today, studentId, deviceHash]
                );
            }

            const { mondayStr, sundayStr } = getWeekInfo(0);
            const saturdayStr = shiftDateStr(mondayStr, 5);
            const isWeekendGold = (medal === 'gold') && (today === saturdayStr || today === sundayStr);
            const almatyMins = getAlmatyMinutesNow();

            const [gamesRow, goldsRow, todayGoldRow, calcRow, archRow, weekendRow] = await Promise.all([
                dbGet("SELECT COUNT(*) AS c FROM sessions WHERE student_id = ?", [studentId]),
                dbGet("SELECT COUNT(*) AS c FROM sessions WHERE student_id = ? AND medal = 'gold'", [studentId]),
                dbGet("SELECT COUNT(DISTINCT topic_id) AS c FROM sessions WHERE student_id = ? AND date = ? AND medal = 'gold'", [studentId, today]),
                dbGet("SELECT COUNT(*) AS c FROM logs WHERE student_id = ? AND action = 'open_calculator'", [studentId]),
                ARCHIVE_TOPICS.length
                    ? dbGet(`SELECT COUNT(DISTINCT topic_id) AS c FROM sessions WHERE student_id = ? AND medal = 'gold' AND topic_id IN (${ARCHIVE_TOPICS.map(() => '?').join(',')})`, [studentId, ...ARCHIVE_TOPICS])
                    : Promise.resolve({ c: 0 }),
                isWeekendGold
                    ? dbGet("SELECT COUNT(DISTINCT date) AS c FROM sessions WHERE student_id = ? AND medal = 'gold' AND date IN (?, ?)", [studentId, saturdayStr, sundayStr])
                    : Promise.resolve({ c: 0 })
            ]);

            const ctx = {
                topicId, medal, hints, heartsLeft, topicStreak, newStreak,
                games: gamesRow ? (gamesRow.c || 0) : 0,
                totalGolds: goldsRow ? (goldsRow.c || 0) : 0,
                archiveGolds: archRow ? (archRow.c || 0) : 0,
                goldTopicsToday: todayGoldRow ? (todayGoldRow.c || 0) : 0,
                triedCalculator: (calcRow ? (calcRow.c || 0) : 0) > 0,
                prevTopicMedal,
                weekendGoldDays: weekendRow ? (weekendRow.c || 0) : 0,
                almatyMins,
                flags
            };

            const newlyUnlocked = evaluateAchievements(ctx, owned);
            const all = owned.concat(newlyUnlocked);

            await dbRun(
                "UPDATE students SET streak = ?, last_played_date = ?, achievements = ?, xp = ? WHERE id = ?",
                [newStreak, today, JSON.stringify(all), newXp, studentId]
            );

            return { success: true, newAchievements: newlyUnlocked, earnedXp, newXp };
        });

        if (out.notFound) return res.status(404).json({ error: 'Ученик не найден' });
        res.json(out);
    } catch (err) {
        console.error('Ошибка save-result:', err);
        res.status(500).json({ error: err.message });
    }
});

// Роут для приема логов
app.post('/api/log', (req, res) => {
    const { studentId, action, details, deviceHash } = req.body;
    if (!studentId || !action) return res.status(400).send('Invalid log payload');
    const detailsJson = JSON.stringify(details ?? {});
    db.run("INSERT INTO logs (student_id, action, details, device_hash) VALUES (?, ?, ?, ?)",
        [studentId, String(action), detailsJson, deviceHash || null], (err) => {
        if (err) {
            console.error('Ошибка записи лога:', err);
            return res.status(500).json({ error: err.message });
        }
        res.sendStatus(200);
    });
});

// --- УСТРОЙСТВА (античит: только предупреждаем, ничего не блокируем) ---
const DEVICE_ALERT_THRESHOLD = 3;   // столько разных учеников на устройстве за день = подозрительно

function readDevice(payload) {
    if (!payload || !payload.hash) return null;
    return {
        hash: String(payload.hash).slice(0, 32),
        ua: payload.ua || '',
        platform: payload.platform || '',
        screen: payload.screen || '',
        viewport: payload.viewport || '',
        dpr: payload.dpr || null,
        lang: payload.lang || '',
        langs: payload.langs || '',
        tz: payload.tz || '',
        tz_offset: (payload.tzOffset === undefined ? null : payload.tzOffset),
        touch: payload.touch || 0,
        coarse: payload.coarse ? 1 : 0,
        cores: payload.cores || 0,
        memory: payload.memory || null,
        dnt: payload.dnt || '',
        standalone: payload.standalone ? 1 : 0
    };
}

app.post('/api/device/register', (req, res) => {
    const studentId = req.body.studentId;
    const dev = readDevice(req.body.device);
    if (!studentId || !dev) return res.sendStatus(204);

    const now = new Date().toISOString();

    db.run(`INSERT INTO devices
              (hash, ua, platform, screen, viewport, dpr, lang, langs, tz, tz_offset,
               touch, coarse, cores, memory, dnt, standalone, first_seen, last_seen)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON CONFLICT(hash) DO UPDATE SET
              ua = excluded.ua, platform = excluded.platform, screen = excluded.screen,
              viewport = excluded.viewport, dpr = excluded.dpr, lang = excluded.lang,
              langs = excluded.langs, tz = excluded.tz, tz_offset = excluded.tz_offset,
              touch = excluded.touch, coarse = excluded.coarse, cores = excluded.cores,
              memory = excluded.memory, dnt = excluded.dnt, standalone = excluded.standalone,
              last_seen = excluded.last_seen`,
        [dev.hash, dev.ua, dev.platform, dev.screen, dev.viewport, dev.dpr, dev.lang, dev.langs,
         dev.tz, dev.tz_offset, dev.touch, dev.coarse, dev.cores, dev.memory, dev.dnt,
         dev.standalone, now, now], () => {

        db.run("INSERT OR IGNORE INTO student_devices (student_id, device_hash, first_seen, last_seen, sessions) VALUES (?, ?, ?, ?, 0)",
            [studentId, dev.hash, now, now], () => {
            db.run("UPDATE student_devices SET last_seen = ? WHERE student_id = ? AND device_hash = ?",
                [now, studentId, dev.hash], () => res.json({ ok: true, hash: dev.hash }));
        });
    });
});

app.post('/api/device/leave', (req, res) => {
    const { studentId, deviceHash } = req.body;
    if (!studentId || !deviceHash) return res.sendStatus(204);
    db.run("UPDATE student_devices SET last_seen = ? WHERE student_id = ? AND device_hash = ?",
        [new Date().toISOString(), studentId, deviceHash], () => res.sendStatus(200));
});

// Сигналы по устройствам за сегодня по времени Asia/Almaty (тестовые исключены)
function getDeviceSignals(today, cb) {
    const exclude = " AND s.is_test = 0 AND s.class_name NOT IN (SELECT name FROM classes WHERE is_test = 1)";
    const sqlPairs = `
        SELECT l.device_hash AS hash, l.student_id AS sid, s.name AS name, s.class_name AS cls
        FROM logs l JOIN students s ON s.id = l.student_id
        WHERE l.device_hash IS NOT NULL AND date(l.created_at, '+5 hours') = ?${exclude}`;
    const sqlOverlap = `
        SELECT a.device_hash AS hash
        FROM logs a
        JOIN logs b ON b.device_hash = a.device_hash AND b.student_id <> a.student_id
                  AND b.action = 'answer_submit' AND b.created_at < a.created_at
                  AND b.created_at >= datetime(a.created_at, '-10 minutes')
        JOIN students sa ON sa.id = a.student_id
        WHERE a.device_hash IS NOT NULL AND a.action = 'answer_submit'
          AND date(a.created_at, '+5 hours') = ?
          AND sa.is_test = 0 AND sa.class_name NOT IN (SELECT name FROM classes WHERE is_test = 1)
        GROUP BY a.device_hash`;

    let pairs = [];
    let overlaps = [];
    runAsync([
        next => db.all(sqlPairs, [today], (e, r) => { pairs = r || []; next(); }),
        next => db.all(sqlOverlap, [today], (e, r) => { overlaps = r || []; next(); })
    ], () => {
        const overlapSet = new Set(overlaps.map(r => r.hash));
        const byDevice = {};
        const byStudent = {};
        pairs.forEach(r => {
            const d = byDevice[r.hash] || (byDevice[r.hash] = { hash: r.hash, count: 0, students: {}, names: [] });
            if (!d.students[r.sid]) { d.students[r.sid] = true; d.count++; d.names.push({ name: r.name, cls: r.cls }); }
            byStudent[r.sid] = r.hash;
        });
        Object.values(byDevice).forEach(d => { d.overlap = overlapSet.has(d.hash); delete d.students; });
        cb({ byDevice, byStudent, overlaps: [...overlapSet] });
    });
}

// Красивое название устройства из user-agent
function describeDevice(d) {
    if (!d) return '—';
    const ua = d.ua || '';
    let os = '💻 ОС неизвестна';
    if (/iPhone/i.test(ua)) os = '📱 iPhone';
    else if (/iPad/i.test(ua)) os = '📲 iPad';
    else if (/Android/i.test(ua)) os = '🤖 Android';
    else if (/Windows/i.test(ua)) os = '🖥 Windows';
    else if (/Mac OS X/i.test(ua)) os = '💻 macOS';
    else if (/Linux/i.test(ua)) os = '🐧 Linux';

    let br = 'браузер';
    if (/Edg\//i.test(ua)) br = 'Edge';
    else if (/Chrome\//i.test(ua)) br = 'Chrome';
    else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) br = 'Safari';
    else if (/Firefox\//i.test(ua)) br = 'Firefox';
    return `${os} · ${br}`;
}


// --- АДМИНКА (REST API) ---

function computeStreakFromDates(sortedDates) {
    if (!sortedDates || !sortedDates.length) return { streak: 0, lastDate: null };
    let streak = 1;
    for (let i = sortedDates.length - 1; i > 0; i--) {
        if (shiftDateStr(sortedDates[i], -1) === sortedDates[i - 1]) streak++;
        else break;
    }
    return { streak, lastDate: sortedDates[sortedDates.length - 1] };
}

async function deleteSessionsByIds(rawIds, cb) {
    const ids = [...new Set((rawIds || []).map(x => parseInt(x, 10)).filter(n => Number.isInteger(n) && n > 0))];
    if (!ids.length) return cb(null, { deleted: 0 });

    try {
        const result = await withTx(async () => {
            const placeholders = ids.map(() => '?').join(',');
            const rows = await dbAll(`SELECT id, student_id, topic_id, date, medal, device_hash FROM sessions WHERE id IN (${placeholders})`, ids);
            if (!rows.length) return { deleted: 0 };

            const xpSubtractByStudent = {};
            const deviceDec = {};
            const affectedStudents = new Set();
            const affectedTopics = new Map();

            for (const r of rows) {
                affectedStudents.add(r.student_id);
                affectedTopics.set(`${r.student_id}|${r.topic_id}`, { student_id: r.student_id, topic_id: r.topic_id });
                if (r.device_hash) {
                    const dk = `${r.student_id}|${r.device_hash}`;
                    deviceDec[dk] = (deviceDec[dk] || 0) + 1;
                }
                if (r.medal !== 'gold') {
                    xpSubtractByStudent[r.student_id] = (xpSubtractByStudent[r.student_id] || 0) + 15;
                } else {
                    const rowCnt = await dbGet(
                        "SELECT COUNT(*) AS cnt FROM sessions WHERE student_id = ? AND topic_id = ? AND date = ? AND medal = 'gold' AND id < ?",
                        [r.student_id, r.topic_id, r.date, r.id]
                    );
                    const prior = rowCnt ? rowCnt.cnt : 0;
                    const xp = prior === 0 ? 100 : (prior === 1 ? 50 : 10);
                    xpSubtractByStudent[r.student_id] = (xpSubtractByStudent[r.student_id] || 0) + xp;
                }
            }

            const delRes = await dbRun(`DELETE FROM sessions WHERE id IN (${placeholders})`, ids);

            for (const [dk, cnt] of Object.entries(deviceDec)) {
                const [sid, dh] = dk.split('|');
                await dbRun("UPDATE student_devices SET sessions = MAX(0, sessions - ?) WHERE student_id = ? AND device_hash = ?", [cnt, sid, dh]);
            }

            for (const sid of affectedStudents) {
                const dRows = await dbAll("SELECT DISTINCT date FROM sessions WHERE student_id = ? ORDER BY date ASC", [sid]);
                const { streak, lastDate } = computeStreakFromDates(dRows.map(x => x.date));
                const subXp = xpSubtractByStudent[sid] || 0;
                await dbRun(
                    "UPDATE students SET xp = MAX(0, COALESCE(xp, 0) - ?), streak = ?, last_played_date = ? WHERE id = ?",
                    [subXp, streak, lastDate, sid]
                );
            }

            for (const { student_id, topic_id } of affectedTopics.values()) {
                const dRows = await dbAll(
                    "SELECT DISTINCT date FROM sessions WHERE student_id = ? AND topic_id = ? ORDER BY date ASC",
                    [student_id, topic_id]
                );
                const dates = dRows.map(x => x.date);
                if (!dates.length) {
                    await dbRun("DELETE FROM topic_progress WHERE student_id = ? AND topic_id = ?", [student_id, topic_id]);
                } else {
                    const { streak, lastDate } = computeStreakFromDates(dates);
                    await dbRun(
                        "INSERT OR REPLACE INTO topic_progress (student_id, topic_id, streak, last_played_date) VALUES (?, ?, ?, ?)",
                        [student_id, topic_id, streak, lastDate]
                    );
                }
            }

            return { deleted: delRes.changes || 0, affectedStudents: [...affectedStudents] };
        });
        cb(null, result);
    } catch (err) {
        cb(err);
    }
}

app.get('/api/admin/overview', adminAuth, (req, res) => {
    const offset = parseInt(req.query.weekOffset, 10) || 0;
    const { monday, mondayStr, sundayStr, today } = getWeekInfo(offset);

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        weekDays.push(d.toISOString().split('T')[0]);
    }

    const mainQuery = `
        SELECT s.id, s.name, s.class_name, s.streak, s.last_played_date, s.is_test, COALESCE(s.xp, 0) AS xp,
            COUNT(sess.id) AS total_games,
            SUM(CASE WHEN sess.medal = 'gold' THEN 1 ELSE 0 END) AS total_gold
        FROM students s
        LEFT JOIN sessions sess ON s.id = sess.student_id AND sess.date >= '2026-11-01'
        GROUP BY s.id ORDER BY s.class_name, s.name
    `;

    db.all(mainQuery, [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Ошибка БД' });

        let weekRows = [];
        let classRows = [];
        let deviceMap = { byDevice: {}, byStudent: {}, overlaps: [] };

        runAsync([
            next => db.all("SELECT student_id, date, topic_id, medal FROM sessions WHERE (date >= ? AND date <= ?) OR date = ?",
                [mondayStr, sundayStr, today], (e, r) => { weekRows = r || []; next(); }),
            next => db.all("SELECT name, is_test FROM classes ORDER BY name", [], (e, r) => { classRows = r || []; next(); }),
            next => getDeviceSignals(today, m => { deviceMap = m; next(); })
        ], () => {
            const weekStats = {};
            weekRows.forEach(r => {
                const studentStats = weekStats[r.student_id] || (weekStats[r.student_id] = {});
                const byDay = studentStats[r.date] || (studentStats[r.date] = {});
                if (!byDay[r.topic_id] || r.medal === 'gold') {
                    byDay[r.topic_id] = r.medal;
                }
            });

            const testClasses = new Set(classRows.filter(c => c.is_test).map(c => c.name));
            const isTestStudent = r => !!r.is_test || testClasses.has(r.class_name);

            const rated = rows.filter(r => !isTestStudent(r));
            const playedToday = rated.filter(r => weekStats[r.id] && weekStats[r.id][today]).length;

            const students = rows.map(r => {
                const byDay = weekStats[r.id] || {};
                const todayMedals = Object.values(byDay[today] || {});
                const todayStatus = todayMedals.includes('gold') ? 'gold' : (todayMedals.includes('silver') ? 'silver' : 'none');

                const weekDaysData = {};
                weekDays.forEach(dateStr => {
                    if (byDay[dateStr] && Object.keys(byDay[dateStr]).length > 0) {
                        weekDaysData[dateStr] = byDay[dateStr];
                    }
                });

                const devHash = deviceMap.byStudent[r.id] || null;
                const devInfo = devHash ? deviceMap.byDevice[devHash] : null;
                const deviceSuspicious = !!devInfo && (devInfo.count >= DEVICE_ALERT_THRESHOLD || devInfo.overlap);

                return {
                    id: r.id,
                    name: r.name,
                    class_name: r.class_name || '',
                    streak: r.streak || 0,
                    last_played_date: r.last_played_date || null,
                    is_test: !!r.is_test,
                    effective_test: isTestStudent(r),
                    xp: r.xp || 0,
                    total_games: r.total_games || 0,
                    total_gold: r.total_gold || 0,
                    device_hash: devHash,
                    device_suspicious: deviceSuspicious,
                    today_status: todayStatus,
                    week_days: weekDaysData
                };
            });

            res.json({
                weekOffset: offset,
                mondayStr,
                sundayStr,
                today,
                weekDays,
                playedToday,
                totalStudents: rated.length,
                classes: classRows.map(c => ({ name: c.name, is_test: !!c.is_test })),
                topicNames: TOPIC_NAMES,
                activeTopics: ACTIVE_TOPICS,
                students
            });
        });
    });
});

app.post('/api/admin/students/bulk', adminAuth, (req, res) => {
    const items = (Array.isArray(req.body.items) ? req.body.items : []).filter(it => it && it.id && it.name);
    if (!items.length) return res.status(400).json({ error: 'Нет корректных строк' });

    runAsync(items.map(it => next => {
        const cls = (it.class_name || '').trim();
        db.run("INSERT OR IGNORE INTO students (id, name, class_name, is_test) VALUES (?, ?, ?, ?)",
            [String(it.id).trim(), String(it.name).trim(), cls, it.is_test ? 1 : 0], () => {
            if (cls) db.run("INSERT OR IGNORE INTO classes (name) VALUES (?)", [cls], () => next());
            else next();
        });
    }), () => res.json({ success: true, count: items.length }));
});

app.put('/api/admin/students/:id', adminAuth, (req, res) => {
    const id = req.params.id;
    const { name, class_name, is_test } = req.body;
    const cls = (class_name || '').trim();
    db.run("UPDATE students SET name = ?, class_name = ?, is_test = ? WHERE id = ?",
        [String(name || id).trim(), cls, is_test ? 1 : 0, id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Ученик не найден' });
        if (cls) db.run("INSERT OR IGNORE INTO classes (name) VALUES (?)", [cls]);
        res.json({ success: true });
    });
});

app.delete('/api/admin/students/:id', adminAuth, async (req, res) => {
    const id = req.params.id;
    try {
        await withTx(async () => {
            await dbRun("DELETE FROM sessions WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM topic_progress WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM logs WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM student_devices WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM hittite_guesses WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM chess_attempts WHERE student_id = ?", [id]);
            await dbRun("DELETE FROM ping_claims WHERE from_id = ? OR to_id = ?", [id, id]);
            await dbRun("DELETE FROM students WHERE id = ?", [id]);
        });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/admin/classes', adminAuth, (req, res) => {
    const cls = (req.body.class_name || '').trim();
    if (!cls) return res.status(400).json({ error: 'Укажите название класса' });
    db.run("INSERT OR IGNORE INTO classes (name) VALUES (?)", [cls], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.patch('/api/admin/classes/:name', adminAuth, (req, res) => {
    const cls = (req.params.name || '').trim();
    if (!cls) return res.status(400).json({ error: 'Некорректное имя класса' });
    db.run("INSERT OR IGNORE INTO classes (name) VALUES (?)", [cls], () => {
        db.run("UPDATE classes SET is_test = ? WHERE name = ?", [req.body.is_test ? 1 : 0, cls], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

app.get('/api/admin/students/:id/sessions', adminAuth, (req, res) => {
    db.all(
        `SELECT id, student_id, topic_id, date, medal, score, hints_used, device_hash
         FROM sessions WHERE student_id = ? ORDER BY date DESC, id DESC LIMIT 150`,
        [req.params.id],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ sessions: rows || [] });
        }
    );
});

app.get('/api/admin/sessions', adminAuth, (req, res) => {
    const where = [];
    const params = [];
    if (req.query.date) { where.push("sess.date = ?"); params.push(req.query.date); }
    if (req.query.deviceHash) { where.push("sess.device_hash = ?"); params.push(req.query.deviceHash); }
    if (req.query.studentId) { where.push("sess.student_id = ?"); params.push(req.query.studentId); }
    if (req.query.className) { where.push("s.class_name = ?"); params.push(req.query.className); }
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 200));

    const sql = `
        SELECT sess.id, sess.student_id, s.name AS student_name, s.class_name,
               sess.topic_id, sess.date, sess.medal, sess.score, sess.hints_used, sess.device_hash
        FROM sessions sess
        LEFT JOIN students s ON s.id = sess.student_id
        ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY sess.date DESC, sess.id DESC
        LIMIT ?
    `;
    db.all(sql, [...params, limit], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ sessions: rows || [] });
    });
});

app.delete('/api/admin/sessions/:id', adminAuth, (req, res) => {
    deleteSessionsByIds([req.params.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!result.deleted) return res.status(404).json({ error: 'Прохождение не найдено' });
        res.json({ success: true, ...result });
    });
});

app.post('/api/admin/sessions/bulk-delete', adminAuth, (req, res) => {
    deleteSessionsByIds(req.body.ids, (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, ...result });
    });
});

app.get('/api/admin/students/:id/logs', adminAuth, (req, res) => {
    db.all("SELECT id, student_id, action, details, created_at, device_hash FROM logs WHERE student_id = ? ORDER BY id DESC LIMIT 100",
        [req.params.id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const logs = (rows || []).map(r => {
            let details = {};
            try { details = JSON.parse(r.details || '{}'); } catch (e) {}
            const isSuspicious = (r.action === 'answer_submit' && details.correct && details.timeSec < 3);
            return {
                id: r.id,
                action: r.action,
                details,
                created_at: r.created_at,
                device_hash: r.device_hash || null,
                suspicious: isSuspicious
            };
        });
        res.json({ logs });
    });
});

app.get('/api/admin/devices', adminAuth, (req, res) => {
    const today = getTodayDate();
    getDeviceSignals(today, sig => {
        const hashes = Object.keys(sig.byDevice);
        if (!hashes.length) return res.json({ threshold: DEVICE_ALERT_THRESHOLD, devices: [] });

        db.all("SELECT * FROM devices", [], (e, devs) => {
            const info = {};
            (devs || []).forEach(d => { info[d.hash] = d; });
            const devices = hashes.map(h => {
                const s = sig.byDevice[h];
                const d = info[h] || {};
                return {
                    hash: h,
                    description: describeDevice(d),
                    count: s.count,
                    overlap: !!s.overlap,
                    warn: s.count >= DEVICE_ALERT_THRESHOLD || !!s.overlap,
                    names: s.names || [],
                    screen: d.screen || '—',
                    last_seen: d.last_seen || ''
                };
            }).sort((a, b) => b.count - a.count);

            res.json({ threshold: DEVICE_ALERT_THRESHOLD, devices });
        });
    });
});

app.post('/api/admin/devices/purge', adminAuth, (req, res) => {
    runAsync([
        next => db.run("UPDATE logs SET device_hash = NULL", () => next()),
        next => db.run("UPDATE sessions SET device_hash = NULL", () => next()),
        next => db.run("DELETE FROM student_devices", () => next()),
        next => db.run("DELETE FROM devices", () => next())
    ], () => res.json({ success: true }));
});

app.get('/api/admin/error-analytics', adminAuth, async (req, res) => {
    try {
        const daysParam = req.query.days || '7';
        const className = (req.query.className || '').trim();
        const where = [
            "l.action = 'answer_submit'",
            "COALESCE(s.is_test, 0) = 0",
            "COALESCE(s.class_name, '') NOT IN (SELECT name FROM classes WHERE is_test = 1)"
        ];
        const params = [];

        if (daysParam !== 'all') {
            const daysNum = Math.max(1, Math.min(365, parseInt(daysParam, 10) || 7));
            const sinceDate = shiftDateStr(getTodayDate(), -(daysNum - 1));
            where.push("date(l.created_at, '+5 hours') >= ?");
            params.push(sinceDate);
        }
        if (className) {
            where.push("s.class_name = ?");
            params.push(className);
        }

        const rows = await dbAll(
            `SELECT l.details
             FROM logs l
             JOIN students s ON s.id = l.student_id
             WHERE ${where.join(' AND ')}`,
            params
        );

        const buckets = {};
        let totalAnswers = 0;
        let totalMistakes = 0;

        for (const r of rows) {
            let d = {};
            try { d = JSON.parse(r.details || '{}'); } catch (e) {}
            const topic = d.topic || 'unknown';
            const phase = d.phase || 'answer';
            const key = `${topic}|${phase}`;
            const b = buckets[key] || (buckets[key] = {
                topic,
                topicTitle: TOPIC_NAMES[topic] || topic,
                phase,
                total: 0,
                mistakes: 0
            });
            b.total++;
            totalAnswers++;
            if (d.correct === false) {
                b.mistakes++;
                totalMistakes++;
            }
        }

        const items = Object.values(buckets)
            .map(b => ({
                ...b,
                errorRate: b.total ? Math.round((b.mistakes / b.total) * 100) : 0
            }))
            .sort((a, b) => b.mistakes - a.mistakes || b.errorRate - a.errorRate);

        res.json({ totalAnswers, totalMistakes, items });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- ПУБЛИЧНАЯ СТАТИСТИКА ТЕМ ---
app.get('/api/topic-stats', (req, res) => {
    db.all(`SELECT topic_id, COUNT(*) as total, SUM(CASE WHEN medal='gold' THEN 1 ELSE 0 END) as golds, AVG(score) as avg_score
            FROM sessions GROUP BY topic_id`, [], (err, rows) => {
        const stats = {};
        if (rows) rows.forEach(r => stats[r.topic_id] = {
            winrate: Math.round((r.golds / r.total) * 100) || 0,
            avgScore: (r.avg_score || 0).toFixed(1)
        });
        res.json(stats);
    });
});

// --- ПОЗОВИ ДРУГА: Список спящих ---
app.get('/api/sleeping-friends/:studentId', (req, res) => {
    db.get("SELECT class_name FROM students WHERE id = ?", [req.params.studentId], (err, me) => {
        if (!me || !me.class_name) return res.json([]);
        const today = getTodayDate();
        const yesterday = getYesterdayDate();
        // Ищем одноклассников, которые не играли ни сегодня, ни вчера
        db.all("SELECT id, name FROM students WHERE class_name = ? AND id != ? AND (last_played_date IS NULL OR (last_played_date != ? AND last_played_date != ?))",
            [me.class_name, req.params.studentId, today, yesterday], (err, rows) => {
            res.json(rows || []);
        });
    });
});

// --- ПОЗОВИ ДРУГА: Начисление бонуса (с защитой от повторного фарма) ---
app.post('/api/claim-ping', async (req, res) => {
    const { fromId, toId } = req.body;
    if (!fromId || !toId || fromId === toId) return res.json({ success: false });

    try {
        const result = await withTx(async () => {
            const [sFrom, sTo] = await Promise.all([
                dbGet("SELECT id, xp, achievements FROM students WHERE id = ?", [fromId]),
                dbGet("SELECT id, xp, achievements FROM students WHERE id = ?", [toId])
            ]);
            if (!sFrom || !sTo) return { success: false, message: 'Ученик не найден' };

            const existing = await dbGet(
                "SELECT 1 FROM ping_claims WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)",
                [fromId, toId, toId, fromId]
            );
            if (existing) {
                return { success: false, message: 'Бонус за это приглашение уже был получен ранее!' };
            }

            await dbRun("INSERT INTO ping_claims (from_id, to_id) VALUES (?, ?)", [fromId, toId]);

            for (const s of [sFrom, sTo]) {
                const achs = safeJsonArray(s.achievements);
                if (!achs.includes('socializer')) achs.push('socializer');
                await dbRun(
                    "UPDATE students SET xp = COALESCE(xp, 0) + 50, achievements = ? WHERE id = ?",
                    [JSON.stringify(achs), s.id]
                );
            }

            return { success: true, message: 'Вы с другом получили по +50 XP и новую награду за возвращение в игру!' };
        });
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// --- ПАСХАЛКА: Новогодний вайб ---
app.post('/api/claim-xmas', (req, res) => {
    const { studentId } = req.body;
    if (!studentId || typeof studentId !== 'string') return res.status(400).json({ error: 'Invalid student' });
    db.get("SELECT achievements FROM students WHERE id = ?", [studentId], (err, student) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!student) return res.status(404).json({ error: 'Ученик не найден' });
        let owned = [];
        try { owned = JSON.parse(student.achievements || '[]'); } catch (e) {}
        if (owned.includes('xmas_spirit')) {
            return res.json({ success: true, newAchievements: [] });
        }
        owned.push('xmas_spirit');
        db.run("UPDATE students SET achievements = ? WHERE id = ?", [JSON.stringify(owned), studentId], (errUpd) => {
            if (errUpd) return res.status(500).json({ error: errUpd.message });
            res.json({ success: true, newAchievements: ['xmas_spirit'] });
        });
    });
});

// 2. Сохранить или получить ответ ученика (1 попытка на ученика)
app.get('/api/hittite-status/:studentId', (req, res) => {
    db.get('SELECT x, y, distance_km FROM hittite_guesses WHERE student_id = ?', [req.params.studentId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ answered: !!row, guess: row || null });
    });
});

app.post('/api/hittite-guess', (req, res) => {
    const { studentId, x, y } = req.body;
    if (!studentId || typeof studentId !== 'string' || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) {
        return res.status(400).json({ error: 'Invalid data' });
    }

    // Координаты центра Хеттского царства (Хаттуса / Центральная Анатолия) на карте bac.png: x ≈ 53.5%, y ≈ 30.5%
    // Масштаб карты: по ширине ~5800 км, по высоте ~3400 км
    const targetX = 53.5;
    const targetY = 30.5;
    const dxKm = (x - targetX) * 58;
    const dyKm = (y - targetY) * 34;
    const distanceKm = Math.round(Math.sqrt(dxKm * dxKm + dyKm * dyKm));

    db.get('SELECT achievements FROM students WHERE id = ?', [studentId], (errStud, student) => {
        if (errStud) return res.status(500).json({ error: errStud.message });
        if (!student) return res.status(404).json({ error: 'Ученик не найден' });

        db.run(
            `INSERT OR IGNORE INTO hittite_guesses (student_id, x, y, distance_km) VALUES (?, ?, ?, ?)`,
            [studentId, x, y, distanceKm],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                const isNew = this.changes > 0;
                if (!isNew) {
                    return res.json({ success: true, isNew: false, distanceKm, target: { x: targetX, y: targetY }, newAchievements: [] });
                }

                let owned = [];
                try { owned = JSON.parse(student.achievements || '[]'); } catch (e) {}
                const newAchievements = [];
                if (!owned.includes('hittite_seeker')) {
                    owned.push('hittite_seeker');
                    newAchievements.push('hittite_seeker');
                }
                if (distanceKm <= 250 && !owned.includes('hittite_bullseye')) {
                    owned.push('hittite_bullseye');
                    newAchievements.push('hittite_bullseye');
                }

                // Начисляем +30 XP за участие в декаде общественных наук и выдаём ачивку
                db.run(
                    `UPDATE students SET xp = COALESCE(xp, 0) + 30, achievements = ? WHERE id = ?`,
                    [JSON.stringify(owned), studentId],
                    (errUpd) => {
                        if (errUpd) return res.status(500).json({ error: errUpd.message });
                        res.json({ success: true, isNew: true, distanceKm, target: { x: targetX, y: targetY }, newAchievements });
                    }
                );
            }
        );
    });
});

// 3. Все точки для тепловой карты (можно открыть и ученикам после ответа, и на проекторе)
app.get('/api/hittite-heatmap', (req, res) => {
    db.all(
        `SELECT g.x, g.y, g.distance_km, s.name, s.class_name
         FROM hittite_guesses g
         LEFT JOIN students s ON s.id = g.student_id`,
        [],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({
                target: { x: 53.5, y: 30.5 },
                count: rows.length,
                points: rows
            });
        }
    );
});

// --- ДЕКАДА ЧЕМПИОНАТА МИРА ПО ШАХМАТАМ (Мат Анастасии в 2 хода) ---
app.get('/api/chess-status/:studentId', (req, res) => {
    db.get('SELECT solved, attempts, solved_at FROM chess_attempts WHERE student_id = ?', [req.params.studentId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({
            solved: !!(row && row.solved),
            attempts: row ? (row.attempts || 0) : 0,
            solvedAt: row ? row.solved_at : null
        });
    });
});

app.post('/api/chess-attempt', (req, res) => {
    const { studentId, move1, move2 } = req.body;
    if (!studentId || typeof studentId !== 'string') {
        return res.status(400).json({ error: 'Invalid student' });
    }
    const isCorrect = (move1 === 'h5-h7' && move2 === 'd3-h3');

    db.get('SELECT achievements FROM students WHERE id = ?', [studentId], (errStud, student) => {
        if (errStud) return res.status(500).json({ error: errStud.message });
        if (!student) return res.status(404).json({ error: 'Ученик не найден' });

        db.get('SELECT solved, attempts FROM chess_attempts WHERE student_id = ?', [studentId], (errAtt, row) => {
            if (errAtt) return res.status(500).json({ error: errAtt.message });
            const alreadySolved = !!(row && row.solved);
            const nextAttempts = (row ? (row.attempts || 0) : 0) + 1;
            const nextSolved = alreadySolved || isCorrect ? 1 : 0;
            const firstTimeSolved = !alreadySolved && isCorrect;
            const nowIso = new Date().toISOString();

            const saveSql = row
                ? `UPDATE chess_attempts SET attempts = ?, solved = ?, solved_at = COALESCE(solved_at, ?) WHERE student_id = ?`
                : `INSERT INTO chess_attempts (attempts, solved, solved_at, student_id) VALUES (?, ?, ?, ?)`;
            const solvedAtVal = firstTimeSolved ? nowIso : null;

            db.run(saveSql, [nextAttempts, nextSolved, solvedAtVal, studentId], (errSave) => {
                if (errSave) return res.status(500).json({ error: errSave.message });

                if (!firstTimeSolved) {
                    return res.json({
                        success: true,
                        correct: isCorrect,
                        firstTimeSolved: false,
                        attempts: nextAttempts,
                        newAchievements: [],
                        earnedXp: 0
                    });
                }

                let owned = [];
                try { owned = JSON.parse(student.achievements || '[]'); } catch (e) {}
                const newAchievements = [];
                if (!owned.includes('chess_tactician')) {
                    owned.push('chess_tactician');
                    newAchievements.push('chess_tactician');
                }

                db.run(
                    `UPDATE students SET xp = COALESCE(xp, 0) + 30, achievements = ? WHERE id = ?`,
                    [JSON.stringify(owned), studentId],
                    (errUpd) => {
                        if (errUpd) return res.status(500).json({ error: errUpd.message });
                        res.json({
                            success: true,
                            correct: true,
                            firstTimeSolved: true,
                            attempts: nextAttempts,
                            newAchievements,
                            earnedXp: 30
                        });
                    }
                );
            });
        });
    });
});

app.get('/api/admin/chess', adminAuth, (req, res) => {
    db.all(
        `SELECT c.student_id, s.name, s.class_name, c.solved, c.attempts, c.solved_at
         FROM chess_attempts c
         LEFT JOIN students s ON s.id = c.student_id
         WHERE COALESCE(s.is_test, 0) = 0
         ORDER BY c.solved DESC, c.attempts ASC, c.solved_at ASC`,
        [],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            const list = rows || [];
            res.json({
                totalTried: list.length,
                totalSolved: list.filter(r => r.solved).length,
                results: list
            });
        }
    );
});


app.listen(PORT, () => console.log('Сервер: http://localhost:' + PORT));
