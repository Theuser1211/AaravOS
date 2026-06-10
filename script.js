/* ====== PROJECT DATA ====== */
const projectsData = [
  {
    title: 'Hack Club WebOS',
    desc: 'A fully functional desktop environment built with vanilla HTML, CSS, and JavaScript. Features draggable windows, glassmorphism styling, a live clock, desktop icons, and a custom Pomodoro Timer application — all running in the browser.',
    tech: 'HTML · CSS · JS',
    year: '2025'
  },
  {
    title: 'AI Chatbot',
    desc: 'An intelligent conversational agent built with natural language processing capabilities. Supports context-aware responses, sentiment analysis, and integrates with external APIs for real-time information retrieval.',
    tech: 'Python · TensorFlow · NLP',
    year: '2025'
  },
  {
    title: 'Game Engine',
    desc: 'A lightweight 2D game engine featuring entity-component architecture, sprite management, collision detection, and a built-in physics system. Designed for rapid prototyping of browser-based games.',
    tech: 'JavaScript · WebGL · Canvas',
    year: '2024'
  },
  {
    title: 'Portfolio Site',
    desc: 'A responsive personal portfolio website showcasing projects and skills. Features smooth animations, a dark/light mode toggle, and an interactive project gallery with filtering capabilities.',
    tech: 'Next.js · Three.js · Framer Motion',
    year: '2024'
  },
  {
    title: 'CLI Tool',
    desc: 'A command-line productivity tool that automates common development workflows. Includes project scaffolding, Git workflow automation, and a plugin system for extensibility.',
    tech: 'Node.js · Commander.js',
    year: '2024'
  },
  {
    title: 'Data Dashboard',
    desc: 'An interactive data visualization dashboard that transforms raw datasets into insightful charts and graphs. Features real-time data updates, customizable widgets, and export functionality.',
    tech: 'D3.js · React · SQLite',
    year: '2023'
  }
];

/* ====== DESKTOP ICON SELECTION ====== */
document.querySelectorAll('.desktop-icon').forEach(icon => {
  icon.addEventListener('click', function (e) {
    document.querySelectorAll('.desktop-icon').forEach(i => i.classList.remove('selected'));
    this.classList.add('selected');
  });
});

/* ====== LIVE CLOCK ====== */
function updateClock() {
  const clock = document.getElementById('live-clock');
  if (!clock) return;
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  clock.textContent = `${hours}:${minutes}:${seconds}`;
}

updateClock();
setInterval(updateClock, 1000);

/* ====== WINDOW OFFSET TRACKING ====== */
let windowOffsetIndex = 0;
const windowOffsets = {};

function getNextWindowOffset() {
  const baseOffset = 28;
  const offset = windowOffsetIndex * baseOffset;
  windowOffsetIndex = (windowOffsetIndex + 1) % 8;
  return offset;
}

/* ====== WINDOW MANAGEMENT ====== */

// Z-index counter for window focusing
let zIndexCounter = 100;

// Track open windows
const openWindows = {};

// Track previously maximized state for each window
const restoredState = {};

function openWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // If window was only minimized (still tracked as open), restore and show it
  if (openWindows[id]) {
    // Restore transform so dragged windows don't get CSS translateX(-50%)
    const saved = windowOffsets[id];
    if (saved) win.style.transform = saved.transform;
    win.classList.remove('hidden');
    focusWindow(id);
    return;
  }

  // Restore saved position if it exists (from a previous close)
  const saved = windowOffsets[id];
  if (saved) {
    // Remove maximized class if it was left on
    win.classList.remove('maximized');
    win.style.top = saved.top;
    win.style.left = saved.left;
    win.style.width = '';
    win.style.height = '';
    win.style.transform = saved.transform;

    // Clamp restored position to stay within current viewport
    requestAnimationFrame(() => {
      clampToViewport(win);
    });
  } else {
    // Apply staggered offset for fresh windows
    const offset = getNextWindowOffset();
    win.style.top = (80 + offset) + 'px';
    win.style.left = '';
    win.style.transform = '';
  }

  win.classList.remove('hidden');
  openWindows[id] = true;

  // Focus the window
  focusWindow(id);
  initializeWindow(id);
  updateDock();
}

function closeWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // If maximized, restore before closing to save correct position
  if (win.classList.contains('maximized')) {
    unmaximizeWindow(id);
  }

  // Save position before closing so it reopens in the same spot
  const rect = win.getBoundingClientRect();
  windowOffsets[id] = {
    top: win.style.top || (win.offsetTop + 'px'),
    left: win.style.left || (win.offsetLeft + 'px'),
    transform: win.style.transform || ''
  };

  // Clear inline styles so the hidden CSS animation works properly
  win.style.transform = '';
  win.classList.add('hidden');
  delete openWindows[id];
  delete restoredState[id];
  updateDock();
}

function focusWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // Increment and set z-index
  zIndexCounter++;
  win.style.zIndex = zIndexCounter;

  // Remove focused class from all windows
  document.querySelectorAll('.window').forEach(w => w.classList.remove('focused'));

  // Add focused class to this window
  win.classList.add('focused');
  updateDock();
}

function handleWindowTap(e) {
  const win = e.target.closest('.window');
  if (!win) return;
  focusWindow(win.dataset.window);
}

/* ====== DRAGGABLE WINDOWS ====== */
function dragElement(elmnt) {
  const header = elmnt.querySelector('.window-header');
  let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  const closeBtn = elmnt.querySelector('.window-close');

  header.onmousedown = dragMouseDown;

  function dragMouseDown(e) {
    // Ignore mousedown on title bar buttons — let their own click handlers fire
    if (closeBtn && closeBtn.contains(e.target)) return;
    const minimizeBtn = elmnt.querySelector('.window-minimize');
    if (minimizeBtn && minimizeBtn.contains(e.target)) return;
    const maximizeBtn = elmnt.querySelector('.window-maximize');
    if (maximizeBtn && maximizeBtn.contains(e.target)) return;

    e.preventDefault();
    // Focus window on drag start
    const id = elmnt.dataset.window;
    focusWindow(id);

    // If maximized, unmaximize on drag start
    if (elmnt.classList.contains('maximized')) {
      unmaximizeWindow(id);
    }

    // If the window is still centered via CSS (no inline left/top), snap
    // to its visual position immediately so removing translateX doesn't
    // cause a visible jump on the first mouse move.
    if (!elmnt.style.left && !elmnt.style.top) {
      const rect = elmnt.getBoundingClientRect();
      elmnt.style.left = rect.left + 'px';
      elmnt.style.top = rect.top + 'px';
      elmnt.style.transform = 'none';
    }

    // Get mouse position at startup
    pos3 = e.clientX;
    pos4 = e.clientY;

    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
  }

  function elementDrag(e) {
    e.preventDefault();
    // Calculate new position
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;

    // Set element's new position
    const newTop = elmnt.offsetTop - pos2;
    const newLeft = elmnt.offsetLeft - pos1;

    // Constrain within viewport using the window's actual dimensions
    const winRect = elmnt.getBoundingClientRect();
    const maxTop = window.innerHeight - Math.min(winRect.height, window.innerHeight * 0.8);
    const maxLeft = window.innerWidth - Math.min(winRect.width, window.innerWidth * 0.9);

    elmnt.style.top = Math.max(0, Math.min(newTop, maxTop)) + 'px';
    elmnt.style.left = Math.max(0, Math.min(newLeft, maxLeft)) + 'px';
    elmnt.style.transform = 'none';
  }

  function closeDragElement() {
    document.onmouseup = null;
    document.onmousemove = null;
  }
}

function initializeWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // Initialize drag if not already initialized
  if (!win.dataset.dragInitialized) {
    dragElement(win);
    win.dataset.dragInitialized = 'true';
  }
}

// Clamp a single window to stay within the viewport
function clampToViewport(win) {
  const rect = win.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 16;

  if (rect.right > vw - pad) {
    win.style.left = Math.max(0, vw - rect.width - pad) + 'px';
    win.style.transform = 'none';
  }
  if (rect.left < 0) {
    win.style.left = '0px';
    win.style.transform = 'none';
  }
  if (rect.bottom > vh - pad) {
    win.style.top = Math.max(0, vh - rect.height - pad) + 'px';
  }
  if (rect.top < 0) {
    win.style.top = '0px';
  }
}

// Reposition all visible windows that went off-screen during resize
function repositionWindows() {
  document.querySelectorAll('.window:not(.hidden)').forEach(clampToViewport);
}

window.addEventListener('resize', repositionWindows);

/* ====== FOCUS ON WINDOW TAP ====== */
document.addEventListener('mousedown', function (e) {
  const win = e.target.closest('.window');
  if (win) {
    handleWindowTap(e);
  }
});

