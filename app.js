/* ================================================================
   rebyld. — Application Logic
   12-Week Bodyweight & Dumbbell Performance System
   
   Storage Model:
   - localStorage  → settings, configs (persist across reloads)
   - sessionStorage → workout progress, water tracking (reset on reload)
   ================================================================ */

'use strict';

// ================================================================
// STORAGE KEYS (rebyld_* with one-time das_* fallback)
// ================================================================
function migrateStorageKey(store, newKey, oldKey) {
  const existing = store.getItem(newKey);
  if (existing !== null) return existing;
  const legacy = store.getItem(oldKey);
  if (legacy !== null) {
    store.setItem(newKey, legacy);
    return legacy;
  }
  return null;
}

function lsGet(newKey, oldKey) {
  return migrateStorageKey(localStorage, newKey, oldKey);
}

function ssGet(newKey, oldKey) {
  return migrateStorageKey(sessionStorage, newKey, oldKey);
}

function lsSet(newKey, value) {
  localStorage.setItem(newKey, value);
}

function ssSet(newKey, value) {
  sessionStorage.setItem(newKey, value);
}

const STORE = {
  layout: 'rebyld_layout_sequence_v2',
  layoutLegacy: 'das_layout_sequence_v2',
  hide: (id) => `rebyld_hide_v2_${id}`,
  hideLegacy: (id) => `das_hide_v2_${id}`,
  waterCustom: 'rebyld_custom_water_v2',
  waterCustomLegacy: 'das_custom_water_v2',
  waterSlots: 'rebyld_checked_slots_v2',
  waterSlotsLegacy: 'das_checked_slots_v2',
  equip: 'rebyld_equip_mode',
  equipLegacy: 'das_equip_mode',
  intensity: 'rebyld_intensity_level',
  intensityLegacy: 'das_intensity_level',
  completed: 'rebyld_completed_exercises',
  completedLegacy: 'das_completed_exercises',
  targets: 'rebyld_user_targets',
  targetsLegacy: 'das_user_targets',
  nutritionPlan: 'rebyld_nutrition_plan',
  planBDay: 'rebyld_plan_b_day',
  planCDay: 'rebyld_plan_c_day',
  profile: 'rebyld_user_profile',
  habits: 'rebyld_habits_v1',
  goalPrefs: 'rebyld_goal_prefs_v1',
  weighins: 'rebyld_weighins_v1',
  workoutLogs: 'rebyld_workout_logs_v1',
};

// ================================================================
// SHARED TEMPORAL-FIRST DATE & WEEK MAPPING HELPERS
// ================================================================
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_NAMES = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday',
  thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday'
};
const PANEL_TO_DAY = {
  d1: 'mon', d2: 'tue', d3: 'wed', d4: 'thu', d5: 'fri', d6: 'sat', d7: 'sun'
};

function pad2(n) { return String(n).padStart(2, '0'); }

function isValidISODate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.PlainDate?.from) {
    try {
      return Temporal.PlainDate.from(iso).toString() === iso;
    } catch {
      return false;
    }
  }
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
}

function getTodayISO() {
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.Now?.plainDateISO) {
    return Temporal.Now.plainDateISO().toString();
  }
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysISO(iso, deltaDays) {
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.PlainDate?.from) {
    return Temporal.PlainDate.from(iso).add({ days: deltaDays }).toString();
  }
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

function getDayOfWeekIndex(iso) {
  // 0 = Mon ... 6 = Sun
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.PlainDate?.from) {
    return Temporal.PlainDate.from(iso).dayOfWeek - 1;
  }
  const [y, m, d] = iso.split('-').map(Number);
  const jsDay = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7;
}

function getDayKey(iso) {
  return DAY_KEYS[getDayOfWeekIndex(iso)] || 'mon';
}

function getCurrentWeekDates() {
  const today = getTodayISO();
  const dowIdx = getDayOfWeekIndex(today);
  const monISO = addDaysISO(today, -dowIdx);
  const map = {};
  DAY_KEYS.forEach((key, idx) => {
    map[key] = addDaysISO(monISO, idx);
  });
  return map;
}

function getNowMinutes() {
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.Now?.plainTimeISO) {
    const t = Temporal.Now.plainTimeISO();
    return t.hour * 60 + t.minute;
  }
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function diffDaysISO(startISO, endISO) {
  if (typeof globalThis.Temporal !== 'undefined' && Temporal.PlainDate?.from) {
    return Temporal.PlainDate.from(startISO).until(Temporal.PlainDate.from(endISO), { largestUnit: 'days' }).days;
  }
  const [y1, m1, d1] = startISO.split('-').map(Number);
  const [y2, m2, d2] = endISO.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}

function getPanelDateISO(panelOrId) {
  const panelId = typeof panelOrId === 'string' ? panelOrId : panelOrId?.id;
  const dayKey = PANEL_TO_DAY[panelId] || getDayKey(getTodayISO());
  const weekDates = getCurrentWeekDates();
  return weekDates[dayKey] || getTodayISO();
}

// ================================================================
// ACCESSIBILITY LIVE ANNOUNCER
// ================================================================
function announceA11y(msg) {
  const el = document.getElementById('a11yAnnouncer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}

// ================================================================
// USER PROFILE (onboarding data — localStorage)
// ================================================================
function loadProfile() {
  try { return JSON.parse(localStorage.getItem(STORE.profile)) || null; }
  catch { return null; }
}

function saveProfile(data) {
  localStorage.setItem(STORE.profile, JSON.stringify(data));
}

function applyProfileToUI(profile) {
  const nameEl = document.querySelector('.hero-name');
  if (nameEl) {
    if (profile && !profile.skipped && profile.name && profile.name.trim()) {
      const parts = profile.name.trim().toUpperCase().split(/\s+/);
      nameEl.textContent = '';
      if (parts.length > 1) {
        nameEl.appendChild(document.createTextNode(parts[0] + ' '));
        nameEl.appendChild(document.createElement('br'));
        const span = document.createElement('span');
        span.textContent = parts.slice(1).join(' ');
        nameEl.appendChild(span);
      } else {
        nameEl.textContent = parts[0];
      }
    } else {
      nameEl.textContent = '';
      nameEl.appendChild(document.createTextNode('SURAJIT '));
      nameEl.appendChild(document.createElement('br'));
      const span = document.createElement('span');
      span.textContent = 'DAS';
      nameEl.appendChild(span);
    }
  }
  const targetWeightInput = document.getElementById('cfgTargetWeight');
  const weightStat = document.querySelector('.hero-stats .stat:nth-child(4) b');
  if (profile && !profile.skipped && profile.targetWeightKg) {
    if (targetWeightInput && (!targetWeightInput.value || targetWeightInput.value === '58-60')) {
      targetWeightInput.value = String(profile.targetWeightKg);
    }
    if (weightStat) weightStat.textContent = String(profile.targetWeightKg);
  } else {
    if (weightStat) weightStat.textContent = '58-60';
  }
}

function handleOnboardingSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const profile = {
    name: form.querySelector('[name="ob-name"]')?.value.trim() || '',
    age: parseInt(form.querySelector('[name="ob-age"]')?.value) || 0,
    sex: form.querySelector('[name="ob-sex"]')?.value || 'other',
    heightCm: parseInt(form.querySelector('[name="ob-height"]')?.value) || 0,
    weightKg: parseFloat(form.querySelector('[name="ob-weight"]')?.value) || 0,
    targetWeightKg: parseFloat(form.querySelector('[name="ob-target-weight"]')?.value) || 0,
    fitnessGoal: form.querySelector('[name="ob-goal"]')?.value || 'general-fitness',
    primaryObjective: form.querySelector('[name="ob-objective"]')?.value || 'general-fitness',
    experienceLevel: form.querySelector('[name="ob-experience"]')?.value || 'beginner',
    equipment: Array.from(form.querySelectorAll('[name="ob-equipment"]:checked')).map(c => c.value),
    daysPerWeek: parseInt(form.querySelector('[name="ob-days"]')?.value) || 5,
    dietPreference: form.querySelector('[name="ob-diet"]')?.value || 'omnivore',
    intolerances: Array.from(form.querySelectorAll('[name="ob-intolerance"]:checked')).map(c => c.value),
  };
  saveProfile(profile);
  applyProfileToUI(profile);
  document.getElementById('onboarding-modal')?.close();
}

function initOnboarding() {
  const modal = document.getElementById('onboarding-modal');
  if (!modal) return;
  bindDialogLightDismiss(modal, () => {
    if (typeof modal.close === 'function' && modal.open) modal.close();
  });

  const form = document.getElementById('onboarding-form');
  if (form) form.addEventListener('submit', handleOnboardingSubmit);

  const skipBtn = document.getElementById('ob-skip-btn');
  if (skipBtn) {
    skipBtn.addEventListener('click', () => {
      const skippedProfile = { skipped: true };
      saveProfile(skippedProfile);
      applyProfileToUI(skippedProfile);
      modal.close();
    });
  }

  const editProfileBtn = document.getElementById('edit-profile-btn') || document.getElementById('editProfileBtn');
  if (editProfileBtn) {
    editProfileBtn.addEventListener('click', () => {
      if (typeof closeSettings === 'function') closeSettings();
      if (!modal.open) modal.showModal();
    });
  }

  const profile = loadProfile();
  if (!profile) {
    if (!modal.open) modal.showModal();
  } else {
    applyProfileToUI(profile);
  }
}

document.addEventListener('DOMContentLoaded', initOnboarding);

const YT_DEFAULT = 'https://www.youtube.com/@officialdemic/shorts';
const PIN_DEFAULT = 'https://in.pinterest.com/demicofficial/youcan/';

// ================================================================
// SCROLL PROGRESS BAR ENGINE
// ================================================================
window.addEventListener('scroll', () => {
  const winScroll = document.documentElement.scrollTop || document.body.scrollTop;
  const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
  document.getElementById('scrollProgress').style.width = scrolled + '%';
}, { passive: true });

// ================================================================
// SCOREBAR VISIBILITY CONTROLS
// ================================================================
const scorebar = document.getElementById('scorebar');
let lastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (y > lastY && y > 140) { scorebar.classList.add('hide'); } else { scorebar.classList.remove('hide'); }
  lastY = y;
  document.getElementById('totop').classList.toggle('show', y > 700);
}, { passive: true });

document.getElementById('totop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ================================================================
// SETTINGS LAYOUT CONTROLLER (Native <dialog>)
// ================================================================
const settingsModal = document.getElementById('settingsModal');
const settingsTrigger = document.getElementById('settingsTrigger');
const settingsClose = document.getElementById('settingsClose');

function openSettings() {
  if (!settingsModal) return;
  if (typeof settingsModal.showModal === 'function') {
    if (!settingsModal.open) settingsModal.showModal();
  } else {
    settingsModal.setAttribute('open', '');
  }
}
function closeSettings() {
  if (!settingsModal) return;
  if (typeof settingsModal.close === 'function') {
    if (settingsModal.open) settingsModal.close();
  } else {
    settingsModal.removeAttribute('open');
  }
}

settingsTrigger?.addEventListener('click', openSettings);
settingsClose?.addEventListener('click', closeSettings);

function bindDialogLightDismiss(dialogEl, closeFn) {
  if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
  let pressedOutside = false;
  const isOutside = (e) => {
    const r = dialogEl.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dialogEl.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
  dialogEl.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) closeFn(); });
}

bindDialogLightDismiss(settingsModal, closeSettings);

// ================================================================
// LAYOUT DRAG-SORTING ENGINE (localStorage — persists)
// ================================================================
const sortableList = document.getElementById('settingsSortableList');
const mainLayoutWrapper = document.getElementById('mainLayoutWrapper');
let dragElement = null;
let pressTimer = null;

sortableList.addEventListener('pointerdown', (e) => {
  const item = e.target.closest('.settings-toggle-item');
  if (!item || e.target.closest('.switch-control') || e.target.closest('.reorder-btns')) return;

  pressTimer = setTimeout(() => {
    dragElement = item;
    dragElement.classList.add('dragging');
    if (navigator.vibrate) navigator.vibrate(40);
  }, 200);
});

window.addEventListener('pointermove', (e) => {
  if (!dragElement) return;
  e.preventDefault();

  const siblings = [...sortableList.querySelectorAll('.settings-toggle-item:not(.dragging)')];
  const nextSibling = siblings.find(sibling => {
    const box = sibling.getBoundingClientRect();
    return e.clientY <= box.top + box.height / 2;
  });

  sortableList.insertBefore(dragElement, nextSibling);
});

const stopDragging = () => {
  clearTimeout(pressTimer);
  if (dragElement) {
    dragElement.classList.remove('dragging');
    dragElement = null;
    synchronizePageLayout();
  }
};

window.addEventListener('pointerup', stopDragging);
window.addEventListener('pointercancel', stopDragging);

function updateReorderButtons() {
  const items = [...sortableList.querySelectorAll('.settings-toggle-item')];
  items.forEach((item, idx) => {
    const up = item.querySelector('.btn-reorder[data-dir="up"]');
    const down = item.querySelector('.btn-reorder[data-dir="down"]');
    if (up) up.disabled = idx === 0;
    if (down) down.disabled = idx === items.length - 1;
  });
}

sortableList.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-reorder');
  if (!btn) return;
  const item = btn.closest('.settings-toggle-item');
  if (!item) return;
  const dir = btn.dataset.dir;
  if (dir === 'up' && item.previousElementSibling) {
    sortableList.insertBefore(item, item.previousElementSibling);
  } else if (dir === 'down' && item.nextElementSibling) {
    sortableList.insertBefore(item.nextElementSibling, item);
  } else {
    return;
  }
  synchronizePageLayout();
  btn.focus();
  const label = item.querySelector('.settings-toggle-label')?.textContent || 'Section';
  announceA11y(`Moved ${label} ${dir}.`);
});

function synchronizePageLayout() {
  const currentOrder = [...sortableList.querySelectorAll('.settings-toggle-item')].map(item => item.dataset.target);
  currentOrder.forEach(id => {
    const targetSection = document.getElementById(id);
    if (targetSection) mainLayoutWrapper.appendChild(targetSection);
  });
  updateReorderButtons();
  lsSet(STORE.layout, JSON.stringify(currentOrder));
}

// ================================================================
// VISIBILITY SWITCHES (localStorage — persists)
// ================================================================
const toggles = document.querySelectorAll('.settings-toggle-item input[type="checkbox"]');
const navTabsContainer = document.getElementById('navTabs');
const drawerNavContainer = document.getElementById('drawerNav');

function applyVisibilityState(targetId, isVisible) {
  const targetElement = document.getElementById(targetId);
  if (!targetElement) return;

  if (isVisible) {
    targetElement.classList.remove('section-hidden');
  } else {
    targetElement.classList.add('section-hidden');
  }

  const desktopTab = navTabsContainer.querySelector(`[data-nav="${targetId}"]`);
  const mobileTab = drawerNavContainer.querySelector(`[data-nav="${targetId}"]`);

  if (desktopTab) desktopTab.classList.toggle('nav-hidden', !isVisible);
  if (mobileTab) mobileTab.classList.toggle('nav-hidden', !isVisible);
}

const DEFAULT_SECTION_ORDER = ['hero', 'goals', 'diet', 'workout', 'hydration', 'science'];

