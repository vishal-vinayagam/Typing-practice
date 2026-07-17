const state = {
    timerMode: 60,
    timerSetting: '60',
    timeLeft: 60,
    timeElapsed: 0,
    timerInterval: null,
    isTyping: false,
    hasFinished: false,
    customTimerMinutes: 10,
    stats: {
        totalWords: 0,
        correctChars: 0,
        wrongChars: 0,
        backspaces: 0
    }
};

const samples = {
    easy: "Every great journey begins with a single step. Madthu woke up early, made a healthy breakfast, and started learning something new. She believed that small improvements every day would eventually lead to big success. With patience, discipline, and consistent effort, she slowly achieved every goal she had written in her notebook.",
    medium: "At exactly 8:30 a.m., David received an email that read, \"Congratulations! You've been selected for the next interview.\" He smiled, closed his laptop, grabbed his notebook, and wrote three goals: improve communication, practice coding for 60 minutes, and complete one project every week. \"Today's effort builds tomorrow's success,\" he reminded himself.",
    hard: "At 07:45 a.m., Vishal logged into her workstation using the username vish.dev_01 and typed: \"Status = ACTIVE; Progress = 98.75%.\" He opened report_v2.1.xlsx, reviewed 1,250 records, and noticed: Error #404, Warning #302, and Success #200. \"Can we fix this before 5:30 p.m.?\" asked her manager. Vishal replied, \"Absolutely! I'll update the API, validate the JSON payload, check the SQL query (SELECT * FROM Users WHERE status='Active';), and deploy version v3.2.0-beta.\" After running Ctrl + Shift + P, He executed the build successfully. Every symbol mattered: ! @ # $ % ^ & * ( ) _ + - = { } [ ] | \ : ; \" ' < > , . / ? ~ — because precision creates quality software.",
    code: "function calculateWPM(words, time) {\n  return Math.round((words / time) * 60);\n}"
};

const DOM = {
    sourceText: document.getElementById('sourceText'),
    typingInput: document.getElementById('typingInput'),
    typingOverlay: document.getElementById('typingOverlay'),
    timerDisplay: document.getElementById('timerDisplay'),
    timerMode: document.getElementById('timerMode'),
    customTimerInput: document.getElementById('customTimerInput'),
    progressBar: document.getElementById('progressBar'),
    themeToggle: document.getElementById('themeToggle'),
    btnHelp: document.getElementById('btnHelp'),
    sampleSelect: document.getElementById('sampleSelect'),
    srcWords: document.getElementById('srcWords'),
    srcChars: document.getElementById('srcChars'),
    srcReadTime: document.getElementById('srcReadTime'),
    btnStart: document.getElementById('btnStart'),
    btnCompare: document.getElementById('btnCompare'),
    btnReset: document.getElementById('btnReset'),
    btnClear: document.getElementById('btnClear'),
    modal: document.getElementById('resultsModal'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    helpModal: document.getElementById('helpModal'),
    btnCloseHelp: document.getElementById('btnCloseHelp'),
    diffOutput: document.getElementById('diffOutput')
};

function init() {
    loadPreferences();
    setupEventListeners();
    updateSourceStats();
    resetApp();
}

function setupEventListeners() {
    DOM.sourceText.addEventListener('input', updateSourceStats);
    DOM.typingInput.addEventListener('input', handleTyping);
    DOM.typingInput.addEventListener('scroll', syncTypingScroll);
    DOM.typingInput.addEventListener('keyup', ensureTypingCaretVisible);
    DOM.typingInput.addEventListener('keydown', handleKeyDown);
    DOM.typingInput.addEventListener('paste', (e) => {
        e.preventDefault();
    });

    DOM.timerMode.addEventListener('change', (e) => {
        updateTimerMode(e.target.value);
        savePreferences();
        resetApp();
    });

    DOM.customTimerInput.addEventListener('input', () => {
        state.customTimerMinutes = getCustomTimerMinutes();
        if (DOM.timerMode.value === 'custom') {
            state.timerMode = state.customTimerMinutes * 60;
            savePreferences();
            resetApp();
        }
    });

    DOM.themeToggle.addEventListener('click', toggleTheme);
    DOM.btnHelp.addEventListener('click', () => showModal(DOM.helpModal));
    DOM.sampleSelect.addEventListener('change', loadSampleText);

    DOM.btnStart.addEventListener('click', () => DOM.typingInput.focus());
    DOM.btnCompare.addEventListener('click', finishTest);
    DOM.btnReset.addEventListener('click', resetApp);
    DOM.btnClear.addEventListener('click', clearAll);
    DOM.btnCloseModal.addEventListener('click', () => DOM.modal.classList.add('hidden'));
    DOM.btnCloseHelp.addEventListener('click', () => DOM.helpModal.classList.add('hidden'));

    [DOM.modal, DOM.helpModal].forEach((overlay) => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.classList.add('hidden');
            }
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!DOM.helpModal.classList.contains('hidden')) {
                DOM.helpModal.classList.add('hidden');
                return;
            }
            if (!DOM.modal.classList.contains('hidden')) {
                DOM.modal.classList.add('hidden');
                return;
            }
            clearAll();
            return;
        }
        if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            finishTest();
        }
        if (e.ctrlKey && (e.key === 'r' || e.key === 'R')) {
            e.preventDefault();
            resetApp();
        }
    });
}

