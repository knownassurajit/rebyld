/* ================================================================
   rebyld. — Application Logic
   1,450 kcal Fat-Loss & 12/12 Fasting Performance System
   
   Storage Model:
   - localStorage  → profile, targets, habits, workout logs, completion,
                     circuit config, water tracking (persists across reloads)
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
  water: 'rebyld_water_v1',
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
  workoutCompleted: 'rebyld_workout_completed_v1',
  circuitConfig: 'rebyld_circuit_config_v1',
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
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE.profile));
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
  } catch {
    return null;
  }
}

function saveProfile(data) {
  localStorage.setItem(STORE.profile, JSON.stringify(data));
}

function applyProfileToUI(profile) {
  const nameEl = document.querySelector('.hero-name');
  if (nameEl) {
    if (profile && !profile.skipped && typeof profile.name === 'string' && profile.name.trim()) {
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

function revealActiveContainers(root) {
  if (!root) return;
  if (root.classList && root.classList.contains('reveal')) {
    root.classList.add('in');
  }
  root.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
}

function scrollTabIntoViewHorizontally(scroller, tab, allowVertical = false) {
  if (!scroller || !tab) return;
  const sRect = scroller.getBoundingClientRect();
  const tRect = tab.getBoundingClientRect();
  if (sRect.width > 0 && tRect.width > 0) {
    if (tRect.left < sRect.left) {
      scroller.scrollLeft -= (sRect.left - tRect.left) + 8;
    } else if (tRect.right > sRect.right) {
      scroller.scrollLeft += (tRect.right - sRect.right) + 8;
    }
  }
  if (allowVertical && typeof tab.scrollIntoView === 'function') {
    try {
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
    } catch {
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
}

// ================================================================
// SCROLL REVEAL ANIMATIONS
// ================================================================
const revealEls = document.querySelectorAll('.reveal');
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  revealEls.forEach(el => el.classList.add('in'));
} else {
  const rIo = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rIo.unobserve(e.target); } });
  }, { threshold: 0.02 });
  revealEls.forEach(el => rIo.observe(el));

  // Safety pass so visible panels/sections are never stuck at opacity: 0
  const ensureVisibleReveals = () => {
    document.querySelectorAll('section.block:not(.section-hidden) .reveal:not(.in)').forEach(el => {
      const hiddenParent = el.closest('.plan-group:not(.active), .day-panel:not(.active), .workout-panel:not(.active)');
      if (hiddenParent) return;
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight + 120 && rect.bottom > -120) {
        el.classList.add('in');
        rIo.unobserve(el);
      }
    });
  };
  window.addEventListener('scroll', ensureVisibleReveals, { passive: true });
  window.addEventListener('hashchange', ensureVisibleReveals);
  requestAnimationFrame(ensureVisibleReveals);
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
    if (panel) {
      panel.classList.add('active');
      revealActiveContainers(panel);
    }
  }
  revealActiveContainers(document.querySelector(`.plan-group.active`));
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
  if (panel) {
    panel.classList.add('active');
    revealActiveContainers(panel);
  }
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
  if (panel) {
    panel.classList.add('active');
    revealActiveContainers(panel);
  }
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
    if (panel) {
      panel.classList.add('active');
      revealActiveContainers(panel);
    }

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
const workoutDayTabsScroller = document.getElementById('dayTabs');
function activateWorkoutDayTab(tab, shouldFocus = false, userTriggered = true) {
  workoutDayTabs.forEach(t => {
    const selected = t === tab;
    t.classList.toggle('active', selected);
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll('.workout-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById(tab.dataset.target);
  if (panel) {
    panel.classList.add('active');
    revealActiveContainers(panel);
  }
  document.querySelectorAll('.btn-workout-reset').forEach(btn => {
    if (panel && btn.dataset.panelId === panel.id) {
      btn.id = 'btnWorkoutResetDay';
    } else if (btn.id === 'btnWorkoutResetDay') {
      btn.removeAttribute('id');
    }
  });
  scrollTabIntoViewHorizontally(workoutDayTabsScroller, tab, userTriggered);
  if (typeof window.__applyWorkoutFilter === 'function') {
    window.__applyWorkoutFilter();
  }
  if (shouldFocus) tab.focus();
}

workoutDayTabs.forEach((tab, idx) => {
  tab.tabIndex = tab.classList.contains('active') ? 0 : -1;
  tab.addEventListener('click', () => activateWorkoutDayTab(tab, false, true));
  tab.addEventListener('keydown', (e) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % workoutDayTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + workoutDayTabs.length) % workoutDayTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = workoutDayTabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      activateWorkoutDayTab(workoutDayTabs[nextIdx], true, true);
    }
  });
});

// Initial tab horizontal alignment & active panel reveal without vertical scroll jump
const initialActiveDayTab = workoutDayTabs.find(t => t.classList.contains('active')) || workoutDayTabs[0];
if (initialActiveDayTab) {
  scrollTabIntoViewHorizontally(workoutDayTabsScroller, initialActiveDayTab, false);
  const initialPanel = document.getElementById(initialActiveDayTab.dataset.target);
  if (initialPanel) revealActiveContainers(initialPanel);
}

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
// FLUID TRACKING SYSTEM (localStorage per date — persists across reload)
// ================================================================
const waterFill = document.getElementById('waterFill');
const waterLoggedVal = document.getElementById('waterLoggedVal');
const waterTotalText = document.getElementById('waterTotalText');
const waterItems = document.querySelectorAll('.water-slots .ws-item');
const inputWaterCustom = document.getElementById('inputWaterCustom');
const waterCustomError = document.getElementById('waterCustomError');

window.__waterGoalMl = window.__waterGoalMl || 3500;

function sanitizeWaterMapObj(raw) {
  const out = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const dateKey of Object.keys(raw)) {
    if (dateKey === '__proto__' || dateKey === 'constructor' || dateKey === 'prototype') continue;
    if (!isValidISODate(dateKey)) continue;
    const entry = raw[dateKey];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rawCustom = Number(entry.customMl);
    const customMl = Number.isFinite(rawCustom) ? Math.max(0, Math.min(20000, Math.round(rawCustom))) : 0;
    const rawSlots = Array.isArray(entry.slots) ? entry.slots : [];
    const slots = [...new Set(
      rawSlots.map(n => Number(n)).filter(n => Number.isInteger(n) && n >= 0 && n < waterItems.length)
    )].sort((a, b) => a - b);
    Object.defineProperty(out, dateKey, {
      value: { customMl, slots },
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return out;
}

function loadWaterMap() {
  const raw = localStorage.getItem(STORE.water);
  if (raw !== null) {
    try {
      return sanitizeWaterMapObj(JSON.parse(raw));
    } catch {
      return Object.create(null);
    }
  }
  // One-time migration from legacy sessionStorage keys
  const migrated = Object.create(null);
  let legacyCustom = 0;
  let legacySlots = [];
  try {
    const cRaw = ssGet(STORE.waterCustom, STORE.waterCustomLegacy);
    const parsedC = parseInt(cRaw || '0', 10);
    if (Number.isFinite(parsedC) && parsedC > 0) {
      legacyCustom = Math.min(20000, parsedC);
    }
    const sRaw = ssGet(STORE.waterSlots, STORE.waterSlotsLegacy);
    const parsedS = sRaw ? JSON.parse(sRaw) : [];
    if (Array.isArray(parsedS)) {
      legacySlots = [...new Set(parsedS.filter(n => Number.isInteger(n) && n >= 0 && n < waterItems.length))];
    }
  } catch {
    legacyCustom = 0;
    legacySlots = [];
  }
  if (legacyCustom > 0 || legacySlots.length > 0) {
    const today = getTodayISO();
    Object.defineProperty(migrated, today, {
      value: { customMl: legacyCustom, slots: legacySlots },
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  localStorage.setItem(STORE.water, JSON.stringify(migrated));
  return migrated;
}

let waterMap = loadWaterMap();

function saveWaterMap() {
  localStorage.setItem(STORE.water, JSON.stringify(waterMap));
}

function getWaterEntryForDate(dateISO) {
  const entry = waterMap && Object.hasOwn(waterMap, dateISO) ? waterMap[dateISO] : null;
  if (!entry) return { customMl: 0, slots: [] };
  return {
    customMl: Number.isFinite(entry.customMl) ? entry.customMl : 0,
    slots: Array.isArray(entry.slots) ? [...entry.slots] : [],
  };
}

let customWater = 0;
let checkedSlots = [];

function syncWaterSlotButtons() {
  waterItems.forEach((item, index) => {
    const isChecked = checkedSlots.includes(index);
    item.classList.toggle('checked', isChecked);
    item.setAttribute('aria-pressed', String(isChecked));
  });
}

function loadWaterForToday() {
  const today = getTodayISO();
  const entry = getWaterEntryForDate(today);
  customWater = entry.customMl;
  checkedSlots = entry.slots;
  syncWaterSlotButtons();
  updateWaterUI();
}

function persistTodayWater() {
  const today = getTodayISO();
  Object.defineProperty(waterMap, today, {
    value: {
      customMl: Math.max(0, Math.min(20000, Math.round(customWater))),
      slots: [...checkedSlots],
    },
    enumerable: true,
    configurable: true,
    writable: true,
  });
  saveWaterMap();
  ssSet(STORE.waterCustom, String(customWater));
  ssSet(STORE.waterSlots, JSON.stringify(checkedSlots));
}

waterItems.forEach((item, index) => {
  item.addEventListener('click', () => {
    const nextChecked = !item.classList.contains('checked');
    item.classList.toggle('checked', nextChecked);
    item.setAttribute('aria-pressed', String(nextChecked));
    const activeChecks = [];
    waterItems.forEach((it, idx) => {
      if (it.classList.contains('checked')) activeChecks.push(idx);
    });
    checkedSlots = activeChecks;
    persistTodayWater();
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
  if (waterLoggedVal) waterLoggedVal.textContent = liters;

  const goal = window.__waterGoalMl || 3500;
  if (waterTotalText) {
    const subSpan = waterTotalText.querySelector('span');
    if (subSpan) {
      const goalLiters = (goal / 1000).toFixed(1);
      subSpan.textContent = `logged today · ${goalLiters}L target`;
    }
  }
  const pct = Math.min((total / goal) * 100, 100);
  if (waterFill) waterFill.style.height = pct + '%';
}

function setWaterCustomError(msg) {
  if (waterCustomError) {
    waterCustomError.textContent = msg || '';
    waterCustomError.hidden = !msg;
  }
  if (inputWaterCustom) {
    inputWaterCustom.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
}

document.getElementById('btnWaterAdd250')?.addEventListener('click', () => {
  customWater += 250;
  persistTodayWater();
  updateWaterUI();
});

document.getElementById('btnWaterAdd500')?.addEventListener('click', () => {
  customWater += 500;
  persistTodayWater();
  updateWaterUI();
});

if (inputWaterCustom) {
  inputWaterCustom.addEventListener('input', () => {
    const raw = inputWaterCustom.value.trim();
    if (!raw) {
      setWaterCustomError('');
      return;
    }
    if (/^\d+$/.test(raw)) {
      const val = parseInt(raw, 10);
      if (val >= 1 && val <= 3000) {
        setWaterCustomError('');
      }
    }
  });
}

document.getElementById('btnWaterCustomLog')?.addEventListener('click', () => {
  const raw = inputWaterCustom ? inputWaterCustom.value.trim() : '';
  const val = /^\d+$/.test(raw) ? parseInt(raw, 10) : NaN;
  if (!Number.isInteger(val) || val < 1 || val > 3000) {
    setWaterCustomError('Enter a valid amount between 1 and 3000 ml.');
    inputWaterCustom?.focus();
    announceA11y('Enter a valid water amount between 1 and 3000 ml.');
    return;
  }
  setWaterCustomError('');
  customWater += val;
  persistTodayWater();
  inputWaterCustom.value = '';
  updateWaterUI();
  announceA11y(`Logged ${val} ml water.`);
});

document.getElementById('btnWaterReset')?.addEventListener('click', () => {
  customWater = 0;
  checkedSlots = [];
  setWaterCustomError('');
  if (inputWaterCustom) inputWaterCustom.value = '';
  persistTodayWater();
  syncWaterSlotButtons();
  updateWaterUI();
  announceA11y('Water log reset for today.');
});

window.__refreshWaterForToday = loadWaterForToday;
window.__reloadWaterFromStorage = () => {
  waterMap = loadWaterMap();
  loadWaterForToday();
};

loadWaterForToday();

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

  if (typeof window.__applyWorkoutFilter === 'function') {
    window.__applyWorkoutFilter();
  }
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
  const burnAdvisory = document.getElementById('marathonBurnAdvisory');
  if (burnAdvisory) {
    burnAdvisory.hidden = (level !== 'burn');
  }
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
// PER-DATE EXERCISE COMPLETION TRACKING (localStorage — persists)
// ================================================================
function sanitizeWorkoutCompletedMapObj(raw) {
  const out = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const dateKey of Object.keys(raw)) {
    if (dateKey === '__proto__' || dateKey === 'constructor' || dateKey === 'prototype') continue;
    if (!isValidISODate(dateKey)) continue;
    const arr = raw[dateKey];
    if (!Array.isArray(arr)) continue;
    const clean = [...new Set(arr.filter(id => typeof id === 'string' && id.length > 0 && id.length <= 120))];
    if (clean.length > 0) {
      Object.defineProperty(out, dateKey, {
        value: clean,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  return out;
}

function mapLegacyCompletedArrayToDateMap(ids, logsObj = null) {
  const out = Object.create(null);
  const addIdForDate = (dateISO, exId) => {
    if (!isValidISODate(dateISO) || !exId) return;
    if (!Object.hasOwn(out, dateISO)) {
      Object.defineProperty(out, dateISO, {
        value: [],
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    if (!out[dateISO].includes(exId)) {
      out[dateISO].push(exId);
    }
  };

  if (Array.isArray(ids)) {
    const today = getTodayISO();
    ids.forEach((exId) => {
      if (typeof exId !== 'string' || !exId) return;
      const el = document.querySelector(`.workout-panel [data-ex-id="${CSS.escape(exId)}"]`);
      const panel = el?.closest('.workout-panel');
      const dateISO = panel ? getPanelDateISO(panel) : today;
      addIdForDate(dateISO, exId);
    });
  }

  if (logsObj && typeof logsObj === 'object') {
    const dayToPanel = { mon: 'd1', tue: 'd2', wed: 'd3', thu: 'd4', fri: 'd5', sat: 'd6', sun: 'd7' };
    for (const dateISO of Object.keys(logsObj)) {
      if (!isValidISODate(dateISO)) continue;
      const panelId = dayToPanel[getDayKey(dateISO)];
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) continue;
      const dayLogs = logsObj[dateISO];
      if (!dayLogs || typeof dayLogs !== 'object') continue;
      for (const logKey of Object.keys(dayLogs)) {
        const entry = dayLogs[logKey];
        const sets = Array.isArray(entry?.sets) ? entry.sets : [];
        const completed = Array.isArray(entry?.completed) ? entry.completed : sets.map(r => r > 0);
        const completedCount = completed.filter(Boolean).length;
        if (completedCount > 0) {
          panel.querySelectorAll(`[data-log-key="${CSS.escape(logKey)}"], [data-ex-id="${CSS.escape(logKey)}"]`).forEach((el) => {
            if (el.dataset.exId) addIdForDate(dateISO, el.dataset.exId);
          });
        }
      }
    }
  }
  return out;
}

function loadWorkoutCompletedMap() {
  const raw = localStorage.getItem(STORE.workoutCompleted);
  if (raw !== null) {
    try {
      return sanitizeWorkoutCompletedMapObj(JSON.parse(raw));
    } catch {
      return Object.create(null);
    }
  }
  // Deterministic one-time migration ONLY when rebyld_workout_completed_v1 is absent
  let legacyIds = [];
  try {
    const legacyRaw = localStorage.getItem(STORE.completed)
      ?? ssGet(STORE.completed, STORE.completedLegacy);
    const parsed = legacyRaw ? JSON.parse(legacyRaw) : [];
    if (Array.isArray(parsed)) legacyIds = parsed;
  } catch {
    legacyIds = [];
  }
  let initialLogs = null;
  try {
    const rawLogs = localStorage.getItem(STORE.workoutLogs);
    initialLogs = rawLogs ? JSON.parse(rawLogs) : null;
  } catch {
    initialLogs = null;
  }
  const migrated = mapLegacyCompletedArrayToDateMap(legacyIds, initialLogs);
  localStorage.setItem(STORE.workoutCompleted, JSON.stringify(migrated));
  return migrated;
}

let workoutCompletedMap = loadWorkoutCompletedMap();

function saveWorkoutCompletedMap() {
  localStorage.setItem(STORE.workoutCompleted, JSON.stringify(workoutCompletedMap));
}

function getWorkoutCompletedSet(dateISO) {
  if (!dateISO || !Object.hasOwn(workoutCompletedMap, dateISO)) return new Set();
  return new Set(workoutCompletedMap[dateISO]);
}

function isExerciseCompleted(dateISO, exId) {
  if (!dateISO || !exId || !Object.hasOwn(workoutCompletedMap, dateISO)) return false;
  return workoutCompletedMap[dateISO].includes(exId);
}

function setExerciseCompletedForDate(dateISO, exId, isDone) {
  if (!dateISO || !exId || !isValidISODate(dateISO)) return false;
  const set = getWorkoutCompletedSet(dateISO);
  const had = set.has(exId);
  if (isDone) set.add(exId);
  else set.delete(exId);
  if (set.size > 0) {
    Object.defineProperty(workoutCompletedMap, dateISO, {
      value: [...set],
      enumerable: true,
      configurable: true,
      writable: true,
    });
  } else if (Object.hasOwn(workoutCompletedMap, dateISO)) {
    delete workoutCompletedMap[dateISO];
  }
  saveWorkoutCompletedMap();
  return had !== isDone;
}

function syncElementCompletionAttrs(el, isDone) {
  el.classList.toggle('completed', isDone);
  const exTitle = el.dataset.exName || el.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
  el.querySelectorAll('.ex-complete-btn').forEach(btn => {
    btn.setAttribute('aria-pressed', String(isDone));
    btn.setAttribute('aria-label', isDone ? `Mark ${exTitle} incomplete` : `Mark ${exTitle} complete`);
  });
}

function resolveDateISOForExElement(el, explicitDateISO = null) {
  if (explicitDateISO && isValidISODate(explicitDateISO)) return explicitDateISO;
  const panel = el?.closest('.workout-panel');
  return panel ? getPanelDateISO(panel) : getTodayISO();
}

function markExerciseComplete(exId, forceToggle = false, explicitDateISO = null) {
  if (!exId) return false;
  const matchingEls = [...document.querySelectorAll(`.workout-panel [data-ex-id="${CSS.escape(exId)}"]`)];
  const dateISO = resolveDateISOForExElement(matchingEls[0], explicitDateISO);
  const currentlyDone = isExerciseCompleted(dateISO, exId);
  const nextDone = forceToggle ? !currentlyDone : true;

  setExerciseCompletedForDate(dateISO, exId, nextDone);
  if (typeof hideWorkoutUndoBar === 'function') hideWorkoutUndoBar();

  matchingEls.forEach(el => {
    el.classList.remove('just-completed');
    syncElementCompletionAttrs(el, nextDone);
    if (nextDone) {
      el.classList.add('just-completed');
      setTimeout(() => el.classList.remove('just-completed'), 600);
    }
  });

  updateDayTabCompletion();
  if (typeof applyWorkoutFilter === 'function') applyWorkoutFilter();
  return nextDone;
}

function updateDayTabCompletion() {
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const dateISO = getPanelDateISO(panel);
    const completedSet = getWorkoutCompletedSet(dateISO);
    const allExercises = panel.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]');
    const totalCount = allExercises.length;
    let completedCount = 0;

    allExercises.forEach(row => {
      const isDone = completedSet.has(row.dataset.exId);
      if (isDone) completedCount++;
      syncElementCompletionAttrs(row, isDone);
    });

    const tabTarget = panel.id;
    const dayTab = document.querySelector(`.day-tab[data-target="${tabTarget}"]`);
    if (dayTab) {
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
  workoutCompletedMap = loadWorkoutCompletedMap();
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const dateISO = getPanelDateISO(panel);
    const completedSet = getWorkoutCompletedSet(dateISO);
    panel.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]').forEach(el => {
      el.classList.remove('just-completed');
      syncElementCompletionAttrs(el, completedSet.has(el.dataset.exId));
    });
  });
  updateDayTabCompletion();
  if (typeof applyWorkoutFilter === 'function') applyWorkoutFilter();
}

// ================================================================
// CONFIGURABLE DAILY CIRCUIT & PER-CALENDAR-DATE SET/REP LOGGING
// (localStorage — persists across reloads)
// ================================================================
const LOG_UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CIRCUIT_KEYS = ['foundation_pullups', 'foundation_pushups', 'foundation_squats'];
const CIRCUIT_META = {
  foundation_pullups: {
    key: 'foundation_pullups',
    label: 'Pull-ups',
    defaultSets: 3,
    defaultReps: 5,
    capMin: 10,
    capMax: 15,
    capText: 'Target cap: 10–15',
  },
  foundation_pushups: {
    key: 'foundation_pushups',
    label: 'Push-ups',
    defaultSets: 4,
    defaultReps: 10,
    capMin: 40,
    capMax: 50,
    capText: 'Target cap: 40–50',
  },
  foundation_squats: {
    key: 'foundation_squats',
    label: 'Squats',
    defaultSets: 3,
    defaultReps: 20,
    capMin: 50,
    capMax: 60,
    capText: 'Target cap: 50–60',
  },
};

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeCircuitConfigObj(raw) {
  const out = Object.create(null);
  for (const key of CIRCUIT_KEYS) {
    const meta = CIRCUIT_META[key];
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) && Object.hasOwn(raw, key) ? raw[key] : null;
    const targetSets = src && Number.isFinite(Number(src.targetSets))
      ? clampInt(src.targetSets, 1, 20, meta.defaultSets)
      : meta.defaultSets;
    const targetReps = src && Number.isFinite(Number(src.targetReps))
      ? clampInt(src.targetReps, 1, 500, meta.defaultReps)
      : meta.defaultReps;
    Object.defineProperty(out, key, {
      value: { targetSets, targetReps },
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return out;
}

function loadCircuitConfig() {
  try {
    const raw = localStorage.getItem(STORE.circuitConfig);
    return sanitizeCircuitConfigObj(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeCircuitConfigObj(null);
  }
}

let circuitConfig = loadCircuitConfig();

function saveCircuitConfig() {
  localStorage.setItem(STORE.circuitConfig, JSON.stringify(circuitConfig));
}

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
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const isCircuit = CIRCUIT_KEYS.includes(logKey);
      const maxLen = isCircuit ? 20 : 100;

      const rawSets = Array.isArray(entry.sets) ? entry.sets : [];
      const rawCompleted = Array.isArray(entry.completed) ? entry.completed : null;
      const paired = [];
      for (let i = 0; i < rawSets.length && paired.length < maxLen; i++) {
        const n = rawSets[i];
        if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 500) {
          paired.push({
            reps: n,
            done: rawCompleted ? Boolean(rawCompleted[i]) : n > 0,
          });
        }
      }
      const cleanSets = paired.map(p => p.reps);

      const hasTargetSets = typeof entry.targetSets === 'number' && Number.isInteger(entry.targetSets);
      const hasTargetReps = typeof entry.targetReps === 'number' && Number.isInteger(entry.targetReps);
      const targetSets = hasTargetSets ? clampInt(entry.targetSets, 1, 20, 3) : undefined;
      const targetReps = hasTargetReps ? clampInt(entry.targetReps, 1, 500, 10) : undefined;

      if (cleanSets.length > 0 || Number.isInteger(targetSets)) {
        const cleanCompleted = paired.map(p => p.done);
        const cleanEntry = { sets: cleanSets, completed: cleanCompleted };
        if (Number.isInteger(targetSets)) cleanEntry.targetSets = targetSets;
        if (Number.isInteger(targetReps)) cleanEntry.targetReps = targetReps;
        Object.defineProperty(cleanDay, logKey, {
          value: cleanEntry,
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
  const logKey = getExerciseLogKey(elem);
  if (CIRCUIT_KEYS.includes(logKey) && circuitConfig[logKey]) {
    return circuitConfig[logKey].targetReps;
  }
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

function getCompletedSetsAndReps(entryOrSets) {
  if (Array.isArray(entryOrSets)) {
    const totalReps = entryOrSets.reduce((acc, n) => acc + (Number.isFinite(n) ? n : 0), 0);
    return { completedSets: entryOrSets.length, completedReps: totalReps };
  }
  if (!entryOrSets || !Array.isArray(entryOrSets.sets)) {
    return { completedSets: 0, completedReps: 0 };
  }
  const sets = entryOrSets.sets;
  const completed = Array.isArray(entryOrSets.completed)
    ? entryOrSets.completed
    : sets.map(r => r > 0);
  let completedSets = 0;
  let completedReps = 0;
  for (let i = 0; i < sets.length; i++) {
    if (completed[i] === true) {
      completedSets++;
      completedReps += Number.isFinite(sets[i]) ? sets[i] : 0;
    }
  }
  return { completedSets, completedReps };
}

function sumReps(setsOrEntry, completedArr = null) {
  if (completedArr && Array.isArray(setsOrEntry)) {
    return getCompletedSetsAndReps({ sets: setsOrEntry, completed: completedArr }).completedReps;
  }
  return getCompletedSetsAndReps(setsOrEntry).completedReps;
}

function formatSetRepCount(setCount, repCount) {
  return `${setCount} ${setCount === 1 ? 'set' : 'sets'} · ${repCount} ${repCount === 1 ? 'rep' : 'reps'}`;
}

function formatSetsSummary(setsOrEntry) {
  const { completedSets, completedReps } = getCompletedSetsAndReps(setsOrEntry);
  return formatSetRepCount(completedSets, completedReps);
}

function getLogEntryForDateAndKey(dateISO, logKey) {
  if (!dateISO || !logKey) return null;
  const day = workoutLogs[dateISO];
  const entry = day && Object.hasOwn(day, logKey) ? day[logKey] : null;
  if (!entry || !Array.isArray(entry.sets)) return null;
  const sets = [...entry.sets];
  const completed = Array.isArray(entry.completed)
    ? sets.map((_, idx) => Boolean(entry.completed[idx]))
    : sets.map(r => r > 0);
  return {
    sets,
    completed,
    targetSets: entry.targetSets,
    targetReps: entry.targetReps,
  };
}

function getSetsForDateAndKey(dateISO, logKey) {
  const entry = getLogEntryForDateAndKey(dateISO, logKey);
  return entry ? entry.sets : [];
}

function getCircuitState(dateISO, logKey) {
  const meta = CIRCUIT_META[logKey] || CIRCUIT_META.foundation_pullups;
  const cfg = circuitConfig[logKey] || { targetSets: meta.defaultSets, targetReps: meta.defaultReps };
  const dayObj = dateISO && workoutLogs[dateISO];
  const entry = dayObj && Object.hasOwn(dayObj, logKey) ? dayObj[logKey] : null;

  if (entry) {
    const targetSets = clampInt(entry.targetSets ?? cfg.targetSets, 1, 20, cfg.targetSets);
    const targetReps = clampInt(entry.targetReps ?? cfg.targetReps, 1, 500, cfg.targetReps);
    const rawSets = Array.isArray(entry.sets) ? entry.sets : [];
    const rawComp = Array.isArray(entry.completed) ? entry.completed : rawSets.map(r => r > 0);
    const sets = [];
    const completed = [];
    for (let i = 0; i < targetSets; i++) {
      sets.push(i < rawSets.length && Number.isInteger(rawSets[i]) ? clampInt(rawSets[i], 0, 500, targetReps) : targetReps);
      completed.push(i < rawComp.length ? Boolean(rawComp[i]) : false);
    }
    const { completedSets, completedReps } = getCompletedSetsAndReps({ sets, completed });
    return {
      logKey,
      dateISO,
      meta,
      targetSets,
      targetReps,
      sets,
      completed,
      completedSets,
      completedReps,
      exceedsCap: completedReps > meta.capMax,
      hasSavedEntry: true,
    };
  }

  const targetSets = clampInt(cfg.targetSets, 1, 20, meta.defaultSets);
  const targetReps = clampInt(cfg.targetReps, 1, 500, meta.defaultReps);
  return {
    logKey,
    dateISO,
    meta,
    targetSets,
    targetReps,
    sets: Array(targetSets).fill(targetReps),
    completed: Array(targetSets).fill(false),
    completedSets: 0,
    completedReps: 0,
    exceedsCap: false,
    hasSavedEntry: false,
  };
}

function getPreviousSessionForKey(logKey, activeDateISO) {
  if (!logKey || !activeDateISO) return null;
  const priorDates = Object.keys(workoutLogs)
    .filter(d => isValidISODate(d) && d < activeDateISO)
    .sort((a, b) => b.localeCompare(a));

  for (const d of priorDates) {
    const entry = getLogEntryForDateAndKey(d, logKey);
    if (entry) {
      const { completedSets, completedReps } = getCompletedSetsAndReps(entry);
      if (completedSets > 0 || entry.sets.length > 0) {
        return { date: d, sets: entry.sets, completed: entry.completed, totalReps: completedReps };
      }
    }
  }
  return null;
}

function syncCircuitAutoCompletion(dateISO, logKey, completedArr, targetSets) {
  if (!dateISO || !CIRCUIT_KEYS.includes(logKey)) return;
  const dayToPanel = { mon: 'd1', tue: 'd2', wed: 'd3', thu: 'd4', fri: 'd5', sat: 'd6', sun: 'd7' };
  const panelId = dayToPanel[getDayKey(dateISO)];
  const panel = panelId ? document.getElementById(panelId) : null;
  if (!panel) return;
  const completedSets = completedArr.filter(Boolean).length;
  if (completedSets === targetSets && targetSets > 0) {
    panel.querySelectorAll(`.wu-item[data-log-key="${CSS.escape(logKey)}"]`).forEach(el => {
      if (el.dataset.exId) setExerciseCompletedForDate(dateISO, el.dataset.exId, true);
    });
  } else if (completedSets === 0) {
    panel.querySelectorAll(`.wu-item[data-log-key="${CSS.escape(logKey)}"]`).forEach(el => {
      if (el.dataset.exId) setExerciseCompletedForDate(dateISO, el.dataset.exId, false);
    });
  }
}

function setSetsForDateAndKey(dateISO, logKey, setsArray, exId = null, completedArray = null, extraConfig = null) {
  if (!dateISO || !logKey || LOG_UNSAFE_KEYS.has(dateISO) || LOG_UNSAFE_KEYS.has(logKey)) return;
  const isCircuit = CIRCUIT_KEYS.includes(logKey);
  const maxLen = isCircuit ? 20 : 100;
  const cleanSets = (Array.isArray(setsArray) ? setsArray : [])
    .map(n => Math.round(Number(n)))
    .filter(n => Number.isInteger(n) && n >= 0 && n <= 500)
    .slice(0, maxLen);

  const cleanCompleted = Array.isArray(completedArray)
    ? cleanSets.map((_, idx) => Boolean(completedArray[idx]))
    : cleanSets.map(r => r > 0);

  if (typeof hideWorkoutUndoBar === 'function') hideWorkoutUndoBar();

  if (cleanSets.length > 0 || (extraConfig && Number.isInteger(extraConfig.targetSets))) {
    if (!workoutLogs[dateISO] || typeof workoutLogs[dateISO] !== 'object') {
      Object.defineProperty(workoutLogs, dateISO, {
        value: Object.create(null),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    const payload = { sets: cleanSets, completed: cleanCompleted };
    if (extraConfig && Number.isInteger(extraConfig.targetSets)) {
      payload.targetSets = clampInt(extraConfig.targetSets, 1, 20, 3);
    }
    if (extraConfig && Number.isInteger(extraConfig.targetReps)) {
      payload.targetReps = clampInt(extraConfig.targetReps, 1, 500, 10);
    }
    Object.defineProperty(workoutLogs[dateISO], logKey, {
      value: payload,
      enumerable: true,
      configurable: true,
      writable: true,
    });
    if (isCircuit) {
      syncCircuitAutoCompletion(dateISO, logKey, cleanCompleted, payload.targetSets || cleanSets.length);
    } else if (exId) {
      const doneCount = cleanCompleted.filter(Boolean).length;
      if (doneCount > 0) setExerciseCompletedForDate(dateISO, exId, true);
      else setExerciseCompletedForDate(dateISO, exId, false);
    }
  } else {
    if (workoutLogs[dateISO] && Object.hasOwn(workoutLogs[dateISO], logKey)) {
      delete workoutLogs[dateISO][logKey];
      if (Object.keys(workoutLogs[dateISO]).length === 0) {
        delete workoutLogs[dateISO];
      }
    }
    if (isCircuit) {
      syncCircuitAutoCompletion(dateISO, logKey, [], 1);
    } else if (exId) {
      setExerciseCompletedForDate(dateISO, exId, false);
    }
  }

  saveWorkoutLogs();
  refreshWorkoutLogsUI({ skipCardRebuild: true, targetDateISO: dateISO, targetLogKey: logKey });
  if (typeof window.__refreshGoalCircuitAndLiveLogs === 'function') {
    window.__refreshGoalCircuitAndLiveLogs(dateISO, logKey);
  }
}

function updateCircuitExercise(dateISO, logKey, updaterFn, options = {}) {
  if (!dateISO || !CIRCUIT_KEYS.includes(logKey)) return;
  const prev = getCircuitState(dateISO, logKey);
  const next = updaterFn({
    ...prev,
    sets: [...prev.sets],
    completed: [...prev.completed],
  });
  if (!next) return;

  const targetSets = clampInt(next.targetSets, 1, 20, prev.targetSets);
  const targetReps = clampInt(next.targetReps, 1, 500, prev.targetReps);

  const sets = [];
  const completed = [];
  for (let i = 0; i < targetSets; i++) {
    const isDone = i < next.completed.length ? Boolean(next.completed[i]) : false;
    let repsVal = i < next.sets.length ? clampInt(next.sets[i], 0, 500, targetReps) : targetReps;
    if (!isDone && next.syncUncompletedReps) {
      repsVal = targetReps;
    }
    sets.push(repsVal);
    completed.push(isDone);
  }

  if (options.updateDefaultConfig !== false) {
    circuitConfig[logKey] = { targetSets, targetReps };
    saveCircuitConfig();
  }

  if (typeof hideWorkoutUndoBar === 'function') hideWorkoutUndoBar();

  if (!workoutLogs[dateISO] || typeof workoutLogs[dateISO] !== 'object') {
    Object.defineProperty(workoutLogs, dateISO, {
      value: Object.create(null),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  Object.defineProperty(workoutLogs[dateISO], logKey, {
    value: { sets, completed, targetSets, targetReps },
    enumerable: true,
    configurable: true,
    writable: true,
  });

  syncCircuitAutoCompletion(dateISO, logKey, completed, targetSets);
  saveWorkoutLogs();

  const updatedState = getCircuitState(dateISO, logKey);
  document.querySelectorAll(`.circuit-tracker-card[data-log-key="${CSS.escape(logKey)}"][data-date-iso="${CSS.escape(dateISO)}"]`).forEach((card) => {
    syncCircuitCardDOM(card, updatedState, {
      revealRestChip: options.revealRestChip && card === options.sourceCard,
    });
  });

  if (options.updateDefaultConfig !== false) {
    document.querySelectorAll(`.circuit-tracker-card[data-log-key="${CSS.escape(logKey)}"]`).forEach((card) => {
      const cardISO = card.dataset.dateIso;
      if (!cardISO || cardISO === dateISO) return;
      if (!Object.hasOwn(workoutLogs[cardISO] || {}, logKey)) {
        syncCircuitCardDOM(card, getCircuitState(cardISO, logKey));
      }
    });
  }

  updateDayTabCompletion();
  if (typeof applyWorkoutFilter === 'function') applyWorkoutFilter();
  if (typeof window.__refreshGoalCircuitAndLiveLogs === 'function') {
    window.__refreshGoalCircuitAndLiveLogs(dateISO, logKey);
  }
  if (exerciseModal?.open && currentModalLogKey === logKey && currentModalDateISO === dateISO) {
    renderModalRepLogger(false);
  }
}

function buildCircuitSetRowEl(logKey, metaLabel, idx, reps, isDone) {
  const row = document.createElement('div');
  row.className = `cset-row${isDone ? ' is-done' : ''}`;
  row.dataset.setIdx = String(idx);

  const lbl = document.createElement('span');
  lbl.className = 'cset-label';
  lbl.textContent = `S${idx + 1}`;

  const inp = document.createElement('input');
  inp.type = 'number';
  inp.className = 'cset-rep-input';
  inp.min = '0';
  inp.max = '500';
  inp.step = '1';
  inp.inputMode = 'numeric';
  inp.dataset.setIdx = String(idx);
  inp.dataset.logKey = logKey;
  inp.value = String(reps);
  inp.setAttribute('aria-label', `${metaLabel} Set ${idx + 1} completed reps`);

  const doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.className = 'cset-done-btn';
  doneBtn.dataset.setIdx = String(idx);
  doneBtn.dataset.logKey = logKey;
  doneBtn.setAttribute('aria-pressed', String(isDone));
  doneBtn.setAttribute('aria-label', isDone ? `Mark ${metaLabel} Set ${idx + 1} incomplete` : `Mark ${metaLabel} Set ${idx + 1} complete`);
  doneBtn.textContent = '✓';

  row.append(lbl, inp, doneBtn);
  return row;
}

function populateCircuitCardDOM(card, state) {
  const { logKey, dateISO, meta, targetSets, targetReps, sets, completed, completedSets, completedReps, exceedsCap } = state;
  card.dataset.logKey = logKey;
  card.dataset.dateIso = dateISO;
  card.innerHTML = `
    <div class="circuit-card-head">
      <div class="circuit-title-group">
        <span class="circuit-ex-name">${meta.label}</span>
        <span class="circuit-cap-pill">${meta.capText}</span>
        <span class="circuit-cap-advisory" role="status"${exceedsCap ? '' : ' hidden'}>Above daily fatigue cap</span>
      </div>
      <div class="circuit-live-summary">
        <span class="circuit-vol-pill" data-circuit-vol>${completedSets} / ${targetSets} sets · ${completedReps} reps</span>
      </div>
    </div>
    <div class="circuit-config-row">
      <div class="circuit-stepper-group">
        <span class="circuit-stepper-lbl">Sets</span>
        <div class="circuit-stepper">
          <button type="button" class="btn-stepper" data-circuit-action="dec-sets" data-log-key="${logKey}" aria-label="Decrease ${meta.label} sets">−</button>
          <input type="number" class="circuit-num-input" data-circuit-field="targetSets" data-log-key="${logKey}" min="1" max="20" step="1" inputmode="numeric" value="${targetSets}" aria-label="${meta.label} number of sets">
          <button type="button" class="btn-stepper" data-circuit-action="inc-sets" data-log-key="${logKey}" aria-label="Increase ${meta.label} sets">+</button>
        </div>
      </div>
      <div class="circuit-stepper-group">
        <span class="circuit-stepper-lbl">Target Reps/Set</span>
        <div class="circuit-stepper">
          <button type="button" class="btn-stepper" data-circuit-action="dec-reps" data-log-key="${logKey}" aria-label="Decrease ${meta.label} target reps">−</button>
          <input type="number" class="circuit-num-input" data-circuit-field="targetReps" data-log-key="${logKey}" min="1" max="500" step="1" inputmode="numeric" value="${targetReps}" aria-label="${meta.label} target reps per set">
          <button type="button" class="btn-stepper" data-circuit-action="inc-reps" data-log-key="${logKey}" aria-label="Increase ${meta.label} target reps">+</button>
        </div>
      </div>
    </div>
    <div class="circuit-sets-list"></div>
    <div class="circuit-rest-chip-row" hidden>
      <button type="button" class="btn-circuit-rest-timer" data-seconds="75" data-label="75s Strength Set Rest (3×6)">Start 75s Rest</button>
    </div>
  `;
  const setsList = card.querySelector('.circuit-sets-list');
  for (let i = 0; i < targetSets; i++) {
    setsList.appendChild(buildCircuitSetRowEl(logKey, meta.label, i, sets[i], completed[i]));
  }
}

function syncCircuitCardDOM(card, state, options = {}) {
  if (!card) return;
  if (!card.querySelector('.circuit-sets-list')) {
    populateCircuitCardDOM(card, state);
    return;
  }

  const { logKey, dateISO, meta, targetSets, targetReps, sets, completed, completedSets, completedReps, exceedsCap } = state;
  card.dataset.dateIso = dateISO;
  card.dataset.logKey = logKey;

  const volPill = card.querySelector('[data-circuit-vol]');
  if (volPill) volPill.textContent = `${completedSets} / ${targetSets} sets · ${completedReps} reps`;

  const advisory = card.querySelector('.circuit-cap-advisory');
  if (advisory) advisory.hidden = !exceedsCap;

  const setsInput = card.querySelector('.circuit-num-input[data-circuit-field="targetSets"]');
  if (setsInput && document.activeElement !== setsInput) {
    setsInput.value = String(targetSets);
  }
  const repsInput = card.querySelector('.circuit-num-input[data-circuit-field="targetReps"]');
  if (repsInput && document.activeElement !== repsInput) {
    repsInput.value = String(targetReps);
  }

  const setsList = card.querySelector('.circuit-sets-list');
  if (setsList) {
    while (setsList.children.length > targetSets) {
      setsList.lastElementChild.remove();
    }
    for (let i = 0; i < targetSets; i++) {
      let row = setsList.children[i];
      if (!row) {
        row = buildCircuitSetRowEl(logKey, meta.label, i, sets[i], completed[i]);
        setsList.appendChild(row);
      } else {
        row.classList.toggle('is-done', Boolean(completed[i]));
        const inp = row.querySelector('.cset-rep-input');
        if (inp && document.activeElement !== inp) {
          inp.value = String(sets[i]);
        }
        const doneBtn = row.querySelector('.cset-done-btn');
        if (doneBtn) {
          doneBtn.setAttribute('aria-pressed', String(Boolean(completed[i])));
          doneBtn.setAttribute('aria-label', completed[i] ? `Mark ${meta.label} Set ${i + 1} incomplete` : `Mark ${meta.label} Set ${i + 1} complete`);
        }
      }
    }
  }

  if (options.revealRestChip) {
    const restRow = card.querySelector('.circuit-rest-chip-row');
    if (restRow) restRow.hidden = false;
  }
}

window.__renderGoalCircuitWidget = function renderGoalCircuitWidget(container, dateISO) {
  if (!container || !dateISO) return;
  const existingCards = [...container.querySelectorAll('.circuit-tracker-card')];
  if (existingCards.length !== CIRCUIT_KEYS.length || container.dataset.renderedDate !== dateISO) {
    container.dataset.renderedDate = dateISO;
    container.innerHTML = `
      <div class="goal-circuit-head">
        <div>
          <span class="goal-card-eyebrow">Daily 6:15 AM Circuit · Sets &amp; Per-Set Reps</span>
          <h3>Morning Foundation Circuit</h3>
        </div>
        <span class="goal-circuit-date-pill">${dateISO}</span>
      </div>
      <div class="goal-circuit-grid"></div>
    `;
    const grid = container.querySelector('.goal-circuit-grid');
    CIRCUIT_KEYS.forEach((logKey) => {
      const card = document.createElement('div');
      card.className = 'circuit-tracker-card';
      card.dataset.circuitMount = 'goals';
      populateCircuitCardDOM(card, getCircuitState(dateISO, logKey));
      grid.appendChild(card);
    });
  } else {
    const datePill = container.querySelector('.goal-circuit-date-pill');
    if (datePill) datePill.textContent = dateISO;
    CIRCUIT_KEYS.forEach((logKey, idx) => {
      syncCircuitCardDOM(existingCards[idx], getCircuitState(dateISO, logKey));
    });
  }
};

function updateDailyVolumeBar(panel) {
  if (!panel) return;
  const bar = panel.querySelector('.daily-volume-bar');
  if (!bar) return;

  const dateISO = getPanelDateISO(panel);
  const completedSet = getWorkoutCompletedSet(dateISO);
  const allExercises = panel.querySelectorAll('.ex-row[data-ex-id], .wu-item[data-ex-id]');
  const totalCount = allExercises.length;
  let doneCount = 0;
  let totalSets = 0;
  let totalReps = 0;
  const seenKeys = new Set();

  allExercises.forEach(el => {
    const exId = el.dataset.exId;
    const logKey = getExerciseLogKey(el);
    if (completedSet.has(exId)) {
      doneCount++;
    }
    if (logKey && !seenKeys.has(logKey)) {
      seenKeys.add(logKey);
      const entry = getLogEntryForDateAndKey(dateISO, logKey);
      const { completedSets, completedReps } = getCompletedSetsAndReps(entry);
      totalSets += completedSets;
      totalReps += completedReps;
    }
  });

  const pullReps = getCircuitState(dateISO, 'foundation_pullups').completedReps;
  const pushReps = getCircuitState(dateISO, 'foundation_pushups').completedReps;
  const squatReps = getCircuitState(dateISO, 'foundation_squats').completedReps;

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
    const dateISO = getPanelDateISO(panel);
    if (!panel.querySelector('.daily-volume-bar')) {
      const bar = document.createElement('div');
      bar.className = 'daily-volume-bar';
      bar.dataset.dayPanel = panel.id;
      bar.setAttribute('aria-label', 'Daily workout volume summary');
      const isActivePanel = panel.classList.contains('active');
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
        <div class="dvb-cell dvb-actions">
          <button type="button" class="btn-workout-reset" data-panel-id="${panel.id}"${isActivePanel ? ' id="btnWorkoutResetDay"' : ''}>Reset Day Workout</button>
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
      const exTitle = el.dataset.exName || el.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
      const logKey = getExerciseLogKey(el);

      // Ensure table .ex-row elements have inline .ex-complete-btn inside .ex-instr-inner
      if (el.tagName === 'TR') {
        const instrInner = el.querySelector('td.ex-instr > .ex-instr-inner') || el.querySelector('td.ex-instr');
        if (instrInner && !el.querySelector('.ex-complete-btn')) {
          const compBtn = document.createElement('button');
          compBtn.type = 'button';
          compBtn.className = 'ex-complete-btn';
          compBtn.setAttribute('aria-pressed', 'false');
          compBtn.setAttribute('aria-label', `Mark ${exTitle} complete`);
          compBtn.textContent = '✓';
          instrInner.appendChild(compBtn);
        }
      } else {
        const existingCompBtn = el.querySelector('.ex-complete-btn');
        if (existingCompBtn) {
          existingCompBtn.setAttribute('aria-pressed', existingCompBtn.getAttribute('aria-pressed') || 'false');
          existingCompBtn.setAttribute('aria-label', `Mark ${exTitle} complete`);
        }
      }

      // Unified .circuit-tracker-card for .wu-item.wu-foundation (replaces legacy .ex-log-controls)
      if (el.classList.contains('wu-foundation') && CIRCUIT_KEYS.includes(logKey)) {
        el.querySelector('.ex-log-controls')?.remove();
        if (!el.querySelector('.circuit-tracker-card')) {
          const card = document.createElement('div');
          card.className = 'circuit-tracker-card';
          card.dataset.circuitMount = 'workout';
          populateCircuitCardDOM(card, getCircuitState(dateISO, logKey));
          el.appendChild(card);
        }
        return;
      }

      if (el.querySelector('.ex-log-controls')) return;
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
        const instrInner = el.querySelector('td.ex-instr > .ex-instr-inner') || el.querySelector('td.ex-instr');
        if (instrInner) instrInner.appendChild(controls);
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

function refreshWorkoutLogsUI(options = {}) {
  document.querySelectorAll('.workout-panel').forEach(panel => {
    const dateISO = getPanelDateISO(panel);
    panel.querySelectorAll('.wu-item[data-ex-id], .ex-row[data-ex-id]').forEach(el => {
      const logKey = getExerciseLogKey(el);
      if (el.classList.contains('wu-foundation') && CIRCUIT_KEYS.includes(logKey)) {
        const card = el.querySelector('.circuit-tracker-card');
        if (card && (!options.skipCardRebuild || dateISO !== options.targetDateISO || logKey !== options.targetLogKey)) {
          syncCircuitCardDOM(card, getCircuitState(dateISO, logKey));
        }
        const cState = getCircuitState(dateISO, logKey);
        el.classList.toggle('has-logged-sets', cState.completedSets > 0);
        return;
      }

      const entry = getLogEntryForDateAndKey(dateISO, logKey);
      const { completedSets } = getCompletedSetsAndReps(entry);
      const badge = el.querySelector('.ex-log-badge');
      if (badge) {
        badge.textContent = formatSetsSummary(entry);
        badge.classList.toggle('has-logs', completedSets > 0);
      }
      el.classList.toggle('has-logged-sets', completedSets > 0);
    });
  });
  updateDayTabCompletion();
  if (typeof applyWorkoutFilter === 'function') applyWorkoutFilter();
}

function appendQuickSet(elem) {
  if (!elem) return;
  const panel = elem.closest('.workout-panel');
  const dateISO = getPanelDateISO(panel);
  const logKey = getExerciseLogKey(elem);
  const exId = elem.dataset.exId;
  const defaultReps = getExerciseDefaultReps(elem);
  const entry = getLogEntryForDateAndKey(dateISO, logKey) || { sets: [], completed: [] };
  entry.sets.push(defaultReps);
  entry.completed.push(true);
  setSetsForDateAndKey(dateISO, logKey, entry.sets, exId, entry.completed);
  const title = elem.dataset.exName || elem.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
  announceA11y(`Added set of ${defaultReps} reps to ${title} (${formatSetsSummary(entry)}).`);
}

// ---- Workout Filter Bar (all | todo | done) ----
const workoutFilterBar = document.getElementById('workoutFilterBar');
let activeWorkoutFilter = 'all';

function applyWorkoutFilter() {
  const activePanel = document.querySelector('.workout-panel.active');
  if (!activePanel) return;
  const dateISO = getPanelDateISO(activePanel);
  const completedSet = getWorkoutCompletedSet(dateISO);

  let allCount = 0;
  let todoCount = 0;
  let doneCount = 0;

  activePanel.querySelectorAll('.wu-item[data-ex-id], .ex-row[data-ex-id]').forEach(el => {
    const hiddenByGroup = el.closest('.ex-group')?.style.display === 'none';
    const hiddenByEquip = el.classList.contains('bodyweight-hidden') || hiddenByGroup;
    if (hiddenByEquip) {
      el.classList.remove('workout-filter-hidden');
      el.hidden = false;
      el.style.display = '';
      return;
    }

    const isDone = completedSet.has(el.dataset.exId);
    allCount++;
    if (isDone) doneCount++;
    else todoCount++;

    const matches = activeWorkoutFilter === 'all'
      || (activeWorkoutFilter === 'done' && isDone)
      || (activeWorkoutFilter === 'todo' && !isDone);

    const hasFocus = el.contains(document.activeElement);
    const shouldHide = !matches && !hasFocus;
    el.classList.toggle('workout-filter-hidden', shouldHide);
    el.hidden = shouldHide;
    el.style.display = shouldHide ? 'none' : '';
  });

  if (workoutFilterBar) {
    workoutFilterBar.querySelectorAll('[data-workout-filter]').forEach(btn => {
      const mode = btn.dataset.workoutFilter;
      const isSelected = mode === activeWorkoutFilter;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
      if (mode === 'all') btn.textContent = `All (${allCount})`;
      else if (mode === 'todo') btn.textContent = `To Do (${todoCount})`;
      else if (mode === 'done') btn.textContent = `Done (${doneCount})`;
    });
  }
}

window.__applyWorkoutFilter = applyWorkoutFilter;

if (workoutFilterBar) {
  workoutFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-workout-filter]');
    if (!btn) return;
    activeWorkoutFilter = btn.dataset.workoutFilter || 'all';
    applyWorkoutFilter();
    announceA11y(`Showing ${btn.textContent} exercises.`);
  });
}

// ---- Workout Day Reset & Undo ----
const workoutResetUndoBar = document.getElementById('workoutResetUndoBar');
const btnWorkoutUndoReset = document.getElementById('btnWorkoutUndoReset');
let lastWorkoutResetSnapshot = null;
let workoutUndoTimer = null;

function hideWorkoutUndoBar() {
  if (workoutUndoTimer) {
    clearTimeout(workoutUndoTimer);
    workoutUndoTimer = null;
  }
  if (workoutResetUndoBar) workoutResetUndoBar.hidden = true;
}

function resetWorkoutDayForPanel(panel) {
  if (!panel) return;
  const dateISO = getPanelDateISO(panel);
  const prevCompleted = [...getWorkoutCompletedSet(dateISO)];
  const prevLogs = Object.hasOwn(workoutLogs, dateISO)
    ? JSON.parse(JSON.stringify(workoutLogs[dateISO]))
    : null;

  lastWorkoutResetSnapshot = { dateISO, completed: prevCompleted, logs: prevLogs };

  if (Object.hasOwn(workoutCompletedMap, dateISO)) {
    delete workoutCompletedMap[dateISO];
    saveWorkoutCompletedMap();
  }
  if (Object.hasOwn(workoutLogs, dateISO)) {
    delete workoutLogs[dateISO];
    saveWorkoutLogs();
  }

  refreshWorkoutLogsUI();
  if (typeof window.__refreshGoalCircuitAndLiveLogs === 'function') {
    window.__refreshGoalCircuitAndLiveLogs(dateISO, null);
  }

  if (workoutResetUndoBar) {
    const msgEl = workoutResetUndoBar.querySelector('.undo-bar-msg');
    if (msgEl) msgEl.textContent = `Cleared workout progress for ${dateISO}.`;
    workoutResetUndoBar.hidden = false;
    if (workoutUndoTimer) clearTimeout(workoutUndoTimer);
    workoutUndoTimer = setTimeout(hideWorkoutUndoBar, 8000);
  }
  announceA11y(`Cleared workout completion and logs for ${dateISO}.`);
}

if (btnWorkoutUndoReset) {
  btnWorkoutUndoReset.addEventListener('click', () => {
    if (!lastWorkoutResetSnapshot) return;
    const { dateISO, completed, logs } = lastWorkoutResetSnapshot;
    if (Array.isArray(completed) && completed.length > 0) {
      Object.defineProperty(workoutCompletedMap, dateISO, {
        value: [...completed],
        enumerable: true,
        configurable: true,
        writable: true,
      });
    } else {
      delete workoutCompletedMap[dateISO];
    }
    saveWorkoutCompletedMap();

    if (logs && typeof logs === 'object') {
      const sanitizedDay = sanitizeWorkoutLogsObj({ [dateISO]: logs });
      if (Object.hasOwn(sanitizedDay, dateISO)) {
        Object.defineProperty(workoutLogs, dateISO, {
          value: sanitizedDay[dateISO],
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
    } else {
      delete workoutLogs[dateISO];
    }
    saveWorkoutLogs();

    lastWorkoutResetSnapshot = null;
    hideWorkoutUndoBar();
    refreshWorkoutLogsUI();
    if (typeof window.__refreshGoalCircuitAndLiveLogs === 'function') {
      window.__refreshGoalCircuitAndLiveLogs(dateISO, null);
    }
    announceA11y(`Restored workout progress for ${dateISO}.`);
  });
}

function reloadWorkoutLogsFromStorage() {
  circuitConfig = loadCircuitConfig();
  workoutLogs = loadWorkoutLogs();
  refreshWorkoutLogsUI();
}

window.__reloadWorkoutLogsFromStorage = reloadWorkoutLogsFromStorage;
window.__reloadCircuitConfigFromStorage = () => {
  circuitConfig = loadCircuitConfig();
  refreshWorkoutLogsUI();
};
window.__refreshWorkoutForDateChange = () => {
  refreshWorkoutLogsUI();
  reloadWorkoutCompletionFromStorage();
};

// Delegated handlers for .circuit-tracker-card & .btn-workout-reset
document.addEventListener('click', (e) => {
  const resetBtn = e.target.closest('.btn-workout-reset');
  if (resetBtn) {
    e.stopPropagation();
    const panel = resetBtn.closest('.workout-panel') || document.getElementById(resetBtn.dataset.panelId || '');
    resetWorkoutDayForPanel(panel);
    return;
  }

  const stepperBtn = e.target.closest('.btn-stepper[data-circuit-action]');
  if (stepperBtn) {
    e.stopPropagation();
    const card = stepperBtn.closest('.circuit-tracker-card');
    if (!card) return;
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    const action = stepperBtn.dataset.circuitAction;
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (action === 'dec-sets') st.targetSets = Math.max(1, st.targetSets - 1);
      else if (action === 'inc-sets') st.targetSets = Math.min(20, st.targetSets + 1);
      else if (action === 'dec-reps') {
        st.targetReps = Math.max(1, st.targetReps - 1);
        st.syncUncompletedReps = true;
      } else if (action === 'inc-reps') {
        st.targetReps = Math.min(500, st.targetReps + 1);
        st.syncUncompletedReps = true;
      }
      return st;
    }, { sourceCard: card });
    const nextState = getCircuitState(dateISO, logKey);
    announceA11y(`${nextState.meta.label}: ${nextState.targetSets} sets of ${nextState.targetReps} reps.`);
    return;
  }

  const setDoneBtn = e.target.closest('.cset-done-btn[data-set-idx]');
  if (setDoneBtn) {
    e.stopPropagation();
    const card = setDoneBtn.closest('.circuit-tracker-card');
    if (!card) return;
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    const idx = parseInt(setDoneBtn.dataset.setIdx || '-1', 10);
    let becameDone = false;
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (idx < 0 || idx >= st.targetSets) return null;
      const repInput = card.querySelector(`.cset-rep-input[data-set-idx="${idx}"]`);
      if (repInput) {
        const parsed = parseInt(repInput.value, 10);
        if (!Number.isNaN(parsed)) st.sets[idx] = clampInt(parsed, 0, 500, st.targetReps);
      }
      st.completed[idx] = !st.completed[idx];
      becameDone = st.completed[idx];
      return st;
    }, { sourceCard: card, updateDefaultConfig: false, revealRestChip: true });
    const nextState = getCircuitState(dateISO, logKey);
    announceA11y(`${nextState.meta.label} Set ${idx + 1} ${becameDone ? 'completed' : 'unchecked'}. ${nextState.completedSets} of ${nextState.targetSets} sets, ${nextState.completedReps} reps.`);
    return;
  }

  const restChipBtn = e.target.closest('.btn-circuit-rest-timer');
  if (restChipBtn) {
    e.stopPropagation();
    const sec = parseInt(restChipBtn.dataset.seconds || '75', 10);
    const label = restChipBtn.dataset.label || '75s Strength Set Rest (3×6)';
    if (typeof window.__startPresetTimer === 'function') {
      window.__startPresetTimer(sec, label);
    }
  }
});

document.addEventListener('input', (e) => {
  const numInp = e.target.closest('.circuit-num-input[data-circuit-field]');
  if (numInp) {
    const card = numInp.closest('.circuit-tracker-card');
    if (!card || numInp.value === '') return;
    const parsed = parseInt(numInp.value, 10);
    if (Number.isNaN(parsed)) return;
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    const field = numInp.dataset.circuitField;
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (field === 'targetSets') st.targetSets = clampInt(parsed, 1, 20, st.targetSets);
      else if (field === 'targetReps') {
        st.targetReps = clampInt(parsed, 1, 500, st.targetReps);
        st.syncUncompletedReps = true;
      }
      return st;
    }, { sourceCard: card });
    return;
  }

  const repInp = e.target.closest('.cset-rep-input[data-set-idx]');
  if (repInp) {
    const card = repInp.closest('.circuit-tracker-card');
    if (!card || repInp.value === '') return;
    const parsed = parseInt(repInp.value, 10);
    if (Number.isNaN(parsed)) return;
    const idx = parseInt(repInp.dataset.setIdx || '-1', 10);
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (idx < 0 || idx >= st.targetSets) return null;
      st.sets[idx] = clampInt(parsed, 0, 500, st.targetReps);
      return st;
    }, { sourceCard: card, updateDefaultConfig: false });
  }
});

document.addEventListener('change', (e) => {
  const numInp = e.target.closest('.circuit-num-input[data-circuit-field]');
  if (numInp) {
    const card = numInp.closest('.circuit-tracker-card');
    if (!card) return;
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    const field = numInp.dataset.circuitField;
    const parsed = parseInt(numInp.value, 10);
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (field === 'targetSets') {
        st.targetSets = Number.isNaN(parsed) ? st.targetSets : clampInt(parsed, 1, 20, st.targetSets);
        numInp.value = String(st.targetSets);
      } else if (field === 'targetReps') {
        st.targetReps = Number.isNaN(parsed) ? st.targetReps : clampInt(parsed, 1, 500, st.targetReps);
        st.syncUncompletedReps = true;
        numInp.value = String(st.targetReps);
      }
      return st;
    }, { sourceCard: card });
    return;
  }

  const repInp = e.target.closest('.cset-rep-input[data-set-idx]');
  if (repInp) {
    const card = repInp.closest('.circuit-tracker-card');
    if (!card) return;
    const idx = parseInt(repInp.dataset.setIdx || '-1', 10);
    const dateISO = card.dataset.dateIso;
    const logKey = card.dataset.logKey;
    const parsed = parseInt(repInp.value, 10);
    updateCircuitExercise(dateISO, logKey, (st) => {
      if (idx < 0 || idx >= st.targetSets) return null;
      const clamped = Number.isNaN(parsed) ? 0 : clampInt(parsed, 0, 500, 0);
      st.sets[idx] = clamped;
      repInp.value = String(clamped);
      return st;
    }, { sourceCard: card, updateDefaultConfig: false });
  }
});

mountWorkoutLogControls();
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
  const isDone = Boolean(currentModalExId && currentModalDateISO && isExerciseCompleted(currentModalDateISO, currentModalExId));
  btnMarkComplete.setAttribute('aria-pressed', String(isDone));
  if (isDone) {
    btnMarkComplete.innerHTML = `<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Completed ✓ · Undo`;
    btnMarkComplete.className = 'btn-modal-action completed-state';
  } else {
    btnMarkComplete.innerHTML = `<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Mark Complete`;
    btnMarkComplete.className = 'btn-modal-action';
    btnMarkComplete.style.background = '';
    btnMarkComplete.style.color = '';
  }
}

function getModalSetState() {
  if (!currentModalDateISO || !currentModalLogKey) return { sets: [], completed: [], isCircuit: false };
  if (CIRCUIT_KEYS.includes(currentModalLogKey)) {
    const st = getCircuitState(currentModalDateISO, currentModalLogKey);
    return {
      isCircuit: true,
      sets: st.sets,
      completed: st.completed,
      targetSets: st.targetSets,
      targetReps: st.targetReps,
    };
  }
  const entry = getLogEntryForDateAndKey(currentModalDateISO, currentModalLogKey);
  return {
    isCircuit: false,
    sets: entry ? entry.sets : [],
    completed: entry ? entry.completed : [],
  };
}

function renderModalRepLogger(focusLastInput = false) {
  if (!modalRepLogger || !modalSetList) return;
  const state = getModalSetState();
  const { sets, completed, isCircuit } = state;
  currentModalPrevSession = getPreviousSessionForKey(currentModalLogKey, currentModalDateISO);

  if (modalLogDate) modalLogDate.textContent = currentModalDateISO;
  if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary({ sets, completed });

  if (modalPrevSessionText && btnModalRepeatLast) {
    if (currentModalPrevSession) {
      modalPrevSessionText.textContent = `Last: ${formatSetsSummary(currentModalPrevSession)} on ${currentModalPrevSession.date}`;
      btnModalRepeatLast.hidden = false;
    } else {
      modalPrevSessionText.textContent = 'No previous session logged';
      btnModalRepeatLast.hidden = true;
    }
  }

  if (btnModalClearLog) {
    btnModalClearLog.disabled = isCircuit
      ? (!Object.hasOwn(workoutLogs[currentModalDateISO] || {}, currentModalLogKey) && !isExerciseCompleted(currentModalDateISO, currentModalExId))
      : sets.length === 0;
  }

  modalSetList.textContent = '';
  if (sets.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'mrl-empty';
    empty.textContent = 'No sets logged for this date yet. Tap + Add Set to begin.';
    modalSetList.appendChild(empty);
  } else {
    sets.forEach((reps, idx) => {
      const isDone = Boolean(completed[idx]);
      const row = document.createElement('div');
      row.className = `mrl-set-row${isDone ? ' is-done' : ''}`;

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

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn-mrl-toggle';
      toggleBtn.dataset.toggleIdx = String(idx);
      toggleBtn.setAttribute('aria-pressed', String(isDone));
      toggleBtn.setAttribute('aria-label', isDone ? `Mark Set ${idx + 1} incomplete` : `Mark Set ${idx + 1} complete`);
      toggleBtn.textContent = '✓';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-mrl-del';
      delBtn.dataset.delIdx = String(idx);
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', `Delete Set ${idx + 1}`);
      if (isCircuit && sets.length <= 1) {
        delBtn.disabled = true;
      }

      row.append(label, input, unit, toggleBtn, delBtn);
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
    const state = getModalSetState();
    let dirty = false;
    inputs.forEach((inp) => {
      const idx = parseInt(inp.dataset.setIdx || '-1', 10);
      if (idx < 0 || idx >= state.sets.length) return;
      const parsed = parseInt(inp.value, 10);
      const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(500, parsed));
      if (state.sets[idx] !== clamped) {
        state.sets[idx] = clamped;
        dirty = true;
      }
    });
    if (dirty) {
      if (state.isCircuit) {
        updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
          st.sets = state.sets;
          return st;
        }, { updateDefaultConfig: false });
      } else {
        setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
      }
    }
  });
}

if (modalSetList) {
  modalSetList.addEventListener('input', (e) => {
    const inp = e.target.closest('.mrl-set-input');
    if (!inp || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(inp.dataset.setIdx || '-1', 10);
    if (idx < 0) return;
    const state = getModalSetState();
    if (idx >= state.sets.length) return;
    if (inp.value === '') return;
    const parsed = parseInt(inp.value, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(500, parsed));
    state.sets[idx] = clamped;
    if (state.isCircuit) {
      updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
        st.sets[idx] = clamped;
        return st;
      }, { updateDefaultConfig: false });
    } else {
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
    }
    if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary(state);
    syncModalMarkCompleteButton();
  });

  modalSetList.addEventListener('change', (e) => {
    const inp = e.target.closest('.mrl-set-input');
    if (!inp || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(inp.dataset.setIdx || '-1', 10);
    if (idx < 0) return;
    const state = getModalSetState();
    if (idx >= state.sets.length) return;
    const parsed = parseInt(inp.value, 10);
    const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(500, parsed));
    inp.value = String(clamped);
    state.sets[idx] = clamped;
    if (state.isCircuit) {
      updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
        st.sets[idx] = clamped;
        return st;
      }, { updateDefaultConfig: false });
    } else {
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
    }
    if (modalLogSummary) modalLogSummary.textContent = formatSetsSummary(state);
    syncModalMarkCompleteButton();
  });

  modalSetList.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('.btn-mrl-toggle');
    if (toggleBtn && currentModalLogKey && currentModalDateISO) {
      const idx = parseInt(toggleBtn.dataset.toggleIdx || '-1', 10);
      const state = getModalSetState();
      if (idx < 0 || idx >= state.sets.length) return;
      state.completed[idx] = !state.completed[idx];
      if (state.isCircuit) {
        updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
          st.completed[idx] = state.completed[idx];
          return st;
        }, { updateDefaultConfig: false });
      } else {
        setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
      }
      renderModalRepLogger(false);
      announceA11y(`Set ${idx + 1} ${state.completed[idx] ? 'completed' : 'unchecked'}. ${formatSetsSummary(state)}.`);
      return;
    }

    const delBtn = e.target.closest('.btn-mrl-del');
    if (!delBtn || !currentModalLogKey || !currentModalDateISO) return;
    const idx = parseInt(delBtn.dataset.delIdx || '-1', 10);
    const state = getModalSetState();
    if (idx < 0 || idx >= state.sets.length) return;
    if (state.isCircuit) {
      if (state.sets.length <= 1) return;
      state.sets.splice(idx, 1);
      state.completed.splice(idx, 1);
      updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
        st.targetSets = Math.max(1, st.targetSets - 1);
        st.sets = state.sets;
        st.completed = state.completed;
        return st;
      });
    } else {
      state.sets.splice(idx, 1);
      state.completed.splice(idx, 1);
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
    }
    renderModalRepLogger(false);
    announceA11y(`Removed set ${idx + 1}. ${formatSetsSummary(getModalSetState())}.`);
  });
}

if (btnModalAddSet) {
  btnModalAddSet.addEventListener('click', () => {
    if (!currentModalLogKey || !currentModalDateISO) return;
    if (CIRCUIT_KEYS.includes(currentModalLogKey)) {
      const cur = getCircuitState(currentModalDateISO, currentModalLogKey);
      if (cur.targetSets >= 20) return;
      updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
        st.targetSets = Math.min(20, st.targetSets + 1);
        st.sets.push(st.targetReps);
        st.completed.push(false);
        return st;
      });
      renderModalRepLogger(true);
      announceA11y(`Added set ${cur.targetSets + 1} (${cur.targetReps} target reps).`);
      return;
    }
    const state = getModalSetState();
    state.sets.push(currentModalDefaultReps);
    state.completed.push(true);
    setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, state.sets, currentModalExId, state.completed);
    renderModalRepLogger(true);
    announceA11y(`Added set ${state.sets.length} with ${currentModalDefaultReps} reps.`);
  });
}

if (btnModalRepeatLast) {
  btnModalRepeatLast.addEventListener('click', () => {
    if (!currentModalPrevSession || !currentModalLogKey || !currentModalDateISO) return;
    const copiedSets = [...currentModalPrevSession.sets];
    const copiedComp = Array.isArray(currentModalPrevSession.completed)
      ? [...currentModalPrevSession.completed]
      : copiedSets.map(r => r > 0);
    if (CIRCUIT_KEYS.includes(currentModalLogKey)) {
      updateCircuitExercise(currentModalDateISO, currentModalLogKey, (st) => {
        st.targetSets = clampInt(copiedSets.length, 1, 20, st.targetSets);
        st.sets = copiedSets.slice(0, 20);
        st.completed = copiedComp.slice(0, 20);
        return st;
      });
    } else {
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, copiedSets, currentModalExId, copiedComp);
    }
    renderModalRepLogger(false);
    announceA11y(`Repeated last session (${formatSetsSummary({ sets: copiedSets, completed: copiedComp })} from ${currentModalPrevSession.date}).`);
  });
}

if (btnModalClearLog) {
  btnModalClearLog.addEventListener('click', () => {
    if (!currentModalLogKey || !currentModalDateISO) return;
    if (CIRCUIT_KEYS.includes(currentModalLogKey)) {
      if (workoutLogs[currentModalDateISO] && Object.hasOwn(workoutLogs[currentModalDateISO], currentModalLogKey)) {
        delete workoutLogs[currentModalDateISO][currentModalLogKey];
        if (Object.keys(workoutLogs[currentModalDateISO]).length === 0) {
          delete workoutLogs[currentModalDateISO];
        }
        saveWorkoutLogs();
      }
      if (currentModalExId) {
        setExerciseCompletedForDate(currentModalDateISO, currentModalExId, false);
      }
      refreshWorkoutLogsUI();
      if (typeof window.__refreshGoalCircuitAndLiveLogs === 'function') {
        window.__refreshGoalCircuitAndLiveLogs(currentModalDateISO, currentModalLogKey);
      }
    } else {
      setSetsForDateAndKey(currentModalDateISO, currentModalLogKey, [], currentModalExId, []);
    }
    renderModalRepLogger(false);
    announceA11y('Cleared exercise log for this date.');
  });
}

// Attach Event Listeners to Exercise Rows & Buttons
document.addEventListener('click', (e) => {
  if (e.target.closest('.circuit-tracker-card, .btn-workout-reset')) return;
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
      const dateISO = resolveDateISOForExElement(row);
      const isDone = markExerciseComplete(row.dataset.exId, true, dateISO);
      const title = row.dataset.exName || row.querySelector('.ex-name, .wu-t')?.textContent?.trim() || 'Exercise';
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

// Mark Complete / Undo Toggle Handler
btnMarkComplete.addEventListener('click', () => {
  if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
  if (currentModalExId) {
    const nextDone = markExerciseComplete(currentModalExId, true, currentModalDateISO);
    syncModalMarkCompleteButton();
    const title = modalExTitle?.textContent?.trim() || 'Exercise';
    announceA11y(`${title} marked ${nextDone ? 'complete' : 'incomplete'}.`);
  }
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
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      savedTargets = parsed;
    }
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
    window.__waterGoalMl = 3500;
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
    STORE.workoutCompleted,
    STORE.circuitConfig,
    STORE.water,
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
    if (key === STORE.workoutCompleted) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return JSON.stringify(sanitizeWorkoutCompletedMapObj(parsed));
    }
    if (key === STORE.circuitConfig) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return JSON.stringify(sanitizeCircuitConfigObj(parsed));
    }
    if (key === STORE.water) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return JSON.stringify(sanitizeWaterMapObj(parsed));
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
        localStorage.removeItem(wk);
        if (wk === STORE.completed) {
          sessionStorage.removeItem(STORE.completed);
          sessionStorage.removeItem(STORE.completedLegacy);
        }
        if (wk === STORE.water) {
          sessionStorage.removeItem(STORE.waterCustom);
          sessionStorage.removeItem(STORE.waterCustomLegacy);
          sessionStorage.removeItem(STORE.waterSlots);
          sessionStorage.removeItem(STORE.waterSlotsLegacy);
        }
      }

      const importedMap = new Map(validEntries);
      if (importedMap.has(STORE.completed) && !importedMap.has(STORE.workoutCompleted)) {
        try {
          const legacyArr = JSON.parse(importedMap.get(STORE.completed));
          const parsedLogs = importedMap.has(STORE.workoutLogs) ? JSON.parse(importedMap.get(STORE.workoutLogs)) : null;
          const migratedCompleted = mapLegacyCompletedArrayToDateMap(legacyArr, parsedLogs);
          importedMap.set(STORE.workoutCompleted, JSON.stringify(migratedCompleted));
        } catch {
          // ignore malformed legacy completed array
        }
      }

      for (const [key, serialized] of importedMap.entries()) {
        if (key === STORE.completed) {
          ssSet(STORE.completed, serialized);
        } else {
          lsSet(key, serialized);
        }
      }

      // Refresh UI, goals, weigh-ins, targets, profile, water, circuit config, and workout completion
      applyLayoutSequenceFromStorage();
      applyVisibilityFromStorage();

      applyProfileToUI(loadProfile());
      loadUserTargets();
      setNutritionPlan(localStorage.getItem(STORE.nutritionPlan) || 'c');
      setEquipmentMode(lsGet(STORE.equip, STORE.equipLegacy) || 'all');
      setIntensityLevel(lsGet(STORE.intensity, STORE.intensityLegacy) || 'standard');
      if (typeof window.__reloadWaterFromStorage === 'function') {
        window.__reloadWaterFromStorage();
      }
      if (typeof window.__reloadCircuitConfigFromStorage === 'function') {
        window.__reloadCircuitConfigFromStorage();
      }
      reloadWorkoutCompletionFromStorage();
      if (typeof window.__reloadWorkoutLogsFromStorage === 'function') {
        window.__reloadWorkoutLogsFromStorage();
      }

      if (typeof window.__reloadGoalTrackerFromStorage === 'function') {
        window.__reloadGoalTrackerFromStorage();
      } else if (typeof window.__refreshGoalTracker === 'function') {
        window.__refreshGoalTracker();
      }

      showBackupStatus(`Imported ${importedMap.size} setting(s) and refreshed dashboard.`, 'success');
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
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE.habits));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const out = {};
      for (const k of Object.keys(parsed)) {
        if (!Object.hasOwn(parsed, k) || LOG_UNSAFE_KEYS.has(k) || typeof k !== 'string' || k.length === 0) continue;
        const val = parsed[k];
        if (!Array.isArray(val)) continue;
        out[k] = [...new Set(val.filter(id => typeof id === 'string'))];
      }
      return out;
    } catch { return {}; }
  }
  function saveHabitsMap(map) {
    localStorage.setItem(STORE.habits, JSON.stringify(map));
  }
  function loadGoalPrefs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE.goalPrefs));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const out = {};
      if (typeof parsed.wheySwap === 'boolean') {
        out.wheySwap = parsed.wheySwap;
      }
      for (const dayKey of DAY_KEYS) {
        if (!Object.hasOwn(parsed, dayKey)) continue;
        const entry = parsed[dayKey];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const cleanEntry = {};
        if (typeof entry.lunch === 'string' && (entry.lunch === 'none' || Object.hasOwn(LUNCH_OPTIONS, entry.lunch))) {
          cleanEntry.lunch = entry.lunch;
        }
        if (typeof entry.dinner === 'string' && Object.hasOwn(DINNER_OPTIONS, entry.dinner)) {
          cleanEntry.dinner = entry.dinner;
        }
        if (Object.keys(cleanEntry).length > 0) {
          out[dayKey] = cleanEntry;
        }
      }
      return out;
    } catch { return {}; }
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
  const habitFilterBar = document.getElementById('habitFilterBar');
  const goalResetUndoBar = document.getElementById('goalResetUndoBar');
  const btnGoalUndoReset = document.getElementById('btnGoalUndoReset');
  const goalCircuitCard = document.getElementById('goalCircuitCard');

  let activeHabitFilter = 'all';
  let lastGoalResetSnapshot = null;
  let goalUndoTimer = null;

  function hideGoalUndoBar() {
    if (goalUndoTimer) {
      clearTimeout(goalUndoTimer);
      goalUndoTimer = null;
    }
    if (goalResetUndoBar) goalResetUndoBar.hidden = true;
  }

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
    const pull = getCircuitState(iso, 'foundation_pullups');
    const push = getCircuitState(iso, 'foundation_pushups');
    const squat = getCircuitState(iso, 'foundation_squats');
    return {
      totalSets: pull.completedSets + push.completedSets + squat.completedSets,
      pullReps: pull.completedReps,
      pushReps: push.completedReps,
      squatReps: squat.completedReps,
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

  function renderGoalDayPills(userTriggered = false) {
    const todayKey = getDayKey(getTodayISO());
    if (!goalDayPills) return;
    let activeBtn = null;
    goalDayPills.querySelectorAll('.goal-day-pill').forEach((btn) => {
      const k = btn.dataset.gday;
      const isSelected = k === activeDayKey;
      btn.classList.toggle('active', isSelected);
      btn.classList.toggle('is-today', k === todayKey);
      btn.setAttribute('aria-selected', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
      if (isSelected) activeBtn = btn;
    });
    if (activeBtn) {
      scrollTabIntoViewHorizontally(goalDayPills, activeBtn, userTriggered);
    }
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

  const weeklyAdherenceBars = document.getElementById('weeklyAdherenceBars');
  if (weeklyAdherenceBars) {
    weeklyAdherenceBars.addEventListener('click', (e) => {
      const btn = e.target.closest('.week-bar-btn');
      if (!btn || !btn.dataset.wday) return;
      activeDayKey = btn.dataset.wday;
      renderAllGoalUI(true);
    });
  }

  function renderWeeklyAdherence() {
    const container = weeklyAdherenceBars;
    const pctBadge = document.getElementById('weeklyAdherencePct');
    if (!container) return;

    const needsInit = container.querySelectorAll('.week-bar-btn').length !== DAY_KEYS.length;
    if (needsInit) {
      container.innerHTML = DAY_KEYS.map((key) => `
        <button type="button" class="week-bar-btn" data-wday="${key}" aria-label="${DAY_NAMES[key]} adherence 0%">
          <span class="week-bar-track"><span class="week-bar-fill" style="block-size: 0%;"></span></span>
          <span class="week-bar-day">${key.toUpperCase()}</span>
          <span class="week-bar-pct">0%</span>
        </button>
      `).join('');
    }

    let totalDone = 0;
    let totalAll = 0;

    DAY_KEYS.forEach((key) => {
      const iso = weekDates[key];
      const list = getHabitsForDay(key);
      const validIds = new Set(list.map(h => h.id));
      const done = getCheckedSetForDate(iso, validIds).size;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      totalDone += done;
      totalAll += list.length;

      const btn = container.querySelector(`.week-bar-btn[data-wday="${key}"]`);
      if (btn) {
        btn.classList.toggle('active', key === activeDayKey);
        btn.classList.toggle('is-complete', pct === 100);
        btn.setAttribute('aria-label', `${DAY_NAMES[key]} adherence ${pct}%`);
        const fill = btn.querySelector('.week-bar-fill');
        if (fill) fill.style.blockSize = `${pct}%`;
        const pctEl = btn.querySelector('.week-bar-pct');
        if (pctEl) pctEl.textContent = `${pct}%`;
      }
    });

    if (pctBadge) {
      const weekPct = totalAll ? Math.round((totalDone / totalAll) * 100) : 0;
      pctBadge.textContent = `${weekPct}% week (${totalDone}/${totalAll})`;
    }
  }

  function updateHabitCardDOM(card, isDone) {
    if (!card) return;
    card.classList.toggle('is-checked', isDone);
    const cb = card.querySelector('.habit-checkbox');
    if (cb && cb.checked !== isDone) cb.checked = isDone;
    const statusPill = card.querySelector('.habit-status-pill');
    if (statusPill) {
      statusPill.textContent = isDone ? 'Done' : 'Pending';
      statusPill.classList.toggle('is-done', isDone);
    }
  }

  function applyHabitFilterInPlace(habits = null, checked = null) {
    const activeISO = weekDates[activeDayKey];
    const list = habits || getHabitsForDay(activeDayKey, activeISO);
    const validIds = new Set(list.map(h => h.id));
    const checkedSet = checked || getCheckedSetForDate(activeISO, validIds);

    const totalCount = list.length;
    const doneCount = checkedSet.size;
    const todoCount = Math.max(0, totalCount - doneCount);

    if (habitFilterBar) {
      habitFilterBar.querySelectorAll('[data-habit-filter]').forEach((btn) => {
        const mode = btn.dataset.habitFilter;
        const isSelected = mode === activeHabitFilter;
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
        if (mode === 'all') btn.textContent = `All (${totalCount})`;
        else if (mode === 'todo') btn.textContent = `To Do (${todoCount})`;
        else if (mode === 'done') btn.textContent = `Done (${doneCount})`;
      });
    }

    habitGrid.querySelectorAll('.habit-card').forEach((card) => {
      const cb = card.querySelector('.habit-checkbox');
      const isDone = cb ? cb.checked : card.classList.contains('is-checked');
      const matches = activeHabitFilter === 'all'
        || (activeHabitFilter === 'done' && isDone)
        || (activeHabitFilter === 'todo' && !isDone);
      const hasFocus = card.contains(document.activeElement);
      const shouldHide = !matches && !hasFocus;
      card.hidden = shouldHide;
      card.style.display = shouldHide ? 'none' : '';
    });
  }

  function updateGoalMetricsInPlace(dayKey = activeDayKey, activeISO = weekDates[activeDayKey]) {
    const todayISO = getTodayISO();
    const habits = getHabitsForDay(dayKey, activeISO);
    const validIds = new Set(habits.map(h => h.id));
    const checked = getCheckedSetForDate(activeISO, validIds);
    const prefs = getDayPrefs(dayKey);
    const isSun = dayKey === 'sun';

    if (goalActiveDateBadge) {
      goalActiveDateBadge.textContent = activeISO === todayISO
        ? `Today · ${DAY_NAMES[dayKey]} (${activeISO})`
        : `${DAY_NAMES[dayKey]} (${activeISO})`;
    }
    if (goalDayModeLabel) {
      goalDayModeLabel.textContent = isSun ? 'Sunday · 24h Fast' : (dayKey === 'sat' ? 'Saturday · Badminton + 12/12' : 'Mon–Fri · 12/12 Fast');
    }
    if (goalRotationLabel) {
      const lunchLbl = isSun ? 'No Lunch' : (prefs.lunch === 'soy' ? 'Soy-Chunk' : 'Dal');
      const dinLbl = DINNER_OPTIONS[prefs.dinner]?.name || 'Chicken';
      goalRotationLabel.textContent = `${lunchLbl} + ${dinLbl}${prefs.wheySwap ? ' + Whey' : ''}`;
    }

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

    applyHabitFilterInPlace(habits, checked);
    renderWeeklyAdherence();
  }

  function updateHabitLiveLogsInPlace() {
    const activeISO = weekDates[activeDayKey];
    const habits = getHabitsForDay(activeDayKey, activeISO);
    habits.forEach((h) => {
      const cb = habitGrid.querySelector(`.habit-checkbox[data-habit-id="${CSS.escape(h.id)}"]`);
      const card = cb?.closest('.habit-card');
      const body = card?.querySelector('.habit-body');
      if (!body) return;
      let chip = body.querySelector('.habit-live-log');
      if (h.liveLog) {
        if (!chip) {
          chip = document.createElement('span');
          chip.className = 'habit-live-log';
          body.appendChild(chip);
        }
        chip.textContent = h.liveLog;
      } else if (chip) {
        chip.remove();
      }
    });
  }

  // Single delegated change handler on #habitChecklistGrid (never destroys checkboxes on toggle)
  habitGrid.addEventListener('change', (e) => {
    const cb = e.target.closest('.habit-checkbox');
    if (!cb) return;
    const id = cb.dataset.habitId;
    if (!id) return;
    const activeISO = weekDates[activeDayKey];
    setHabitChecked(activeISO, id, cb.checked);
    hideGoalUndoBar();
    const card = cb.closest('.habit-card');
    updateHabitCardDOM(card, cb.checked);
    updateGoalMetricsInPlace(activeDayKey, activeISO);
    const title = card?.querySelector('.habit-title')?.textContent?.trim() || 'Habit';
    announceA11y(`${title} ${cb.checked ? 'checked' : 'unchecked'}.`);
  });

  if (habitFilterBar) {
    habitFilterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-habit-filter]');
      if (!btn) return;
      activeHabitFilter = btn.dataset.habitFilter || 'all';
      applyHabitFilterInPlace();
      announceA11y(`Showing ${btn.textContent} habits.`);
    });
  }

  function renderAllGoalUI(userTriggered = false) {
    weekDates = getCurrentWeekDates();
    const activeISO = weekDates[activeDayKey];
    const habits = getHabitsForDay(activeDayKey, activeISO);
    const validIds = new Set(habits.map(h => h.id));
    const checked = getCheckedSetForDate(activeISO, validIds);

    renderGoalDayPills(userTriggered);
    renderGoalMealSelectors();
    renderFastingClock();

    // Full checklist render occurs ONLY on day/meal/prefs/init transitions, NEVER on checkbox toggle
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
                <span class="habit-status-pill ${isDone ? 'is-done' : ''}">${isDone ? 'Done' : 'Pending'}</span>
              </span>
              <span class="habit-title">${h.title}</span>
              <span class="habit-desc">${h.desc}</span>
              ${liveLogChip}
            </span>
          </label>
        </div>
      `;
    }).join('');

    updateGoalMetricsInPlace(activeDayKey, activeISO);

    if (goalCircuitCard && typeof window.__renderGoalCircuitWidget === 'function') {
      window.__renderGoalCircuitWidget(goalCircuitCard, activeISO);
    }
  }

  // Day pill click & arrow key navigation
  if (goalDayPills) {
    const pills = [...goalDayPills.querySelectorAll('.goal-day-pill')];
    pills.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        activeDayKey = btn.dataset.gday;
        renderAllGoalUI(true);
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
          renderAllGoalUI(true);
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
        renderAllGoalUI(false);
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
        renderAllGoalUI(false);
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
      renderAllGoalUI(false);
      announceA11y(e.target.checked ? 'Whey swap enabled (+19g protein).' : 'Whey swap disabled (150 ml milk).');
    });
  }

  if (btnGoalResetDay) {
    btnGoalResetDay.addEventListener('click', () => {
      const iso = weekDates[activeDayKey];
      const prevIds = [...getCheckedSetForDate(iso)];
      lastGoalResetSnapshot = { iso, dayKey: activeDayKey, ids: prevIds };

      delete habitsMap[iso];
      saveHabitsMap(habitsMap);

      habitGrid.querySelectorAll('.habit-card').forEach((card) => {
        updateHabitCardDOM(card, false);
      });
      updateGoalMetricsInPlace(activeDayKey, iso);

      if (goalResetUndoBar) {
        const msgEl = goalResetUndoBar.querySelector('.undo-bar-msg');
        if (msgEl) msgEl.textContent = `Cleared ${DAY_NAMES[activeDayKey]} habits.`;
        goalResetUndoBar.hidden = false;
        if (goalUndoTimer) clearTimeout(goalUndoTimer);
        goalUndoTimer = setTimeout(hideGoalUndoBar, 8000);
      }
      announceA11y(`Cleared checks for ${DAY_NAMES[activeDayKey]}.`);
    });
  }

  if (btnGoalUndoReset) {
    btnGoalUndoReset.addEventListener('click', () => {
      if (!lastGoalResetSnapshot) return;
      const { iso, dayKey, ids } = lastGoalResetSnapshot;
      if (ids.length > 0) {
        habitsMap[iso] = [...ids];
      } else {
        delete habitsMap[iso];
      }
      saveHabitsMap(habitsMap);
      lastGoalResetSnapshot = null;
      hideGoalUndoBar();

      if (iso === weekDates[activeDayKey]) {
        const restoredSet = new Set(ids);
        habitGrid.querySelectorAll('.habit-card').forEach((card) => {
          const cb = card.querySelector('.habit-checkbox');
          updateHabitCardDOM(card, Boolean(cb && restoredSet.has(cb.dataset.habitId)));
        });
        updateGoalMetricsInPlace(activeDayKey, iso);
      } else {
        activeDayKey = dayKey;
        renderAllGoalUI(false);
      }
      announceA11y(`Restored habits for ${DAY_NAMES[dayKey]}.`);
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
      renderAllGoalUI(true);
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

  function startTimerCountdown() {
    if (timerInterval) return;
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
  }

  window.__startPresetTimer = (seconds, label) => {
    stopTimer();
    const targetSec = parseInt(seconds || '75', 10);
    timerBaseSec = Number.isFinite(targetSec) && targetSec > 0 ? targetSec : 75;
    timerRemSec = timerBaseSec;
    timerPresets.forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.seconds || '0', 10) === timerBaseSec);
    });
    if (timerLabel) timerLabel.textContent = label || '75s Strength Set Rest (3×6)';
    startTimerCountdown();
    announceA11y(`Started ${timerBaseSec}s rest timer.`);
  };

  if (btnTimerToggle) {
    btnTimerToggle.addEventListener('click', () => {
      if (timerInterval) {
        stopTimer();
        announceA11y('Timer paused.');
        return;
      }
      startTimerCountdown();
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
      const arr = JSON.parse(localStorage.getItem(STORE.weighins));
      if (!Array.isArray(arr)) return [];
      return arr
        .filter(w => {
          if (!w || typeof w !== 'object' || Array.isArray(w)) return false;
          const date = typeof w.date === 'string' ? w.date.trim() : '';
          return isValidISODate(date)
            && typeof w.kg === 'number'
            && Number.isFinite(w.kg)
            && w.kg >= 35
            && w.kg <= 200;
        })
        .map(w => ({
          date: w.date.trim(),
          kg: w.kg,
          runDown: Boolean(w.runDown),
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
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

  // Initial render + 30s clock/midnight-rollover refresh + Settings/Circuit sync hooks
  window.__refreshGoalTracker = () => renderAllGoalUI(false);
  window.__refreshGoalCircuitAndLiveLogs = (changedDateISO) => {
    const activeISO = weekDates[activeDayKey];
    if (!changedDateISO || changedDateISO === activeISO) {
      updateHabitLiveLogsInPlace();
      if (goalCircuitCard && typeof window.__renderGoalCircuitWidget === 'function') {
        window.__renderGoalCircuitWidget(goalCircuitCard, activeISO);
      }
    }
  };
  window.__reloadGoalTrackerFromStorage = () => {
    habitsMap = loadHabitsMap();
    goalPrefs = loadGoalPrefs();
    weighins = loadWeighins();
    renderAllGoalUI(false);
    renderWeighins();
  };
  renderAllGoalUI(false);
  renderTimer();
  renderWeighins();

  let lastKnownTodayISO = getTodayISO();
  setInterval(() => {
    const nowISO = getTodayISO();
    if (nowISO !== lastKnownTodayISO) {
      const prevTodayKey = getDayKey(lastKnownTodayISO);
      lastKnownTodayISO = nowISO;
      weekDates = getCurrentWeekDates();
      if (activeDayKey === prevTodayKey) {
        activeDayKey = getDayKey(nowISO);
      }
      renderAllGoalUI(false);
      if (typeof window.__refreshWorkoutForDateChange === 'function') {
        window.__refreshWorkoutForDateChange();
      }
      if (typeof window.__refreshWaterForToday === 'function') {
        window.__refreshWaterForToday();
      }
    }
    renderFastingClock();
  }, 30000);
})();