function applyLayoutSequenceFromStorage() {
  let cachedSequence = null;
  try {
    const raw = lsGet(STORE.layout, STORE.layoutLegacy);
    cachedSequence = raw ? JSON.parse(raw) : null;
  } catch {
    cachedSequence = null;
  }
  const baseOrder = Array.isArray(cachedSequence)
    ? [...new Set([...cachedSequence.filter(id => DEFAULT_SECTION_ORDER.includes(id)), ...DEFAULT_SECTION_ORDER])]
    : DEFAULT_SECTION_ORDER;

  baseOrder.forEach(id => {
    const section = document.getElementById(id);
    if (section) mainLayoutWrapper.appendChild(section);

    const configItem = sortableList.querySelector(`[data-target="${id}"]`);
    if (configItem) sortableList.appendChild(configItem);
  });
  updateReorderButtons();
}

function applyVisibilityFromStorage() {
  toggles.forEach(box => {
    const target = box.dataset.toggleTarget;
    const cachedState = lsGet(STORE.hide(target), STORE.hideLegacy(target));
    const isVisible = cachedState !== 'true';
    box.checked = isVisible;
    applyVisibilityState(target, isVisible);
  });
}

toggles.forEach(box => {
  box.addEventListener('change', (e) => {
    const target = box.dataset.toggleTarget;
    const isVisible = e.target.checked;
    applyVisibilityState(target, isVisible);
    lsSet(STORE.hide(target), String(!isVisible));
  });
});

applyVisibilityFromStorage();
applyLayoutSequenceFromStorage();

// ================================================================
// ACTIVE SECTION NAVIGATION HIGHLIGHT
// ================================================================
const sections = ['goals', 'diet', 'workout', 'hydration', 'science'].map(id => document.getElementById(id));
const desktopLinks = document.querySelectorAll('.tabs a');
const mobileLinks = document.querySelectorAll('.drawer-nav a');

const io = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting && !entry.target.classList.contains('section-hidden')) {
      const activeId = '#' + entry.target.id;
      desktopLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === activeId));
      mobileLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === activeId));
    }
  });
}, { rootMargin: '-30% 0px -60% 0px' });
sections.forEach(s => s && io.observe(s));

// ================================================================
// MOBILE DRAWER MECHANISMS
// ================================================================
const navToggle = document.getElementById('navToggle');
const drawer = document.getElementById('drawer');
const drawerOverlay = document.getElementById('drawerOverlay');
const drawerLinksList = document.querySelectorAll('.drawer-nav a');

function openDrawer() {
  drawer.classList.add('active');
  drawer.setAttribute('aria-hidden', 'false');
  drawer.inert = false;
  drawerOverlay.classList.add('active');
  navToggle.classList.add('active');
  navToggle.setAttribute('aria-expanded', 'true');
}

function closeDrawer() {
  drawer.classList.remove('active');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.inert = true;
  drawerOverlay.classList.remove('active');
  navToggle.classList.remove('active');
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle.addEventListener('click', () => {
  if (drawer.classList.contains('active')) { closeDrawer(); } else { openDrawer(); }
});
drawerOverlay.addEventListener('click', closeDrawer);
drawerLinksList.forEach(link => link.addEventListener('click', closeDrawer));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawer.classList.contains('active')) {
    closeDrawer();
    navToggle.focus();
  }
});

// ================================================================
// SCROLL REVEAL ANIMATIONS
// ================================================================
const revealEls = document.querySelectorAll('.reveal');
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  revealEls.forEach(el => el.classList.add('in'));
} else {
  const rIo = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rIo.unobserve(e.target); } });
  }, { threshold: 0.05 });
  revealEls.forEach(el => rIo.observe(el));
}

// ================================================================
// NUTRITION PLAN SWITCHER (Plan C 1450 Fast / Plan A Chrono / Plan B AM Cook)
// ================================================================
const planToggle = document.getElementById('planToggle');
const dietToggle = document.getElementById('dietToggle');
const planBDayToggle = document.getElementById('planBDayToggle');
const planCDayToggle = document.getElementById('planCDayToggle');
const planAGroup = document.getElementById('planAGroup');
const planBGroup = document.getElementById('planBGroup');
const planCGroup = document.getElementById('planCGroup');

function setNutritionPlan(plan) {
  const valid = ['a', 'b', 'c'].includes(plan) ? plan : 'c';
  const isA = valid === 'a';
  const isB = valid === 'b';
  const isC = valid === 'c';
  lsSet(STORE.nutritionPlan, valid);

  if (planToggle) {
    planToggle.querySelectorAll('.pt-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.plan === valid);
    });
    planToggle.classList.toggle('plan-b-active', isB);
    planToggle.classList.toggle('plan-c-active', isC);
  }

  if (planAGroup) planAGroup.classList.toggle('active', isA);
  if (planBGroup) planBGroup.classList.toggle('active', isB);
  if (planCGroup) planCGroup.classList.toggle('active', isC);

  if (dietToggle) dietToggle.classList.toggle('hidden-toggle', !isA);
  if (planBDayToggle) planBDayToggle.classList.toggle('hidden-toggle', !isB);
  if (planCDayToggle) planCDayToggle.classList.toggle('hidden-toggle', !isC);

  if (isC) {
    const day = localStorage.getItem(STORE.planCDay) || 'monsat';
    setPlanCDay(day);
  } else if (isB) {
    const day = localStorage.getItem(STORE.planBDay) || 'monfri';
    setPlanBDay(day);
  } else {
    const activeA = dietToggle?.querySelector('.dt-btn.active');
    const day = activeA?.dataset.day || 'weekday';
    document.querySelectorAll('#planAGroup .day-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById('panel-' + day);
    if (panel) panel.classList.add('active');
  }
}

function setPlanCDay(day) {
  const valid = ['monsat', 'sunfast'].includes(day) ? day : 'monsat';
  lsSet(STORE.planCDay, valid);
  if (planCDayToggle) {
    planCDayToggle.querySelectorAll('.pc-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.day === valid);
    });
  }
  document.querySelectorAll('#planCGroup .day-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('panel-c-' + valid);
  if (panel) panel.classList.add('active');
}

function setPlanBDay(day) {
  lsSet(STORE.planBDay, day);
  if (planBDayToggle) {
    planBDayToggle.querySelectorAll('.pb-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.day === day);
    });
    planBDayToggle.classList.toggle('sat-active', day === 'sat');
    planBDayToggle.classList.toggle('sun-active', day === 'sun');
  }
  document.querySelectorAll('#planBGroup .day-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('panel-b-' + day);
  if (panel) panel.classList.add('active');
}

if (planToggle) {
  planToggle.querySelectorAll('.pt-btn').forEach(btn => {
    btn.addEventListener('click', () => setNutritionPlan(btn.dataset.plan));
  });
}

if (planCDayToggle) {
  planCDayToggle.querySelectorAll('.pc-btn').forEach(btn => {
    btn.addEventListener('click', () => setPlanCDay(btn.dataset.day));
  });
}

if (planBDayToggle) {
  planBDayToggle.querySelectorAll('.pb-btn').forEach(btn => {
    btn.addEventListener('click', () => setPlanBDay(btn.dataset.day));
  });
}

document.querySelectorAll('#dietToggle .dt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#dietToggle .dt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('#planAGroup .day-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById('panel-' + btn.dataset.day);
    if (panel) panel.classList.add('active');

    if (btn.dataset.day === 'weekend') {
      dietToggle.classList.add('weekend-active');
    } else {
      dietToggle.classList.remove('weekend-active');
    }
  });
});

setNutritionPlan(localStorage.getItem(STORE.nutritionPlan) || 'c');

// ================================================================
// WORKOUT DAY TABS (Accessible Tablist with Arrow Keyboard Navigation)
// ================================================================
const workoutDayTabs = [...document.querySelectorAll('.day-tab')];
function activateWorkoutDayTab(tab, shouldFocus = false) {
  workoutDayTabs.forEach(t => {
    const selected = t === tab;
    t.classList.toggle('active', selected);
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll('.workout-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById(tab.dataset.target);
  if (panel) panel.classList.add('active');
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (shouldFocus) tab.focus();
}

workoutDayTabs.forEach((tab, idx) => {
  tab.tabIndex = tab.classList.contains('active') ? 0 : -1;
  tab.addEventListener('click', () => activateWorkoutDayTab(tab));
  tab.addEventListener('keydown', (e) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % workoutDayTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + workoutDayTabs.length) % workoutDayTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = workoutDayTabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      activateWorkoutDayTab(workoutDayTabs[nextIdx], true);
    }
  });
});

// ================================================================
// MOBILE INTERACTIVE TABLE EXPANSION
// ================================================================
document.querySelectorAll('.ex-row').forEach(row => {
  row.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if (window.innerWidth <= 760) row.classList.toggle('open');
  });
});

// ================================================================
// METRICS COUNT-UP MODULATOR
// ================================================================
function countUp(el) {
  const target = parseFloat(el.dataset.count);
  const suffixEl = el.querySelector('small');
  const suffix = suffixEl ? suffixEl.outerHTML : '';
  let cur = 0;
  const step = Math.max(target / 30, 1);
  const tick = () => {
    cur += step;
    if (cur >= target) { el.innerHTML = target + suffix; return; }
    el.innerHTML = Math.floor(cur) + suffix;
    requestAnimationFrame(tick);
  };
  tick();
}
const macroObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.querySelectorAll('.num[data-count]').forEach(countUp);
      macroObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.1 });
document.querySelectorAll('.macro-strip').forEach(m => macroObserver.observe(m));

// ================================================================
// FLUID TRACKING SYSTEM (sessionStorage — resets on reload)
// ================================================================
const waterFill = document.getElementById('waterFill');
const waterLoggedVal = document.getElementById('waterLoggedVal');
const waterItems = document.querySelectorAll('.water-slots .ws-item');
const inputWaterCustom = document.getElementById('inputWaterCustom');

let customWater = parseInt(ssGet(STORE.waterCustom, STORE.waterCustomLegacy) || '0', 10);
let checkedSlots = JSON.parse(ssGet(STORE.waterSlots, STORE.waterSlotsLegacy) || '[]');

waterItems.forEach((item, index) => {
  if (checkedSlots.includes(index)) item.classList.add('checked');

  item.addEventListener('click', () => {
    item.classList.toggle('checked');
    const activeChecks = [];
    waterItems.forEach((it, idx) => {
      if (it.classList.contains('checked')) activeChecks.push(idx);
    });
    checkedSlots = activeChecks;
    ssSet(STORE.waterSlots, JSON.stringify(checkedSlots));
    updateWaterUI();
  });
});

function updateWaterUI() {
  let total = customWater;
  waterItems.forEach(item => {
    if (item.classList.contains('checked')) {
      total += parseInt(item.dataset.amount || '0', 10);
    }
  });

  const liters = (total / 1000).toFixed(2) + 'L';
  waterLoggedVal.textContent = liters;

  const goal = window.__waterGoalMl || 4000;
  const pct = Math.min((total / goal) * 100, 100);
  waterFill.style.height = pct + '%';
}

document.getElementById('btnWaterAdd250').addEventListener('click', () => {
  customWater += 250;
  ssSet(STORE.waterCustom, String(customWater));
  updateWaterUI();
});

document.getElementById('btnWaterAdd500').addEventListener('click', () => {
  customWater += 500;
  ssSet(STORE.waterCustom, String(customWater));
  updateWaterUI();
});

document.getElementById('btnWaterCustomLog').addEventListener('click', () => {
  const val = parseInt(inputWaterCustom.value, 10);
  if (val && val > 0 && val <= 3000) {
    customWater += val;
    ssSet(STORE.waterCustom, String(customWater));
    inputWaterCustom.value = '';
    updateWaterUI();
  }
});

document.getElementById('btnWaterReset').addEventListener('click', () => {
  customWater = 0;
  checkedSlots = [];
  ssSet(STORE.waterCustom, '0');
  ssSet(STORE.waterSlots, '[]');
  waterItems.forEach(item => item.classList.remove('checked'));
  updateWaterUI();
});

updateWaterUI();

// ================================================================
// SLEEP ARC DRAW
// ================================================================
const sleepObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      document.getElementById('sleepArc').style.transition = 'stroke-dashoffset 1.2s ease-out';
      document.getElementById('sleepArc').style.strokeDashoffset = '0';
      sleepObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.1 });
sleepObserver.observe(document.querySelector('.sleep-card'));

// Native <details> handles Diagnostics Accordion; preserve clean cleanup if needed.

// ================================================================
// WORKOUT EQUIPMENT FILTER (localStorage — persists)
// ================================================================
const equipButtons = document.querySelectorAll('.btn-filter-equip');
let currentEquipMode = lsGet(STORE.equip, STORE.equipLegacy) || 'all';

function setEquipmentMode(mode) {
  currentEquipMode = mode;
  lsSet(STORE.equip, mode);
  equipButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.equip === mode));

  document.querySelectorAll('.ex-row').forEach(row => {
    const equip = row.dataset.exEquip || row.dataset.exEquipment || '';
    if (mode === 'bw') {
      row.classList.toggle('bodyweight-hidden', equip === 'db' || equip === 'cf');
    } else if (mode === 'cf') {
      row.classList.toggle('bodyweight-hidden', equip !== 'cf' && equip !== '' && equip !== 'bw');
    } else {
      row.classList.remove('bodyweight-hidden');
    }
  });

  document.querySelectorAll('.ex-group[data-equipment]').forEach(group => {
    const eq = group.dataset.equipment;
    if (mode === 'all') {
      group.style.display = '';
    } else if (mode === 'cf') {
      group.style.display = eq === 'cf' ? '' : 'none';
    } else if (mode === 'bw') {
      group.style.display = eq === 'cf' ? 'none' : '';
    } else {
      group.style.display = '';
    }
  });
}

equipButtons.forEach(btn => {
  btn.addEventListener('click', () => setEquipmentMode(btn.dataset.equip));
});
setEquipmentMode(currentEquipMode);

// ================================================================
// WORKOUT INTENSITY SWITCH (localStorage — persists)
// ================================================================
const intensityButtons = document.querySelectorAll('.btn-filter-intensity');
let currentIntensity = lsGet(STORE.intensity, STORE.intensityLegacy) || 'standard';

function setIntensityLevel(level) {
  currentIntensity = level;
  lsSet(STORE.intensity, level);
  intensityButtons.forEach(btn => {
    const isTarget = btn.dataset.intensity === level;
    btn.classList.toggle('active', isTarget);
    if (level === 'burn' && isTarget) {
      btn.classList.add('active-burn');
    } else {
      btn.classList.remove('active-burn');
    }
  });

  const restSpan = document.getElementById('restTimerVal');
  if (level === 'burn') {
    if (restSpan) restSpan.textContent = '30–45 seconds (High Intensity Burn)';
    document.querySelectorAll('.ex-sets').forEach(el => {
      if (!el.dataset.origSets) el.dataset.origSets = el.textContent;
      el.textContent = '4 × 15–20';
    });
  } else {
    if (restSpan) restSpan.textContent = '60–90 seconds';
    document.querySelectorAll('.ex-sets').forEach(el => {
      if (el.dataset.origSets) el.textContent = el.dataset.origSets;
    });
  }
  if (typeof refreshQuickSetButtonLabels === 'function') {
    refreshQuickSetButtonLabels();
  }
}

intensityButtons.forEach(btn => {
  btn.addEventListener('click', () => setIntensityLevel(btn.dataset.intensity));
});
setIntensityLevel(currentIntensity);

// ================================================================
// EXERCISE COMPLETION TRACKING (sessionStorage — persists in session)
// ================================================================
let completedExercises = new Set();