function showModal(modal) {
    modal.classList.remove('hidden');
}

function getCustomTimerMinutes() {
    const minutes = parseInt(DOM.customTimerInput.value, 10);
    if (Number.isNaN(minutes) || minutes < 1) {
        return 1;
    }
    return Math.min(minutes, 180);
}

function updateTimerMode(value) {
    state.timerSetting = value;

    if (value === 'custom') {
        DOM.customTimerInput.classList.remove('hidden');
        state.customTimerMinutes = getCustomTimerMinutes();
        state.timerMode = state.customTimerMinutes * 60;
        return;
    }

    DOM.customTimerInput.classList.add('hidden');
    state.timerMode = parseInt(value, 10);
}

function handleTyping() {
    if (state.hasFinished) return;
    
    if (!state.isTyping && DOM.typingInput.value.length > 0) {
        startTimer();
    }

    const source = DOM.sourceText.value;
    const typed = DOM.typingInput.value;
    
    const progress = source.length === 0 ? 0 : Math.min((typed.length / source.length) * 100, 100);
    DOM.progressBar.style.width = `${progress}%`;

    renderOverlay(source, typed);
    ensureTypingCaretVisible();

    if (state.timerMode === 0 && typed.length >= source.length) {
        finishTest();
    }
}

function handleKeyDown(e) {
    if (e.key === 'Backspace') {
        state.stats.backspaces++;
    }
}

function renderOverlay(source, typed) {
    if (typed.length === 0) {
        DOM.typingOverlay.innerHTML = '';
        syncTypingScroll();
        return;
    }

    let html = '';
    state.stats.correctChars = 0;
    state.stats.wrongChars = 0;

    for (let i = 0; i < typed.length; i++) {
        const typedChar = typed[i];
        const sourceChar = source[i];

        if (typedChar === sourceChar) {
            html += `<span class="char correct">${escapeHTML(typedChar)}</span>`;
            state.stats.correctChars++;
        } else {
            html += `<span class="char wrong">${escapeHTML(typedChar)}</span>`;
            state.stats.wrongChars++;
        }
    }

    if (typed.length < source.length && DOM.typingInput === document.activeElement) {
        html += `<span class="char current">${escapeHTML(source[typed.length] || ' ')}</span>`;
    }

    if (typed.length < source.length - 1) {
        html += `<span class="char">${escapeHTML(source.substring(typed.length + 1))}</span>`;
    }

    DOM.typingOverlay.innerHTML = html;
    syncTypingScroll();
}

function syncTypingScroll() {
    DOM.typingOverlay.scrollTop = DOM.typingInput.scrollTop;
}

function ensureTypingCaretVisible() {
    requestAnimationFrame(() => {
        const caretBottom = DOM.typingInput.scrollHeight;
        const visibleBottom = DOM.typingInput.scrollTop + DOM.typingInput.clientHeight;
        const bottomGap = 72;

        if (caretBottom > visibleBottom - bottomGap) {
            DOM.typingInput.scrollTop = Math.max(0, caretBottom - DOM.typingInput.clientHeight + bottomGap);
        }

        syncTypingScroll();
    });
}

