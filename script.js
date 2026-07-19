(() => {
  const DURATIONS = { focus: 0.05, short: 0.05, long: 0.05 };
  const COLORS = { focus: 'var(--focus-color)', short: 'var(--short-color)', long: 'var(--long-color)' };
  const CIRCUMFERENCE = 2 * Math.PI * 135;

  const state = load('ft_state', {
    mode: 'focus',
    tasks: [],
    activeTaskId: null,
    sessionsToday: 0,
    lastSessionDate: null,
    streak: 0,
    lastStreakDate: null,
  });

  let secondsLeft = DURATIONS[state.mode] * 60;
  let totalSeconds = secondsLeft;
  let timerId = null;
  let running = false;

  const el = {
    modeSwitch: document.getElementById('modeSwitch'),
    ring: document.getElementById('ringProgress'),
    time: document.getElementById('timeDisplay'),
    currentTaskLabel: document.getElementById('currentTaskLabel'),
    startPause: document.getElementById('startPauseBtn'),
    reset: document.getElementById('resetBtn'),
    skip: document.getElementById('skipBtn'),
    sessionCount: document.getElementById('sessionCount'),
    streakCount: document.getElementById('streakCount'),
    taskForm: document.getElementById('taskForm'),
    taskInput: document.getElementById('taskInput'),
    taskList: document.getElementById('taskList'),
    celebration: document.getElementById('celebration'),
    celebrationText: document.getElementById('celebrationText'),
    confettiLayer: document.getElementById('confettiLayer'),
  };

  el.ring.style.strokeDasharray = CIRCUMFERENCE;

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  function save() {
    localStorage.setItem('ft_state', JSON.stringify(state));
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function formatTime(s) {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  }

  function setMode(mode, resetTimer = true) {
    state.mode = mode;
    [...el.modeSwitch.children].forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    el.ring.style.stroke = COLORS[mode];
    if (resetTimer) {
      pause();
      secondsLeft = DURATIONS[mode] * 60;
      totalSeconds = secondsLeft;
      updateDisplay();
    }
    save();
  }

  function updateDisplay() {
    el.time.textContent = formatTime(secondsLeft);
    const progress = 1 - secondsLeft / totalSeconds;
    el.ring.style.strokeDashoffset = CIRCUMFERENCE * progress;
    document.title = running ? `${formatTime(secondsLeft)} — Focus` : 'Focus Timer';
  }

  function tick() {
    secondsLeft--;
    if (secondsLeft <= 0) {
      completeSession();
      return;
    }
    updateDisplay();
  }

  function start() {
    if (running) return;
    running = true;
    el.startPause.textContent = 'Pause';
    timerId = setInterval(tick, 1000);
  }

  function pause() {
    running = false;
    el.startPause.textContent = 'Start';
    clearInterval(timerId);
    document.title = 'Focus Timer';
  }

  function toggleStartPause() {
    running ? pause() : start();
  }

  function reset() {
    pause();
    secondsLeft = DURATIONS[state.mode] * 60;
    totalSeconds = secondsLeft;
    updateDisplay();
  }

  function skip() {
    pause();
    nextMode();
  }

  function nextMode() {
    if (state.mode === 'focus') {
      const next = state.sessionsToday > 0 && (state.sessionsToday + 1) % 4 === 0 ? 'long' : 'short';
      setMode(next);
    } else {
      setMode('focus');
    }
  }

  function completeSession() {
    pause();
    playChime();
    if (state.mode === 'focus') {
      registerFocusCompletion();
    }
    celebrate(state.mode === 'focus' ? 'Nice work! Take a break.' : 'Break’s over. Ready?');
    nextMode();
  }

  function registerFocusCompletion() {
    const today = todayStr();
    if (state.lastSessionDate !== today) {
      state.sessionsToday = 0;
      state.lastSessionDate = today;
    }
    state.sessionsToday++;

    if (state.lastStreakDate !== today) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yesterday = y.toISOString().slice(0, 10);
      state.streak = state.lastStreakDate === yesterday ? state.streak + 1 : 1;
      state.lastStreakDate = today;
    }

    if (state.activeTaskId) {
      const t = state.tasks.find(t => t.id === state.activeTaskId);
      if (t) t.pomos = (t.pomos || 0) + 1;
    }

    save();
    renderMeta();
    renderTasks();
  }

  function celebrate(text) {
    el.celebrationText.textContent = text;
    el.celebration.classList.remove('show');
    void el.celebration.offsetWidth;
    el.celebration.classList.add('show');
    if (state.mode === 'focus') spawnConfetti();
  }

  function spawnConfetti() {
    const colors = ['#e0703a', '#4c9a7a', '#4a7bc4', '#e0c23a', '#c14a7a'];
    for (let i = 0; i < 60; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      piece.style.animationDelay = Math.random() * 0.3 + 's';
      el.confettiLayer.appendChild(piece);
      setTimeout(() => piece.remove(), 3600);
    }
  }

  let audioCtx;
  function playChime() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = [660, 880, 1100];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        const t0 = audioCtx.currentTime + i * 0.12;
        gain.gain.exponentialRampToValueAtTime(0.15, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.55);
      });
    } catch {}
  }

  function renderMeta() {
    const today = todayStr();
    const count = state.lastSessionDate === today ? state.sessionsToday : 0;
    el.sessionCount.textContent = `Sessions completed today: ${count}`;
    el.streakCount.textContent = state.streak || 0;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function addTask(text) {
    const t = { id: uid(), text: text.trim(), done: false, pomos: 0 };
    state.tasks.unshift(t);
    if (!state.activeTaskId) state.activeTaskId = t.id;
    save();
    renderTasks();
  }

  function toggleDone(id) {
    const t = state.tasks.find(t => t.id === id);
    if (t) t.done = !t.done;
    save();
    renderTasks();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    if (state.activeTaskId === id) state.activeTaskId = null;
    save();
    renderTasks();
  }

  function setActiveTask(id) {
    state.activeTaskId = state.activeTaskId === id ? null : id;
    save();
    renderTasks();
  }

  function renderTasks() {
    el.taskList.innerHTML = '';
    if (state.tasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'task-empty';
      empty.textContent = 'No tasks yet. Add one above.';
      el.taskList.appendChild(empty);
    }
    state.tasks.forEach(t => {
      const li = document.createElement('li');
      li.className = 'task-item' + (t.done ? ' done' : '') + (t.id === state.activeTaskId ? ' active' : '');
      li.innerHTML = `
        <span class="task-check">✓</span>
        <span class="task-text"></span>
        <span class="task-pomos">${t.pomos ? '🍅 ' + t.pomos : ''}</span>
        <button class="task-delete" title="Delete">✕</button>
      `;
      li.querySelector('.task-text').textContent = t.text;
      li.querySelector('.task-check').addEventListener('click', e => {
        e.stopPropagation();
        toggleDone(t.id);
      });
      li.querySelector('.task-delete').addEventListener('click', e => {
        e.stopPropagation();
        deleteTask(t.id);
      });
      li.addEventListener('click', () => setActiveTask(t.id));
      el.taskList.appendChild(li);
    });

    const activeTask = state.tasks.find(t => t.id === state.activeTaskId);
    el.currentTaskLabel.textContent = activeTask ? activeTask.text : 'No task selected';
  }

  el.modeSwitch.addEventListener('click', e => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    setMode(btn.dataset.mode);
  });

  el.startPause.addEventListener('click', toggleStartPause);
  el.reset.addEventListener('click', reset);
  el.skip.addEventListener('click', skip);

  el.taskForm.addEventListener('submit', e => {
    e.preventDefault();
    const val = el.taskInput.value.trim();
    if (!val) return;
    addTask(val);
    el.taskInput.value = '';
  });

  setMode(state.mode, true);
  renderMeta();
  renderTasks();
  updateDisplay();
})();
