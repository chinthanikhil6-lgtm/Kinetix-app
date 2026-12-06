import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";

// ── 1. Firebase Configuration ──────────────────────────────
// Replace with your Firebase project's web config from:
// Firebase Console -> Project Settings -> Your apps -> Web app
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBPwWkhYjhal-gkxfcoqho_sGD5Mlf3ZnQ",
  authDomain: "kinetix-9ad9b.firebaseapp.com",
  projectId: "kinetix-9ad9b",
  storageBucket: "kinetix-9ad9b.firebasestorage.app",
  messagingSenderId: "567698807738",
  appId: "1:567698807738:web:6183b945eb4a4aee6f5b83",
  measurementId: "G-49D4DME7FM"
};

const isFirebaseConfigured = Boolean(
  FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith("YOUR_")
);

let auth = null;
let db = null;
let analytics = null;
if (isFirebaseConfigured) {
  try {
    const app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
    db = getFirestore(app, "kinetix-db");
    isAnalyticsSupported()
      .then((ok) => {
        if (ok) analytics = getAnalytics(app);
      })
      .catch(() => { });
  } catch (err) {
    console.error("Firebase init failed:", err);
  }
} else {
  document.getElementById("firebase-config-notice")?.classList.remove("hidden");
}

// ── 2. State, Validation & INR Formatting ──────────────────
const MAX_AMOUNT = 1000000000;
const MAX_MEMO_LENGTH = 200;
const MAX_CATEGORY_NAME_LENGTH = 40;
const MAX_EMOJI_LENGTH = 16;
const MAX_NOTE_LENGTH = 120;
const FORBIDDEN_IDS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_EMOJI_CHARS_RE = /[<>"'`]/;

const SUBTITLES = {
  auth: 'Sign In',
  overview: 'Overview',
  add: 'Add Transaction',
  analytics: 'Analytics',
  trends: 'Trends',
  settings: 'Settings & Reminders'
};

const PRESET_CATEGORIES = [
  { id: 'dining', short: 'Dining', label: 'Food & Dining', group: 'dining', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>' },
  { id: 'groceries', short: 'Groceries', label: 'Groceries', group: 'groceries', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>' },
  { id: 'transport', short: 'Transport', label: 'Transportation', group: 'transport', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>' },
  { id: 'housing', short: 'Housing', label: 'Housing & Utilities', group: 'housing', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' },
  { id: 'media', short: 'Media', label: 'Media & Subscriptions', group: 'other', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>' },
  { id: 'health', short: 'Health', label: 'Health & Wellness', group: 'other', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>' },
  { id: 'shopping', short: 'Shopping', label: 'Shopping & Others', group: 'other', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' },
  { id: 'more', short: 'More', label: 'Other Expenses', group: 'other', svg: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>' }
];

const CATEGORY_META = Object.freeze(Object.assign(Object.create(null), {
  dining: { label: 'Food & Dining', icon: 'restaurant', group: 'dining' },
  housing: { label: 'Housing & Utilities', icon: 'home', group: 'housing' },
  groceries: { label: 'Groceries', icon: 'shopping_cart', group: 'groceries' },
  transport: { label: 'Transportation', icon: 'directions_car', group: 'transport' },
  media: { label: 'Media & Subscriptions', icon: 'live_tv', group: 'other' },
  health: { label: 'Health & Wellness', icon: 'favorite', group: 'other' },
  shopping: { label: 'Shopping & Others', icon: 'local_mall', group: 'other' },
  more: { label: 'Other Expenses', icon: 'grid_view', group: 'other' }
}));

function isSafeId(id) {
  return typeof id === 'string' && SAFE_ID_RE.test(id) && !FORBIDDEN_IDS.has(id);
}

function parseSafeDate(ts) {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function sanitizeEmoji(raw) {
  const cleaned = String(raw ?? '').replace(/[<>"'`]/g, '').trim().slice(0, MAX_EMOJI_LENGTH);
  return cleaned || '✨';
}

function sanitizeTransaction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && isSafeId(raw.id)
    ? raw.id
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
  const type = raw.type === 'income' ? 'income' : 'expense';
  const category = typeof raw.category === 'string' && isSafeId(raw.category) ? raw.category : 'more';
  const memo = String(raw.memo ?? '').slice(0, MAX_MEMO_LENGTH);
  const tsDate = new Date(raw.timestamp);
  if (Number.isNaN(tsDate.getTime())) return null;
  return {
    id,
    type,
    amount,
    category,
    memo,
    timestamp: tsDate.toISOString()
  };
}

function sanitizeCategory(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isSafeId(raw.id)) return null;
  const name = String(raw.name ?? '').trim().slice(0, MAX_CATEGORY_NAME_LENGTH);
  if (!name) return null;
  return {
    id: raw.id,
    name,
    emoji: sanitizeEmoji(raw.emoji)
  };
}

function createDefaultSettings() {
  return {
    reminderEnabled: false,
    hour: 8,
    minute: 30,
    ampm: 'PM',
    note: "Time to log today's ₹ expenses in Kinetix!",
    lastFiredDate: ''
  };
}

function sanitizeSettings(raw) {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const hourNum = Number(raw.hour);
  const minNum = Number(raw.minute);
  const lastFired = typeof raw.lastFiredDate === 'string' && (raw.lastFiredDate === '' || ISO_DATE_RE.test(raw.lastFiredDate))
    ? raw.lastFiredDate
    : '';
  return {
    reminderEnabled: Boolean(raw.reminderEnabled),
    hour: Number.isInteger(hourNum) && hourNum >= 1 && hourNum <= 12 ? hourNum : defaults.hour,
    minute: Number.isInteger(minNum) && minNum >= 0 && minNum <= 59 ? minNum : defaults.minute,
    ampm: raw.ampm === 'AM' ? 'AM' : 'PM',
    note: String(raw.note ?? defaults.note).slice(0, MAX_NOTE_LENGTH),
    lastFiredDate: lastFired
  };
}

let currentScreen = 'auth';
let currentUser = null; // { uid, displayName, email, isGuest }
let selectedCategory = 'dining';
let currentTxType = 'expense';
let transactions = [];
let customCategories = [];
let authMode = 'signin';
let appSettings = createDefaultSettings();
let expandedAnalyticsCategory = null;

function txStorageKey(uid = currentUser?.uid || 'guest') {
  return `kinetix_inr_tx_${uid}`;
}

function catStorageKey(uid = currentUser?.uid || 'guest') {
  return `kinetix_inr_cats_${uid}`;
}

function settingsStorageKey(uid = currentUser?.uid || 'guest') {
  return `kinetix_inr_settings_${uid}`;
}

function cloudSyncedKey(uid) {
  return `kinetix_cloud_synced_${uid}`;
}

function clearUserLocalCache(uid) {
  if (!uid || uid === 'guest') return;
  try {
    localStorage.removeItem(txStorageKey(uid));
    localStorage.removeItem(catStorageKey(uid));
    localStorage.removeItem(settingsStorageKey(uid));
  } catch { }
}

function loadCustomCategories() {
  try {
    const raw = localStorage.getItem(catStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    customCategories = Array.isArray(parsed) ? parsed.map(sanitizeCategory).filter(Boolean) : [];
  } catch {
    customCategories = [];
  }
}

function saveCustomCategories() {
  localStorage.setItem(catStorageKey(), JSON.stringify(customCategories));
}

function getCategoryMeta(catId) {
  const custom = customCategories.find(c => c.id === catId);
  if (custom) return { label: custom.name, emoji: custom.emoji, group: 'other', isCustom: true };
  const preset = PRESET_CATEGORIES.find(c => c.id === catId);
  if (preset) return { label: preset.label, svg: preset.svg, group: preset.group, isCustom: false };
  return { ...CATEGORY_META.more, svg: PRESET_CATEGORIES[7].svg, isCustom: false };
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0
});

function formatINR(val, compact = false) {
  const num = Number.isFinite(Number(val)) ? Number(val) : 0;
  const abs = Math.abs(num);
  const formatted = compact ? inrCompactFormatter.format(abs) : inrFormatter.format(abs);
  return `${num < 0 ? '-' : ''}₹${formatted}`;
}

function loadTransactions() {
  try {
    const raw = localStorage.getItem(txStorageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    transactions = Array.isArray(parsed) ? parsed.map(sanitizeTransaction).filter(Boolean) : [];
  } catch {
    transactions = [];
  }
}

function saveTransactions() {
  localStorage.setItem(txStorageKey(), JSON.stringify(transactions));
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[\s\u0000-\u001F]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// ── 3. Navigation & Sliding Indicator ──────────────────────
function updateNavIndicator(screenId, immediate = false) {
  const indicator = document.getElementById('nav-indicator');
  const track = document.getElementById('nav-track');
  const activeBtn = document.querySelector(`.nav-link[data-screen="${screenId}"]`);
  if (!indicator || !track || !activeBtn) return;

  if (immediate) indicator.style.transition = 'none';

  const trackRect = track.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  if (btnRect.width === 0) return;

  const x = btnRect.left - trackRect.left;
  indicator.style.width = `${btnRect.width}px`;
  indicator.style.transform = `translate3d(${x}px, -50%, 0)`;
  indicator.style.opacity = '1';

  if (immediate) {
    indicator.offsetHeight;
    indicator.style.transition = '';
  }
}

window.addEventListener('resize', () => {
  if (currentScreen !== 'auth') updateNavIndicator(currentScreen, true);
});

let lastMainScreen = 'overview';
const SCREEN_ORDER = ['auth', 'overview', 'add', 'analytics', 'trends', 'settings'];

function navigateTo(screenId) {
  if (!SCREEN_ORDER.includes(screenId) || screenId === currentScreen) return;

  document.getElementById('account-menu')?.classList.add('hidden');
  const fromIdx = SCREEN_ORDER.indexOf(currentScreen);
  const toIdx = SCREEN_ORDER.indexOf(screenId);
  const dirClass = (screenId === 'add' || screenId === 'settings' || fromIdx === -1 || toIdx === -1)
    ? 'enter-up'
    : (toIdx >= fromIdx ? 'enter-right' : 'enter-left');

  if (currentScreen !== 'auth' && currentScreen !== 'settings') {
    lastMainScreen = currentScreen;
  }

  const prev = document.getElementById('screen-' + currentScreen);
  if (prev) prev.classList.remove('active', 'enter-right', 'enter-left', 'enter-up');

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active-nav', link.dataset.screen === screenId);
  });

  const indicator = document.getElementById('nav-indicator');
  if (screenId === 'settings') {
    if (indicator) indicator.style.opacity = '0';
    renderSettingsUI();
  } else if (screenId !== 'auth') {
    requestAnimationFrame(() => updateNavIndicator(screenId));
  }

  currentScreen = screenId;
  const next = document.getElementById('screen-' + screenId);
  if (next) {
    next.classList.remove('enter-right', 'enter-left', 'enter-up');
    void next.offsetWidth; // restart keyframe cleanly
    next.classList.add('active', dirClass);
    window.scrollTo({ top: 0, behavior: 'instant' });
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
  }

  if (screenId === 'add') {
    const now = new Date();
    const dateEl = document.getElementById('add-date-input');
    if (dateEl) dateEl.value = getDateKey(now);
    document.getElementById('add-timestamp').textContent = now.toLocaleString('en-IN', {
      day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
    });
  }

  document.getElementById('header-subtitle').textContent = SUBTITLES[screenId] || SUBTITLES.overview;
  if (analytics) {
    try { logEvent(analytics, 'screen_view', { firebase_screen: screenId }); } catch { }
  }
  if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(10);
}

// Declarative navigation bindings (no inline onclick)
document.getElementById('header-notif-btn')?.addEventListener('click', () => navigateTo('settings'));
document.getElementById('open-settings-btn')?.addEventListener('click', () => navigateTo('settings'));
document.getElementById('settings-back-btn')?.addEventListener('click', () => navigateTo(lastMainScreen || 'overview'));

document.querySelectorAll('[data-nav]').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.nav;
    const tab = btn.dataset.tab;
    if (target) navigateTo(target);
    if (tab === 'expense' || tab === 'income') switchTab(tab);
  });
});

document.querySelectorAll('.nav-link[data-screen]').forEach(btn => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.screen));
});

// ── 4. Auth UI & Handlers ──────────────────────────────────
function formatAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'Unable to register with this email. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/requires-recent-login':
      return 'Please sign in again to continue.';
    default:
      return 'Authentication could not be completed. Please try again.';
  }
}

function setAuthMessage(msg, isError = true) {
  const el = document.getElementById('auth-message');
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.classList.remove('hidden', 'bg-error-container', 'text-on-error-container', 'bg-secondary-fixed', 'text-on-secondary-fixed', 'bg-emerald-100', 'text-emerald-900');
  if (isError) {
    el.classList.add('bg-error-container', 'text-on-error-container');
  } else {
    el.classList.add('bg-emerald-100', 'text-emerald-900');
  }
  el.textContent = msg;
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignUp = mode === 'signup';
  const tabIn = document.getElementById('auth-tab-signin');
  const tabUp = document.getElementById('auth-tab-signup');
  const nameWrap = document.getElementById('auth-name-wrap');
  const submitBtn = document.getElementById('auth-submit-btn');
  const heading = document.getElementById('auth-heading');
  const subheading = document.getElementById('auth-subheading');
  const forgotBtn = document.getElementById('auth-forgot-btn');
  const pwInput = document.getElementById('auth-password');

  if (isSignUp) {
    tabUp.className = 'flex-1 py-2 rounded-lg font-title-md text-title-md bg-primary text-on-primary shadow-sm transition-all';
    tabIn.className = 'flex-1 py-2 rounded-lg font-title-md text-title-md text-on-surface-variant hover:text-on-surface transition-all';
    nameWrap.classList.remove('hidden');
    nameWrap.classList.add('flex');
    submitBtn.textContent = 'Create Account';
    heading.textContent = 'Create Your Ledger';
    subheading.textContent = 'Start tracking your Indian Rupee (₹) finances from ₹0.';
    forgotBtn.classList.add('hidden');
    if (pwInput) {
      pwInput.minLength = 8;
      pwInput.placeholder = 'Minimum 8 characters';
      pwInput.autocomplete = 'new-password';
    }
  } else {
    tabIn.className = 'flex-1 py-2 rounded-lg font-title-md text-title-md bg-primary text-on-primary shadow-sm transition-all';
    tabUp.className = 'flex-1 py-2 rounded-lg font-title-md text-title-md text-on-surface-variant hover:text-on-surface transition-all';
    nameWrap.classList.add('hidden');
    nameWrap.classList.remove('flex');
    submitBtn.textContent = 'Sign In';
    heading.textContent = 'Welcome to Kinetix';
    subheading.textContent = 'Sign in to access your Indian Rupee (₹) private ledger.';
    forgotBtn.classList.remove('hidden');
    if (pwInput) {
      pwInput.minLength = 6;
      pwInput.placeholder = 'Enter your password';
      pwInput.autocomplete = 'current-password';
    }
  }
  setAuthMessage('');
}

document.getElementById('auth-tab-signin').addEventListener('click', () => setAuthMode('signin'));
document.getElementById('auth-tab-signup').addEventListener('click', () => setAuthMode('signup'));

document.getElementById('toggle-password-btn').addEventListener('click', () => {
  const pw = document.getElementById('auth-password');
  const icon = document.querySelector('#toggle-password-btn span');
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  icon.textContent = show ? 'visibility_off' : 'visibility';
});

function clearAuthForm() {
  const form = document.getElementById('auth-form');
  if (form) form.reset();
  ['auth-name', 'auth-email', 'auth-password'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const pw = document.getElementById('auth-password');
  if (pw) pw.type = 'password';
  const icon = document.querySelector('#toggle-password-btn span');
  if (icon) icon.textContent = 'visibility';
  setAuthMessage('');
}

/** Toggle visibility of authenticated header actions and floating bottom nav. */
function setAppChromeVisible(visible) {
  ['header-actions', 'bottom-nav'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden', !visible);
    el.classList.toggle('flex', visible);
  });
}

function enterApp(user) {
  currentUser = user;
  clearAuthForm();
  const displayName = user.displayName || (user.email ? user.email.split('@')[0] : 'Investor');
  const initials = displayName.trim().slice(0, 2).toUpperCase();

  document.getElementById('account-initials').textContent = initials;
  document.getElementById('account-name').textContent = displayName;
  document.getElementById('account-email').textContent = user.isGuest ? 'Local INR Session' : (user.email || '');
  document.getElementById('signout-label').textContent = user.isGuest ? 'Exit Guest / Sign In' : 'Sign Out';

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('overview-greeting').textContent = `${greet}, ${displayName.split(' ')[0]}`;

  loadTransactions();
  loadCustomCategories();
  loadSettings();
  renderCategoryGrid();
  renderAll();
  setAppChromeVisible(true);
  navigateTo('overview');
  requestAnimationFrame(() => updateNavIndicator('overview', true));
  if (!user.isGuest && db) {
    startFirestoreSync(user.uid);
  }
}

let firestoreUnsubs = [];

function stopFirestoreSync() {
  firestoreUnsubs.forEach(fn => { try { fn(); } catch { } });
  firestoreUnsubs = [];
}

function isCloudSyncActive() {
  return Boolean(db && currentUser && !currentUser.isGuest && currentUser.uid);
}

async function commitBatchedWrites(items, buildOp) {
  const BATCH_LIMIT = 450;
  for (let i = 0; i < items.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    items.slice(i, i + BATCH_LIMIT).forEach(item => buildOp(batch, item));
    await batch.commit();
  }
}

function startFirestoreSync(uid) {
  stopFirestoreSync();
  const hasSyncedBefore = localStorage.getItem(cloudSyncedKey(uid)) === '1';
  let migratedTx = hasSyncedBefore;
  let migratedCats = hasSyncedBefore;
  let migratedSettings = hasSyncedBefore;

  const txCol = collection(db, 'users', uid, 'transactions');
  const unsubTx = onSnapshot(txCol, async (snap) => {
    if (snap.empty && !migratedTx && transactions.length > 0) {
      migratedTx = true;
      try {
        await commitBatchedWrites(transactions, (batch, t) => {
          const clean = sanitizeTransaction(t);
          if (!clean) return;
          batch.set(doc(db, 'users', uid, 'transactions', clean.id), clean);
        });
        localStorage.setItem(cloudSyncedKey(uid), '1');
      } catch (err) {
        console.error('Firestore tx migration failed:', err);
      }
      return;
    }
    migratedTx = true;
    localStorage.setItem(cloudSyncedKey(uid), '1');
    transactions = snap.docs
      .map(d => sanitizeTransaction(d.data()))
      .filter(Boolean)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    saveTransactions();
    renderAll();
  }, (err) => console.error('Firestore tx sync error:', err));

  const catCol = collection(db, 'users', uid, 'categories');
  const unsubCats = onSnapshot(catCol, async (snap) => {
    if (snap.empty && !migratedCats && customCategories.length > 0) {
      migratedCats = true;
      try {
        await commitBatchedWrites(customCategories, (batch, c) => {
          const clean = sanitizeCategory(c);
          if (!clean) return;
          batch.set(doc(db, 'users', uid, 'categories', clean.id), clean);
        });
      } catch (err) {
        console.error('Firestore category migration failed:', err);
      }
      return;
    }
    migratedCats = true;
    customCategories = snap.docs.map(d => sanitizeCategory(d.data())).filter(Boolean);
    saveCustomCategories();
    renderCategoryGrid();
    renderAll();
  }, (err) => console.error('Firestore category sync error:', err));

  const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
  const unsubSet = onSnapshot(settingsRef, async (snap) => {
    if (!snap.exists()) {
      if (!migratedSettings) {
        migratedSettings = true;
        try {
          await setDoc(settingsRef, sanitizeSettings(appSettings));
        } catch (err) {
          console.error('Firestore settings init failed:', err);
        }
      }
      return;
    }
    migratedSettings = true;
    appSettings = sanitizeSettings({ ...appSettings, ...snap.data() });
    localStorage.setItem(settingsStorageKey(uid), JSON.stringify(appSettings));
    renderSettingsUI();
  }, (err) => console.error('Firestore settings sync error:', err));

  firestoreUnsubs.push(unsubTx, unsubCats, unsubSet);
}

function exitAppToAuth() {
  stopFirestoreSync();
  const prevUid = currentUser?.uid;
  if (prevUid && !currentUser?.isGuest) {
    clearUserLocalCache(prevUid);
  }
  currentUser = null;
  transactions = [];
  customCategories = [];
  appSettings = createDefaultSettings();
  expandedAnalyticsCategory = null;
  clearAuthForm();
  setAuthMode('signin');
  document.getElementById('account-initials').textContent = 'U';
  document.getElementById('account-name').textContent = 'Guest User';
  document.getElementById('account-email').textContent = 'Local session';
  document.getElementById('overview-greeting').textContent = 'Hello';
  document.getElementById('account-menu').classList.add('hidden');
  setAppChromeVisible(false);
  renderCategoryGrid();
  renderAll();
  renderSettingsUI();
  navigateTo('auth');
}

function showVerifyBanner(email) {
  const banner = document.getElementById('verify-email-banner');
  const addrEl = document.getElementById('verify-email-address');
  if (addrEl) addrEl.textContent = email || '';
  banner?.classList.remove('hidden');
}

function hideVerifyBanner() {
  document.getElementById('verify-email-banner')?.classList.add('hidden');
}

document.getElementById('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!auth) {
    setAuthMessage('Please add your Firebase config in app.js first, or click "Continue without account" below.');
    return;
  }
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const fullName = document.getElementById('auth-name').value.trim().slice(0, 80);
  const submitBtn = document.getElementById('auth-submit-btn');

  if (authMode === 'signup' && password.length < 8) {
    setAuthMessage('Password must be at least 8 characters long.');
    return;
  }

  submitBtn.disabled = true;
  setAuthMessage('');
  hideVerifyBanner();

  try {
    if (authMode === 'signup') {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (fullName) await updateProfile(cred.user, { displayName: fullName });
      await sendEmailVerification(cred.user);
      showVerifyBanner(cred.user.email || email);
      setAuthMessage('Verification email sent! Please click the link in your inbox before continuing.', false);
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await cred.user.reload();
      if (!cred.user.emailVerified) {
        showVerifyBanner(cred.user.email || email);
        setAuthMessage('Your email is not verified yet. Please verify your email address first.');
      }
    }
  } catch (err) {
    setAuthMessage(formatAuthError(err));
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('verify-check-btn')?.addEventListener('click', async () => {
  if (!auth?.currentUser) {
    hideVerifyBanner();
    setAuthMessage('Session expired. Please sign in again.');
    return;
  }
  try {
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true);
      hideVerifyBanner();
      setAuthMessage('');
      enterApp({
        uid: auth.currentUser.uid,
        displayName: auth.currentUser.displayName,
        email: auth.currentUser.email,
        isGuest: false
      });
    } else {
      setAuthMessage('Not verified yet. Click the link sent to your email (check Spam/Promotions too), then tap "I\'ve Verified — Continue".');
    }
  } catch (err) {
    setAuthMessage(formatAuthError(err));
  }
});