function startTimer() {
    state.isTyping = true;
    state.timeLeft = state.timerMode;
    state.timeElapsed = 0;
    
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
        state.timeElapsed++;
        if (state.timerMode > 0) {
            state.timeLeft--;
            updateTimerDisplay(state.timeLeft);
            if (state.timeLeft <= 0) {
                finishTest();
            }
        } else {
            updateTimerDisplay(state.timeElapsed);
        }
    }, 1000);
}

function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    DOM.timerDisplay.textContent = `${mins}:${secs}`;
}

function finishTest() {
    if (!state.isTyping && state.timeElapsed === 0) return;
    
    clearInterval(state.timerInterval);
    state.isTyping = false;
    state.hasFinished = true;
    DOM.typingInput.disabled = true;

    calculateResults();
    DOM.modal.classList.remove('hidden');
}

function calculateResults() {
    const source = DOM.sourceText.value;
    const typed = DOM.typingInput.value;
    const timeInMins = state.timeElapsed / 60 || (1/60);

    const wpm = Math.round((typed.length / 5) / timeInMins);
    const cpm = Math.round(typed.length / timeInMins);
    
    const accuracy = typed.length === 0 ? 0 : Math.round((state.stats.correctChars / typed.length) * 100);
    const mistakes = state.stats.wrongChars;
    const totalWords = typed.trim().split(/\s+/).filter(w => w.length > 0).length;

    let grade = 'D';
    if (accuracy >= 98) grade = 'A+';
    else if (accuracy >= 95) grade = 'A';
    else if (accuracy >= 90) grade = 'B';
    else if (accuracy >= 80) grade = 'C';

    document.getElementById('resAccuracy').textContent = `${accuracy}%`;
    document.getElementById('resWPM').textContent = wpm;
    document.getElementById('resCPM').textContent = cpm;
    document.getElementById('resTime').textContent = `${state.timeElapsed}s`;
    document.getElementById('resWords').textContent = totalWords;
    document.getElementById('resMistakes').textContent = mistakes;
    document.getElementById('gradeBadge').textContent = grade;
    document.getElementById('gradeBadge').style.backgroundColor = getGradeColor(grade);
    document.getElementById('resultMotivation').textContent = getMotivationMessage(grade, accuracy);

    generateDiff(source, typed);
    saveToLocalStorage({ wpm, accuracy });
}

function getMotivationMessage(grade, accuracy) {
    const messages = {
        'A+': '🔥 Excellent work! You are typing at a very strong level. Keep pushing for consistency and speed.',
        'A': '💪 Great job! You are close to excellent. A little more practice and you will level up fast.',
        'B': '✨ Good progress! Your foundation is solid. Try one more round and aim for cleaner accuracy.',
        'C': '🚀 Decent start! Keep going, slow down a little, and focus on accuracy first.',
        'D': '🌱 Keep trying! Every attempt improves your control. One more round can make a real difference.'
    };

    const baseMessage = messages[grade] || 'Keep practicing and you will improve.';

    if (accuracy >= 95) {
        return `${baseMessage} 🎯`;
    }

    if (accuracy >= 80) {
        return `${baseMessage} 👏`;
    }

    return `${baseMessage} 💡`;
}

function generateDiff(source, typed) {
    let diffHtml = '';
    const minLength = Math.min(source.length, typed.length);
    
    for (let i = 0; i < minLength; i++) {
        if (source[i] === typed[i]) {
            diffHtml += `<span style="color: var(--success);">${escapeHTML(typed[i])}</span>`;
        } else {
            diffHtml += `<span style="color: var(--wrong); text-decoration: underline;" title="Expected: '${source[i]}'">${escapeHTML(typed[i])}</span>`;
        }
    }
    
    if (typed.length > source.length) {
        diffHtml += `<span style="color: purple; text-decoration: line-through;">${escapeHTML(typed.substring(minLength))}</span>`;
    } else if (source.length > typed.length) {
        diffHtml += `<span style="color: orange; opacity: 0.6;">${escapeHTML(source.substring(minLength))}</span>`;
    }
    
    DOM.diffOutput.innerHTML = diffHtml || "No text typed.";
}