/* ====== PROJECT EXPLORER ====== */
function selectProject(index) {
  // Update selected state in list
  document.querySelectorAll('.project-entry').forEach(el => el.classList.remove('selected'));
  const entry = document.querySelector(`.project-entry[data-project="${index}"]`);
  if (entry) entry.classList.add('selected');

  // Get project data
  const project = projectsData[index];
  if (!project) return;

  // Show detail content
  document.querySelector('.project-detail-placeholder').style.display = 'none';
  const detailContent = document.getElementById('project-detail-content');
  detailContent.style.display = 'block';

  // Populate detail
  document.getElementById('project-detail-title').textContent = project.title;
  document.getElementById('project-detail-desc').textContent = project.desc;
  document.getElementById('project-detail-tech').textContent = `🛠 ${project.tech}`;
  document.getElementById('project-detail-year').textContent = `📅 ${project.year}`;
}

/* ====== POMODORO TIMER ====== */
const POMODORO = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
  currentMode: 'focus',
  timeLeft: 25 * 60,
  totalTime: 25 * 60,
  isRunning: false,
  interval: null,
  sessions: 0
};

function updatePomodoroDisplay() {
  const mins = Math.floor(POMODORO.timeLeft / 60);
  const secs = POMODORO.timeLeft % 60;
  document.getElementById('pomodoro-time-display').textContent =
    `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Update progress ring
  const progress = document.getElementById('pomodoro-progress');
  const circumference = 2 * Math.PI * 88; // ~553
  const offset = circumference * (1 - POMODORO.timeLeft / POMODORO.totalTime);
  progress.style.strokeDashoffset = offset;

  // Update window title
  const statusEl = document.getElementById('pomodoro-status');
  if (POMODORO.isRunning) {
    statusEl.textContent = POMODORO.currentMode === 'focus' ? '🎯 Focus Mode' : '☕ Break Time';
    statusEl.classList.add('active');
  } else {
    statusEl.textContent = POMODORO.currentMode === 'focus' ? 'Focus' : 'Break';
    statusEl.classList.remove('active');
  }
}

function pomodoroStart() {
  if (POMODORO.isRunning) return;
  if (POMODORO.timeLeft <= 0) {
    pomodoroReset();
    // pomodoroReset sets isRunning=false and clears interval. After reset, timeLeft > 0.
    // Fall through to start the timer.
  }
  POMODORO.isRunning = true;

  POMODORO.interval = setInterval(() => {
    POMODORO.timeLeft--;
    updatePomodoroDisplay();

    if (POMODORO.timeLeft <= 0) {
      pomodoroComplete();
    }
  }, 1000);

  document.getElementById('pomodoro-status').classList.add('active');

  // Request notification permission on user gesture
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function pomodoroPause() {
  POMODORO.isRunning = false;
  clearInterval(POMODORO.interval);
  document.getElementById('pomodoro-status').classList.remove('active');
}

function pomodoroReset() {
  POMODORO.isRunning = false;
  clearInterval(POMODORO.interval);
  pomodoroSetMode(POMODORO.currentMode);
}

function pomodoroComplete() {
  POMODORO.isRunning = false;
  clearInterval(POMODORO.interval);

  if (POMODORO.currentMode === 'focus') {
    POMODORO.sessions++;
    document.getElementById('pomodoro-session-count').textContent = POMODORO.sessions;
    document.getElementById('pomodoro-status').textContent = '✅ Session Complete!';
  } else {
    document.getElementById('pomodoro-status').textContent = '✅ Break Over!';
  }
  document.getElementById('pomodoro-status').classList.add('active');

  // Flash the window to grab attention
  pomodoroFlashNotification();
}

function pomodoroSetMode(mode) {
  POMODORO.currentMode = mode;
  POMODORO.isRunning = false;
  clearInterval(POMODORO.interval);

  switch (mode) {
    case 'focus':
      POMODORO.timeLeft = POMODORO.focus;
      POMODORO.totalTime = POMODORO.focus;
      break;
    case 'shortbreak':
      POMODORO.timeLeft = POMODORO.shortBreak;
      POMODORO.totalTime = POMODORO.shortBreak;
      break;
    case 'longbreak':
      POMODORO.timeLeft = POMODORO.longBreak;
      POMODORO.totalTime = POMODORO.longBreak;
      break;
  }

  // Update mode buttons
  document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelector(`.mode-btn[data-mode="${mode}"]`).classList.add('active');

  updatePomodoroDisplay();
  document.getElementById('pomodoro-status').classList.remove('active');
}

/* ====== DOCK / TASKBAR ====== */

function updateDock() {
  const dockItems = document.querySelectorAll('.dock-item');
  dockItems.forEach(item => {
    const id = item.dataset.window;
    const win = document.getElementById(`window-${id}`);
    if (!win) return;

    const isOpen = !!openWindows[id];
    const isHidden = win.classList.contains('hidden');
    const isFocused = win.classList.contains('focused');

    item.classList.toggle('active', isOpen);
    item.classList.toggle('focused', isOpen && isFocused);
    item.classList.toggle('minimized', isOpen && isHidden);
  });
}

function handleDockClick(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  const isOpen = !!openWindows[id];
  const isHidden = win.classList.contains('hidden');

  if (!isOpen) {
    // Window is closed — open it fresh
    openWindow(id);
  } else if (isHidden) {
    // Window is minimized — restore it
    const saved = windowOffsets[id];
    if (saved) win.style.transform = saved.transform;
    win.classList.remove('hidden');
    focusWindow(id);
  } else if (win.classList.contains('focused')) {
    // Window is visible and focused — minimize it
    minimizeWindow(id);
  } else {
    // Window is visible but not focused — focus it
    focusWindow(id);
  }

  updateDock();
}

/* ====== MINIMIZE / MAXIMIZE ====== */

function minimizeWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // If maximized, restore first so position captures the pre-maximized state
  if (win.classList.contains('maximized')) {
    unmaximizeWindow(id);
  }

  // Save position so it can be restored when unminimized
  windowOffsets[id] = {
    top: win.style.top || (win.offsetTop + 'px'),
    left: win.style.left || (win.offsetLeft + 'px'),
    transform: win.style.transform || ''
  };

  win.style.transform = '';
  win.classList.add('hidden');
  updateDock();
  // Keep openWindows[id] = true so the icon knows it's still "open"
}

function maximizeWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  // If already maximized, restore to previous size
  if (win.classList.contains('maximized')) {
    unmaximizeWindow(id);
    return;
  }

  // Save current state before maximizing
  restoredState[id] = {
    top: win.style.top || (win.offsetTop + 'px'),
    left: win.style.left || (win.offsetLeft + 'px'),
    width: win.style.width || win.offsetWidth + 'px',
    height: win.style.height || win.offsetHeight + 'px',
    transform: win.style.transform || ''
  };

  // Clear inline position/size so the CSS class takes full control
  win.style.top = '';
  win.style.left = '';
  win.style.width = '';
  win.style.height = '';
  win.style.transform = '';
  win.classList.add('maximized');

  // Update maximize button to show restore icon
  const maxBtn = win.querySelector('.window-maximize');
  if (maxBtn) maxBtn.textContent = '❐';

  focusWindow(id);
}

function unmaximizeWindow(id) {
  const win = document.getElementById(`window-${id}`);
  if (!win) return;

  win.classList.remove('maximized');

  // Restore maximize button icon
  const maxBtn = win.querySelector('.window-maximize');
  if (maxBtn) maxBtn.textContent = '□';

  const restored = restoredState[id];
  if (restored) {
    win.style.top = restored.top;
    win.style.left = restored.left;
    win.style.width = restored.width;
    win.style.height = restored.height;
    win.style.transform = restored.transform;
  }
}

/* ====== POMODORO NOTIFICATION ====== */
function pomodoroFlashNotification() {
  // Visual flash on the timer display
  const display = document.querySelector('.pomodoro-display');
  if (display) {
    display.classList.add('pomodoro-flash');
    setTimeout(() => display.classList.remove('pomodoro-flash'), 1000);
  }

  // Flash the document title if the window is not focused
  if (document.hidden) {
    const originalTitle = document.title;
    let flashCount = 0;
    const flashInterval = setInterval(() => {
      document.title = flashCount % 2 === 0 ? '⏰ Timer Done!' : 'AaravOS';
      flashCount++;
      if (flashCount >= 6) {
        clearInterval(flashInterval);
        document.title = originalTitle;
      }
    }, 600);
  }

  // Attempt to send a browser notification
  if ('Notification' in window && Notification.permission === 'granted') {
    const msg = POMODORO.currentMode === 'focus'
      ? 'Focus session complete! Great work!'
      : 'Break is over! Time to focus.';
    new Notification('Pomodoro Timer', { body: msg, icon: '🍅' });
  } else if ('Notification' in window && Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
}

/* ====== WINDOW SESSION PERSISTENCE ====== */
// Initialize the welcome window as open by default
(function initializeDefaultWindows() {
  openWindows['welcome'] = true;
  initializeWindow('welcome');
  focusWindow('welcome');
  updateDock();
  updatePomodoroDisplay();
  document.getElementById('pomodoro-session-count').textContent = '0';
})();