document.getElementById('verify-resend-btn')?.addEventListener('click', async () => {
  if (!auth?.currentUser) return;
  try {
    await sendEmailVerification(auth.currentUser);
    setAuthMessage('Verification email resent! Check your Inbox and Spam/Promotions folder.', false);
  } catch (err) {
    setAuthMessage(formatAuthError(err));
  }
});

document.getElementById('verify-cancel-btn')?.addEventListener('click', async () => {
  hideVerifyBanner();
  setAuthMessage('');
  if (auth?.currentUser) {
    await signOut(auth);
  }
});

if (auth) {
  getRedirectResult(auth).catch((err) => {
    if (err?.code) setAuthMessage(formatAuthError(err));
  });
}

document.getElementById('google-signin-btn').addEventListener('click', async () => {
  if (!auth) {
    setAuthMessage('Please add your Firebase config in app.js first, or click "Continue without account" below.');
    return;
  }
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
    setAuthMessage('Google Sign-In requires http:// or https:// (it cannot run from a file:// or content:// URI). Open Kinetix over https://localhost:8443 or Firebase Hosting, or use Email Sign In / Guest Mode below.');
    return;
  }
  setAuthMessage('');
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/cancelled-popup-request' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, provider);
      } catch (redirectErr) {
        setAuthMessage(formatAuthError(redirectErr));
      }
    } else {
      setAuthMessage(formatAuthError(err));
    }
  }
});