function updateSourceStats() {
    const text = DOM.sourceText.value;
    const chars = text.length;
    const words = text.trim().split(/\s+/).filter(w => w.length > 0).length;
    const readTimeLabel = estimateReadingTime(words);

    DOM.srcWords.textContent = words;
    DOM.srcChars.textContent = chars;
    DOM.srcReadTime.textContent = readTimeLabel;
    DOM.srcReadTime.title = `Estimated using an average reading speed of ${READING_SPEED_MIN_WPM}-${READING_SPEED_MAX_WPM} words per minute`;
    
    resetApp();
}

const READING_SPEED_MIN_WPM = 120;
const READING_SPEED_MAX_WPM = 160;

function estimateReadingTime(words) {
    if (!words) {
        return '0 min';
    }

    const fastestSeconds = Math.ceil((words / READING_SPEED_MAX_WPM) * 60);
    const slowestSeconds = Math.ceil((words / READING_SPEED_MIN_WPM) * 60);

    return `About ${formatDuration(fastestSeconds)} - ${formatDuration(slowestSeconds)}`;
}

function formatDuration(totalSeconds) {
    if (totalSeconds <= 0) {
        return '0s';
    }

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (minutes === 0) {
        return `${seconds}s`;
    }

    if (seconds === 0) {
        return `${minutes}m`;
    }

    return `${minutes}m ${seconds}s`;
}

function loadSampleText(e) {
    const val = e.target.value;
    if (val && samples[val]) {
        DOM.sourceText.value = samples[val];
        updateSourceStats();
    }
}

function resetApp() {
    clearInterval(state.timerInterval);
    state.isTyping = false;
    state.hasFinished = false;
    state.timeElapsed = 0;
    state.stats = { totalWords: 0, correctChars: 0, wrongChars: 0, backspaces: 0 };
    
    DOM.typingInput.disabled = false;
    DOM.typingInput.value = '';
    DOM.progressBar.style.width = '0%';
    DOM.typingInput.scrollTop = 0;
    DOM.typingOverlay.scrollTop = 0;
    
    updateTimerDisplay(state.timerMode > 0 ? state.timerMode : 0);
    renderOverlay(DOM.sourceText.value, '');
    syncTypingScroll();
}

function clearAll() {
    DOM.sourceText.value = '';
    DOM.sampleSelect.value = '';
    updateSourceStats();
    resetApp();
}

function escapeHTML(str) {
    if (str === '\n') return '↵\n';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

function getGradeColor(grade) {
    const colors = { 'A+': '#00b894', 'A': '#0984e3', 'B': '#6c5ce7', 'C': '#fdcb6e', 'D': '#d63031' };
    return colors[grade] || colors['D'];
}

function toggleTheme() {
    const body = document.body;
    const isDark = body.getAttribute('data-theme') === 'dark';
    body.setAttribute('data-theme', isDark ? 'light' : 'dark');
    DOM.themeToggle.textContent = isDark ? '👹' : '👻';
    localStorage.setItem('typingAppTheme', isDark ? 'light' : 'dark');
}

function savePreferences() {
    localStorage.setItem('typingAppTimerMode', state.timerSetting);
    localStorage.setItem('typingAppCustomTimer', DOM.customTimerInput.value || String(state.customTimerMinutes));
}

function loadPreferences() {
    const savedTheme = localStorage.getItem('typingAppTheme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        DOM.themeToggle.textContent = '👻';
    }
    
    const savedTimer = localStorage.getItem('typingAppTimerMode');
    const savedCustomTimer = localStorage.getItem('typingAppCustomTimer');

    if (savedCustomTimer) {
        DOM.customTimerInput.value = savedCustomTimer;
        state.customTimerMinutes = parseInt(savedCustomTimer, 10) || 10;
    }

    if (savedTimer) {
        DOM.timerMode.value = savedTimer;
        updateTimerMode(savedTimer);
    } else {
        updateTimerMode(DOM.timerMode.value);
    }
}

function saveToLocalStorage(newStats) {
    let stats = JSON.parse(localStorage.getItem('typingAppStats') || '{"bestWPM": 0, "sessions": 0}');
    stats.bestWPM = Math.max(stats.bestWPM, newStats.wpm);
    stats.sessions += 1;
    localStorage.setItem('typingAppStats', JSON.stringify(stats));
}

document.addEventListener('DOMContentLoaded', init);