function loadCompletedExercisesSet() {
  try {
    const raw = ssGet(STORE.completed, STORE.completedLegacy);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter(x => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

completedExercises = loadCompletedExercisesSet();

function saveCompletionState() {
  ssSet(STORE.completed, JSON.stringify([...completedExercises]));
}

function syncElementCompletionAttrs(el, isDone) {
  el.classList.toggle('completed', isDone);
  el.querySelectorAll('.ex-complete-btn').forEach(btn => {
    btn.setAttribute('aria-pressed', String(isDone));
  });
}

function markExerciseComplete(exId, forceToggle = false) {
  if (!exId) return;
  if (forceToggle && completedExercises.has(exId)) {
    completedExercises.delete(exId);
    saveCompletionState();
    document.querySelectorAll(`[data-ex-id="${exId}"]`).forEach(el => {
      el.classList.remove('just-completed');
      syncElementCompletionAttrs(el, false);
    });
    updateDayTabCompletion();
    return;
  }
  completedExercises.add(exId);
  saveCompletionState();

  // Find and update all matching rows
  document.querySelectorAll(`[data-ex-id="${exId}"]`).forEach(el => {
    syncElementCompletionAttrs(el, true);
    el.classList.add('just-completed');
    setTimeout(() => el.classList.remove('just-completed'), 600);
  });

  updateDayTabCompletion();
}

function updateDayTabCompletion() {
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const allExercises = panel.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]');
    const totalCount = allExercises.length;
    let completedCount = 0;

    allExercises.forEach(row => {
      const isDone = completedExercises.has(row.dataset.exId);
      if (isDone) completedCount++;
      syncElementCompletionAttrs(row, isDone);
    });

    // Update corresponding day tab
    const tabTarget = panel.id;
    const dayTab = document.querySelector(`.day-tab[data-target="${tabTarget}"]`);
    if (dayTab) {
      // Update or create completion badge
      let badge = dayTab.querySelector('.completion-badge');
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'completion-badge';
        dayTab.appendChild(badge);
      }

      if (completedCount > 0) {
        badge.textContent = `${completedCount}/${totalCount}`;
        badge.style.display = '';
      } else {
        badge.style.display = 'none';
      }

      dayTab.classList.toggle('day-complete', completedCount === totalCount && totalCount > 0);
    }

    if (typeof updateDailyVolumeBar === 'function') {
      updateDailyVolumeBar(panel);
    }
  });
}

function reloadWorkoutCompletionFromStorage() {
  completedExercises = loadCompletedExercisesSet();
  document.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]').forEach(el => {
    el.classList.remove('just-completed');
    syncElementCompletionAttrs(el, completedExercises.has(el.dataset.exId));
  });
  updateDayTabCompletion();
}

// ================================================================
// PER-CALENDAR-DATE SET & REP LOGGING (localStorage — persists)
// + DAILY VOLUME SUMMARY BAR (#d1–#d7)
// ================================================================
const LOG_UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeWorkoutLogsObj(raw) {
  const out = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const dateKey of Object.keys(raw)) {
    if (LOG_UNSAFE_KEYS.has(dateKey) || !isValidISODate(dateKey)) continue;
    const dayObj = raw[dateKey];
    if (!dayObj || typeof dayObj !== 'object' || Array.isArray(dayObj)) continue;
    const cleanDay = Object.create(null);
    let hasAny = false;
    for (const logKey of Object.keys(dayObj)) {
      if (LOG_UNSAFE_KEYS.has(logKey) || typeof logKey !== 'string' || logKey.length === 0 || logKey.length > 120) continue;
      const entry = dayObj[logKey];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry) || !Array.isArray(entry.sets)) continue;
      const cleanSets = entry.sets
        .filter(n => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 500)
        .slice(0, 100);
      if (cleanSets.length > 0) {
        Object.defineProperty(cleanDay, logKey, {
          value: { sets: cleanSets },
          enumerable: true,
          configurable: true,
          writable: true,
        });
        hasAny = true;
      }
    }
    if (hasAny) {
      Object.defineProperty(out, dateKey, {
        value: cleanDay,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  return out;
}

function loadWorkoutLogs() {
  try {
    const raw = localStorage.getItem(STORE.workoutLogs);
    return raw ? sanitizeWorkoutLogsObj(JSON.parse(raw)) : Object.create(null);
  } catch {
    return Object.create(null);
  }
}

let workoutLogs = loadWorkoutLogs();

function saveWorkoutLogs() {
  localStorage.setItem(STORE.workoutLogs, JSON.stringify(workoutLogs));
}

window.__getWorkoutLogs = () => workoutLogs;

function getExerciseLogKey(elem) {
  if (!elem) return '';
  return elem.dataset.logKey || elem.dataset.exId || '';
}

function getExerciseDefaultReps(elem) {
  if (!elem) return 10;
  const explicit = parseInt(elem.dataset.defaultReps || '', 10);
  if (Number.isInteger(explicit) && explicit >= 1 && explicit <= 500) return explicit;

  let text = elem.dataset.exReps || '';
  if (!text) {
    const setsCell = elem.querySelector('.ex-sets');
    text = setsCell ? (setsCell.textContent || setsCell.dataset.origSets || '') : '';
  }
  if (!text) {
    const wuRange = elem.querySelector('.wu-r');
    text = wuRange ? wuRange.textContent : '';
  }
  if (text.includes('×')) {
    text = text.split('×')[1] || text;
  }
  const match = text.match(/\d+/);
  const parsed = match ? parseInt(match[0], 10) : 10;
  if (!Number.isFinite(parsed) || parsed < 1) return 10;
  return Math.min(500, parsed);
}

function sumReps(sets) {
  return sets.reduce((acc, n) => acc + (Number.isFinite(n) ? n : 0), 0);
}

function formatSetRepCount(setCount, repCount) {
  return `${setCount} ${setCount === 1 ? 'set' : 'sets'} · ${repCount} ${repCount === 1 ? 'rep' : 'reps'}`;
}

function formatSetsSummary(sets) {
  return formatSetRepCount(sets.length, sumReps(sets));
}

function getSetsForDateAndKey(dateISO, logKey) {
  if (!dateISO || !logKey) return [];
  const day = workoutLogs[dateISO];
  const entry = day && Object.hasOwn(day, logKey) ? day[logKey] : null;
  return entry && Array.isArray(entry.sets) ? [...entry.sets] : [];
}

function getPreviousSessionForKey(logKey, activeDateISO) {
  if (!logKey || !activeDateISO) return null;
  const priorDates = Object.keys(workoutLogs)
    .filter(d => isValidISODate(d) && d < activeDateISO)
    .sort((a, b) => b.localeCompare(a));

  for (const d of priorDates) {
    const sets = getSetsForDateAndKey(d, logKey);
    if (sets.length > 0) {
      return { date: d, sets, totalReps: sumReps(sets) };
    }
  }
  return null;
}

function syncCompletionFromLogs() {
  let changed = false;
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const dateISO = getPanelDateISO(panel);
    panel.querySelectorAll('.wu-item[data-ex-id], .ex-row[data-ex-id]').forEach(el => {
      const logKey = getExerciseLogKey(el);
      const sets = getSetsForDateAndKey(dateISO, logKey);
      if (sets.length > 0 && !completedExercises.has(el.dataset.exId)) {
        completedExercises.add(el.dataset.exId);
        changed = true;
      }
    });
  });
  if (changed) saveCompletionState();
}

function setSetsForDateAndKey(dateISO, logKey, setsArray, exId = null) {
  if (!dateISO || !logKey || LOG_UNSAFE_KEYS.has(dateISO) || LOG_UNSAFE_KEYS.has(logKey)) return;
  const cleanSets = (Array.isArray(setsArray) ? setsArray : [])
    .map(n => Math.round(Number(n)))
    .filter(n => Number.isInteger(n) && n >= 0 && n <= 500)
    .slice(0, 100);

  if (cleanSets.length > 0) {
    if (!workoutLogs[dateISO] || typeof workoutLogs[dateISO] !== 'object') {
      Object.defineProperty(workoutLogs, dateISO, {
        value: Object.create(null),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    Object.defineProperty(workoutLogs[dateISO], logKey, {
      value: { sets: cleanSets },
      enumerable: true,
      configurable: true,
      writable: true,
    });
    if (exId) {
      completedExercises.add(exId);
      saveCompletionState();
    }
  } else {
    if (workoutLogs[dateISO] && Object.hasOwn(workoutLogs[dateISO], logKey)) {
      delete workoutLogs[dateISO][logKey];
      if (Object.keys(workoutLogs[dateISO]).length === 0) {
        delete workoutLogs[dateISO];
      }
    }
    if (exId) {
      completedExercises.delete(exId);
      saveCompletionState();
    }
  }

  saveWorkoutLogs();
  refreshWorkoutLogsUI();
  if (typeof window.__refreshGoalTracker === 'function') {
    window.__refreshGoalTracker();
  }
}

function updateDailyVolumeBar(panel) {
  if (!panel) return;
  const bar = panel.querySelector('.daily-volume-bar');
  if (!bar) return;

  const dateISO = getPanelDateISO(panel);
  const allExercises = panel.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]');
  const totalCount = allExercises.length;
  let doneCount = 0;
  let totalSets = 0;
  let totalReps = 0;
  const seenKeys = new Set();

  allExercises.forEach(el => {
    const exId = el.dataset.exId;
    const logKey = getExerciseLogKey(el);
    const sets = getSetsForDateAndKey(dateISO, logKey);
    if (completedExercises.has(exId)) {
      doneCount++;
    }
    if (logKey && !seenKeys.has(logKey)) {
      seenKeys.add(logKey);
      totalSets += sets.length;
      totalReps += sumReps(sets);
    }
  });

  const pullReps = sumReps(getSetsForDateAndKey(dateISO, 'foundation_pullups'));
  const pushReps = sumReps(getSetsForDateAndKey(dateISO, 'foundation_pushups'));
  const squatReps = sumReps(getSetsForDateAndKey(dateISO, 'foundation_squats'));

  const dateEl = bar.querySelector('.dvb-date');
  const exEl = bar.querySelector('.dvb-exercises');
  const volEl = bar.querySelector('.dvb-volume');
  const circEl = bar.querySelector('.dvb-circuit');

  if (dateEl) dateEl.textContent = dateISO;
  if (exEl) exEl.textContent = `${doneCount} / ${totalCount}`;
  if (volEl) volEl.textContent = formatSetRepCount(totalSets, totalReps);
  if (circEl) circEl.textContent = `Pull-ups: ${pullReps} · Push-ups: ${pushReps} · Squats: ${squatReps}`;
}

function mountWorkoutLogControls() {
  document.querySelectorAll('.workout-panel').forEach(panel => {
    if (!panel.querySelector('.daily-volume-bar')) {
      const bar = document.createElement('div');
      bar.className = 'daily-volume-bar';
      bar.dataset.dayPanel = panel.id;
      bar.setAttribute('aria-label', 'Daily workout volume summary');
      bar.innerHTML = `
        <div class="dvb-cell">
          <span class="dvb-label">Active Date</span>
          <strong class="dvb-val dvb-date">----</strong>
        </div>
        <div class="dvb-cell">
          <span class="dvb-label">Exercises Logged</span>
          <strong class="dvb-val dvb-exercises">0 / 0</strong>
        </div>
        <div class="dvb-cell">
          <span class="dvb-label">Total Volume</span>
          <strong class="dvb-val dvb-volume">0 sets · 0 reps</strong>
        </div>
        <div class="dvb-cell dvb-circuit-cell">
          <span class="dvb-label">Everyday Circuit</span>
          <strong class="dvb-val dvb-circuit">Pull-ups: 0 · Push-ups: 0 · Squats: 0</strong>
        </div>
      `;
      const tagRow = panel.querySelector('.wtag-row');
      if (tagRow) {
        tagRow.insertAdjacentElement('afterend', bar);
      } else {
        panel.prepend(bar);
      }
    }

    panel.querySelectorAll('.wu-item[data-ex-id], .ex-row[data-ex-id]').forEach(el => {
      if (el.querySelector('.ex-log-controls')) return;
      const exTitle = el.dataset.exName || el.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
      const defaultReps = getExerciseDefaultReps(el);

      const controls = document.createElement('div');
      controls.className = 'ex-log-controls';

      const badge = document.createElement('span');
      badge.className = 'ex-log-badge';
      badge.textContent = '0 sets · 0 reps';

      const quickBtn = document.createElement('button');
      quickBtn.type = 'button';
      quickBtn.className = 'btn-ex-quick-set';
      quickBtn.textContent = '+1 Set';
      quickBtn.title = `Add 1 set (${defaultReps} reps)`;
      quickBtn.setAttribute('aria-label', `Add 1 set of ${defaultReps} reps for ${exTitle}`);

      const logBtn = document.createElement('button');
      logBtn.type = 'button';
      logBtn.className = 'btn-ex-log-reps';
      logBtn.textContent = 'Log Reps';
      logBtn.setAttribute('aria-label', `Log sets and reps for ${exTitle}`);

      controls.append(badge, quickBtn, logBtn);

      if (el.classList.contains('wu-item')) {
        el.appendChild(controls);
      } else if (el.tagName === 'TR') {
        const instrCell = el.querySelector('td.ex-instr');
        if (instrCell) instrCell.appendChild(controls);
      } else {
        const infoBox = el.querySelector('.ex-info');
        if (infoBox) infoBox.appendChild(controls);
        else el.appendChild(controls);
      }
    });
  });
}

function refreshQuickSetButtonLabels() {
  document.querySelectorAll('.workout-panel .wu-item[data-ex-id], .workout-panel .ex-row[data-ex-id]').forEach(el => {
    const quickBtn = el.querySelector('.btn-ex-quick-set');
    if (!quickBtn) return;
    const exTitle = el.dataset.exName || el.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
    const defaultReps = getExerciseDefaultReps(el);
    quickBtn.title = `Add 1 set (${defaultReps} reps)`;
    quickBtn.setAttribute('aria-label', `Add 1 set of ${defaultReps} reps for ${exTitle}`);
  });
}

function refreshWorkoutLogsUI() {
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const dateISO = getPanelDateISO(panel);
    panel.querySelectorAll('.wu-item[data-ex-id], .ex-row[data-ex-id]').forEach(el => {
      const logKey = getExerciseLogKey(el);
      const sets = getSetsForDateAndKey(dateISO, logKey);
      const badge = el.querySelector('.ex-log-badge');
      if (badge) {
        badge.textContent = formatSetsSummary(sets);
        badge.classList.toggle('has-logs', sets.length > 0);
      }
      el.classList.toggle('has-logged-sets', sets.length > 0);
    });
  });
  updateDayTabCompletion();
}

function appendQuickSet(elem) {
  if (!elem) return;
  const panel = elem.closest('.workout-panel');
  const dateISO = getPanelDateISO(panel);
  const logKey = getExerciseLogKey(elem);
  const exId = elem.dataset.exId;
  const defaultReps = getExerciseDefaultReps(elem);
  const current = getSetsForDateAndKey(dateISO, logKey);
  current.push(defaultReps);
  setSetsForDateAndKey(dateISO, logKey, current, exId);
  const title = elem.dataset.exName || elem.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
  announceA11y(`Added set of ${defaultReps} reps to ${title} (${formatSetsSummary(current)}).`);
}