document.getElementById('auth-forgot-btn').addEventListener('click', async () => {
  if (!auth) {
    setAuthMessage('Configure Firebase in app.js to use password reset.');
    return;
  }
  const email = document.getElementById('auth-email').value.trim();
  if (!email) {
    setAuthMessage('Enter your email address above first.');
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    setAuthMessage('Password reset email sent! Check your Inbox and Spam/Promotions folder (only sent if this email was registered with Email & Password).', false);
  } catch (err) {
    setAuthMessage(formatAuthError(err));
  }
});

document.getElementById('guest-signin-btn').addEventListener('click', () => {
  document.getElementById('guest-confirm-modal')?.classList.remove('hidden');
});
document.getElementById('guest-modal-cancel')?.addEventListener('click', () => {
  document.getElementById('guest-confirm-modal')?.classList.add('hidden');
});
document.getElementById('guest-confirm-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'guest-confirm-modal') {
    e.target.classList.add('hidden');
  }
});
document.getElementById('guest-modal-confirm')?.addEventListener('click', () => {
  document.getElementById('guest-confirm-modal')?.classList.add('hidden');
  enterApp({ uid: 'guest', displayName: 'Guest', email: '', isGuest: true });
});

// Account Menu
document.getElementById('account-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  document.getElementById('account-menu').classList.toggle('hidden');
});
document.addEventListener('click', () => {
  document.getElementById('account-menu')?.classList.add('hidden');
});

document.getElementById('signout-btn').addEventListener('click', async () => {
  if (auth && currentUser && !currentUser.isGuest) {
    await signOut(auth);
  } else {
    exitAppToAuth();
  }
});

if (auth) {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (!user.emailVerified) {
        try { await user.reload(); } catch { }
      }
      const activeUser = auth.currentUser || user;
      if (!activeUser.emailVerified) {
        currentUser = null;
        stopFirestoreSync();
        setAppChromeVisible(false);
        navigateTo('auth');
        showVerifyBanner(activeUser.email || '');
        return;
      }
      hideVerifyBanner();
      enterApp({
        uid: activeUser.uid,
        displayName: activeUser.displayName,
        email: activeUser.email,
        isGuest: false
      });
    } else {
      hideVerifyBanner();
      exitAppToAuth();
    }
  });
}

// ── 5. Add Transaction Controls ────────────────────────────
const amountInput = document.getElementById('amount-input');

function updateRecordLabel() {
  const raw = parseFloat(amountInput.value);
  const val = Number.isFinite(raw) && raw > 0 ? Math.min(raw, MAX_AMOUNT) : 0;
  const action = currentTxType === 'expense' ? 'Record Expense' : 'Record Income';
  document.getElementById('record-label').textContent = `${action} — ${formatINR(val)}`;
}

amountInput.addEventListener('input', updateRecordLabel);

document.querySelectorAll('.amount-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const addAmount = parseFloat(btn.dataset.add) || 0;
    const current = Number.isFinite(parseFloat(amountInput.value)) ? parseFloat(amountInput.value) : 0;
    const next = Math.min(MAX_AMOUNT, Math.max(0, current + addAmount));
    amountInput.value = next.toFixed(2);
    updateRecordLabel();
  });
});

document.getElementById('clear-amt-btn').addEventListener('click', () => {
  amountInput.value = '0.00';
  updateRecordLabel();
});

function switchTab(tab) {
  currentTxType = tab === 'income' ? 'income' : 'expense';
  const expBtn = document.getElementById('tab-expense');
  const incBtn = document.getElementById('tab-income');
  if (currentTxType === 'expense') {
    expBtn.classList.add('bg-primary', 'text-on-primary', 'shadow-sm');
    expBtn.classList.remove('text-on-surface-variant');
    incBtn.classList.remove('bg-primary', 'text-on-primary', 'shadow-sm');
    incBtn.classList.add('text-on-surface-variant');
  } else {
    incBtn.classList.add('bg-primary', 'text-on-primary', 'shadow-sm');
    incBtn.classList.remove('text-on-surface-variant');
    expBtn.classList.remove('bg-primary', 'text-on-primary', 'shadow-sm');
    expBtn.classList.add('text-on-surface-variant');
  }
  updateRecordLabel();
}

document.getElementById('tab-expense')?.addEventListener('click', () => switchTab('expense'));
document.getElementById('tab-income')?.addEventListener('click', () => switchTab('income'));

function selectCategory(catId) {
  if (!isSafeId(catId)) return;
  selectedCategory = catId;
  renderCategoryGrid();
}

function deleteCustomCategory(catId) {
  if (!isSafeId(catId)) return;
  customCategories = customCategories.filter(c => c.id !== catId);
  if (selectedCategory === catId) selectedCategory = 'dining';
  saveCustomCategories();
  renderCategoryGrid();
  if (isCloudSyncActive()) {
    deleteDoc(doc(db, 'users', currentUser.uid, 'categories', catId))
      .catch(err => console.error('Firestore delete category failed:', err));
  }
}