function reloadWorkoutLogsFromStorage() {
  workoutLogs = loadWorkoutLogs();
  syncCompletionFromLogs();
  refreshWorkoutLogsUI();
}

window.__reloadWorkoutLogsFromStorage = reloadWorkoutLogsFromStorage;

mountWorkoutLogControls();
syncCompletionFromLogs();
reloadWorkoutCompletionFromStorage();
refreshWorkoutLogsUI();

// ================================================================
// EXERCISE DEMONSTRATION POP-UP MODAL
// ================================================================
const exerciseModal = document.getElementById('exerciseModal');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const modalExTitle = document.getElementById('modalExTitle');
const modalMusclesList = document.getElementById('modalMusclesList');
const modalFormCues = document.getElementById('modalFormCues');
const modalMistakes = document.getElementById('modalMistakes');
const modalEquipTag = document.getElementById('modalEquipTag');
const modalSvgBox = document.getElementById('modalSvgBox');
const btnMarkComplete = document.getElementById('btnMarkComplete');

// Extended modal elements
const modalPosture = document.getElementById('modalPosture');
const modalBreathing = document.getElementById('modalBreathing');
const modalTempo = document.getElementById('modalTempo');
const modalProgression = document.getElementById('modalProgression');
const modal5kBenefit = document.getElementById('modal5kBenefit');
const modalAbsBenefit = document.getElementById('modalAbsBenefit');
const modalFormGuide = document.getElementById('modalFormGuide');
const btnModalYoutube = document.getElementById('btnModalYoutube');
const btnModalPinterest = document.getElementById('btnModalPinterest');

const modalRepLogger = document.getElementById('modalRepLogger');
const modalLogDate = document.getElementById('modalLogDate');
const modalLogSummary = document.getElementById('modalLogSummary');
const modalPrevSessionText = document.getElementById('modalPrevSessionText');
const btnModalRepeatLast = document.getElementById('btnModalRepeatLast');
const modalSetList = document.getElementById('modalSetList');
const btnModalAddSet = document.getElementById('btnModalAddSet');
const btnModalClearLog = document.getElementById('btnModalClearLog');

let currentModalExId = null;
let currentModalExElem = null;
let currentModalLogKey = '';
let currentModalDateISO = '';
let currentModalDefaultReps = 10;
let currentModalPrevSession = null;

function syncModalMarkCompleteButton() {
  if (!btnMarkComplete) return;
  if (currentModalExId && completedExercises.has(currentModalExId)) {
    btnMarkComplete.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Completed ✓`;
    btnMarkComplete.className = 'btn-modal-action completed-state';
  } else {
    btnMarkComplete.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Mark Set Complete`;
    btnMarkComplete.className = 'btn-modal-action';
    btnMarkComplete.style.background = '';
    btnMarkComplete.style.color = '';
  }
}

function renderModalRepLogger(focusLastInput = false) {
  if (!modalRepLogger || !modalSetList) return;
  const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
  currentModalPrevSession = getPreviousSessionForKey(currentModalLogKey, currentModalDateISO);

  if (modalLogDate) modalLogDate.textContent = currentModalDateISO;
  if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary(sets);

  if (modalPrevSessionText && btnModalRepeatLast) {
    if (currentModalPrevSession) {
      modalPrevSessionText.textContent = `Last: ${formatSetsSummary(currentModalPrevSession.sets)} on ${currentModalPrevSession.date}`;
      btnModalRepeatLast.hidden = false;
    } else {
      modalPrevSessionText.textContent = 'No previous session logged';
      btnModalRepeatLast.hidden = true;
    }
  }

  if (btnModalClearLog) {
    btnModalClearLog.disabled = sets.length === 0;
  }

  modalSetList.textContent = '';
  if (sets.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'mrl-empty';
    empty.textContent = 'No sets logged for this date yet. Tap + Add Set to begin.';
    modalSetList.appendChild(empty);
  } else {
    sets.forEach((reps, idx) => {
      const row = document.createElement('div');
      row.className = 'mrl-set-row';

      const label = document.createElement('label');
      label.className = 'mrl-set-label';
      label.htmlFor = `mrlSetInput-${idx}`;
      label.textContent = `Set ${idx + 1}`;

      const input = document.createElement('input');
      input.type = 'number';
      input.id = `mrlSetInput-${idx}`;
      input.className = 'mrl-set-input';
      input.min = '0';
      input.max = '500';
      input.step = '1';
      input.inputMode = 'numeric';
      input.value = String(reps);
      input.dataset.setIdx = String(idx);

      const unit = document.createElement('span');
      unit.className = 'mrl-set-unit';
      unit.textContent = 'reps';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-mrl-del';
      delBtn.dataset.delIdx = String(idx);
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Delete Set ${idx + 1}`);

      row.append(label, input, unit, delBtn);
      modalSetList.appendChild(row);
    });

    if (focusLastInput) {
      const lastInput = modalSetList.querySelector(`#mrlSetInput-${sets.length - 1}`);
      if (lastInput) lastInput.focus();
    }
  }

  syncModalMarkCompleteButton();
}

function openExerciseModal(elem, options = {}) {
  const exId = elem.dataset.exId || null;
  const exName = elem.dataset.exName || elem.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise Demo';
  const eqMode = elem.dataset.exEquip || elem.dataset.exEquipment || 'bw';
  const equip = eqMode === 'db'
    ? 'Dumbbell & Bodyweight Resistance'
    : (eqMode === 'cf' ? 'CrossFit Conditioning & Strength' : 'Calisthenics Bodyweight Motion');
  const muscles = (elem.dataset.exMuscles || 'Core, Stabilizers').split(',');
  const cues = elem.dataset.exCues || elem.dataset.exCueExecution || 'Maintain rigid core alignment. Focus on smooth 2-second eccentric phase.';
  const mistakes = elem.dataset.exMistakes || 'Avoid using body swing momentum or hyperextending lower back.';
  const runBenefit = elem.dataset.ex5k || 'Improves core stamina and pelvic alignment for 5K running.';
  const absBenefit = elem.dataset.exAbs || 'Engages transverse abdominis for a sculpted waistline.';
  const posture = elem.dataset.exPosture || elem.dataset.exCuePosture || 'Maintain neutral spine with shoulder blades retracted. Feet shoulder-width apart, weight distributed through mid-foot.';
  const breathing = elem.dataset.exBreathing || elem.dataset.exCueBreathing || 'Exhale during concentric (lifting) phase. Inhale during eccentric (lowering) phase with 2-second controlled descent.';
  const tempo = elem.dataset.exTempo || '2-1-2-0';
  const progression = elem.dataset.exProgression || 'When all prescribed sets and reps can be completed with perfect form, increase load by 1–2 kg or add 2–3 reps per set.';
  const intervals = elem.dataset.exIntervals || (elem.dataset.exSets ? `${elem.dataset.exSets}${elem.dataset.exReps ? ' · ' + elem.dataset.exReps : ''}${elem.dataset.exRest ? ' · Rest: ' + elem.dataset.exRest : ''}` : '');
  const ytUrl = elem.dataset.exYoutube || YT_DEFAULT;
  const pinUrl = elem.dataset.exPinterest || PIN_DEFAULT;

  currentModalExId = exId;
  currentModalExElem = elem;
  currentModalLogKey = getExerciseLogKey(elem);
  currentModalDateISO = getPanelDateISO(elem.closest('.workout-panel'));
  currentModalDefaultReps = getExerciseDefaultReps(elem);

  modalExTitle.textContent = exName;
  modalEquipTag.textContent = equip;
  modalFormCues.textContent = cues;
  modalMistakes.textContent = mistakes;

  modalMusclesList.innerHTML = muscles.map((m, idx) => `
    <span class="muscle-tag ${idx === 0 ? 'primary' : ''}">${m.trim()}</span>
  `).join('');

  if (modalPosture) modalPosture.textContent = posture;
  if (modalBreathing) modalBreathing.textContent = breathing;
  if (modalProgression) modalProgression.textContent = progression;

  if (modalFormGuide) {
    const guideParts = [
      `<strong>Posture setup:</strong> ${posture}`,
      intervals ? `<strong>Intervals:</strong> ${intervals}` : `<strong>Tempo:</strong> ${tempo} (ecc–pause–con–hold)`,
      `<strong>Breathing:</strong> ${breathing}`,
      `<strong>Watch for:</strong> ${mistakes}`
    ];
    modalFormGuide.innerHTML = guideParts.map(p => `<p>${p}</p>`).join('');
  }

  if (btnModalYoutube) btnModalYoutube.href = ytUrl;
  if (btnModalPinterest) btnModalPinterest.href = pinUrl;

  if (modalTempo) {
    const parts = tempo.split('-');
    const labels = ['Eccentric', 'Pause', 'Concentric', 'Hold'];
    modalTempo.innerHTML = '<div class="tempo-display">' +
      parts.map((val, i) => `
        <div class="tempo-phase">
          <span class="tempo-val">${val}</span>
          <span class="tempo-label">${labels[i] || ''}</span>
        </div>
        ${i < parts.length - 1 ? '<span class="tempo-sep">·</span>' : ''}
      `).join('') +
    '</div>';
  }

  if (modal5kBenefit) modal5kBenefit.textContent = runBenefit;
  if (modalAbsBenefit) modalAbsBenefit.textContent = absBenefit;

  if (elem.dataset.exEquip === 'db') {
    modalSvgBox.innerHTML = `
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--lime)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
        <path d="M2 8h16v8H2z"></path>
        <line x1="6" y1="1" x2="6" y2="4"></line>
        <line x1="10" y1="1" x2="10" y2="4"></line>
        <line x1="14" y1="1" x2="14" y2="4"></line>
      </svg>
    `;
  } else {
    modalSvgBox.innerHTML = `
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--lime)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="5" r="3"></circle>
        <path d="M6 22l4-8 2 3 4-7"></path>
        <path d="M17 14l-5 4-4-3-3 5"></path>
      </svg>
    `;
  }

  renderModalRepLogger(false);

  if (typeof exerciseModal.showModal === 'function') {
    exerciseModal.showModal();
  } else {
    exerciseModal.setAttribute('open', '');
  }

  if (options.focusLogger && modalRepLogger) {
    modalRepLogger.scrollIntoView({ block: 'nearest' });
    const firstInput = modalSetList?.querySelector('.mrl-set-input');
    if (firstInput) firstInput.focus();
    else btnModalAddSet?.focus();
  }
}

function closeExerciseModal() {
  if (typeof exerciseModal.close === 'function') {
    exerciseModal.close();
  } else {
    exerciseModal.removeAttribute('open');
  }
}

if (exerciseModal) {
  exerciseModal.addEventListener('close', () => {
    if (!modalSetList || !currentModalLogKey || !currentModalDateISO) return;
    const inputs = [...modalSetList.querySelectorAll('.mrl-set-input')];
    if (inputs.length === 0) return;
    const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
    let dirty = false;
    inputs.forEach((inp) => {
      const idx = parseInt(inp.dataset.setIdx || '-1', 10);
      if (idx < 0 || idx >= sets.length) return;
      const parsed = parseInt(inp.value, 10);
      const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(500, parsed));
      if (sets[idx] !== clamped) {
        sets[idx] = clamped;
        dirty = true;
      }
    });
    if (dirty) {
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, sets, currentModalExId);
    }
  });
}

if (modalSetList) {
  modalSetList.addEventListener('input', (e) => {
    const inp = e.target.closest('.mrl-set-input');
    if (!inp || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(inp.dataset.setIdx || '-1', 10);
    if (idx < 0) return;
    const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
    if (idx >= sets.length) return;
    if (inp.value === '') return;
    const parsed = parseInt(inp.value, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(500, parsed));
    sets[idx] = clamped;
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, sets, currentModalExId);
    if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary(sets);
    syncModalMarkCompleteButton();
  });

  modalSetList.addEventListener('change', (e) => {
    const inp = e.target.closest('.mrl-set-input');
    if (!inp || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(inp.dataset.setIdx || '-1', 10);
    if (idx < 0) return;
    const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
    if (idx >= sets.length) return;
    const parsed = parseInt(inp.value, 10);
    const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(500, parsed));
    inp.value = String(clamped);
    sets[idx] = clamped;
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, sets, currentModalExId);
    if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary(sets);
    syncModalMarkCompleteButton();
  });

  modalSetList.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.btn-mrl-del');
    if (!delBtn || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(delBtn.dataset.delIdx || '-1', 10);
    const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
    if (idx < 0 || idx >= sets.length) return;
    sets.splice(idx, 1);
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, sets, currentModalExId);
    renderModalRepLogger(false);
    announceA11y(`Removed set ${idx + 1}. ${formatSetsSummary(sets)}.`);
  });
}

if (btnModalAddSet) {
  btnModalAddSet.addEventListener('click', () => {
    if (!currentModalLogKey || !currentModalDateISO) return;
    const sets = getSetsForDateAndKey(currentModalDateISO, currentModalLogKey);
    sets.push(currentModalDefaultReps);
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, sets, currentModalExId);
    renderModalRepLogger(true);
    announceA11y(`Added set ${sets.length} with ${currentModalDefaultReps} reps.`);
  });
}

if (btnModalRepeatLast) {
  btnModalRepeatLast.addEventListener('click', () => {
    if (!currentModalPrevSession || !currentModalLogKey || !currentModalDateISO) return;
    const copied = [...currentModalPrevSession.sets];
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, copied, currentModalExId);
    renderModalRepLogger(false);
    announceA11y(`Repeated last session (${formatSetsSummary(copied)} from ${currentModalPrevSession.date}).`);
  });
}

if (btnModalClearLog) {
  btnModalClearLog.addEventListener('click', () => {
    if (!currentModalLogKey || !currentModalDateISO) return;
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, [], currentModalExId);
    renderModalRepLogger(false);
    announceA11y('Cleared exercise log for this date.');
  });
}

// Attach Event Listeners to Exercise Rows & Buttons
document.addEventListener('click', (e) => {
  const quickSetBtn = e.target.closest('.btn-ex-quick-set');
  const logRepsBtn = e.target.closest('.btn-ex-log-reps');
  const demoBtn = e.target.closest('.btn-ex-demo');
  const completeBtn = e.target.closest('.ex-complete-btn');
  const exRow = e.target.closest('.ex-row');
  const wuItem = e.target.closest('.wu-item');

  if (quickSetBtn) {
    e.stopPropagation();
    const row = quickSetBtn.closest('.ex-row[data-ex-id], .wu-item[data-ex-id]');
    if (row) appendQuickSet(row);
  } else if (logRepsBtn) {
    e.stopPropagation();
    const row = logRepsBtn.closest('.ex-row[data-ex-id], .wu-item[data-ex-id]');
    if (row) openExerciseModal(row, { focusLogger: true });
  } else if (completeBtn) {
    e.stopPropagation();
    const row = completeBtn.closest('.ex-row[data-ex-id], .wu-item[data-ex-id]');
    if (row) {
      markExerciseComplete(row.dataset.exId, true);
      const title = row.dataset.exName || row.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
      const isDone = completedExercises.has(row.dataset.exId);
      announceA11y(`${title} marked ${isDone ? 'complete' : 'incomplete'}.`);
    }
  } else if (demoBtn) {
    e.stopPropagation();
    const parentTarget = demoBtn.closest('.ex-row, .wu-item');
    if (parentTarget) openExerciseModal(parentTarget);
  } else if (exRow) {
    openExerciseModal(exRow);
  } else if (wuItem && !e.target.closest('.wu-d')) {
    openExerciseModal(wuItem);
  }
});