function renderCategoryGrid() {
  const grid = document.getElementById('category-grid');
  if (!grid) return;
  const allCats = [
    ...PRESET_CATEGORIES.map(c => ({ id: c.id, name: c.short, svg: c.svg, isCustom: false })),
    ...customCategories.map(c => ({ id: c.id, name: c.name, emoji: c.emoji, isCustom: true }))
  ];

  document.getElementById('cat-count-badge').textContent = `${allCats.length} Categories`;

  grid.innerHTML = allCats.map(c => {
    const active = selectedCategory === c.id;
    const iconHtml = c.isCustom
      ? `<span class="text-[20px] leading-none">${escapeHtml(c.emoji)}</span>`
      : c.svg;
    const safeId = escapeHtml(c.id);
    return `
      <div class="relative group">
        <button class="cat-card w-full flex flex-col items-center justify-center p-2.5 rounded-xl ${active ? 'bg-primary-fixed text-on-primary-fixed relative overflow-hidden' : 'bg-surface-container-lowest hover:bg-surface-container-low text-on-surface'} shadow-sm transition-all" data-cat="${safeId}" type="button">
          <div class="w-10 h-10 rounded-full ${active ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant'} flex items-center justify-center mb-1.5 overflow-hidden">
            ${iconHtml}
          </div>
          <span class="font-label-md text-label-md truncate max-w-full ${active ? 'font-semibold tracking-tight text-on-primary-fixed' : 'text-on-surface-variant'}">${escapeHtml(c.name)}</span>
          <span class="w-1.5 h-1.5 rounded-full ${active ? 'bg-primary' : 'bg-transparent'} mt-1"></span>
        </button>
        ${c.isCustom ? `<button data-delete-cat="${safeId}" aria-label="Remove category" class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-surface-container-high hover:bg-error-container text-on-surface-variant hover:text-error text-[11px] font-bold flex items-center justify-center shadow-sm opacity-80 group-hover:opacity-100 transition-opacity" type="button">✕</button>` : ''}
      </div>`;
  }).join('');
}

document.getElementById('category-grid')?.addEventListener('click', (e) => {
  const delBtn = e.target.closest('[data-delete-cat]');
  if (delBtn) {
    e.stopPropagation();
    deleteCustomCategory(delBtn.dataset.deleteCat);
    return;
  }
  const catBtn = e.target.closest('.cat-card[data-cat]');
  if (catBtn) {
    selectCategory(catBtn.dataset.cat);
  }
});

document.getElementById('toggle-custom-cat-btn').addEventListener('click', () => {
  const form = document.getElementById('custom-cat-form');
  form.classList.toggle('hidden');
  if (!form.classList.contains('hidden')) {
    document.getElementById('custom-cat-name').focus();
  }
});

document.getElementById('close-custom-cat-btn').addEventListener('click', () => {
  document.getElementById('custom-cat-form').classList.add('hidden');
});

document.querySelectorAll('.emoji-pick').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('custom-cat-emoji').value = btn.textContent.trim();
  });
});

document.getElementById('save-custom-cat-btn').addEventListener('click', () => {
  const rawEmoji = (document.getElementById('custom-cat-emoji').value || '✨').trim();
  const emoji = UNSAFE_EMOJI_CHARS_RE.test(rawEmoji) ? sanitizeEmoji(rawEmoji) : (rawEmoji.slice(0, MAX_EMOJI_LENGTH) || '✨');
  const nameInput = document.getElementById('custom-cat-name');
  const name = nameInput.value.trim().slice(0, MAX_CATEGORY_NAME_LENGTH);
  if (!name) {
    nameInput.focus();
    return;
  }
  const id = 'custom_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const newCat = { id, name, emoji };
  customCategories.push(newCat);
  saveCustomCategories();
  selectedCategory = id;
  nameInput.value = '';
  document.getElementById('custom-cat-form').classList.add('hidden');
  renderCategoryGrid();
  if (isCloudSyncActive()) {
    setDoc(doc(db, 'users', currentUser.uid, 'categories', id), newCat)
      .catch(err => console.error('Firestore save category failed:', err));
  }
});

function updateAddDateDisplay() {
  const dateEl = document.getElementById('add-date-input');
  const labelEl = document.getElementById('add-timestamp');
  if (!dateEl || !labelEl) return;
  const val = dateEl.value;
  const now = new Date();
  if (!val || val === getDateKey(now)) {
    labelEl.textContent = now.toLocaleString('en-IN', {
      day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
    });
  } else if (ISO_DATE_RE.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!Number.isNaN(parsed.getTime())) {
      labelEl.textContent = parsed.toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
      });
    }
  }
}

document.getElementById('add-date-input')?.addEventListener('change', updateAddDateDisplay);
document.getElementById('add-date-today-btn')?.addEventListener('click', () => {
  const dateEl = document.getElementById('add-date-input');
  if (dateEl) dateEl.value = getDateKey(new Date());
  updateAddDateDisplay();
});

document.getElementById('record-btn').addEventListener('click', () => {
  const amount = parseFloat(amountInput.value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    amountInput.focus();
    return;
  }

  const memoInput = document.getElementById('transaction-memo');
  const memo = memoInput.value.trim().slice(0, MAX_MEMO_LENGTH);
  const meta = getCategoryMeta(selectedCategory);

  const now = new Date();
  const dateVal = document.getElementById('add-date-input')?.value;
  let txDate = now;
  if (dateVal && ISO_DATE_RE.test(dateVal) && dateVal !== getDateKey(now)) {
    const [y, m, d] = dateVal.split('-').map(Number);
    const candidate = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
    if (!Number.isNaN(candidate.getTime())) {
      txDate = candidate;
    }
  }

  const safeCategory = isSafeId(selectedCategory) ? selectedCategory : 'more';
  const newTx = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    type: currentTxType,
    amount,
    category: safeCategory,
    memo: (memo || (currentTxType === 'income' ? 'Income Deposit' : meta.label)).slice(0, MAX_MEMO_LENGTH),
    timestamp: txDate.toISOString()
  };
  transactions.unshift(newTx);
  transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  saveTransactions();
  renderAll();
  if (isCloudSyncActive()) {
    setDoc(doc(db, 'users', currentUser.uid, 'transactions', newTx.id), newTx)
      .catch(err => console.error('Firestore add tx failed:', err));
  }

  amountInput.value = '0.00';
  memoInput.value = '';
  if (document.getElementById('add-date-input')) {
    document.getElementById('add-date-input').value = getDateKey(new Date());
    updateAddDateDisplay();
  }
  updateRecordLabel();

  const btn = document.getElementById('record-btn');
  btn.innerHTML = '<span class="material-symbols-outlined text-[22px]" style="font-variation-settings: \'FILL\' 1;">check_circle</span><span>Recorded!</span>';
  btn.style.background = '#52b788';
  setTimeout(() => {
    btn.innerHTML = '<span class="material-symbols-outlined text-[22px]" style="font-variation-settings: \'FILL\' 1;">check_circle</span><span id="record-label"></span>';
    btn.style.background = '';
    updateRecordLabel();
    navigateTo('overview');
  }, 650);
});

let editingTxId = null;

function openEditTxDate(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;
  editingTxId = id;
  const d = parseSafeDate(tx.timestamp);
  document.getElementById('edit-tx-date-input').value = getDateKey(d);
  document.getElementById('edit-tx-time-input').value = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  document.getElementById('edit-tx-date-summary').textContent = `${tx.memo} • ${tx.type === 'income' ? '+' : '-'}${formatINR(tx.amount)}`;
  document.getElementById('edit-tx-date-modal')?.classList.remove('hidden');
}

document.getElementById('edit-tx-date-cancel')?.addEventListener('click', () => {
  editingTxId = null;
  document.getElementById('edit-tx-date-modal')?.classList.add('hidden');
});

document.getElementById('edit-tx-date-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'edit-tx-date-modal') {
    editingTxId = null;
    e.target.classList.add('hidden');
  }
});

document.getElementById('edit-tx-date-save')?.addEventListener('click', () => {
  if (!editingTxId) return;
  const dateVal = document.getElementById('edit-tx-date-input')?.value;
  const tx = transactions.find(t => t.id === editingTxId);
  if (!tx || !dateVal || !ISO_DATE_RE.test(dateVal)) return;

  const orig = parseSafeDate(tx.timestamp);
  const [y, m, d] = dateVal.split('-').map(Number);
  const timeVal = document.getElementById('edit-tx-time-input')?.value;
  const timeValid = /^\d{2}:\d{2}$/.test(timeVal || '');
  const [hh, mm] = timeValid ? timeVal.split(':').map(Number) : [orig.getHours(), orig.getMinutes()];
  const updatedDate = new Date(y, m - 1, d, hh, mm, orig.getSeconds());
  if (Number.isNaN(updatedDate.getTime())) return;

  tx.timestamp = updatedDate.toISOString();

  transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  saveTransactions();
  renderAll();

  if (isCloudSyncActive()) {
    const cleanTx = sanitizeTransaction(tx);
    if (cleanTx) {
      setDoc(doc(db, 'users', currentUser.uid, 'transactions', cleanTx.id), cleanTx)
        .catch(err => console.error('Firestore update tx date failed:', err));
    }
  }

  editingTxId = null;
  document.getElementById('edit-tx-date-modal')?.classList.add('hidden');
});

// Share & Export Ledger
function buildSummaryText() {
  const totalIn = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = totalIn - totalOut;
  return `Kinetix INR Summary\nNet Balance: ${formatINR(net)}\nTotal In: ${formatINR(totalIn)}\nTotal Out: ${formatINR(totalOut)}\nTransactions: ${transactions.length}\nhttps://kinetix-9ad9b.web.app`;
}

document.getElementById('export-ledger-btn')?.addEventListener('click', () => {
  document.getElementById('export-modal')?.classList.remove('hidden');
});
document.getElementById('export-close-btn')?.addEventListener('click', () => {
  document.getElementById('export-modal')?.classList.add('hidden');
});
document.getElementById('export-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'export-modal') e.target.classList.add('hidden');
});

document.getElementById('export-csv-btn')?.addEventListener('click', () => {
  const header = ['Date', 'Time', 'Type', 'Category', 'Memo', 'Amount (INR)'];
  const rows = transactions.map(t => {
    const d = parseSafeDate(t.timestamp);
    const meta = getCategoryMeta(t.category);
    const amt = Number.isFinite(t.amount) ? t.amount : 0;
    return [
      getDateKey(d),
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      t.type,
      t.type === 'income' ? 'Income' : meta.label,
      t.memo,
      amt.toFixed(2)
    ].map(escapeCsvCell).join(',');
  });
  const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kinetix-ledger-${getDateKey(new Date())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  document.getElementById('export-modal')?.classList.add('hidden');
});

document.getElementById('export-share-btn')?.addEventListener('click', async () => {
  const text = buildSummaryText();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Kinetix INR Ledger', text });
      document.getElementById('export-modal')?.classList.add('hidden');
      return;
    } catch { }
  }
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      const lbl = document.getElementById('export-copy-label');
      if (lbl) {
        lbl.textContent = 'Copied to Clipboard!';
        setTimeout(() => { lbl.textContent = 'Copy Summary'; }, 2000);
      }
    } catch { }
  }
});

document.getElementById('export-copy-btn')?.addEventListener('click', async () => {
  const text = buildSummaryText();
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      const lbl = document.getElementById('export-copy-label');
      if (lbl) {
        lbl.textContent = 'Copied!';
        setTimeout(() => { lbl.textContent = 'Copy Summary'; }, 2000);
      }
    } catch { }
  }
});

function deleteTransaction(id) {
  if (!isSafeId(id)) return;
  transactions = transactions.filter(t => t.id !== id);
  saveTransactions();
  renderAll();
  if (isCloudSyncActive()) {
    deleteDoc(doc(db, 'users', currentUser.uid, 'transactions', id))
      .catch(err => console.error('Firestore delete tx failed:', err));
  }
}

// Event delegation for Recent Activity list
document.getElementById('recent-activity-list')?.addEventListener('click', (e) => {
  const delBtn = e.target.closest('[data-delete-tx]');
  if (delBtn) {
    e.stopPropagation();
    deleteTransaction(delBtn.dataset.deleteTx);
    return;
  }
  const row = e.target.closest('[data-edit-tx]');
  if (row) {
    openEditTxDate(row.dataset.editTx);
  }
});

// ── 6. Live Dashboard Rendering (Overview, Analytics, Trends) ──
function renderAll() {
  const now = new Date();
  const monthName = now.toLocaleString('en-IN', { month: 'long' });
  const thisMonthKey = getMonthKey(now);
  const thisMonthTx = transactions.filter(t => getMonthKey(parseSafeDate(t.timestamp)) === thisMonthKey);
  const totalIn = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthExpenses = thisMonthTx.filter(t => t.type === 'expense');
  const monthOut = monthExpenses.reduce((s, t) => s + t.amount, 0);
  const net = totalIn - totalOut;
  const inCount = transactions.filter(t => t.type === 'income').length;

  // Overview Hero
  const netParts = inrFormatter.format(Math.abs(net)).split('.');
  const sign = net < 0 ? '-' : '';
  document.getElementById('ov-net-balance').innerHTML = `${sign}₹${escapeHtml(netParts[0])}<span class="text-headline-sm font-headline-sm text-on-surface-variant">.${escapeHtml(netParts[1])}</span>`;
  const txCountEl = document.getElementById('ov-tx-count-label');
  if (txCountEl) txCountEl.textContent = `${transactions.length} transaction${transactions.length === 1 ? '' : 's'}`;
  document.getElementById('overview-subtitle').textContent = `Here is your financial pulse for ${monthName}`;
  document.getElementById('add-available-balance').textContent = `${formatINR(net)} Available`;

  const savingsPct = totalIn > 0 ? ((net / totalIn) * 100).toFixed(1) : '0.0';
  const badgeHtml = `<span class="material-symbols-outlined text-[14px]">${net >= 0 ? 'trending_up' : 'trending_down'}</span>${net >= 0 && totalIn > 0 ? '+' : ''}${escapeHtml(savingsPct)}%`;
  document.getElementById('ov-net-badge').innerHTML = badgeHtml;
  const desktopBadge = document.getElementById('ov-net-badge-desktop');
  if (desktopBadge) desktopBadge.innerHTML = badgeHtml;

  // Dual Cashflow (Total Out resets to ₹0 at the start of each new month)
  document.getElementById('ov-total-in').textContent = formatINR(totalIn);
  document.getElementById('ov-in-sub').textContent = `${inCount} inflow${inCount === 1 ? '' : 's'}`;
  document.getElementById('ov-total-out').textContent = formatINR(monthOut);
  const outRatio = totalIn > 0 ? Math.round((monthOut / totalIn) * 100) : 0;
  document.getElementById('ov-out-sub').textContent = `${outRatio}% of income`;

  // Spending Benchmark (Current month)
  const expenses = transactions.filter(t => t.type === 'expense');
  const dayOfMonth = Math.max(1, now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const avgTxSpend = monthExpenses.length > 0 ? monthOut / monthExpenses.length : 0;
  const dailyBurn = monthOut / dayOfMonth;
  const projected = dailyBurn * daysInMonth;
  const ceiling = totalIn > 0 ? totalIn / daysInMonth : 0;
  const buffer = ceiling - dailyBurn;
  const projPct = totalIn > 0 ? Math.min(100, Math.round((projected / totalIn) * 100)) : (monthOut > 0 ? 100 : 0);

  document.getElementById('ov-bench-status').textContent = monthExpenses.length === 0 ? 'No Data' : (totalIn > 0 && projected > totalIn ? 'Over Pace' : 'On Track');
  document.getElementById('ov-avg-spend').textContent = formatINR(avgTxSpend);
  document.getElementById('ov-daily-burn').innerHTML = `${escapeHtml(formatINR(dailyBurn))}<span class="text-body-sm text-on-surface-variant font-body-sm font-normal"> / day</span>`;
  document.getElementById('ov-ceiling').textContent = `Ceiling: ${formatINR(ceiling)}/day`;
  document.getElementById('ov-buffer').textContent = `${buffer >= 0 ? '+' : ''}${formatINR(buffer)} buffer`;
  document.getElementById('ov-projected').textContent = formatINR(projected);
  document.getElementById('ov-proj-pct').textContent = `${projPct}%`;
  document.getElementById('ov-proj-bar').style.width = `${projPct}%`;

  // Sparkline
  renderSparkline();

  // Recent Activity
  const listEl = document.getElementById('recent-activity-list');
  if (transactions.length === 0) {
    listEl.innerHTML = `
      <div class="p-6 text-center space-y-2">
        <div class="w-11 h-11 rounded-full bg-surface-container mx-auto flex items-center justify-center text-primary">
          <span class="material-symbols-outlined text-[22px]">receipt_long</span>
        </div>
        <p class="font-title-md text-title-md text-on-surface">No transactions yet</p>
        <p class="font-body-sm text-body-sm text-on-surface-variant">Tap + below to record your first ₹ expense or income.</p>
      </div>`;
  } else {
    listEl.innerHTML = transactions.slice(0, 10).map((t, idx) => {
      const meta = getCategoryMeta(t.category);
      const isInc = t.type === 'income';
      const timeStr = parseSafeDate(t.timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
      const avatarHtml = isInc
        ? '<span class="material-symbols-outlined text-[20px]">account_balance</span>'
        : (meta.isCustom ? `<span class="text-[20px] leading-none">${escapeHtml(meta.emoji)}</span>` : meta.svg);
      const safeId = escapeHtml(t.id);
      return `
        ${idx > 0 ? '<div class="h-px w-full bg-surface-container-high/60"></div>' : ''}
        <div data-edit-tx="${safeId}" title="Tap to change date" class="cursor-pointer flex items-center justify-between p-space-md ${isInc ? 'bg-secondary-fixed/20' : ''} hover:bg-surface-container-low/60 transition-colors">
          <div class="flex items-center gap-space-sm min-w-0 pr-space-xs">
            <div class="w-10 h-10 rounded-full ${isInc ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container text-primary'} flex items-center justify-center shrink-0">
              ${avatarHtml}
            </div>
            <div class="min-w-0">
              <span class="font-title-md text-title-md text-on-surface truncate block">${escapeHtml(t.memo)}</span>
              <span class="font-body-sm text-body-sm text-on-surface-variant truncate block">${isInc ? 'Income' : escapeHtml(meta.label)} • ${escapeHtml(timeStr)}</span>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="text-right">
              <span class="font-title-md text-title-md ${isInc ? 'text-primary font-bold' : 'text-on-surface'} block">${isInc ? '+' : '-'}${escapeHtml(formatINR(t.amount))}</span>
              <span class="font-label-md text-label-md text-on-surface-variant">${isInc ? 'Credit' : 'Debit'}</span>
            </div>
            <button data-delete-tx="${safeId}" aria-label="Delete transaction" class="w-7 h-7 rounded-full hover:bg-error-container text-on-surface-variant hover:text-error flex items-center justify-center transition-colors" type="button">
              <span class="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </div>
        </div>`;
    }).join('');
  }

  // Analytics Screen
  renderAnalytics();

  // Trends Screen
  renderTrends(totalOut, totalIn, expenses);
}

function buildSmoothBezierPath(pts) {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(12, Math.min(72, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(12, Math.min(72, p2.y - (p3.y - p1.y) / 6));
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

let sparkNodes = [];

function renderSparkline() {
  const line = document.getElementById('ov-spark-line');
  const area = document.getElementById('ov-spark-area');
  const dot = document.getElementById('ov-spark-dot');
  const halo = document.getElementById('ov-spark-halo');
  const haloOuter = document.getElementById('ov-spark-halo-outer');
  const labelsEl = document.getElementById('ov-spark-labels');
  if (!line || !area) return;

  if (transactions.length === 0) {
    sparkNodes = [];
    line.setAttribute('d', 'M0,66 L420,66');
    area.setAttribute('d', 'M0,66 L420,66 L420,74 L0,74 Z');
    dot?.setAttribute('cx', '420'); dot?.setAttribute('cy', '66');
    halo?.setAttribute('cx', '420'); halo?.setAttribute('cy', '66');
    haloOuter?.setAttribute('cx', '420'); haloOuter?.setAttribute('cy', '66');
    if (labelsEl) labelsEl.innerHTML = '<span>Start</span><span>Today</span>';
    return;
  }

  const chronological = [...transactions].reverse();
  let running = 0;
  const entries = [{ balance: 0, label: 'Start', delta: 0, date: 'Start' }];
  chronological.forEach(t => {
    const delta = t.type === 'income' ? t.amount : -t.amount;
    running += delta;
    const dateStr = parseSafeDate(t.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    entries.push({ balance: running, label: t.memo, delta, date: dateStr });
  });

  const vals = entries.map(e => e.balance);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  sparkNodes = entries.map((e, i) => ({
    ...e,
    x: (i / Math.max(1, entries.length - 1)) * 420,
    y: 66 - ((e.balance - min) / range) * 48
  }));

  const dLine = buildSmoothBezierPath(sparkNodes);
  const last = sparkNodes[sparkNodes.length - 1];
  line.setAttribute('d', dLine);
  area.setAttribute('d', `${dLine} L420,74 L0,74 Z`);
  dot?.setAttribute('cx', last.x.toFixed(1)); dot?.setAttribute('cy', last.y.toFixed(1));
  halo?.setAttribute('cx', last.x.toFixed(1)); halo?.setAttribute('cy', last.y.toFixed(1));
  haloOuter?.setAttribute('cx', last.x.toFixed(1)); haloOuter?.setAttribute('cy', last.y.toFixed(1));

  if (labelsEl) {
    const maxTicks = 6;
    const step = Math.max(1, Math.floor((entries.length - 1) / (maxTicks - 1)));
    const ticks = [];
    for (let i = 0; i < entries.length; i += step) {
      ticks.push(entries[i].date);
    }
    if (ticks[ticks.length - 1] !== entries[entries.length - 1].date) {
      if (ticks.length >= maxTicks) ticks[ticks.length - 1] = entries[entries.length - 1].date;
      else ticks.push(entries[entries.length - 1].date);
    }
    labelsEl.innerHTML = ticks.map(lbl => `<span>${escapeHtml(lbl)}</span>`).join('');
  }
}

(function bindSparklineHover() {
  const wrap = document.getElementById('ov-spark-wrap');
  const tooltip = document.getElementById('ov-spark-tooltip');
  const crosshair = document.getElementById('ov-spark-crosshair');
  const hoverDot = document.getElementById('ov-spark-hover-dot');
  const desktopBadge = document.getElementById('ov-net-badge-desktop');
  if (!wrap || !tooltip || !crosshair || !hoverDot) return;

  function showAtClientX(clientX) {
    if (sparkNodes.length === 0) return;
    const rect = wrap.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const svgX = (relX / Math.max(1, rect.width)) * 420;

    let nearest = sparkNodes[0];
    let bestDist = Infinity;
    for (const n of sparkNodes) {
      const dist = Math.abs(n.x - svgX);
      if (dist < bestDist) { bestDist = dist; nearest = n; }
    }

    crosshair.setAttribute('x1', nearest.x.toFixed(1));
    crosshair.setAttribute('x2', nearest.x.toFixed(1));
    crosshair.classList.remove('hidden');

    hoverDot.setAttribute('cx', nearest.x.toFixed(1));
    hoverDot.setAttribute('cy', nearest.y.toFixed(1));
    hoverDot.classList.remove('hidden');

    const badgeHtml = nearest.delta === 0
      ? ''
      : `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
          nearest.delta > 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-error-container text-on-error-container'
        }">${nearest.delta > 0 ? '+' : '-'}${escapeHtml(formatINR(Math.abs(nearest.delta), true))}</span>`;
    const metaLine = (nearest.date && nearest.date !== 'Start')
      ? `${nearest.label} · ${nearest.date}`
      : nearest.label;
    tooltip.innerHTML = `
      <div class="flex items-center gap-1.5">
        <span class="font-bold text-on-surface text-[12px] leading-tight tabular-nums">${escapeHtml(formatINR(nearest.balance))}</span>
        ${badgeHtml}
      </div>
      <div class="text-[11px] text-on-surface-variant truncate leading-tight mt-0.5">${escapeHtml(metaLine)}</div>`;

    tooltip.classList.remove('hidden');
    desktopBadge?.classList.add('opacity-0');

    const tipW = tooltip.offsetWidth || 150;
    if (tipW + 8 >= rect.width) {
      tooltip.style.left = '50%';
    } else {
      const halfTip = tipW / 2;
      const centerPx = (nearest.x / 420) * rect.width;
      const clampedPx = Math.max(halfTip + 4, Math.min(rect.width - halfTip - 4, centerPx));
      tooltip.style.left = `${clampedPx.toFixed(1)}px`;
    }
  }

  function hideHover() {
    tooltip.classList.add('hidden');
    crosshair.classList.add('hidden');
    hoverDot.classList.add('hidden');
    desktopBadge?.classList.remove('opacity-0');
  }

  wrap.addEventListener('mousemove', (e) => showAtClientX(e.clientX));
  wrap.addEventListener('touchstart', (e) => {
    if (e.touches[0]) showAtClientX(e.touches[0].clientX);
  }, { passive: true });
  wrap.addEventListener('touchmove', (e) => {
    if (e.touches[0]) showAtClientX(e.touches[0].clientX);
  }, { passive: true });
  wrap.addEventListener('mouseleave', hideHover);
  wrap.addEventListener('touchend', hideHover);
})();

let analyticsPeriod = 'this';
let calCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calSelectedDateKey = null;

function getMonthKey(dateObj) {
  return `${dateObj.getFullYear()}-${dateObj.getMonth()}`;
}

function getDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toggleAnalyticsCategory(key) {
  const nextKey = (expandedAnalyticsCategory === key) ? null : key;
  expandedAnalyticsCategory = nextKey;
  document.querySelectorAll('.an-cat-card').forEach(card => {
    card.classList.toggle('open', card.dataset.catKey === nextKey);
  });
}

// Event delegation for Analytics category cards and nested transactions
document.getElementById('an-category-cards')?.addEventListener('click', (e) => {
  const delBtn = e.target.closest('[data-delete-tx]');
  if (delBtn) {
    e.stopPropagation();
    deleteTransaction(delBtn.dataset.deleteTx);
    return;
  }
  const editRow = e.target.closest('[data-edit-tx]');
  if (editRow) {
    e.stopPropagation();
    openEditTxDate(editRow.dataset.editTx);
    return;
  }
  const card = e.target.closest('.an-cat-card[data-cat-key]');
  if (card) {
    toggleAnalyticsCategory(card.dataset.catKey);
  }
});

function renderAnalytics() {
  const now = new Date();
  const thisMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const thisKey = getMonthKey(thisMonthDate);
  const lastKey = getMonthKey(lastMonthDate);

  let thisMonthSpend = 0;
  let lastMonthSpend = 0;
  transactions.forEach(t => {
    if (t.type !== 'expense') return;
    const k = getMonthKey(parseSafeDate(t.timestamp));
    if (k === thisKey) thisMonthSpend += t.amount;
    else if (k === lastKey) lastMonthSpend += t.amount;
  });

  const lastMonthLabelName = lastMonthDate.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
  const lastCapEl = document.getElementById('an-last-month-caption');
  const lastTotEl = document.getElementById('an-last-month-total');
  const momDiffEl = document.getElementById('an-mom-diff-badge');
  if (lastCapEl) lastCapEl.textContent = `Last Month (${lastMonthLabelName})`;
  if (lastTotEl) lastTotEl.textContent = formatINR(lastMonthSpend);
  if (momDiffEl) {
    if (lastMonthSpend === 0 && thisMonthSpend === 0) {
      momDiffEl.textContent = 'No prior data';
    } else if (lastMonthSpend === 0) {
      momDiffEl.textContent = 'New this mo';
    } else {
      const diffPct = Math.round(((thisMonthSpend - lastMonthSpend) / lastMonthSpend) * 100);
      momDiffEl.textContent = `${diffPct > 0 ? '+' : ''}${diffPct}% vs last mo`;
    }
  }

  const targetKey = analyticsPeriod === 'last' ? lastKey : thisKey;
  const periodTx = transactions.filter(t => getMonthKey(parseSafeDate(t.timestamp)) === targetKey);
  const periodExpenses = periodTx.filter(t => t.type === 'expense');
  const periodTotalOut = periodExpenses.reduce((s, t) => s + t.amount, 0);
  const periodTotalIn = periodTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  document.getElementById('an-total-spent').textContent = formatINR(periodTotalOut);
  const outPct = periodTotalIn > 0 ? Math.round((periodTotalOut / periodTotalIn) * 100) : 0;
  document.getElementById('an-delta-badge').textContent = `${outPct}%`;

  const groups = { dining: 0, housing: 0, groceries: 0, transport: 0, other: 0 };
  const counts = { dining: 0, housing: 0, groceries: 0, transport: 0, other: 0 };
  const customBreakdown = new Map();

  periodExpenses.forEach(t => {
    const meta = getCategoryMeta(t.category);
    groups[meta.group] += t.amount;
    if (meta.isCustom) {
      let entry = customBreakdown.get(t.category);
      if (!entry) {
        entry = {
          id: t.category,
          title: meta.label,
          emoji: meta.emoji || '✨',
          amt: 0,
          cnt: 0
        };
        customBreakdown.set(t.category, entry);
      }
      entry.amt += t.amount;
      entry.cnt += 1;
    } else {
      counts[meta.group] += 1;
    }
  });

  const keys = ['dining', 'housing', 'groceries', 'transport', 'other'];
  const circumference = 2 * Math.PI * 62;
  let offset = 0;

  keys.forEach((k, idx) => {
    const pct = periodTotalOut > 0 ? Math.round((groups[k] / periodTotalOut) * 100) : 0;
    document.getElementById(`an-pct-${k}`).textContent = `${pct}%`;

    const seg = document.getElementById(`donut-seg-${idx}`);
    const dash = periodTotalOut > 0 ? (groups[k] / periodTotalOut) * circumference : 0;
    seg.setAttribute('stroke-dasharray', `${dash.toFixed(2)} ${circumference.toFixed(2)}`);
    seg.setAttribute('stroke-dashoffset', `${(-offset).toFixed(2)}`);
    offset += dash;
  });

  const alertEl = document.getElementById('an-smart-alert');
  if (periodExpenses.length === 0) {
    alertEl.textContent = analyticsPeriod === 'last'
      ? `No expenses recorded in ${lastMonthLabelName}.`
      : 'Add your first ₹ transaction to unlock real-time spending insights.';
  } else {
    const topKey = keys.reduce((a, b) => (groups[a] >= groups[b] ? a : b));
    const topNames = { dining: 'Food & Dining', housing: 'Housing', groceries: 'Groceries', transport: 'Transport', other: 'Shopping & Others' };
    const topPct = periodTotalOut > 0 ? Math.round((groups[topKey] / periodTotalOut) * 100) : 0;
    alertEl.innerHTML = `<span class="font-semibold text-primary">${escapeHtml(topNames[topKey])}</span> accounts for <span class="font-semibold text-primary">${topPct}%</span> (${escapeHtml(formatINR(groups[topKey]))}) of your ${analyticsPeriod === 'last' ? 'last month' : 'current month'} spending.`;
  }

  const otherPresetAmt = periodExpenses
    .filter(t => {
      const m = getCategoryMeta(t.category);
      return !m.isCustom && m.group === 'other';
    })
    .reduce((s, t) => s + t.amount, 0);

  const cardsMeta = [
    { key: 'dining', title: 'Food & Dining', icon: 'restaurant', amt: groups.dining, cnt: counts.dining, iconBg: 'bg-primary-fixed/50 text-primary', bar: 'bg-primary', text: 'text-primary' },
    { key: 'housing', title: 'Housing & Utilities', icon: 'home', amt: groups.housing, cnt: counts.housing, iconBg: 'bg-secondary-fixed text-secondary', bar: 'bg-secondary', text: 'text-secondary' },
    { key: 'groceries', title: 'Groceries', icon: 'shopping_cart', amt: groups.groceries, cnt: counts.groceries, iconBg: 'bg-surface-container text-emerald-800', bar: 'bg-emerald-700', text: 'text-emerald-800' },
    { key: 'transport', title: 'Transportation', icon: 'directions_car', amt: groups.transport, cnt: counts.transport, iconBg: 'bg-tertiary-fixed text-tertiary', bar: 'bg-tertiary-container', text: 'text-tertiary' },
    { key: 'other', title: 'Entertainment & Shopping', icon: 'shopping_bag', amt: otherPresetAmt, cnt: counts.other, iconBg: 'bg-surface-container-high text-on-surface-variant', bar: 'bg-outline', text: 'text-outline' }
  ];

  customBreakdown.forEach(cb => {
    cardsMeta.push({
      key: cb.id,
      title: cb.title,
      emoji: cb.emoji,
      amt: cb.amt,
      cnt: cb.cnt,
      iconBg: 'bg-primary-fixed/40 text-primary',
      bar: 'bg-primary',
      text: 'text-primary'
    });
  });

  document.getElementById('an-cat-count-badge').textContent = `${cardsMeta.length} Categories`;
  document.getElementById('an-category-cards').innerHTML = cardsMeta.map(c => {
    const pct = periodTotalOut > 0 ? Math.round((c.amt / periodTotalOut) * 100) : 0;
    const avatarHtml = c.emoji
      ? `<span class="text-xl leading-none">${escapeHtml(c.emoji)}</span>`
      : `<span class="material-symbols-outlined text-[20px]">${escapeHtml(c.icon)}</span>`;
    const isExpanded = expandedAnalyticsCategory === c.key;

    const catTxs = periodExpenses.filter(t => {
      const m = getCategoryMeta(t.category);
      if (customBreakdown.has(c.key)) return t.category === c.key;
      return !m.isCustom && m.group === c.key;
    });

    const catTxHtml = catTxs.length === 0
      ? '<p class="font-body-sm text-body-sm text-on-surface-variant py-2 text-center">No transactions in this category.</p>'
      : catTxs.map((t, idx) => {
          const m = getCategoryMeta(t.category);
          const timeStr = parseSafeDate(t.timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
          const txIcon = m.isCustom ? `<span class="text-base leading-none">${escapeHtml(m.emoji)}</span>` : m.svg;
          const safeTxId = escapeHtml(t.id);
          return `
            ${idx > 0 ? '<div class="h-px w-full bg-surface-container-high/60"></div>' : ''}
            <div data-edit-tx="${safeTxId}" title="Tap to change date & time" class="cursor-pointer flex items-center justify-between py-2 px-1.5 rounded-lg hover:bg-surface-container-low/70 transition-colors">
              <div class="flex items-center gap-2.5 min-w-0 pr-2">
                <div class="w-8 h-8 rounded-full bg-surface-container text-primary flex items-center justify-center shrink-0">${txIcon}</div>
                <div class="min-w-0">
                  <span class="font-body-md text-body-md font-medium text-on-surface truncate block">${escapeHtml(t.memo)}</span>
                  <span class="text-[11px] text-on-surface-variant truncate block">${escapeHtml(m.label)} • ${escapeHtml(timeStr)}</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="font-title-md text-title-md text-on-surface font-semibold">-${escapeHtml(formatINR(t.amount))}</span>
                <button data-delete-tx="${safeTxId}" aria-label="Delete transaction" class="w-7 h-7 rounded-full hover:bg-error-container text-on-surface-variant hover:text-error flex items-center justify-center transition-colors" type="button">
                  <span class="material-symbols-outlined text-[15px]">delete</span>
                </button>
              </div>
            </div>`;
        }).join('');

    return `
      <div data-cat-key="${escapeHtml(c.key)}" class="an-cat-card ${isExpanded ? 'open' : ''} w-full bg-surface-container-lowest rounded-xl p-space-sm shadow-[0_2px_10px_rgba(28,27,25,0.03)] cursor-pointer hover:bg-surface-container-low/40 transition-colors">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-space-sm min-w-0">
            <div class="w-10 h-10 rounded-full ${c.iconBg} flex items-center justify-center shrink-0">
              ${avatarHtml}
            </div>
            <div class="flex flex-col min-w-0">
              <span class="font-title-md text-title-md text-on-surface truncate">${escapeHtml(c.title)}</span>
              <span class="font-body-sm text-body-sm text-on-surface-variant">${c.cnt} transaction${c.cnt === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0 pl-2">
            <div class="flex flex-col items-end">
              <span class="font-number-metric-sm text-number-metric-sm text-on-surface">${escapeHtml(formatINR(c.amt))}</span>
              <span class="font-label-md text-label-md ${c.text} font-bold">${pct}% share</span>
            </div>
            <span class="an-cat-chevron material-symbols-outlined text-[20px] text-on-surface-variant">expand_more</span>
          </div>
        </div>
        <div class="w-full bg-surface-container rounded-full h-1.5 mt-space-sm overflow-hidden">
          <div class="${c.bar} h-full rounded-full transition-all duration-500" style="width: ${pct}%;"></div>
        </div>
        <div class="an-cat-drawer">
          <div class="an-cat-drawer-inner">
            <div class="pt-space-xs border-t border-surface-container-high/70">${catTxHtml}</div>
          </div>
        </div>
      </div>`;
  }).join('');

  if (!document.getElementById('an-calendar-panel')?.classList.contains('hidden')) {
    renderAnalyticsCalendar();
  }
}

function renderAnalyticsCalendar() {
  const year = calCursor.getFullYear();
  const month = calCursor.getMonth();
  document.getElementById('an-cal-month-title').textContent = calCursor.toLocaleString('en-IN', {
    month: 'long', year: 'numeric'
  });

  const dayMap = new Map();
  transactions.forEach(t => {
    if (t.type !== 'expense') return;
    const d = parseSafeDate(t.timestamp);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const k = getDateKey(d);
      let entry = dayMap.get(k);
      if (!entry) {
        entry = { total: 0, items: [] };
        dayMap.set(k, entry);
      }
      entry.total += t.amount;
      entry.items.push(t);
    }
  });

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = getDateKey(new Date());

  let cellsHtml = '';
  for (let i = 0; i < startOffset; i++) {
    cellsHtml += '<div class="h-12 rounded-lg"></div>';
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const dKey = getDateKey(new Date(year, month, day));
    const entry = dayMap.get(dKey);
    const isSelected = calSelectedDateKey === dKey;
    const isToday = todayKey === dKey;
    const hasSpend = entry && entry.total > 0;

    cellsHtml += `
      <button type="button" data-cal-date="${dKey}" class="an-cal-day h-12 rounded-lg flex flex-col items-center justify-center p-0.5 transition-all border ${
        isSelected
          ? 'bg-primary text-on-primary border-primary shadow-sm'
          : hasSpend
            ? 'bg-primary-fixed/35 text-on-surface border-primary/20 hover:bg-primary-fixed/60'
            : 'bg-surface-container-low/60 text-on-surface-variant border-transparent hover:bg-surface-container'
      } ${isToday && !isSelected ? 'ring-1 ring-primary' : ''}">
        <span class="font-label-md text-[11px] font-semibold leading-none">${day}</span>
        <span class="text-[9px] mt-1 leading-none truncate max-w-full ${isSelected ? 'text-on-primary font-bold' : hasSpend ? 'text-primary font-bold' : 'text-transparent'}">
          ${hasSpend ? escapeHtml(formatINR(entry.total, true)) : '·'}
        </span>
      </button>`;
  }

  const grid = document.getElementById('an-cal-grid');
  grid.innerHTML = cellsHtml;
  grid.querySelectorAll('.an-cal-day').forEach(btn => {
    btn.addEventListener('click', () => {
      calSelectedDateKey = btn.dataset.calDate;
      renderAnalyticsCalendar();
    });
  });

  const selLabel = document.getElementById('an-cal-selected-label');
  const selTotal = document.getElementById('an-cal-selected-total');
  const selList = document.getElementById('an-cal-selected-list');

  if (!calSelectedDateKey || !calSelectedDateKey.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)) {
    let monthTotal = 0;
    dayMap.forEach(e => { monthTotal += e.total; });
    selLabel.textContent = 'Tap a date to inspect spends';
    selTotal.textContent = monthTotal > 0 ? `Month: ${formatINR(monthTotal)}` : '';
    selList.innerHTML = '';
    return;
  }

  const [sy, sm, sd] = calSelectedDateKey.split('-').map(Number);
  const niceDate = new Date(sy, sm - 1, sd).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const selectedData = dayMap.get(calSelectedDateKey);
  selLabel.textContent = niceDate;

  if (!selectedData || selectedData.items.length === 0) {
    selTotal.textContent = '₹0.00';
    selList.innerHTML = '<p class="font-body-sm text-body-sm text-on-surface-variant py-1">No spends recorded on this day.</p>';
  } else {
    selTotal.textContent = formatINR(selectedData.total);
    selList.innerHTML = selectedData.items.map(t => {
      const meta = getCategoryMeta(t.category);
      const iconHtml = meta.isCustom
        ? `<span class="text-base leading-none">${escapeHtml(meta.emoji)}</span>`
        : meta.svg;
      return `
        <div class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-container-low">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 rounded-full bg-surface-container flex items-center justify-center text-primary shrink-0">${iconHtml}</div>
            <div class="min-w-0">
              <p class="font-body-sm text-body-sm text-on-surface font-medium truncate">${escapeHtml(t.memo)}</p>
              <p class="text-[10px] text-on-surface-variant truncate">${escapeHtml(meta.label)}</p>
            </div>
          </div>
          <span class="font-title-md text-title-md text-on-surface font-semibold shrink-0 pl-2">-${escapeHtml(formatINR(t.amount))}</span>
        </div>`;
    }).join('');
  }
}

let trendsPeriod = '6M';

function renderTrends(totalOut, totalIn, expenses) {
  const now = new Date();
  const dayOfMonth = Math.max(1, now.getDate());
  const dailyAvg = totalOut / dayOfMonth;
  const highestExp = expenses.length > 0 ? Math.max(...expenses.map(e => e.amount)) : 0;
  const savingsRate = totalIn > 0 ? (((totalIn - totalOut) / totalIn) * 100).toFixed(1) : '0.0';
  const burnPct = totalIn > 0 ? ((totalOut / totalIn) * 100).toFixed(1) : '0.0';

  document.getElementById('tr-avg-burn').textContent = formatINR(totalOut);
  document.getElementById('tr-burn-pct').textContent = `${burnPct}% `;
  document.getElementById('tr-daily-avg').textContent = formatINR(dailyAvg);
  document.getElementById('tr-highest').textContent = formatINR(highestExp, true);
  document.getElementById('tr-inflow').textContent = formatINR(totalIn, true);
  document.getElementById('tr-savings-rate').textContent = `${savingsRate}% `;
  document.getElementById('tr-current-spend').textContent = formatINR(totalOut);
  document.getElementById('tr-current-note').textContent = expenses.length === 0
    ? 'No expenses recorded yet.'
    : `${expenses.length} expense${expenses.length === 1 ? '' : 's'} logged this cycle.`;
  document.getElementById('tr-total-out').textContent = formatINR(totalOut);
  document.getElementById('tr-net-flow').textContent = formatINR(totalIn - totalOut);

  // MoM bars based on 6M / 12M / YTD
  const months = [];
  const monthCount = trendsPeriod === '12M' ? 11 : trendsPeriod === 'YTD' ? now.getMonth() : 5;
  for (let i = monthCount; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleString('en-IN', { month: 'short' }),
      fullLabel: d.toLocaleString('en-IN', { month: 'short', year: 'numeric' }),
      isCurrent: i === 0,
      spend: 0,
      inflow: 0
    });
  }
  transactions.forEach(t => {
    const d = parseSafeDate(t.timestamp);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const m = months.find(x => x.key === key);
    if (m) {
      if (t.type === 'expense') m.spend += t.amount;
      else m.inflow += t.amount;
    }
  });
  const maxMoM = Math.max(1, ...months.flatMap(m => [m.spend, m.inflow]));
  const barWidthClass = months.length > 7 ? 'w-2.5' : 'w-4';
  const barsContainer = document.getElementById('tr-mom-bars');
  barsContainer.innerHTML = months.map((m) => {
    const inH = m.inflow > 0 ? Math.max(8, Math.round((m.inflow / maxMoM) * 96)) : 6;
    const spH = m.spend > 0 ? Math.max(8, Math.round((m.spend / maxMoM) * 96)) : 6;
    return `
      <div class="flex-1 flex flex-col items-center space-y-1.5">
        <div class="flex items-end space-x-0.5 sm:space-x-1">
          <div tabindex="0" class="group/in relative cursor-pointer focus:outline-none">
            <div class="pointer-events-none opacity-0 group-hover/in:opacity-100 group-focus/in:opacity-100 transition-opacity duration-150 absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 bg-inverse-surface text-inverse-on-surface text-[11px] font-label-md px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
              <span class="opacity-80">${escapeHtml(m.fullLabel)}</span> · Inflow <strong class="text-sm font-bold">${escapeHtml(formatINR(m.inflow))}</strong>
            </div>
            <div class="${barWidthClass} bg-surface-container-highest group-hover/in:bg-tertiary/80 rounded-t-sm transition-all duration-200" style="height: ${inH}px;"></div>
          </div>
          <div tabindex="0" class="group/out relative cursor-pointer focus:outline-none">
            <div class="pointer-events-none opacity-0 group-hover/out:opacity-100 group-focus/out:opacity-100 transition-opacity duration-150 absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 bg-inverse-surface text-inverse-on-surface text-[11px] font-label-md px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
              <span class="opacity-80">${escapeHtml(m.fullLabel)}</span> · Spend <strong class="text-sm font-bold">${escapeHtml(formatINR(m.spend))}</strong>
            </div>
            <div class="${barWidthClass} ${m.isCurrent ? 'bg-primary' : 'bg-primary-fixed-dim/70'} group-hover/out:bg-primary rounded-t-sm transition-all duration-200" style="height: ${spH}px;"></div>
          </div>
        </div>
        <span class="font-label-md text-[10px] ${m.isCurrent ? 'text-primary font-bold' : 'text-on-surface-variant'}">${escapeHtml(m.label)}</span>
      </div>`;
  }).join('');

  // Temporal Velocity (D1-10, D11-20, D21-31)
  let d1 = 0, d2 = 0, d3 = 0;
  expenses.forEach(t => {
    const day = parseSafeDate(t.timestamp).getDate();
    if (day <= 10) d1 += t.amount;
    else if (day <= 20) d2 += t.amount;
    else d3 += t.amount;
  });
  const p1 = totalOut > 0 ? Math.round((d1 / totalOut) * 100) : 0;
  const p2 = totalOut > 0 ? Math.round((d2 / totalOut) * 100) : 0;
  const p3 = totalOut > 0 ? Math.max(0, 100 - p1 - p2) : 0;

  document.getElementById('tr-decile-summary').textContent = `${p1}% in Days 1–10`;
  document.getElementById('tr-bar-d1').style.width = `${p1}% `;
  document.getElementById('tr-bar-d2').style.width = `${p2}% `;
  document.getElementById('tr-bar-d3').style.width = `${p3}% `;
  document.getElementById('tr-lbl-d1').textContent = `${p1}% (${formatINR(d1, true)})`;
  document.getElementById('tr-lbl-d2').textContent = `${p2}% (${formatINR(d2, true)})`;
  document.getElementById('tr-lbl-d3').textContent = `${p3}% (${formatINR(d3, true)})`;

  // Day of week (Mon..Sun)
  const dowTotals = [0, 0, 0, 0, 0, 0, 0];
  const dowLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const dowNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  expenses.forEach(t => {
    const jsDay = parseSafeDate(t.timestamp).getDay(); // 0=Sun..6=Sat
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    dowTotals[idx] += t.amount;
  });
  const maxDow = Math.max(1, ...dowTotals);
  const peakIdx = dowTotals.indexOf(Math.max(...dowTotals));
  document.getElementById('tr-dow-peak').textContent = totalOut > 0 ? `${dowNames[peakIdx]} Peak` : 'No peak yet';

  document.getElementById('tr-dow-bars').innerHTML = dowTotals.map((amt, i) => {
    const h = amt > 0 ? Math.max(10, Math.round((amt / maxDow) * 80)) : 4;
    const isPeak = totalOut > 0 && i === peakIdx;
    return `
      <div class="flex flex-col items-center space-y-1">
        <div class="w-full ${isPeak ? 'bg-primary' : 'bg-surface-container-high'} rounded-t-sm transition-all duration-500" style="height: ${h}px;"></div>
        <span class="font-label-md text-label-md ${isPeak ? 'font-bold text-primary' : 'text-on-surface-variant'}">${dowLabels[i]}</span>
        <span class="text-[10px] ${isPeak ? 'text-primary font-bold' : 'text-on-surface-variant'} font-label-md truncate max-w-full">${escapeHtml(formatINR(amt, true))}</span>
      </div>`;
  }).join('');
}

// ── 7. Toggle Switches & Period Tabs ───────────────────────
document.querySelectorAll('.toggle-btn').forEach(toggle => {
  toggle.addEventListener('click', () => {
    const isChecked = toggle.getAttribute('aria-checked') === 'true';
    const nextState = !isChecked;
    toggle.setAttribute('aria-checked', String(nextState));
    const knob = toggle.querySelector('span');
    toggle.classList.toggle('bg-surface-container-high', !nextState);
    toggle.classList.toggle('bg-primary', nextState);
    knob.classList.toggle('translate-x-5', nextState);
  });
});

document.querySelectorAll('.period-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.period-tab').forEach(b => {
      b.className = 'period-tab px-space-sm py-0.5 rounded-full text-label-md font-label-md text-on-surface-variant hover:text-on-surface transition-colors';
    });
    btn.className = 'period-tab px-space-sm py-0.5 rounded-full text-label-md font-label-md bg-surface-container-lowest text-primary shadow-sm';
    trendsPeriod = btn.dataset.trPeriod || '6M';
    renderAll();
  });
});