modalCloseBtn.addEventListener('click', closeExerciseModal);

bindDialogLightDismiss(exerciseModal, closeExerciseModal);

// Mark Set Complete Handler
btnMarkComplete.addEventListener('click', () => {
  if (currentModalExId && completedExercises.has(currentModalExId)) return;
  
  if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
  
  if (currentModalExId) {
    markExerciseComplete(currentModalExId);
  }
  
  btnMarkComplete.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Completed ✓`;
  btnMarkComplete.className = 'btn-modal-action completed-state';
  
  setTimeout(closeExerciseModal, 700);
});

// ================================================================
// CUSTOM USER PROTOCOL METRICS (localStorage — persists)
// ================================================================
const cfgTargetWeight = document.getElementById('cfgTargetWeight');
const cfgTargetKcal = document.getElementById('cfgTargetKcal');
const cfgTargetProtein = document.getElementById('cfgTargetProtein');
const cfgTargetWater = document.getElementById('cfgTargetWater');

function loadUserTargets() {
  let savedTargets = {};
  try {
    const raw = lsGet(STORE.targets, STORE.targetsLegacy);
    savedTargets = raw ? (JSON.parse(raw) || {}) : {};
  } catch {
    savedTargets = {};
  }
  const profile = loadProfile();
  const defaultWeight = (profile && !profile.skipped && profile.targetWeightKg)
    ? String(profile.targetWeightKg)
    : '58-60';

  if (cfgTargetWeight) cfgTargetWeight.value = savedTargets.weight || defaultWeight;
  if (cfgTargetKcal) cfgTargetKcal.value = savedTargets.kcal || '1450';
  if (cfgTargetProtein) cfgTargetProtein.value = savedTargets.protein || '93';
  if (cfgTargetWater) cfgTargetWater.value = savedTargets.water || '3.5';

  applyUserTargetsToUI({
    weight: savedTargets.weight || defaultWeight,
    kcal: savedTargets.kcal || '',
    protein: savedTargets.protein || '',
    water: savedTargets.water || '',
  });
}

function saveUserTargets() {
  const targets = {
    weight: cfgTargetWeight ? cfgTargetWeight.value : '58-60',
    kcal: cfgTargetKcal ? cfgTargetKcal.value : '1450',
    protein: cfgTargetProtein ? cfgTargetProtein.value : '93',
    water: cfgTargetWater ? cfgTargetWater.value : '3.5'
  };
  lsSet(STORE.targets, JSON.stringify(targets));
  applyUserTargetsToUI(targets);
}

function applyUserTargetsToUI(t) {
  const weightStat = document.querySelector('.hero-stats .stat:nth-child(4) b');
  if (weightStat) {
    weightStat.textContent = t.weight
      ? String(t.weight).replace(/\s*kg$/i, '')
      : '58-60';
  }

  ['#panel-c-monsat', '#panel-weekday', '#panel-b-monfri'].forEach(sel => {
    const kcalEl = document.querySelector(`${sel} .macro-cell:nth-child(1) .num`);
    if (kcalEl) {
      if (!kcalEl.dataset.defaultCount) kcalEl.dataset.defaultCount = kcalEl.dataset.count || '1450';
      const val = t.kcal ? String(t.kcal) : kcalEl.dataset.defaultCount;
      kcalEl.dataset.count = val;
      const small = kcalEl.querySelector('small') || (() => {
        const s = document.createElement('small');
        s.textContent = 'kcal';
        return s;
      })();
      kcalEl.replaceChildren(document.createTextNode(val), small);
    }

    const proteinEl = document.querySelector(`${sel} .macro-cell:nth-child(2) .num`);
    if (proteinEl) {
      if (!proteinEl.dataset.defaultCount) proteinEl.dataset.defaultCount = proteinEl.dataset.count || '93';
      const val = t.protein ? String(t.protein) : proteinEl.dataset.defaultCount;
      proteinEl.dataset.count = val;
      const small = proteinEl.querySelector('small') || (() => {
        const s = document.createElement('small');
        s.textContent = 'g';
        return s;
      })();
      proteinEl.replaceChildren(document.createTextNode(val), small);
    }
  });

  if (t.water) {
    const liters = parseFloat(t.water);
    if (!isNaN(liters) && liters > 0) {
      window.__waterGoalMl = liters * 1000;
      updateWaterUI();
    }
  } else {
    window.__waterGoalMl = 4000;
    updateWaterUI();
  }
  if (typeof window.__refreshGoalTracker === 'function') {
    window.__refreshGoalTracker();
  }
}

[cfgTargetWeight, cfgTargetKcal, cfgTargetProtein, cfgTargetWater].forEach(inp => {
  if (inp) inp.addEventListener('change', saveUserTargets);
});
loadUserTargets();

// ================================================================
// BUILT-IN 2–3 WEEK WEIGH-IN DECISION RULES (Offline / Static)
// Network LLM adaptation calls disabled for zero-error static hosting.
// ================================================================
function requestAdaptation() {
  // Intentionally a no-op: relies on built-in 2-3 week weigh-in decision rules.
}

// ================================================================
// SETTINGS DATA BACKUP & SYNC (Export / Import JSON)
// ================================================================
(function initDataBackupSync() {
  const btnExport = document.getElementById('btnExportJson');
  const btnImport = document.getElementById('btnImportJson');
  const inputImport = document.getElementById('inputImportJson');
  const statusEl = document.getElementById('backupStatus');

  if (!btnExport || !btnImport || !inputImport) return;

  const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const VALID_SECTIONS = new Set(['hero', 'goals', 'diet', 'workout', 'hydration', 'science']);
  const BACKUP_WHITELIST = new Set([
    STORE.layout,
    STORE.hide('hero'),
    STORE.hide('goals'),
    STORE.hide('diet'),
    STORE.hide('workout'),
    STORE.hide('hydration'),
    STORE.hide('science'),
    STORE.equip,
    STORE.intensity,
    STORE.completed,
    STORE.targets,
    STORE.nutritionPlan,
    STORE.planBDay,
    STORE.planCDay,
    STORE.profile,
    STORE.habits,
    STORE.goalPrefs,
    STORE.weighins,
    STORE.workoutLogs,
  ]);

  function getTodayDateISO() {
    if (typeof globalThis.Temporal !== 'undefined' && Temporal.Now?.plainDateISO) {
      return Temporal.Now.plainDateISO().toString();
    }
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function showBackupStatus(msg, statusType) {
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.dataset.status = statusType;
      statusEl.hidden = false;
    }
    announceA11y(msg);
  }

  function sanitizePlainValue(val, depth = 0) {
    if (depth > 8) return undefined;
    if (val === null || typeof val === 'boolean' || typeof val === 'string') return val;
    if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
    if (Array.isArray(val)) {
      const out = [];
      for (const item of val) {
        const cleanItem = sanitizePlainValue(item, depth + 1);
        if (cleanItem !== undefined) out.push(cleanItem);
      }
      return out;
    }
    if (typeof val === 'object') {
      const out = Object.create(null);
      for (const k of Object.keys(val)) {
        if (UNSAFE_KEYS.has(k)) continue;
        const cleanProp = sanitizePlainValue(val[k], depth + 1);
        if (cleanProp !== undefined) {
          Object.defineProperty(out, k, {
            value: cleanProp,
            enumerable: true,
            configurable: true,
            writable: true,
          });
        }
      }
      return out;
    }
    return undefined;
  }

  function parseJsonOrValue(raw) {
    if (typeof raw === 'string') {
      return JSON.parse(raw);
    }
    return raw;
  }

  function validateAndSerializeEntry(key, rawVal) {
    if (!BACKUP_WHITELIST.has(key) || UNSAFE_KEYS.has(key)) return null;

    if (key.startsWith('rebyld_hide_v2_')) {
      if (rawVal === true || rawVal === 'true') return 'true';
      if (rawVal === false || rawVal === 'false') return 'false';
      return null;
    }
    if (key === STORE.equip) {
      return (rawVal === 'all' || rawVal === 'bw' || rawVal === 'cf') ? rawVal : null;
    }
    if (key === STORE.intensity) {
      return (rawVal === 'standard' || rawVal === 'burn') ? rawVal : null;
    }
    if (key === STORE.nutritionPlan) {
      return (rawVal === 'a' || rawVal === 'b' || rawVal === 'c') ? rawVal : null;
    }
    if (key === STORE.planBDay) {
      return (rawVal === 'monfri' || rawVal === 'sat' || rawVal === 'sun') ? rawVal : null;
    }
    if (key === STORE.planCDay) {
      return (rawVal === 'monsat' || rawVal === 'sunfast') ? rawVal : null;
    }

    let parsed;
    try {
      parsed = parseJsonOrValue(rawVal);
    } catch {
      return null;
    }

    if (key === STORE.layout) {
      if (!Array.isArray(parsed)) return null;
      const clean = parsed.filter(id => typeof id === 'string' && VALID_SECTIONS.has(id));
      return clean.length ? JSON.stringify(clean) : null;
    }
    if (key === STORE.completed) {
      if (!Array.isArray(parsed)) return null;
      const clean = parsed.filter(id => typeof id === 'string' && id.length > 0 && id.length <= 120);
      return JSON.stringify(clean);
    }
    if (key === STORE.weighins) {
      if (!Array.isArray(parsed)) return null;
      const clean = [];
      for (const entry of parsed) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const date = isValidISODate(entry.date) ? entry.date : null;
        const kg = typeof entry.kg === 'number' && Number.isFinite(entry.kg) && entry.kg >= 35 && entry.kg <= 200
          ? Math.round(entry.kg * 10) / 10
          : null;
        if (!date || kg === null) continue;
        clean.push({ date, kg, runDown: Boolean(entry.runDown) });
      }
      return JSON.stringify(clean);
    }
    if (key === STORE.habits) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const out = Object.create(null);
      for (const dateKey of Object.keys(parsed)) {
        if (UNSAFE_KEYS.has(dateKey) || !isValidISODate(dateKey)) continue;
        const arr = parsed[dateKey];
        if (!Array.isArray(arr)) continue;
        Object.defineProperty(out, dateKey, {
          value: arr.filter(id => typeof id === 'string' && id.length > 0 && id.length <= 100),
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return JSON.stringify(out);
    }
    if (key === STORE.workoutLogs) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return JSON.stringify(sanitizeWorkoutLogsObj(parsed));
    }
    if (key === STORE.targets) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const out = Object.create(null);
      if (parsed.weight !== undefined) {
        const w = String(parsed.weight).trim().slice(0, 20);
        if (/^[\d.\-\s]{1,20}$/.test(w)) out.weight = w;
      }
      if (parsed.kcal !== undefined) {
        const k = Number(parsed.kcal);
        if (Number.isFinite(k) && k > 0 && k <= 10000) out.kcal = String(Math.round(k));
      }
      if (parsed.protein !== undefined) {
        const p = Number(parsed.protein);
        if (Number.isFinite(p) && p > 0 && p <= 500) out.protein = String(Math.round(p));
      }
      if (parsed.water !== undefined) {
        const wt = Number(parsed.water);
        if (Number.isFinite(wt) && wt > 0 && wt <= 20) out.water = String(wt);
      }
      return JSON.stringify(out);
    }
    if (key === STORE.profile || key === STORE.goalPrefs) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const cleanObj = sanitizePlainValue(parsed);
      return cleanObj ? JSON.stringify(cleanObj) : null;
    }
    return null;
  }

  btnExport.addEventListener('click', () => {
    const data = Object.create(null);
    let count = 0;

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('rebyld_') || UNSAFE_KEYS.has(k)) continue;
      const val = localStorage.getItem(k);
      if (val !== null) {
        Object.defineProperty(data, k, {
          value: val,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        count++;
      }
    }

    const sessionCompleted = sessionStorage.getItem(STORE.completed);
    if (sessionCompleted !== null && !Object.hasOwn(data, STORE.completed)) {
      Object.defineProperty(data, STORE.completed, {
        value: sessionCompleted,
        enumerable: true,
        configurable: true,
        writable: true,
      });
      count++;
    }

    const dateISO = getTodayDateISO();
    const filename = `rebyld-backup-${dateISO}.json`;
    const payload = {
      app: 'rebyld',
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showBackupStatus(`Exported ${count} setting(s) to ${filename}.`, 'success');
  });

  btnImport.addEventListener('click', () => {
    inputImport.click();
  });

  inputImport.addEventListener('change', async () => {
    const file = inputImport.files && inputImport.files[0];
    if (!file) return;

    try {
      if (file.size > 2 * 1024 * 1024) {
        showBackupStatus('Import failed: backup file exceeds 2 MB limit.', 'error');
        return;
      }

      const text = await file.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        showBackupStatus('Import failed: invalid JSON syntax.', 'error');
        return;
      }

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        showBackupStatus('Import failed: expected a JSON object.', 'error');
        return;
      }

      if (Object.hasOwn(parsed, 'app') && parsed.app !== 'rebyld') {
        showBackupStatus('Import failed: unrecognized backup source.', 'error');
        return;
      }

      const rawData = Object.hasOwn(parsed, 'data') ? parsed.data : null;
      if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
        showBackupStatus('Import failed: missing valid "data" object.', 'error');
        return;
      }

      const validEntries = [];
      for (const key of Object.keys(rawData)) {
        if (!Object.hasOwn(rawData, key) || UNSAFE_KEYS.has(key)) continue;
        if (!BACKUP_WHITELIST.has(key)) continue;
        const serialized = validateAndSerializeEntry(key, rawData[key]);
        if (serialized !== null) {
          validEntries.push([key, serialized]);
        }
      }

      if (validEntries.length === 0) {
        showBackupStatus('Import failed: no valid REBYLD keys found in backup.', 'error');
        return;
      }

      for (const wk of BACKUP_WHITELIST) {
        if (wk === STORE.completed) {
          sessionStorage.removeItem(STORE.completed);
        } else {
          localStorage.removeItem(wk);
        }
      }

      for (const [key, serialized] of validEntries) {
        if (key === STORE.completed) {
          ssSet(STORE.completed, serialized);
        } else {
          lsSet(key, serialized);
        }
      }

      // Refresh UI, goals, weigh-ins, targets, profile, and workout completion
      applyLayoutSequenceFromStorage();
      applyVisibilityFromStorage();

      applyProfileToUI(loadProfile());
      loadUserTargets();
      setNutritionPlan(localStorage.getItem(STORE.nutritionPlan) || 'c');
      setEquipmentMode(lsGet(STORE.equip, STORE.equipLegacy) || 'all');
      setIntensityLevel(lsGet(STORE.intensity, STORE.intensityLegacy) || 'standard');
      reloadWorkoutCompletionFromStorage();
      if (typeof window.__reloadWorkoutLogsFromStorage === 'function') {
        window.__reloadWorkoutLogsFromStorage();
      }

      if (typeof window.__reloadGoalTrackerFromStorage === 'function') {
        window.__reloadGoalTrackerFromStorage();
      } else if (typeof window.__refreshGoalTracker === 'function') {
        window.__refreshGoalTracker();
      }

      showBackupStatus(`Imported ${validEntries.length} setting(s) and refreshed dashboard.`, 'success');
    } catch {
      showBackupStatus('Import failed: could not read the selected file.', 'error');
    } finally {
      inputImport.value = '';
    }
  });
})();

// ================================================================
// SERVICE WORKER REGISTRATION (offline-first shell)
// ================================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}


// ================================================================
// SECTION 00: INTERACTIVE GOAL CHECKER & HABIT TRACKING ENGINE
// (1,450 kcal Fat-Loss Plan · 12/12 Fasting + Sunday 24h Fast)
// ================================================================
(function initGoalAndHabitTracker() {
  const goalProgressRing = document.getElementById('goalProgressRing');
  const goalRingPct = document.getElementById('goalRingPct');
  const goalRingCount = document.getElementById('goalRingCount');
  const goalStreakBadge = document.getElementById('goalStreakBadge');
  const goalDayModeLabel = document.getElementById('goalDayModeLabel');
  const goalRotationLabel = document.getElementById('goalRotationLabel');
  const goalActiveDateBadge = document.getElementById('goalActiveDateBadge');
  const goalDayPills = document.getElementById('goalDayPills');
  const habitGrid = document.getElementById('habitChecklistGrid');
  const btnGoalResetDay = document.getElementById('btnGoalResetDay');

  const fastStatusPill = document.getElementById('fastStatusPill');
  const fastWindowTitle = document.getElementById('fastWindowTitle');
  const fastCountdownText = document.getElementById('fastCountdownText');
  const fastWindowProgress = document.getElementById('fastWindowProgress');
  const fastTicks = document.getElementById('fastTicks');
  const fastSafetyNote = document.getElementById('fastSafetyNote');

  const goalKcalBar = document.getElementById('goalKcalBar');
  const goalKcalText = document.getElementById('goalKcalText');
  const goalProteinBar = document.getElementById('goalProteinBar');
  const goalProteinText = document.getElementById('goalProteinText');
  const optWheySwap = document.getElementById('optWheySwap');
  const msLunchGroup = document.getElementById('msLunchGroup');
  const msDinnerGroup = document.getElementById('msDinnerGroup');

  if (!habitGrid || !goalProgressRing) return;

  // Fallback for browsers without CSS attr(value type(<number>))
  if (typeof CSS === 'undefined' || !CSS.supports('width', 'attr(value type(<number>))')) {
    const syncRingVar = () => {
      goalProgressRing.style.setProperty('--value', goalProgressRing.getAttribute('value') || '0');
    };
    const ringObs = new MutationObserver(syncRingVar);
    ringObs.observe(goalProgressRing, { attributes: true, attributeFilter: ['value'] });
    syncRingVar();
  }

  // Uses shared Temporal-first Date/Time helpers defined at top scope.

  // ---- Weekly Rotation & Meal Macro Definitions ----
  const ROTATION_DEFAULTS = {
    mon: { lunch: 'dal', dinner: 'chicken', label: 'Dal + Chicken' },
    tue: { lunch: 'soy', dinner: 'omelette', label: 'Soy-Chunk + Omelette' },
    wed: { lunch: 'dal', dinner: 'soy', label: 'Dal + Soy Chunks' },
    thu: { lunch: 'dal', dinner: 'chicken', label: 'Dal + Chicken' },
    fri: { lunch: 'soy', dinner: 'omelette', label: 'Soy-Chunk + Omelette' },
    sat: { lunch: 'dal', dinner: 'chicken', label: 'Dal + Chicken (Badminton)' },
    sun: { lunch: 'none', dinner: 'chicken', label: '24h Fast · 8 pm Break-Fast' },
  };

  const LUNCH_OPTIONS = {
    dal: { name: 'Dal Lunch', kcal: 520, protein: 24, desc: '3 rotis (no ghee), 1 bowl dal, 150 g curd, cucumber & tomato salad.' },
    soy: { name: 'Soy-Chunk Lunch', kcal: 530, protein: 32, desc: '3 rotis (no ghee), soy-chunk sabzi (30g dry, 1 tsp oil), 150 g curd, salad.' },
  };

  const DINNER_OPTIONS = {
    chicken: { name: 'Chicken Breast', kcal: 360, protein: 38, detail: '100–110g cooked chicken + 80g air-fried potato, 60g carrot, 150g sautéed veg.' },
    omelette: { name: 'Omelette (1 egg + 3 whites)', kcal: 350, protein: 22, detail: '1 whole egg + 3 whites (1 tsp oil) + 80g potato, 60g carrot, 150g sautéed veg.' },
    soy: { name: 'Soy Chunks (50g dry)', kcal: 355, protein: 31, detail: '50g dry soy chunks + 80g potato, 60g carrot, 150g sautéed veg.' },
    paneer: { name: 'Paneer (60g swap)', kcal: 340, protein: 16, detail: '60g paneer (occasional swap) + 80g potato, 60g carrot, 150g sautéed veg.' },
  };

  // ---- Storage Load/Save ----
  function loadHabitsMap() {
    try { return JSON.parse(localStorage.getItem(STORE.habits)) || {}; }
    catch { return {}; }
  }
  function saveHabitsMap(map) {
    localStorage.setItem(STORE.habits, JSON.stringify(map));
  }
  function loadGoalPrefs() {
    try { return JSON.parse(localStorage.getItem(STORE.goalPrefs)) || {}; }
    catch { return {}; }
  }
  function saveGoalPrefs(prefs) {
    localStorage.setItem(STORE.goalPrefs, JSON.stringify(prefs));
  }

  let weekDates = getCurrentWeekDates();
  let activeDayKey = getDayKey(getTodayISO());
  let habitsMap = loadHabitsMap();
  let goalPrefs = loadGoalPrefs();

  if (optWheySwap && !('switch' in HTMLInputElement.prototype)) {
    optWheySwap.classList.add('is-switch-fallback');
    optWheySwap.setAttribute('role', 'switch');
    optWheySwap.setAttribute('aria-checked', String(optWheySwap.checked));
  }

  const goalHabitPanel = document.getElementById('goalHabitPanel');
  const goalWeeklyAvgText = document.getElementById('goalWeeklyAvgText');
  const goalWeeklyDeficitPill = document.getElementById('goalWeeklyDeficitPill');

  function getDayPrefs(dayKey) {
    const def = ROTATION_DEFAULTS[dayKey] || ROTATION_DEFAULTS.mon;
    const saved = goalPrefs[dayKey] || {};
    const rawDinner = saved.dinner || def.dinner;
    const dinner = dayKey === 'sun'
      ? (rawDinner === 'omelette' ? 'omelette' : 'chicken')
      : rawDinner;
    return {
      lunch: dayKey === 'sun' ? 'none' : (saved.lunch || def.lunch),
      dinner,
      wheySwap: Boolean(goalPrefs.wheySwap),
    };
  }

  function getCircuitLogSummary(iso) {
    if (!iso) return { totalSets: 0, pullReps: 0, pushReps: 0, squatReps: 0 };
    const logs = typeof window.__getWorkoutLogs === 'function' ? window.__getWorkoutLogs() : {};
    const dayObj = logs && Object.hasOwn(logs, iso) ? logs[iso] : null;
    if (!dayObj) return { totalSets: 0, pullReps: 0, pushReps: 0, squatReps: 0 };
    const sum = (arr) => (Array.isArray(arr) ? arr.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) : 0);
    const pullSets = dayObj.foundation_pullups?.sets || [];
    const pushSets = dayObj.foundation_pushups?.sets || [];
    const squatSets = dayObj.foundation_squats?.sets || [];
    return {
      totalSets: pullSets.length + pushSets.length + squatSets.length,
      pullReps: sum(pullSets),
      pushReps: sum(pushSets),
      squatReps: sum(squatSets),
    };
  }

  function formatCircuitHabitLine(iso, dayKey) {
    const c = getCircuitLogSummary(iso);
    const isToday = iso && iso === getTodayISO();
    const label = isToday ? 'today' : DAY_NAMES[dayKey].slice(0, 3);
    const setWord = c.totalSets === 1 ? 'set' : 'sets';
    return `Logged ${label}: ${c.totalSets} ${setWord} · ${c.pullReps} pull-ups, ${c.pushReps} push-ups, ${c.squatReps} squats`;
  }

  function getHabitsForDay(dayKey, iso = null) {
    const prefs = getDayPrefs(dayKey);
    const isSun = dayKey === 'sun';
    const isSat = dayKey === 'sat';
    const circuit = getCircuitLogSummary(iso);

    if (isSun) {
      const useOmelette = prefs.dinner === 'omelette';
      const bfKcal = useOmelette ? 760 : 770;
      const bfProtein = useOmelette ? 39 : 55;
      const wheyExtraKcal = prefs.wheySwap ? 30 : 0;
      const wheyExtraProtein = prefs.wheySwap ? 19 : 0;

      return [
        {
          id: 'sun_sat_cutoff',
          time: 'Sat 20:10',
          title: 'Saturday Cutoff & Night Salt Water',
          desc: 'Last meal finished by 8:10 pm Saturday + pinch of salt in water before bed.',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_am_mobility',
          time: 'Morning',
          title: 'No 6:15 AM Lift · 10–15m Gentle Mobility',
          desc: 'Water with pinch of salt (+ black coffee/green tea if desired) and light mobility.',
          liveLog: circuit.totalSets > 0 ? formatCircuitHabitLine(iso, dayKey) : '',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_water_3l',
          time: 'All Day',
          title: '3.0L+ Water + Pinch of Salt in 1–2 Glasses',
          desc: 'Allowed: black coffee, green tea, plain lemon water (zero sugar).',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_easy_walk',
          time: 'Daytime',
          title: 'Easy 20–30 Min Conversational Walk',
          desc: 'Chat pace only — no running, badminton, or treadmill.',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_pre_water',
          time: '19:30',
          title: 'Two Glasses of Water Pre-Dinner',
          desc: 'Hydrate while preparing the break-fast meal.',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_breakfast_meal',
          time: '20:00',
          title: `Break-Fast Dinner (${useOmelette ? 'Omelette' : 'Chicken'} + Soup First)`,
          desc: `Eat light veg soup first & wait 10 min. Then ${useOmelette ? 'omelette' : '100–110g chicken'}, 2 rotis, potato/carrot/veg base, 150g curd, ${prefs.wheySwap ? '1 scoop whey in water' : '150ml warm milk'}.`,
          kcal: bfKcal + wheyExtraKcal,
          protein: bfProtein + wheyExtraProtein,
        },
        {
          id: 'sun_safety_ok',
          time: 'Safety',
          title: 'Fast Safety Check Passed',
          desc: 'Felt well (no dizziness, faintness, palpitations, or severe headache). Only 1 fast/week.',
          kcal: 0, protein: 0,
        },
        {
          id: 'sun_sleep',
          time: 'Night',
          title: '7–8 Hours Sleep Recovery',
          desc: 'Protect overnight recovery before Monday morning weigh-in.',
          kcal: 0, protein: 0,
        },
      ];
    }

    const lunchInfo = LUNCH_OPTIONS[prefs.lunch] || LUNCH_OPTIONS.dal;
    const dinnerInfo = DINNER_OPTIONS[prefs.dinner] || DINNER_OPTIONS.chicken;
    const bfKcal = prefs.wheySwap ? 445 : 475;
    const bfProtein = prefs.wheySwap ? 30 : 31;
    const milkKcal = prefs.wheySwap ? 120 : 90;
    const milkProtein = prefs.wheySwap ? 24 : 5;

    return [
      {
        id: 'ms_wake_water',
        time: '06:00',
        title: 'Pinch-of-Salt Water (+ Optional Black Coffee)',
        desc: 'Hydrate before 6:15 am session. If lightheaded, take 1/2 banana & skip breakfast honey.',
        kcal: 0, protein: 0,
      },
      {
        id: 'ms_am_train',
        time: '06:15',
        title: isSat ? 'Saturday Badminton (Replaces AM Lift + PM Walk)' : 'Morning Muscle-Retention Session',
        desc: isSat
          ? 'Play badminton; optionally take 1 banana (~90 kcal) before if feeling flat.'
          : 'Start with 5 pull-ups · 10 push-ups · 20 squats (as many sets as needed) before body-segment work, then hold weighted 3×6 @ 1–2 RIR (cap total volume at 40–50 push-ups, 50–60 squats, 10–15 pull-ups).',
        liveLog: (!isSat || circuit.totalSets > 0) && iso ? formatCircuitHabitLine(iso, dayKey) : '',
        kcal: 0, protein: 0,
      },
      {
        id: 'ms_breakfast',
        time: '08:10',
        title: 'Post-Workout Breakfast (Opens 12/12 Window)',
        desc: `35g dry oats, 150ml toned milk, ${prefs.wheySwap ? '5g nut mix (trimmed for whey)' : '10g nut mix'}, 1/2 tsp honey, 2 boiled eggs + 2 egg whites.`,
        kcal: bfKcal, protein: bfProtein,
      },
      {
        id: 'ms_tea_breaks',
        time: '11:30 · 15:30 · 16:30',
        title: 'Zero-Cal Coffee / Tea Discipline',
        desc: 'Black coffee or green/black tea with zero milk or sugar so only water hits the 6:15 pm walk.',
        kcal: 5, protein: 0,
      },
      {
        id: 'ms_lunch',
        time: '12:45',
        title: `${lunchInfo.name} + 1:05 PM Light Walk`,
        desc: lunchInfo.desc,
        kcal: lunchInfo.kcal, protein: lunchInfo.protein,
      },
      {
        id: 'ms_evening_walk',
        time: '18:15',
        title: isSat ? 'Saturday Post-Sport Walk / Mobility' : 'Evening Treadmill Brisk Walk (45 min)',
        desc: isSat
          ? 'Easy recovery movement; stay hydrated with water + pinch of salt if needed.'
          : '5m warm-up + 35m brisk (5.5–6.5 km/h @ 5–8% incline, 115–130 bpm) + 5m cool-down (~300–350 kcal).',
        kcal: 0, protein: 0,
      },
      {
        id: 'ms_dinner',
        time: '20:00',
        title: `Post-Walk Dinner: ${dinnerInfo.name}`,
        desc: dinnerInfo.detail,
        kcal: dinnerInfo.kcal, protein: dinnerInfo.protein,
      },
      {
        id: 'ms_milk_cutoff',
        time: '20:05–20:10',
        title: prefs.wheySwap ? 'Whey Shake in Water + 8:10 PM Cutoff' : '150 ml Warm Milk + 8:10 PM Cutoff',
        desc: prefs.wheySwap
          ? '1 scoop whey in water (~120 kcal, 24g P). Finish by 8:10 pm to lock 12-hour fast.'
          : '150 ml warm toned milk (~90 kcal, 5g P). Finish by 8:10 pm to keep 12h gap to 8:10 am.',
        kcal: milkKcal, protein: milkProtein,
      },
      {
        id: 'ms_practical_rules',
        time: 'Rules',
        title: 'Oil ≤ 3 tsp & Dry/Cooked Weighing Rules',
        desc: 'Max ~3 tsp oil/day (no ghee on rotis). Weigh oats/soy dry; potato/carrot/chicken cooked.',
        kcal: 0, protein: 0,
      },
      {
        id: 'ms_sleep',
        time: 'Night',
        title: '7–8 Hours Sleep Target',
        desc: 'Short sleep blunts fat loss and increases muscle loss risk in a deficit.',
        kcal: 0, protein: 0,
      },
    ];
  }

  function getCheckedSetForDate(iso, validIds = null) {
    const raw = Array.isArray(habitsMap[iso]) ? habitsMap[iso] : [];
    const set = new Set(raw);
    if (validIds) {
      for (const id of set) {
        if (!validIds.has(id)) set.delete(id);
      }
    }
    return set;
  }

  function setHabitChecked(iso, habitId, isChecked) {
    const current = getCheckedSetForDate(iso);
    if (isChecked) current.add(habitId);
    else current.delete(habitId);
    habitsMap[iso] = [...current];
    saveHabitsMap(habitsMap);
  }

  function computeStreak() {
    let streak = 0;
    const today = getTodayISO();
    for (let offset = 0; offset < 60; offset++) {
      const iso = addDaysISO(today, -offset);
      const dayKey = getDayKey(iso);
      const list = getHabitsForDay(dayKey);
      const validIds = new Set(list.map(h => h.id));
      const total = list.length;
      const done = getCheckedSetForDate(iso, validIds).size;
      if (done >= Math.ceil(total * 0.7)) {
        streak++;
      } else if (offset === 0) {
        // Today still in progress; check from yesterday
        continue;
      } else {
        break;
      }
    }
    return streak;
  }

  function renderGoalDayPills() {
    const todayKey = getDayKey(getTodayISO());
    if (!goalDayPills) return;
    goalDayPills.querySelectorAll('.goal-day-pill').forEach((btn) => {
      const k = btn.dataset.gday;
      const isSelected = k === activeDayKey;
      btn.classList.toggle('active', isSelected);
      btn.classList.toggle('is-today', k === todayKey);
      btn.setAttribute('aria-selected', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });
    if (goalHabitPanel) {
      goalHabitPanel.setAttribute('aria-labelledby', `gtab-${activeDayKey}`);
    }
  }

  function renderGoalMealSelectors() {
    const prefs = getDayPrefs(activeDayKey);
    const isSun = activeDayKey === 'sun';
    if (msLunchGroup) {
      msLunchGroup.classList.toggle('is-disabled', isSun);
      msLunchGroup.querySelectorAll('.ms-btn').forEach(b => {
        b.disabled = isSun;
        b.classList.toggle('active', !isSun && b.dataset.lunch === prefs.lunch);
      });
    }
    if (msDinnerGroup) {
      msDinnerGroup.querySelectorAll('.ms-btn').forEach(b => {
        const disabledOnSun = isSun && !['chicken', 'omelette'].includes(b.dataset.dinner);
        b.disabled = disabledOnSun;
        b.classList.toggle('is-option-disabled', disabledOnSun);
        b.classList.toggle('active', !disabledOnSun && b.dataset.dinner === prefs.dinner);
      });
    }
    if (optWheySwap) {
      optWheySwap.checked = prefs.wheySwap;
      if (optWheySwap.hasAttribute('aria-checked')) {
        optWheySwap.setAttribute('aria-checked', String(prefs.wheySwap));
      }
    }
  }

  function renderFastingClock() {
    if (!fastStatusPill || !fastWindowTitle || !fastCountdownText || !fastWindowProgress) return;
    const mins = getNowMinutes();
    const todayKey = getDayKey(getTodayISO());
    const isLiveToday = activeDayKey === todayKey;
    const isSun = activeDayKey === 'sun';
    const isSat = activeDayKey === 'sat';
    const prefix = isLiveToday ? '' : `PREVIEW (${DAY_NAMES[activeDayKey].slice(0, 3).toUpperCase()}) · `;

    fastStatusPill.classList.remove('is-feeding', 'is-fasting', 'is-sunfast');

    if (isSun) {
      // 24-hour fast from Sat 20:00 (0 min of Sun = 4h already fasted) to Sun 20:00 (1200 min)
      if (!isLiveToday) {
        fastStatusPill.textContent = `${prefix}24H FAST SCHEDULE`;
        fastStatusPill.classList.add('is-sunfast');
        fastWindowTitle.textContent = 'Sunday 24h Fast · Sat 8:00 PM → Sun 8:00 PM';
        fastCountdownText.textContent = 'One ~770 kcal break-fast dinner at 8:00 PM';
        fastWindowProgress.value = 50;
        if (fastTicks) fastTicks.innerHTML = '<span>Sat 8:00 PM Start</span><span>3L+ Water &amp; Salt</span><span>Sun 8:00 PM Meal</span>';
        if (fastSafetyNote) fastSafetyNote.textContent = 'Break fast at 8:00 pm with light veg soup first, wait 10 min, then eat slowly. Stop immediately if dizzy or shaky.';
      } else if (mins < 20 * 60) {
        const elapsedHrs = 4 + Math.floor(mins / 60);
        const remTotalMin = 20 * 60 - mins;
        const remH = Math.floor(remTotalMin / 60);
        const remM = remTotalMin % 60;
        const pct = Math.min(100, Math.round(((4 * 60 + mins) / (24 * 60)) * 100));
        fastStatusPill.textContent = '24H FAST ACTIVE';
        fastStatusPill.classList.add('is-sunfast');
        fastWindowTitle.textContent = 'Sunday 24h Fast · Sat 8:00 PM → Sun 8:00 PM';
        fastCountdownText.textContent = `${remH}h ${pad2(remM)}m until 8:00 PM break-fast (${elapsedHrs}h in)`;
        fastWindowProgress.value = pct;
        if (fastTicks) fastTicks.innerHTML = '<span>Sat 8:00 PM Start</span><span>3L+ Water &amp; Salt</span><span>Sun 8:00 PM Meal</span>';
        if (fastSafetyNote) fastSafetyNote.textContent = 'Break fast at 8:00 pm with light veg soup first, wait 10 min, then eat slowly. Stop immediately if dizzy or shaky.';
      } else if (mins < 20 * 60 + 30) {
        fastStatusPill.textContent = 'BREAK-FAST WINDOW';
        fastStatusPill.classList.add('is-feeding');
        fastWindowTitle.textContent = 'Sunday 8:00 PM Break-Fast Meal (~770 kcal)';
        fastCountdownText.textContent = 'Eat soup first → wait 10 min → ~55g protein meal';
        fastWindowProgress.value = 100;
        if (fastTicks) fastTicks.innerHTML = '<span>24h Fast Complete</span><span>770 kcal Dinner</span><span>Mon 8:10 AM Next Meal</span>';
        if (fastSafetyNote) fastSafetyNote.textContent = 'Monday morning weigh-in follows the fast and reads lower from water/gut contents — compare Monday with Monday.';
      } else {
        const rem = (24 * 60 - mins) + (8 * 60 + 10);
        const elapsed = mins - (20 * 60 + 10);
        const pct = Math.min(100, Math.max(0, Math.round((elapsed / 720) * 100)));
        fastStatusPill.textContent = '12H OVERNIGHT FAST';
        fastStatusPill.classList.add('is-fasting');
        fastWindowTitle.textContent = 'Overnight Fast → Monday 08:10 AM Breakfast';
        fastCountdownText.textContent = `${Math.floor(rem / 60)}h ${pad2(rem % 60)}m until Monday 8:10 AM breakfast`;
        fastWindowProgress.value = pct;
        if (fastTicks) fastTicks.innerHTML = '<span>Sun 8:10 PM Cutoff</span><span>Overnight Recovery</span><span>Mon 8:10 AM Breakfast</span>';
        if (fastSafetyNote) fastSafetyNote.textContent = 'Monday morning weigh-in follows the fast and reads lower from water/gut contents — compare Monday with Monday.';
      }
      return;
    }

    // Saturday >= 20:00 starts the 24-hour Sunday fast (Sat 8:00 PM -> Sun 8:00 PM)
    const feedStart = 8 * 60 + 10;
    const feedEnd = 20 * 60 + 10;
    if (isSat && isLiveToday && mins >= 20 * 60) {
      const elapsed = mins - 20 * 60;
      const rem = 24 * 60 - elapsed;
      const pct = Math.min(100, Math.round((elapsed / (24 * 60)) * 100));
      fastStatusPill.textContent = '24H FAST STARTED';
      fastStatusPill.classList.add('is-sunfast');
      fastWindowTitle.textContent = 'Sunday 24h Fast · Sat 8:00 PM → Sun 8:00 PM';
      fastCountdownText.textContent = `${Math.floor(rem / 60)}h ${pad2(rem % 60)}m until Sunday 8:00 PM break-fast`;
      fastWindowProgress.value = pct;
      if (fastTicks) fastTicks.innerHTML = '<span>Sat 8:00 PM Start</span><span>Pinch of Salt Tonight</span><span>Sun 8:00 PM Break-Fast</span>';
      if (fastSafetyNote) fastSafetyNote.textContent = '24-hour fast underway. Add a pinch of salt to water tonight; skip Sunday 6:15 am lift and take an easy 20–30m walk.';
      return;
    }

    if (!isLiveToday) {
      fastStatusPill.textContent = `${prefix}12/12 SCHEDULE`;
      fastStatusPill.classList.add('is-feeding');
      fastWindowTitle.textContent = '12/12 Feeding Window · 08:10 AM – 08:10 PM';
      fastCountdownText.textContent = isSat
        ? 'Badminton day · dinner cutoff 8:10 PM begins 24h Sunday fast'
        : '8:10 AM breakfast → 12:45 PM lunch → 6:15 PM walk → 8:10 PM cutoff';
      fastWindowProgress.value = 100;
    } else if (mins >= feedStart && mins < feedEnd) {
      const elapsed = mins - feedStart;
      const rem = feedEnd - mins;
      const pct = Math.round((elapsed / 720) * 100);
      fastStatusPill.textContent = '12H FEEDING OPEN';
      fastStatusPill.classList.add('is-feeding');
      fastWindowTitle.textContent = '12/12 Feeding Window · 08:10 AM – 08:10 PM';
      fastCountdownText.textContent = `${Math.floor(rem / 60)}h ${pad2(rem % 60)}m left before 8:10 PM cutoff`;
      fastWindowProgress.value = pct;
    } else {
      const elapsed = mins >= feedEnd ? (mins - feedEnd) : (24 * 60 - feedEnd + mins);
      const rem = 720 - elapsed;
      const pct = Math.min(100, Math.max(0, Math.round((elapsed / 720) * 100)));
      fastStatusPill.textContent = '12H FASTING ACTIVE';
      fastStatusPill.classList.add('is-fasting');
      fastWindowTitle.textContent = '12/12 Overnight Fast · 08:10 PM – 08:10 AM';
      fastCountdownText.textContent = `${Math.floor(rem / 60)}h ${pad2(rem % 60)}m until 8:10 AM breakfast`;
      fastWindowProgress.value = pct;
    }

    if (fastTicks) {
      fastTicks.innerHTML = '<span>08:10 AM Breakfast</span><span>12:45 PM Lunch</span><span>08:10 PM Cutoff</span>';
    }
    if (fastSafetyNote) {
      fastSafetyNote.textContent = isSat
        ? 'Saturday: Badminton replaces AM lift & PM treadmill. Finish dinner by 8:10 pm to start the Sunday 24-hour fast.'
        : 'Keep 12h gap: finish last meal + milk/whey by 8:10 pm. Keep 5.5h water/black tea gap before 6:15 pm treadmill walk.';
    }
  }

  function renderWeeklyAdherence() {
    const container = document.getElementById('weeklyAdherenceBars');
    const pctBadge = document.getElementById('weeklyAdherencePct');
    if (!container) return;

    let totalDone = 0;
    let totalAll = 0;

    container.innerHTML = DAY_KEYS.map((key) => {
      const iso = weekDates[key];
      const list = getHabitsForDay(key);
      const validIds = new Set(list.map(h => h.id));
      const done = getCheckedSetForDate(iso, validIds).size;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      totalDone += done;
      totalAll += list.length;
      return `
        <button type="button" class="week-bar-btn ${key === activeDayKey ? 'active' : ''} ${pct === 100 ? 'is-complete' : ''}" data-wday="${key}" aria-label="${DAY_NAMES[key]} adherence ${pct}%">
          <span class="week-bar-track"><span class="week-bar-fill" style="block-size: ${pct}%;"></span></span>
          <span class="week-bar-day">${key.toUpperCase()}</span>
          <span class="week-bar-pct">${pct}%</span>
        </button>
      `;
    }).join('');

    if (pctBadge) {
      const weekPct = totalAll ? Math.round((totalDone / totalAll) * 100) : 0;
      pctBadge.textContent = `${weekPct}% week (${totalDone}/${totalAll})`;
    }

    container.querySelectorAll('.week-bar-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeDayKey = btn.dataset.wday;
        renderAllGoalUI();
      });
    });
  }

  function renderAllGoalUI() {
    weekDates = getCurrentWeekDates();
    const activeISO = weekDates[activeDayKey];
    const todayISO = getTodayISO();
    const habits = getHabitsForDay(activeDayKey, activeISO);
    const validIds = new Set(habits.map(h => h.id));
    const checked = getCheckedSetForDate(activeISO, validIds);
    const prefs = getDayPrefs(activeDayKey);
    const isSun = activeDayKey === 'sun';

    renderGoalDayPills();
    renderGoalMealSelectors();
    renderFastingClock();

    if (goalActiveDateBadge) {
      goalActiveDateBadge.textContent = activeISO === todayISO
        ? `Today · ${DAY_NAMES[activeDayKey]} (${activeISO})`
        : `${DAY_NAMES[activeDayKey]} (${activeISO})`;
    }
    if (goalDayModeLabel) {
      goalDayModeLabel.textContent = isSun ? 'Sunday · 24h Fast' : (activeDayKey === 'sat' ? 'Saturday · Badminton + 12/12' : 'Mon–Fri · 12/12 Fast');
    }
    if (goalRotationLabel) {
      const lunchLbl = isSun ? 'No Lunch' : (prefs.lunch === 'soy' ? 'Soy-Chunk' : 'Dal');
      const dinLbl = DINNER_OPTIONS[prefs.dinner]?.name || 'Chicken';
      goalRotationLabel.textContent = `${lunchLbl} + ${dinLbl}${prefs.wheySwap ? ' + Whey' : ''}`;
    }

    // Calculate planned vs checked kcal & protein
    let plannedKcal = 0;
    let plannedProtein = 0;
    let checkedKcal = 0;
    let checkedProtein = 0;
    let doneCount = 0;

    habits.forEach(h => {
      plannedKcal += h.kcal;
      plannedProtein += h.protein;
      if (checked.has(h.id)) {
        doneCount++;
        checkedKcal += h.kcal;
        checkedProtein += h.protein;
      }
    });

    // Respect user custom targets from Settings when modified away from defaults on Mon-Sat
    const customKcal = parseInt(cfgTargetKcal?.value || '', 10);
    const customProtein = parseInt(cfgTargetProtein?.value || '', 10);
    const targetKcal = (!isSun && !isNaN(customKcal) && customKcal > 0 && customKcal !== 1450)
      ? customKcal
      : plannedKcal;
    const targetProtein = (!isSun && !isNaN(customProtein) && customProtein > 0 && customProtein !== 93)
      ? customProtein
      : plannedProtein;

    if (goalWeeklyAvgText || goalWeeklyDeficitPill) {
      let weeklyPlannedKcal = 0;
      let weeklyPlannedProtein = 0;
      DAY_KEYS.forEach(k => {
        getHabitsForDay(k).forEach(item => {
          weeklyPlannedKcal += item.kcal;
          weeklyPlannedProtein += item.protein;
        });
      });
      const weeklyBurn = 16900;
      const weeklyDeficit = Math.max(0, weeklyBurn - weeklyPlannedKcal);
      const avgProt = Math.round(weeklyPlannedProtein / 7);
      if (goalWeeklyAvgText) {
        goalWeeklyAvgText.textContent = `~${weeklyPlannedKcal.toLocaleString()} kcal eaten / ~16,900 burned (~${avgProt}g P/day avg)`;
      }
      if (goalWeeklyDeficitPill) {
        goalWeeklyDeficitPill.textContent = `~${weeklyDeficit.toLocaleString()} kcal wk deficit`;
      }
    }

    const pct = habits.length ? Math.round((doneCount / habits.length) * 100) : 0;
    goalProgressRing.value = pct;
    goalProgressRing.setAttribute('aria-valuetext', `${doneCount} of ${habits.length} goals completed (${pct}%)`);
    if (goalRingPct) goalRingPct.textContent = `${pct}%`;
    if (goalRingCount) goalRingCount.textContent = `${doneCount}/${habits.length}`;

    if (goalStreakBadge) {
      const streak = computeStreak();
      goalStreakBadge.textContent = `${streak} day${streak === 1 ? '' : 's'} streak`;
    }

    if (goalKcalBar && goalKcalText) {
      goalKcalBar.max = Math.max(targetKcal, 1);
      goalKcalBar.value = Math.min(checkedKcal, targetKcal);
      goalKcalText.innerHTML = targetKcal !== plannedKcal
        ? `<b>${checkedKcal}</b> / ${targetKcal} kcal (plan ${plannedKcal})`
        : `<b>${checkedKcal}</b> / ${targetKcal} kcal`;
    }
    if (goalProteinBar && goalProteinText) {
      goalProteinBar.max = Math.max(targetProtein, 1);
      goalProteinBar.value = Math.min(checkedProtein, targetProtein);
      goalProteinText.innerHTML = targetProtein !== plannedProtein
        ? `<b>${checkedProtein}</b> / ${targetProtein} g (plan ${plannedProtein} g)`
        : `<b>${checkedProtein}</b> / ${targetProtein} g`;
    }

    // Render checklist cards
    habitGrid.innerHTML = habits.map(h => {
      const isDone = checked.has(h.id);
      const macroBadge = (h.kcal > 0 || h.protein > 0)
        ? `<span class="habit-macro-tag">~${h.kcal} kcal · ${h.protein}g P</span>`
        : '';
      const liveLogChip = h.liveLog
        ? `<span class="habit-live-log">${h.liveLog}</span>`
        : '';
      return `
        <div class="habit-card ${isDone ? 'is-checked' : ''}">
          <label class="habit-card-label">
            <input type="checkbox" class="habit-checkbox" data-habit-id="${h.id}" ${isDone ? 'checked' : ''}>
            <span class="habit-body">
              <span class="habit-top">
                <span class="habit-time">${h.time}</span>
                ${macroBadge}
              </span>
              <span class="habit-title">${h.title}</span>
              <span class="habit-desc">${h.desc}</span>
              ${liveLogChip}
            </span>
          </label>
        </div>
      `;
    }).join('');

    habitGrid.querySelectorAll('.habit-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = e.target.dataset.habitId;
        setHabitChecked(activeISO, id, e.target.checked);
        renderAllGoalUI();
        announceA11y(`${e.target.closest('.habit-card').querySelector('.habit-title')?.textContent} ${e.target.checked ? 'checked' : 'unchecked'}.`);
      });
    });

    renderWeeklyAdherence();
  }

  // Day pill click & arrow key navigation
  if (goalDayPills) {
    const pills = [...goalDayPills.querySelectorAll('.goal-day-pill')];
    pills.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        activeDayKey = btn.dataset.gday;
        renderAllGoalUI();
      });
      btn.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight') next = (idx + 1) % pills.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + pills.length) % pills.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = pills.length - 1;
        if (next !== null) {
          e.preventDefault();
          activeDayKey = pills[next].dataset.gday;
          renderAllGoalUI();
          pills[next].focus();
        }
      });
    });
  }

  // Lunch & Dinner Variant & Whey Swap handlers
  if (msLunchGroup) {
    msLunchGroup.querySelectorAll('.ms-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (activeDayKey === 'sun') return;
        goalPrefs[activeDayKey] = { ...getDayPrefs(activeDayKey), lunch: btn.dataset.lunch };
        saveGoalPrefs(goalPrefs);
        renderAllGoalUI();
        announceA11y(`Lunch updated to ${btn.textContent}`);
      });
    });
  }

  if (msDinnerGroup) {
    msDinnerGroup.querySelectorAll('.ms-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        goalPrefs[activeDayKey] = { ...getDayPrefs(activeDayKey), dinner: btn.dataset.dinner };
        saveGoalPrefs(goalPrefs);
        renderAllGoalUI();
        announceA11y(`Dinner protein updated to ${btn.textContent}`);
      });
    });
  }

  if (optWheySwap) {
    optWheySwap.addEventListener('change', (e) => {
      goalPrefs.wheySwap = e.target.checked;
      if (optWheySwap.hasAttribute('aria-checked')) {
        optWheySwap.setAttribute('aria-checked', String(e.target.checked));
      }
      saveGoalPrefs(goalPrefs);
      renderAllGoalUI();
      announceA11y(e.target.checked ? 'Whey swap enabled (+19g protein).' : 'Whey swap disabled (150 ml milk).');
    });
  }

  if (btnGoalResetDay) {
    btnGoalResetDay.addEventListener('click', () => {
      const iso = weekDates[activeDayKey];
      delete habitsMap[iso];
      saveHabitsMap(habitsMap);
      renderAllGoalUI();
      announceA11y(`Cleared checks for ${DAY_NAMES[activeDayKey]}.`);
    });
  }

  // Weekly Rotation "Load Day" buttons in Section 01
  document.querySelectorAll('.btn-load-day').forEach(btn => {
    btn.addEventListener('click', () => {
      const day = btn.dataset.loadDay;
      if (!ROTATION_DEFAULTS[day]) return;
      activeDayKey = day;
      const def = ROTATION_DEFAULTS[day];
      goalPrefs[day] = { lunch: def.lunch, dinner: def.dinner };
      saveGoalPrefs(goalPrefs);
      renderAllGoalUI();
      document.getElementById('goals')?.scrollIntoView({ behavior: 'smooth' });
      announceA11y(`Loaded ${DAY_NAMES[day]} rotation (${def.label}) into Goal Tracker.`);
    });
  });

  // ---- Interactive Session & Walk Timer ----
  const timerReadout = document.getElementById('timerReadout');
  const timerLabel = document.getElementById('timerLabel');
  const btnTimerToggle = document.getElementById('btnTimerToggle');
  const btnTimerReset = document.getElementById('btnTimerReset');
  const timerPresets = document.querySelectorAll('.timer-preset');

  let timerBaseSec = 2100;
  let timerRemSec = 2100;
  let timerInterval = null;

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${pad2(m)}:${pad2(s)}`;
  }

  function renderTimer() {
    if (timerReadout) timerReadout.textContent = formatTimer(timerRemSec);
    if (btnTimerToggle) btnTimerToggle.textContent = timerInterval ? 'Pause Timer' : (timerRemSec === 0 ? 'Restart' : 'Start Timer');
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    renderTimer();
  }

  timerPresets.forEach(btn => {
    btn.addEventListener('click', () => {
      stopTimer();
      timerPresets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      timerBaseSec = parseInt(btn.dataset.seconds || '2100', 10);
      timerRemSec = timerBaseSec;
      if (timerLabel) timerLabel.textContent = btn.dataset.label || '';
      renderTimer();
    });
  });

  if (btnTimerToggle) {
    btnTimerToggle.addEventListener('click', () => {
      if (timerInterval) {
        stopTimer();
        announceA11y('Timer paused.');
        return;
      }
      if (timerRemSec <= 0) timerRemSec = timerBaseSec;
      timerInterval = setInterval(() => {
        timerRemSec = Math.max(0, timerRemSec - 1);
        renderTimer();
        if (timerRemSec === 0) {
          stopTimer();
          if (navigator.vibrate) navigator.vibrate([100, 60, 100]);
          announceA11y('Session timer complete!');
        }
      }, 1000);
      renderTimer();
      announceA11y('Timer started.');
    });
  }

  if (btnTimerReset) {
    btnTimerReset.addEventListener('click', () => {
      stopTimer();
      timerRemSec = timerBaseSec;
      renderTimer();
      announceA11y('Timer reset.');
    });
  }

  // ---- Morning Weigh-In & 2–3 Week Trend Adjuster ----
  const weighinForm = document.getElementById('weighinForm');
  const weighinDate = document.getElementById('weighinDate');
  const weighinKg = document.getElementById('weighinKg');
  const weighinRunDown = document.getElementById('weighinRunDown');
  const weighinError = document.getElementById('weighinError');
  const weighinHistory = document.getElementById('weighinHistory');
  const trendAdviceBox = document.getElementById('trendAdviceBox');
  const weighinTrendBadge = document.getElementById('weighinTrendBadge');

  function loadWeighins() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE.weighins)) || [];
      return Array.isArray(arr) ? arr.sort((a, b) => a.date.localeCompare(b.date)) : [];
    } catch { return []; }
  }
  function saveWeighins(arr) {
    localStorage.setItem(STORE.weighins, JSON.stringify(arr));
  }

  let weighins = loadWeighins();
  if (weighinDate && !weighinDate.value) weighinDate.value = getTodayISO();

  function renderWeighins() {
    if (!weighinHistory || !trendAdviceBox || !weighinTrendBadge) return;

    if (weighins.length === 0) {
      weighinTrendBadge.textContent = 'Baseline: 68.0 kg';
      trendAdviceBox.className = 'trend-advice-box';
      trendAdviceBox.innerHTML = '<strong>Decision Rule:</strong> Target <b>0.4–1.0 kg/week</b>. Log at least 2 weigh-ins (ideally 2–3 weeks) to compute your live rate.';
      weighinHistory.innerHTML = '';
      return;
    }

    const latest = weighins[weighins.length - 1];
    weighinTrendBadge.textContent = `Latest: ${latest.kg.toFixed(1)} kg`;

    if (weighins.length >= 2) {
      // Judge by the 2-3 week (21-day) window when available, otherwise full span
      const windowCutoff = addDaysISO(latest.date, -21);
      const recentWindow = weighins.filter(w => w.date >= windowCutoff);
      const recentSpan = recentWindow.length >= 2
        ? diffDaysISO(recentWindow[0].date, latest.date)
        : 0;
      const anchor = recentSpan >= 7 ? recentWindow[0] : weighins[0];
      const days = Math.max(1, diffDaysISO(anchor.date, latest.date));
      const totalLoss = anchor.kg - latest.kg;
      const weeklyRate = (totalLoss / days) * 7;
      const rateFmt = weeklyRate.toFixed(2);
      const monNote = getDayKey(latest.date) === 'mon'
        ? ' (Monday fast-low: compare Monday to Monday)'
        : '';

      if (latest.runDown || (days >= 7 && weeklyRate > 1.0)) {
        trendAdviceBox.className = 'trend-advice-box status-fast';
        trendAdviceBox.innerHTML = `<strong>Rate: ${rateFmt} kg/wk (${days}d trend) · Too fast or run down:</strong> Add back <b>~100 kcal</b>, and skip this week's Sunday fast if you still feel run down.${monNote}`;
      } else if (weeklyRate < 0.4 && days >= 7) {
        trendAdviceBox.className = 'trend-advice-box status-slow';
        trendAdviceBox.innerHTML = `<strong>Rate: ${rateFmt} kg/wk (${days}d trend) · Under 0.4 kg/wk:</strong> Trim <b>~100 kcal</b> (e.g., 1 roti or the nuts).${monNote}`;
      } else if (days < 7) {
        trendAdviceBox.className = 'trend-advice-box status-good';
        trendAdviceBox.innerHTML = `<strong>Early reading (${days}d span, ${totalLoss >= 0 ? '-' : '+'}${Math.abs(totalLoss).toFixed(1)} kg):</strong> Keep tracking for 2–3 weeks; compare Monday with Monday.`;
      } else {
        trendAdviceBox.className = 'trend-advice-box status-good';
        trendAdviceBox.innerHTML = `<strong>Rate: ${rateFmt} kg/wk (${days}d trend) · In target (0.4–1.0 kg/wk):</strong> Keep the 1,450 kcal + Sunday fast plan as it is.${monNote}`;
      }
    } else if (latest.runDown) {
      trendAdviceBox.className = 'trend-advice-box status-fast';
      trendAdviceBox.innerHTML = `<strong>Logged ${latest.kg.toFixed(1)} kg · Feeling run down:</strong> Add back <b>~100 kcal</b> and skip this week's Sunday fast if you still feel run down.`;
    } else {
      trendAdviceBox.className = 'trend-advice-box';
      trendAdviceBox.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = `Logged ${latest.kg.toFixed(1)} kg on ${latest.date}. `;
      trendAdviceBox.appendChild(strong);
      trendAdviceBox.appendChild(document.createTextNode('Add a second morning weigh-in to compute your weekly loss pace.'));
    }

    weighinHistory.textContent = '';
    [...weighins].reverse().slice(0, 8).forEach(w => {
      const row = document.createElement('div');
      row.className = 'wi-row';

      const dateSpan = document.createElement('span');
      dateSpan.textContent = w.date + ' ';
      if (getDayKey(w.date) === 'mon') {
        const tag = document.createElement('span');
        tag.className = 'wi-mon-tag';
        tag.textContent = 'MON FAST-LOW';
        dateSpan.appendChild(tag);
      }

      const valSpan = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = `${w.kg.toFixed(1)} kg`;
      valSpan.appendChild(b);
      if (w.runDown) valSpan.appendChild(document.createTextNode(' · run down'));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'wi-del-btn';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Delete weigh-in ${w.date}`);
      delBtn.addEventListener('click', () => {
        weighins = weighins.filter(item => item.date !== w.date);
        saveWeighins(weighins);
        renderWeighins();
        announceA11y(`Removed weigh-in for ${w.date}.`);
      });

      row.appendChild(dateSpan);
      row.appendChild(valSpan);
      row.appendChild(delBtn);
      weighinHistory.appendChild(row);
    });
  }

  if (weighinForm) {
    weighinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const dateVal = weighinDate?.value;
      const kgVal = parseFloat(weighinKg?.value);
      if (!dateVal || isNaN(kgVal) || kgVal < 35 || kgVal > 200) {
        if (weighinError) {
          weighinError.textContent = 'Enter a valid date and morning weight between 35 and 200 kg.';
          weighinError.hidden = false;
        }
        return;
      }
      if (weighinError) weighinError.hidden = true;
      const runDown = Boolean(weighinRunDown?.checked);
      weighins = weighins.filter(w => w.date !== dateVal);
      weighins.push({ date: dateVal, kg: Math.round(kgVal * 10) / 10, runDown });
      weighins.sort((a, b) => a.date.localeCompare(b.date));
      saveWeighins(weighins);
      if (weighinKg) weighinKg.value = '';
      if (weighinRunDown) weighinRunDown.checked = false;
      renderWeighins();
      announceA11y(`Logged ${kgVal.toFixed(1)} kg for ${dateVal}.`);
    });
  }

  // Initial render + 30s clock refresh + Settings sync hook
  window.__refreshGoalTracker = renderAllGoalUI;
  window.__reloadGoalTrackerFromStorage = () => {
    habitsMap = loadHabitsMap();
    goalPrefs = loadGoalPrefs();
    weighins = loadWeighins();
    renderAllGoalUI();
    renderWeighins();
  };
  renderAllGoalUI();
  renderTimer();
  renderWeighins();
  setInterval(renderFastingClock, 30000);
})();