document.querySelectorAll('.period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.period-btn').forEach(b => {
      b.classList.remove('active-period', 'bg-surface-container-lowest', 'text-primary', 'shadow-sm');
      b.classList.add('text-on-surface-variant');
    });
    btn.classList.add('active-period', 'bg-surface-container-lowest', 'text-primary', 'shadow-sm');
    btn.classList.remove('text-on-surface-variant');
    analyticsPeriod = btn.dataset.period || 'this';
    renderAnalytics();
  });
});

// Analytics Calendar Controls
document.getElementById('an-calendar-toggle')?.addEventListener('click', () => {
  const panel = document.getElementById('an-calendar-panel');
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) {
    renderAnalyticsCalendar();
  }
});
document.getElementById('an-cal-prev')?.addEventListener('click', () => {
  calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
  renderAnalyticsCalendar();
});
document.getElementById('an-cal-next')?.addEventListener('click', () => {
  calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
  renderAnalyticsCalendar();
});

// ── 8. Settings & Daily Reminder (AM/PM) ─────────────────
function loadSettings() {
  appSettings = createDefaultSettings();
  try {
    const raw = localStorage.getItem(settingsStorageKey());
    if (raw) appSettings = sanitizeSettings(JSON.parse(raw));
  } catch {
    appSettings = createDefaultSettings();
  }
  renderSettingsUI();
}

function saveSettings() {
  appSettings = sanitizeSettings(appSettings);
  localStorage.setItem(settingsStorageKey(), JSON.stringify(appSettings));
  updateNotificationStatusUI();
  if (isCloudSyncActive()) {
    setDoc(doc(db, 'users', currentUser.uid, 'settings', 'preferences'), appSettings)
      .catch(err => console.error('Firestore save settings failed:', err));
  }
}

function initSettingsPickers() {
  const hourSel = document.getElementById('st-hour');
  const minSel = document.getElementById('st-minute');
  if (!hourSel || !minSel) return;

  hourSel.innerHTML = Array.from({ length: 12 }, (_, i) => {
    const h = i + 1;
    return `<option value="${h}">${String(h).padStart(2, '0')}</option>`;
  }).join('');

  minSel.innerHTML = Array.from({ length: 60 }, (_, m) => {
    return `<option value="${m}">${String(m).padStart(2, '0')}</option>`;
  }).join('');
}

function updateSettingsPreview() {
  const hh = String(appSettings.hour).padStart(2, '0');
  const mm = String(appSettings.minute).padStart(2, '0');
  const previewEl = document.getElementById('st-time-preview');
  if (previewEl) previewEl.textContent = `${hh}:${mm} ${appSettings.ampm} `;

  document.querySelectorAll('.st-ampm-btn').forEach(btn => {
    const active = btn.dataset.ampm === appSettings.ampm;
    btn.className = active
      ? 'st-ampm-btn py-1.5 rounded-md font-label-md text-label-md bg-primary text-on-primary shadow-sm transition-all'
      : 'st-ampm-btn py-1.5 rounded-md font-label-md text-label-md text-on-surface-variant transition-all';
  });

  const toggle = document.getElementById('st-reminder-toggle');
  if (toggle) {
    toggle.setAttribute('aria-checked', String(appSettings.reminderEnabled));
    toggle.classList.toggle('bg-primary', appSettings.reminderEnabled);
    toggle.classList.toggle('bg-surface-container-high', !appSettings.reminderEnabled);
    toggle.querySelector('span')?.classList.toggle('translate-x-5', appSettings.reminderEnabled);
  }
}

function updateNotificationStatusUI() {
  const statusEl = document.getElementById('st-notif-status');
  const allowLabel = document.getElementById('st-allow-notif-label');
  const dot = document.getElementById('header-notif-dot');

  const supported = 'Notification' in window;
  const perm = supported ? Notification.permission : 'unsupported';

  if (statusEl) {
    statusEl.className = 'font-label-md text-label-md px-2.5 py-1 rounded-full shrink-0';
    if (perm === 'granted') {
      statusEl.textContent = 'Allowed';
      statusEl.classList.add('bg-secondary-fixed', 'text-on-secondary-fixed');
      if (allowLabel) allowLabel.textContent = 'Notifications Allowed';
    } else if (perm === 'denied') {
      statusEl.textContent = 'Blocked';
      statusEl.classList.add('bg-error-container', 'text-on-error-container');
      if (allowLabel) allowLabel.textContent = 'Blocked in Browser';
    } else if (perm === 'unsupported') {
      statusEl.textContent = 'Unsupported';
      statusEl.classList.add('bg-surface-container', 'text-on-surface-variant');
    } else {
      statusEl.textContent = 'Not Enabled';
      statusEl.classList.add('bg-surface-container', 'text-on-surface-variant');
      if (allowLabel) allowLabel.textContent = 'Allow Notifications';
    }
  }

  if (dot) {
    dot.classList.toggle('hidden', !(appSettings.reminderEnabled && perm === 'granted'));
  }
}

function renderSettingsUI() {
  const hourSel = document.getElementById('st-hour');
  const minSel = document.getElementById('st-minute');
  const noteInput = document.getElementById('st-reminder-note');
  if (hourSel) hourSel.value = String(appSettings.hour);
  if (minSel) minSel.value = String(appSettings.minute);
  if (noteInput) noteInput.value = appSettings.note || '';
  updateSettingsPreview();
  updateNotificationStatusUI();
}

function showKinetixNotification(title, body) {
  if (!('Notification' in window)) {
    alert('This browser does not support desktop/web notifications.');
    return false;
  }
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
    return true;
  }
  return false;
}

document.getElementById('st-allow-notif-btn')?.addEventListener('click', async () => {
  if (!('Notification' in window)) {
    alert('Notifications are not supported in this browser.');
    return;
  }
  await Notification.requestPermission();
  updateNotificationStatusUI();
});

document.getElementById('st-test-notif-btn')?.addEventListener('click', async () => {
  if (!('Notification' in window)) {
    alert('Notifications are not supported in this browser.');
    return;
  }
  if (Notification.permission === 'default') {
    await Notification.requestPermission();
    updateNotificationStatusUI();
  }
  if (Notification.permission === 'granted') {
    const msg = document.getElementById('st-reminder-note')?.value.trim() || appSettings.note;
    showKinetixNotification('Kinetix Reminder', msg);
  } else {
    alert('Notification permission is blocked. Enable notifications in your browser site settings for this page.');
  }
});

document.getElementById('st-reminder-toggle')?.addEventListener('click', () => {
  appSettings.reminderEnabled = !appSettings.reminderEnabled;
  updateSettingsPreview();
});

document.getElementById('st-hour')?.addEventListener('change', (e) => {
  appSettings.hour = Number(e.target.value);
  updateSettingsPreview();
});
document.getElementById('st-minute')?.addEventListener('change', (e) => {
  appSettings.minute = Number(e.target.value);
  updateSettingsPreview();
});
document.querySelectorAll('.st-ampm-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    appSettings.ampm = btn.dataset.ampm;
    updateSettingsPreview();
  });
});

document.getElementById('st-save-settings-btn')?.addEventListener('click', () => {
  const note = document.getElementById('st-reminder-note')?.value.trim().slice(0, MAX_NOTE_LENGTH);
  if (note) appSettings.note = note;
  saveSettings();
  const msgEl = document.getElementById('st-save-msg');
  if (msgEl) {
    const hh = String(appSettings.hour).padStart(2, '0');
    const mm = String(appSettings.minute).padStart(2, '0');
    msgEl.textContent = appSettings.reminderEnabled
      ? `Saved! Daily reminder active for ${hh}:${mm} ${appSettings.ampm}.`
      : 'Saved! Daily reminder is currently paused.';
    msgEl.classList.remove('hidden');
    setTimeout(() => msgEl.classList.add('hidden'), 3500);
  }
});

function checkDailyReminder() {
  if (!appSettings.reminderEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date();
  const todayKey = getDateKey(now);
  if (appSettings.lastFiredDate === todayKey) return;

  let target24 = appSettings.hour % 12;
  if (appSettings.ampm === 'PM') target24 += 12;

  if (now.getHours() === target24 && now.getMinutes() === appSettings.minute) {
    appSettings.lastFiredDate = todayKey;
    saveSettings();
    showKinetixNotification('Kinetix Daily Reminder', appSettings.note || "Time to log today's ₹ expenses!");
  }
}

initSettingsPickers();
loadSettings();
setInterval(checkDailyReminder, 15000);
