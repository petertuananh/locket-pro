// Locket Pro - Main Client Application Logic
// Developed with locket.js SDK by hmkk69

const THEME_STORAGE_KEY = 'locket_theme_mode';
const REMEMBER_TAB_STORAGE_KEY = 'locket_remember_tab_state';
const REMEMBER_CAMERA_STORAGE_KEY = 'locket_remember_camera_settings';
const VALID_THEMES = ['dark', 'light', 'system'];

const LOCKET_STORAGE_KEYS = {
  activeTab: 'locket_active_tab',
  feedFilter: 'locket_feed_filter',
  uploadMode: 'locket_upload_mode',
  friendsSubtab: 'locket_friends_subtab',
  presetCategory: 'locket_preset_category',
  activeChatPeer: 'locket_active_chat_peer',
  cameraFullscreen: 'locket_camera_fullscreen'
};

const CAMERA_STORAGE_KEYS = {
  webcamMode: 'locket_webcam_mode',
  facingMode: 'locket_cam_facing_mode',
  flipH: 'locket_cam_flip_h',
  flipV: 'locket_cam_flip_v',
  rotate: 'locket_cam_rotate',
  zoom: 'locket_cam_zoom',
  flash: 'locket_cam_flash',
  grid: 'locket_cam_grid',
  timer: 'locket_cam_timer',
  recordDuration: 'locket_cam_record_duration',
  gesture: 'locket_cam_gesture',
  arFilter: 'locket_cam_ar_filter',
  colorFilter: 'locket_cam_color_filter',
  warpFilter: 'locket_cam_warp_filter',
  effectsTab: 'locket_cam_effects_tab'
};
const VALID_TABS = ['post', 'feed', 'friends', 'chat', 'profile'];

function isRememberTabEnabled() {
  try {
    return localStorage.getItem(REMEMBER_TAB_STORAGE_KEY) !== 'false';
  } catch (_) {
    return true;
  }
}

function isRememberCameraEnabled() {
  try {
    return localStorage.getItem(REMEMBER_CAMERA_STORAGE_KEY) !== 'false';
  } catch (_) {
    return true;
  }
}

function getSavedState(key, fallback, allowedValues = null) {
  if (!isRememberTabEnabled()) return fallback;
  try {
    const val = localStorage.getItem(key);
    if (!val) return fallback;
    if (allowedValues && !allowedValues.includes(val)) return fallback;
    return val;
  } catch (_) {
    return fallback;
  }
}

function saveState(key, val) {
  if (!isRememberTabEnabled()) return;
  try {
    if (val === null || val === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, String(val));
  } catch (_) {}
}

function getSavedCameraState(key, fallback, allowedValues = null) {
  if (!isRememberCameraEnabled()) return fallback;
  try {
    const val = localStorage.getItem(key);
    if (val === null || val === '') return fallback;
    if (allowedValues && !allowedValues.includes(val)) return fallback;
    return val;
  } catch (_) {
    return fallback;
  }
}

function saveCameraState(key, val) {
  if (!isRememberCameraEnabled()) return;
  try {
    if (val === null || val === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, String(val));
  } catch (_) {}
}

function saveAllCameraSettings() {
  if (!isRememberCameraEnabled()) return;
  saveCameraState(CAMERA_STORAGE_KEYS.webcamMode, webcamMode);
  saveCameraState(CAMERA_STORAGE_KEYS.facingMode, currentFacingMode);
  saveCameraState(CAMERA_STORAGE_KEYS.flipH, camFlipH ? 'true' : 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.flipV, camFlipV ? 'true' : 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.rotate, String(camRotate));
  saveCameraState(CAMERA_STORAGE_KEYS.zoom, String(camZoom));
  saveCameraState(CAMERA_STORAGE_KEYS.flash, camFlashEnabled ? 'true' : 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.grid, camGridEnabled ? 'true' : 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.timer, String(camTimerSeconds));
  saveCameraState(CAMERA_STORAGE_KEYS.recordDuration, String(camRecordDuration));
  saveCameraState(CAMERA_STORAGE_KEYS.gesture, camGestureEnabled ? 'true' : 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.arFilter, activeFaceFilter);
  saveCameraState(CAMERA_STORAGE_KEYS.colorFilter, activeColorFilter);
  saveCameraState(CAMERA_STORAGE_KEYS.warpFilter, activeWarpFilter);
  saveCameraState(CAMERA_STORAGE_KEYS.effectsTab, activeEffectsSheetTab);
}

function getSavedThemeMode() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.includes(val) ? val : 'dark';
  } catch (_) {
    return 'dark';
  }
}

let currentThemeMode = getSavedThemeMode();

let currentUser = null;
let activeLocketAccount = null;
let allAccounts = [];
let allPresets = {};
let allCategories = [];
let selectedPresetKey = 'standard';
let activeCategory = getSavedState(LOCKET_STORAGE_KEYS.presetCategory, 'all');
let currentFeedFilter = getSavedState(LOCKET_STORAGE_KEYS.feedFilter, 'recent', ['recent', 'my', 'rollcall']);
let selectedFile = null;
let webcamStream = null;
let activePeerUid = getSavedState(LOCKET_STORAGE_KEYS.activeChatPeer, null);
let activePeerDetails = null;
let allConversations = [];
let chatPollInterval = null;
let isSilentRefreshing = false;
let activeTab = getSavedState(LOCKET_STORAGE_KEYS.activeTab, 'post', VALID_TABS);
let currentUploadMode = getSavedState(LOCKET_STORAGE_KEYS.uploadMode, 'webcam', ['webcam', 'file']);
let currentFriendsSubtab = getSavedState(LOCKET_STORAGE_KEYS.friendsSubtab, 'list', ['list', 'requests']);
let socket = null;
let currentFacingMode = getSavedCameraState(CAMERA_STORAGE_KEYS.facingMode, 'user', ['user', 'environment']);
let webcamMode = getSavedCameraState(CAMERA_STORAGE_KEYS.webcamMode, 'photo', ['photo', 'video']); // 'photo' | 'video'
let camFlipH = getSavedCameraState(CAMERA_STORAGE_KEYS.flipH, 'false', ['true', 'false']) === 'true';
let camFlipV = getSavedCameraState(CAMERA_STORAGE_KEYS.flipV, 'false', ['true', 'false']) === 'true';
let camRotate = parseInt(getSavedCameraState(CAMERA_STORAGE_KEYS.rotate, '0', ['0', '90', '180', '270']), 10) || 0; // 0, 90, 180, 270
const _savedCamZoom = parseFloat(getSavedCameraState(CAMERA_STORAGE_KEYS.zoom, '1'));
let camZoom = Number.isFinite(_savedCamZoom) ? Math.max(0.5, Math.min(3.0, Math.round(_savedCamZoom * 100) / 100)) : 1;   // 0.5..3
let camFlashEnabled = getSavedCameraState(CAMERA_STORAGE_KEYS.flash, 'false', ['true', 'false']) === 'true';
let camGridEnabled = getSavedCameraState(CAMERA_STORAGE_KEYS.grid, 'false', ['true', 'false']) === 'true';
let camTimerSeconds = parseInt(getSavedCameraState(CAMERA_STORAGE_KEYS.timer, '0', ['0', '3', '5', '10']), 10) || 0;
let camRecordDuration = parseInt(getSavedCameraState(CAMERA_STORAGE_KEYS.recordDuration, '30', ['5', '10', '15', '30']), 10) || 30;
let camGestureEnabled = getSavedCameraState(CAMERA_STORAGE_KEYS.gesture, 'false', ['true', 'false']) === 'true';
let handLandmarkerInstance = null;
let handLandmarkerLoadPromise = null;
let gestureRafId = null;
let gestureLastDetectMs = 0;
let gestureHoldStartMs = 0;
let gestureMissedFrames = 0;
let gestureCooldownUntil = 0;
let activeFaceFilter = getSavedCameraState(CAMERA_STORAGE_KEYS.arFilter, 'none');
let activeColorFilter = getSavedCameraState(CAMERA_STORAGE_KEYS.colorFilter, 'none');
let activeWarpFilter = getSavedCameraState(CAMERA_STORAGE_KEYS.warpFilter, 'none');
let isFilterDrawerOpen = false;
let activeEffectsSheetTab = getSavedCameraState(CAMERA_STORAGE_KEYS.effectsTab, 'ar', ['ar', 'warp', 'color', 'timer']);
let fxLoopRafId = null;
let webcamGlFxEngine = null;
let faceLandmarkerInstance = null;
let faceLandmarkerLoadPromise = null;
let faceFilterRafId = null;
let faceLastDetectMs = 0;
let lastSmoothedFaceLandmarks = null;
let faceMissedFrames = 0;
let isTimerDrawerOpen = camTimerSeconds > 0;
let countdownInterval = null;
let isCountdownActive = false;
let isCameraTrueFullscreen = getSavedState(LOCKET_STORAGE_KEYS.cameraFullscreen, 'false', ['true', 'false']) === 'true';
let isQuickTakeHolding = false;
let recordingCanvasAnimId = null;
let recordingCanvasStream = null;
let mediaRecorder = null;
let recordedChunks = [];
let recordingTimer = null;
let recordingSeconds = 0;
const MAX_RECORDING_SECONDS = 30;
let recordedVideoBlob = null;
let currentMyInviteLink = '';
let cachedAudienceFriends = [];
let selectedSpotifyTrack = null;

// const DEFAULT_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23f59e0b' stroke-width='1.5'%3E%3Cpath d='M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'%3E%3C/path%3E%3Ccircle cx='12' cy='7' r='4'%3E%3C/circle%3E%3C/svg%3E";
const DEFAULT_AVATAR = "/images/locket.webp";

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[m]);
}

function updateLocketTabsVisibility(hasAccount) {
  const locketTabIds = ['feed', 'post', 'friends', 'chat'];

  locketTabIds.forEach(tabId => {
    const desktopBtn = document.getElementById(`tab-btn-${tabId}`);
    if (desktopBtn) {
      if (hasAccount) desktopBtn.classList.remove('hidden');
      else desktopBtn.classList.add('hidden');
    }

    const mobileBtn = document.querySelector(`.mobile-nav-tab[data-tab="${tabId}"]`);
    if (mobileBtn) {
      if (hasAccount) mobileBtn.classList.remove('hidden');
      else mobileBtn.classList.add('hidden');
    }
  });

  const banner = document.getElementById('no-account-banner');
  if (banner) {
    if (hasAccount) banner.classList.add('hidden');
    else banner.classList.remove('hidden');
  }

  if (!hasAccount) {
    switchTab('profile', { persist: false });
  }
}

// Khôi phục giao diện tab/phần đang mở & theme từ localStorage ngay khi DOM sẵn sàng
function restoreVisualStateBeforeAuth() {
  applyThemeMode(currentThemeMode, true);
  const rememberToggle = document.getElementById('setting-toggle-remember-tab');
  if (rememberToggle) rememberToggle.checked = isRememberTabEnabled();
  const rememberCamToggle = document.getElementById('setting-toggle-remember-camera');
  if (rememberCamToggle) rememberCamToggle.checked = isRememberCameraEnabled();

  applyTabVisualClasses(activeTab, true, null);
  applyFeedFilterVisual(currentFeedFilter, true);
  applyUploadModeVisual(currentUploadMode, true);
  applyWebcamModeVisual(webcamMode, true);
  applyFriendsSubtabVisual(currentFriendsSubtab, true);
  if (typeof switchEffectsSheetTab === 'function') {
    switchEffectsSheetTab(activeEffectsSheetTab, false);
  }
  if (activeTab === 'post' && isCameraTrueFullscreen && typeof toggleCameraFullscreen === 'function') {
    toggleCameraFullscreen(true, { persist: false, skipIcons: true });
  }
}

function getEffectiveTheme(mode) {
  if (mode === 'system') {
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  return mode === 'light' ? 'light' : 'dark';
}

function applyThemeMode(mode = currentThemeMode, immediateIndicator = false) {
  if (!VALID_THEMES.includes(mode)) mode = 'dark';
  currentThemeMode = mode;

  const effective = getEffectiveTheme(mode);
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(effective);

  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) metaTheme.setAttribute('content', effective === 'light' ? '#EEF2F8' : '#090B0E');

  const statusLabel = document.getElementById('theme-status-label');
  if (statusLabel) {
    if (mode === 'dark') statusLabel.textContent = 'Chế độ hiện tại: Tối (Dark)';
    else if (mode === 'light') statusLabel.textContent = 'Chế độ hiện tại: Sáng (Light)';
    else statusLabel.textContent = `Theo hệ thống (${effective === 'light' ? 'Sáng' : 'Tối'})`;
  }

  VALID_THEMES.forEach(m => {
    const btn = document.getElementById(`theme-btn-${m}`);
    if (!btn) return;
    if (m === mode) {
      btn.className = "flex-1 py-2 px-3 rounded-full text-xs font-bold liquid-text-active flex items-center justify-center gap-1.5 transition";
      moveLiquidIndicator('theme-mode-bar', btn, 'amber', immediateIndicator);
    } else {
      btn.className = "flex-1 py-2 px-3 rounded-full text-xs font-semibold text-gray-300 hover:text-white flex items-center justify-center gap-1.5 transition";
    }
  });
}

function setThemeMode(mode) {
  if (!VALID_THEMES.includes(mode)) return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch (_) {}
  applyThemeMode(mode, false);
  try { navigator.vibrate?.(10); } catch (_) {}
  const msg = mode === 'dark' ? 'Đã chuyển sang Chế độ Tối 🌙' : mode === 'light' ? 'Đã chuyển sang Chế độ Sáng ☀️' : 'Đã đặt Giao diện theo Hệ thống 💻';
  showToast(msg, 'info');
}

function toggleRememberTabSetting(enabled) {
  try {
    localStorage.setItem(REMEMBER_TAB_STORAGE_KEY, enabled ? 'true' : 'false');
    if (enabled) {
      saveState(LOCKET_STORAGE_KEYS.activeTab, activeTab);
      saveState(LOCKET_STORAGE_KEYS.feedFilter, currentFeedFilter);
      saveState(LOCKET_STORAGE_KEYS.uploadMode, currentUploadMode);
      saveState(LOCKET_STORAGE_KEYS.friendsSubtab, currentFriendsSubtab);
      saveState(LOCKET_STORAGE_KEYS.presetCategory, activeCategory);
      saveState(LOCKET_STORAGE_KEYS.cameraFullscreen, isCameraTrueFullscreen ? 'true' : 'false');
      if (activePeerUid) saveState(LOCKET_STORAGE_KEYS.activeChatPeer, activePeerUid);
      showToast('Đã bật: Sẽ luôn nhớ tab & vị trí khi tải lại trang', 'success');
    } else {
      Object.values(LOCKET_STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
      showToast('Đã tắt nhớ tab cũ: Tải lại trang sẽ luôn mở Camera', 'info');
    }
  } catch (_) {}
}

function toggleRememberCameraSetting(enabled) {
  try {
    localStorage.setItem(REMEMBER_CAMERA_STORAGE_KEY, enabled ? 'true' : 'false');
    if (enabled) {
      saveAllCameraSettings();
      showToast('Đã bật: Sẽ tự động nhớ tất cả cài đặt Camera khi tải lại trang', 'success');
    } else {
      Object.values(CAMERA_STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
      showToast('Đã tắt nhớ cài đặt Camera: Tải lại trang sẽ đưa Camera về mặc định', 'info');
    }
  } catch (_) {}
}

// ================= 1. AUTHENTICATION & INITIALIZATION =================
document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const tokenFromUrl = urlParams.get('token');

  if (tokenFromUrl) {
    localStorage.setItem('locket_jwt_token', tokenFromUrl);
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  const token = localStorage.getItem('locket_jwt_token');

  if (!token) {
    // Nếu chưa có token, chuyển hướng về Landing page
    if (window.location.pathname !== '/' && window.location.pathname !== '') {
      window.location.href = '/';
    }
    return;
  }

  // Khôi phục vị trí tab & sub-tab đã lưu ngay lập tức
  restoreVisualStateBeforeAuth();
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) {
      mq.addEventListener('change', () => {
        if (currentThemeMode === 'system') applyThemeMode('system', true);
      });
    }
  }
  window.addEventListener('resize', () => syncAllLiquidIndicators(true));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => syncAllLiquidIndicators(true));
  }

  // Khởi tạo Socket.io
  try {
    socket = io();
    socket.on('new_chat_message', (msg) => {
      if (activePeerUid && (msg.sender_uid === activePeerUid || msg.receiver_uid === activePeerUid)) {
        appendMessageBubble(msg);
      }
    });
  } catch (se) {
    console.warn('Socket.io không khả dụng:', se);
  }

  // Tải thông tin người dùng & tài khoản
  await checkAuthAndLoadUser();
  await loadPresets();
  if (activeLocketAccount) {
    // Khôi phục đúng tab & sub-section đang mở trước khi reload (mặc định mở Camera nếu chưa từng lưu)
    const targetTab = getSavedState(LOCKET_STORAGE_KEYS.activeTab, 'post', VALID_TABS);
    switchTab(targetTab, { persist: false, forceReload: true, immediateIndicator: true });
    if (targetTab !== 'feed') {
      loadFeed();
    }
    if (targetTab !== 'friends') {
      loadFriends();
    }
  }
  initMobileSwipeGestures();
  initCameraZoomGestures();
  initCameraEffectsSheetGestures();
  initPhotoShutterHoldGesture();
  lucide.createIcons();
});

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('locket_jwt_token');
  const headers = options.headers || {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  options.headers = headers;

  try {
    const response = await fetch(endpoint, options);
    if (response.status === 401) {
      localStorage.removeItem('locket_jwt_token');
      window.location.href = '/';
      return null;
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await response.json();
    } else {
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch (_) {
        if (!response.ok) {
          return { success: false, msg: `Lỗi máy chủ (${response.status}: ${response.statusText || 'Không xác định'})` };
        }
        return { success: false, msg: text || 'Phản hồi không hợp lệ' };
      }
    }
  } catch (netErr) {
    console.error('Lỗi mạng apiFetch:', netErr);
    return { success: false, msg: netErr.message || 'Lỗi kết nối máy chủ' };
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const bg = type === 'success'
    ? 'bg-emerald-500/30 border-emerald-400/50 text-emerald-100'
    : type === 'error'
      ? 'bg-rose-500/35 border-rose-400/55 text-rose-100'
      : 'bg-amber-500/30 border-amber-400/50 text-amber-100';
  toast.className = `${bg} backdrop-blur-2xl border shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.4)] text-xs font-bold px-4 py-2.5 rounded-full flex items-center gap-2 transform transition-all duration-300 translate-y-2 opacity-0 pointer-events-auto`;
  toast.innerHTML = `<span>${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span><span>${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-x-full');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function logout() {
  localStorage.removeItem('locket_jwt_token');
  window.location.href = '/';
}

async function checkAuthAndLoadUser() {
  const res = await apiFetch('/api/auth/me');
  if (res && res.success) {
    currentUser = res.data;
    await loadAccounts();
    await loadActiveAccount();
  }
}

// ================= 2. QUẢN LÝ ĐA TÀI KHOẢN (ACCOUNT SWITCHER) =================
async function loadAccounts() {
  const res = await apiFetch('/api/locket/accounts');
  if (res && res.success) {
    allAccounts = res.data;
    renderAccountsModalList();
  }
}

async function loadActiveAccount() {
  const res = await apiFetch('/api/locket/accounts/active');
  if (res && res.success && res.data.account) {
    activeLocketAccount = res.data.account;
    const profile = res.data.locketProfile || {};

    const fullName = (activeLocketAccount.first_name ? `${activeLocketAccount.first_name} ${activeLocketAccount.last_name || ''}`.trim() : activeLocketAccount.label) || 'Locket Account';
    const usernameDisplay = activeLocketAccount.username ? `@${activeLocketAccount.username}` : activeLocketAccount.email;
    const avatar = activeLocketAccount.avatar_url || DEFAULT_AVATAR;

    // Cập nhật Header
    document.getElementById('header-account-name').textContent = fullName;
    document.getElementById('header-account-username').textContent = usernameDisplay;
    document.getElementById('header-account-avatar').src = avatar;

    // Cập nhật Preview & Profile Tab
    document.getElementById('preview-user-name').textContent = fullName;
    document.getElementById('preview-user-handle').textContent = usernameDisplay;
    const prevAvatar = document.getElementById('preview-user-avatar');
    if (prevAvatar) prevAvatar.src = avatar;

    document.getElementById('profile-display-name').textContent = fullName;
    document.getElementById('profile-username').textContent = usernameDisplay;
    document.getElementById('profile-email').textContent = activeLocketAccount.email;
    document.getElementById('profile-uid').textContent = `UID: ${activeLocketAccount.locket_uid || activeLocketAccount.id}`;
    document.getElementById('profile-avatar').src = avatar;

    document.getElementById('profile-input-firstname').value = activeLocketAccount.first_name || '';
    document.getElementById('profile-input-lastname').value = activeLocketAccount.last_name || '';
    
    if (profile.birthdate) {
      document.getElementById('profile-input-birthdate').value = profile.birthdate;
    }

    const togFullProfile = document.getElementById('privacy-toggle-full-profile');
    const togInteractions = document.getElementById('privacy-toggle-interactions');
    if (togFullProfile) togFullProfile.checked = (activeLocketAccount.allow_view_full_profile !== false);
    if (togInteractions) togInteractions.checked = (activeLocketAccount.allow_view_interactions !== false);

    updateLocketTabsVisibility(true);
  } else {
    // Nếu chưa có tài khoản nào
    activeLocketAccount = null;
    document.getElementById('header-account-name').textContent = 'Chưa liên kết Locket';
    document.getElementById('header-account-username').textContent = 'Nhấn để thêm nick';
    document.getElementById('header-account-avatar').src = DEFAULT_AVATAR;

    document.getElementById('preview-user-name').textContent = 'Chưa có tài khoản';
    document.getElementById('preview-user-handle').textContent = '@chuacolocket';
    const prevAvatar = document.getElementById('preview-user-avatar');
    if (prevAvatar) prevAvatar.src = DEFAULT_AVATAR;

    document.getElementById('profile-display-name').textContent = 'Chưa liên kết Locket';
    document.getElementById('profile-username').textContent = 'Chưa có tài khoản';
    document.getElementById('profile-email').textContent = 'Vui lòng thêm tài khoản Locket';
    document.getElementById('profile-uid').textContent = 'UID: ---';
    document.getElementById('profile-avatar').src = DEFAULT_AVATAR;

    document.getElementById('profile-input-firstname').value = '';
    document.getElementById('profile-input-lastname').value = '';
    document.getElementById('profile-input-birthdate').value = '';

    updateLocketTabsVisibility(false);
  }
}

function renderAccountsModalList() {
  const container = document.getElementById('modal-accounts-list');
  if (!allAccounts.length) {
    container.innerHTML = `
      <div class="text-center py-8 text-gray-500 text-xs">
        <p>Bạn chưa liên kết tài khoản Locket nào.</p>
        <p class="mt-1">Hãy nhấn nút bên dưới để thêm tài khoản!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = allAccounts.map(acc => `
    <div class="p-3.5 rounded-2xl ${acc.is_active ? 'bg-amber-500/10 border-amber-500/40' : 'bg-obsidian-850 border-white/[0.06]'} border flex items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <img src="${acc.avatar_url || DEFAULT_AVATAR}" class="w-10 h-10 rounded-full object-cover border border-white/10">
        <div>
          <div class="flex items-center gap-2">
            <h4 class="text-xs font-bold text-white">${acc.label}</h4>
            ${acc.is_active ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">Đang chọn</span>' : ''}
          </div>
          <p class="text-[11px] text-amber-400 font-mono">${acc.username ? '@' + acc.username : acc.email}</p>
          <p class="text-[10px] text-gray-500">${acc.device_model} (iOS ${acc.ios_version})</p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        ${!acc.is_active ? `
          <button onclick="switchAccount('${acc.id}')" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-black hover:bg-amber-400 transition">
            Chọn
          </button>
        ` : ''}
        <button onclick="deleteAccount('${acc.id}')" title="Xóa tài khoản" class="p-1.5 rounded-xl text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition">
          <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

async function switchAccount(accountId) {
  const res = await apiFetch(`/api/locket/accounts/${accountId}/switch`, { method: 'POST' });
  if (res && res.success) {
    showToast(res.msg, 'success');
    closeAccountModal();
    await loadAccounts();
    await loadActiveAccount();
    if (activeLocketAccount) {
    await loadFeed();
  }
  } else {
    showToast(res ? res.msg : 'Không thể chuyển tài khoản', 'error');
  }
}

async function submitAddAccount() {
  const label = document.getElementById('add-acc-label').value;
  const email = document.getElementById('add-acc-email').value;
  const password = document.getElementById('add-acc-password').value;
  const deviceModel = document.getElementById('add-acc-device').value;

  if (!email || !password) {
    showToast('Vui lòng nhập đầy đủ email và mật khẩu Locket', 'error');
    return;
  }

  const btn = document.getElementById('btn-submit-add-acc');
  btn.disabled = true;
  btn.innerHTML = `<div class="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div><span>Đang đăng nhập...</span>`;

  try {
    const res = await apiFetch('/api/locket/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, email, password, deviceModel })
    });

    if (res && res.success) {
      showToast(res.msg, 'success');
      closeAddAccountModal();
      await loadAccounts();
      await loadActiveAccount();
      if (activeLocketAccount) {
    await loadFeed();
  }
    } else {
      showToast(res ? res.msg : 'Đăng nhập Locket thất bại', 'error');
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span>Đăng nhập & Liên kết</span>`;
  }
}

async function deleteAccount(accountId) {
  if (!confirm('Bạn có chắc chắn muốn xóa liên kết tài khoản Locket này?')) return;
  const res = await apiFetch(`/api/locket/accounts/${accountId}`, { method: 'DELETE' });
  if (res && res.success) {
    showToast(res.msg, 'success');
    await loadAccounts();
    await loadActiveAccount();
    if (activeLocketAccount) {
    await loadFeed();
  }
  }
}

function openAccountModal() {
  renderAccountsModalList();
  document.getElementById('modal-accounts').classList.remove('hidden');
  document.getElementById('modal-accounts').classList.add('flex');
  lucide.createIcons();
}
function closeAccountModal() {
  document.getElementById('modal-accounts').classList.add('hidden');
  document.getElementById('modal-accounts').classList.remove('flex');
}

function openAddAccountModal() {
  document.getElementById('modal-add-account').classList.remove('hidden');
  document.getElementById('modal-add-account').classList.add('flex');
}
function closeAddAccountModal() {
  document.getElementById('modal-add-account').classList.add('hidden');
  document.getElementById('modal-add-account').classList.remove('flex');
}

// ================= 3. TAB NAVIGATION & iOS 26 LIQUID GLASS SLIDING INDICATOR =================
function moveLiquidIndicator(barOrId, targetBtn, variant = 'amber', immediate = false) {
  const bar = typeof barOrId === 'string' ? document.getElementById(barOrId) : barOrId;
  if (!bar || !targetBtn) return;

  if (getComputedStyle(bar).position === 'static') {
    bar.style.position = 'relative';
  }
  bar.classList.add('liquid-has-indicator');

  let indicator = bar.querySelector(':scope > .liquid-indicator');
  if (!indicator) {
    indicator = document.createElement('span');
    indicator.className = `liquid-indicator liquid-indicator-${variant}`;
    indicator.setAttribute('aria-hidden', 'true');
    bar.insertBefore(indicator, bar.firstChild);
  }

  const applyPos = () => {
    const w = targetBtn.offsetWidth;
    const h = targetBtn.offsetHeight;
    if (!w || !h) {
      indicator.style.opacity = '0';
      return;
    }
    const x = targetBtn.offsetLeft;
    const y = targetBtn.offsetTop;

    if (immediate) {
      const prevTransition = indicator.style.transition;
      indicator.style.transition = 'none';
      indicator.style.width = `${w}px`;
      indicator.style.height = `${h}px`;
      indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      indicator.style.opacity = '1';
      void indicator.offsetWidth;
      indicator.style.transition = prevTransition || '';
    } else {
      indicator.classList.add('is-gliding');
      indicator.style.width = `${w}px`;
      indicator.style.height = `${h}px`;
      indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      indicator.style.opacity = '1';
      clearTimeout(indicator._glideTimer);
      indicator._glideTimer = setTimeout(() => {
        indicator.classList.remove('is-gliding');
      }, 280);
    }
  };

  requestAnimationFrame(applyPos);
}

function syncAllLiquidIndicators(immediate = true) {
  const activeDesktopBtn = document.getElementById(`tab-btn-${activeTab}`);
  if (activeDesktopBtn) moveLiquidIndicator('desktop-nav-tabs', activeDesktopBtn, 'amber', immediate);

  const activeMobileBtn = document.querySelector(`.mobile-nav-tab[data-tab="${activeTab}"]`);
  if (activeMobileBtn) moveLiquidIndicator('mobile-nav-dock', activeMobileBtn, 'mobile', immediate);

  const activeFeedBtn = document.getElementById(`feed-sub-${currentFeedFilter}`);
  if (activeFeedBtn) moveLiquidIndicator('feed-subtabs-bar', activeFeedBtn, 'amber', immediate);

  const activeUploadBtn = document.getElementById(`upload-mode-${currentUploadMode}`);
  if (activeUploadBtn) moveLiquidIndicator('upload-mode-bar', activeUploadBtn, 'amber', immediate);

  const activeWebcamBtn = document.getElementById(`webcam-mode-${webcamMode}`);
  if (activeWebcamBtn) moveLiquidIndicator('webcam-mode-bar', activeWebcamBtn, 'amber', immediate);

  const activeFriendBtn = document.getElementById(`friends-subtab-${currentFriendsSubtab}`);
  if (activeFriendBtn) moveLiquidIndicator('friends-subtabs-bar', activeFriendBtn, 'amber', immediate);

  const activeThemeBtn = document.getElementById(`theme-btn-${currentThemeMode}`);
  if (activeThemeBtn) moveLiquidIndicator('theme-mode-bar', activeThemeBtn, 'amber', immediate);
}

function applyTabVisualClasses(tabId, immediate = false, direction = null) {
  document.querySelectorAll('.tab-section').forEach(sec => {
    sec.classList.add('hidden');
    sec.classList.remove('tab-enter-left', 'tab-enter-right');
  });

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.remove('liquid-pill-active', 'liquid-text-active', 'bg-amber-500', 'text-black', 'shadow-lg', 'shadow-amber-500/20', 'font-bold');
    btn.classList.add('text-gray-300', 'font-semibold');
  });

  const activeBtn = document.getElementById(`tab-btn-${tabId}`);
  if (activeBtn) {
    activeBtn.classList.add('liquid-text-active', 'font-bold');
    activeBtn.classList.remove('text-gray-300', 'font-semibold');
    moveLiquidIndicator('desktop-nav-tabs', activeBtn, 'amber', immediate);
  }

  let activeMobileBtn = null;
  document.querySelectorAll('.mobile-nav-tab').forEach(btn => {
    if (btn.dataset.tab === tabId) {
      btn.classList.add('liquid-mobile-text-active', 'font-bold');
      btn.classList.remove('text-gray-300', 'text-gray-400', 'font-semibold', 'liquid-mobile-active');
      activeMobileBtn = btn;
    } else {
      btn.classList.remove('liquid-mobile-active', 'liquid-mobile-text-active', 'text-amber-400', 'font-bold');
      btn.classList.add('text-gray-300', 'font-semibold');
    }
  });
  if (activeMobileBtn) {
    moveLiquidIndicator('mobile-nav-dock', activeMobileBtn, 'mobile', immediate);
  }

  const activeSec = document.getElementById(`section-${tabId}`);
  if (activeSec) {
    if (direction === 'right') activeSec.classList.add('tab-enter-right');
    else if (direction === 'left') activeSec.classList.add('tab-enter-left');
    activeSec.classList.remove('hidden');
  }
}

function switchTab(tabId, options = {}) {
  const { persist = true, forceReload = false, immediateIndicator = false } = options;
  if (!VALID_TABS.includes(tabId)) tabId = 'post';

  if (!activeLocketAccount && tabId !== 'profile') {
    tabId = 'profile';
  }

  const prevIdx = VALID_TABS.indexOf(activeTab);
  const nextIdx = VALID_TABS.indexOf(tabId);
  const direction = (!immediateIndicator && prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx)
    ? (nextIdx > prevIdx ? 'right' : 'left')
    : null;

  lucide.createIcons();
  applyTabVisualClasses(tabId, immediateIndicator, direction);
  activeTab = tabId;

  if (persist && (activeLocketAccount || tabId === 'profile')) {
    saveState(LOCKET_STORAGE_KEYS.activeTab, tabId);
  }

  // Khởi tạo tác vụ riêng cho tab
  if (tabId === 'friends') {
    switchFriendSubtab(currentFriendsSubtab, { persist: false, immediateIndicator: true });
  }
  if (tabId === 'chat') {
    loadConversations();
    startChatPolling();
  } else {
    stopChatPolling();
  }
  if (tabId === 'feed') {
    applyFeedFilterVisual(currentFeedFilter, true);
    loadFeed();
  }
  if (tabId === 'profile') {
    applyThemeMode(currentThemeMode, true);
    const rememberToggle = document.getElementById('setting-toggle-remember-tab');
    if (rememberToggle) rememberToggle.checked = isRememberTabEnabled();
    const rememberCamToggle = document.getElementById('setting-toggle-remember-camera');
    if (rememberCamToggle) rememberCamToggle.checked = isRememberCameraEnabled();
  }

  // Tự động bật Camera khi vào tab Camera / Đăng ảnh; dừng webcam khi rời khỏi để tiết kiệm pin
  if (tabId === 'post') {
    const savedFullscreen = getSavedState(LOCKET_STORAGE_KEYS.cameraFullscreen, 'false', ['true', 'false']) === 'true';
    if (savedFullscreen) {
      toggleCameraFullscreen(true, { persist: false, skipIcons: true });
    } else if (isCameraTrueFullscreen) {
      toggleCameraFullscreen(false, { persist: false, skipIcons: true });
    }
    applyUploadModeVisual(currentUploadMode, true);
    applyWebcamModeVisual(webcamMode, true);
    applyWebcamVideoTransform();
    syncWebcamFlashState();
    if (currentUploadMode === 'webcam' && (!webcamStream || forceReload)) {
      startWebcam();
    }
  } else {
    disableScreenFlash();
    if (isCameraTrueFullscreen) toggleCameraFullscreen(false, { persist: false, skipIcons: true });
    if (webcamStream) stopWebcam();
  }

  lucide.createIcons();
}

// ================= 3.1 NATIVE MOBILE SWIPE GESTURES =================
function initMobileSwipeGestures() {
  const TABS_ORDER = ['post', 'feed', 'friends', 'chat', 'profile'];
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let touchStartTarget = null;
  let isSwiping = false;

  window.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchStartTime = Date.now();
    touchStartTarget = touch.target;
    isSwiping = true;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (!isSwiping || e.changedTouches.length !== 1) {
      isSwiping = false;
      return;
    }
    isSwiping = false;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartX;
    const deltaY = touch.clientY - touchStartY;
    const deltaTime = Date.now() - touchStartTime;

    // Vuốt ngang nhanh theo chuẩn Native mobile app:
    // 1. Thời gian vuốt < 450ms
    // 2. Khoảng cách vuốt ngang tối thiểu > 55px
    // 3. Trục ngang vượt trội hơn trục dọc: |deltaX| > |deltaY| * 1.5
    if (deltaTime > 450 || Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.5) {
      return;
    }

    // Không chuyển tab nếu đang mở modal (popup)
    const isModalOpen = document.querySelector('.fixed.inset-0:not(.hidden)');
    if (isModalOpen) return;

    // Không chuyển tab nếu bắt đầu thao tác trên input, thanh cuộn ngang, chat, camera
    const testEl = touchStartTarget || touch.target;
    if (testEl) {
      if (testEl.closest('input, textarea, select, [contenteditable]')) return;
      if (testEl.closest('#presets-categories, #feed-friends-avatars, .overflow-x-auto, #chat-messages-container, #webcam-viewfinder, #webcam-container, .phone-mockup')) {
        return;
      }
    }

    // Nếu chưa có tài khoản locket kích hoạt, giữ ở tab profile
    if (!activeLocketAccount) return;

    const currentIndex = TABS_ORDER.indexOf(activeTab);
    if (currentIndex === -1) return;

    if (deltaX < 0) {
      // Vuốt sang trái (Left swipe) -> Tab tiếp theo (feed -> post -> friends -> chat -> profile)
      if (currentIndex < TABS_ORDER.length - 1) {
        const nextTab = TABS_ORDER[currentIndex + 1];
        try { navigator.vibrate?.(12); } catch (_) {}
        switchTab(nextTab);
      }
    } else {
      // Vuốt sang phải (Right swipe) -> Tab trước đó (profile -> chat -> friends -> post -> feed)
      if (currentIndex > 0) {
        const prevTab = TABS_ORDER[currentIndex - 1];
        try { navigator.vibrate?.(12); } catch (_) {}
        switchTab(prevTab);
      }
    }
  }, { passive: true });
}

// ================= 3.2 SKELETON LOADERS (iOS LIQUID GLASS SHIMMER) =================
function renderFeedSkeleton(count = 6) {
  return Array.from({ length: count }).map(() => `
    <div class="skeleton-glass-card rounded-[30px] overflow-hidden flex flex-col">
      <div class="p-3.5 flex items-center gap-2.5 border-b border-white/[0.06]">
        <div class="w-8 h-8 rounded-full skeleton-loading shrink-0"></div>
        <div class="flex-1 space-y-1.5">
          <div class="h-3 w-28 rounded-full skeleton-loading"></div>
          <div class="h-2.5 w-16 rounded-full skeleton-loading"></div>
        </div>
        <div class="h-5 w-14 rounded-full skeleton-loading"></div>
      </div>
      <div class="aspect-square w-full skeleton-loading relative">
        <div class="absolute bottom-3 left-1/2 -translate-x-1/2 h-7 w-28 rounded-full bg-black/30 skeleton-loading"></div>
      </div>
      <div class="p-3 flex items-center justify-between border-b border-white/[0.06] gap-2">
        <div class="h-7 w-32 rounded-full skeleton-loading"></div>
        <div class="h-7 w-20 rounded-full skeleton-loading"></div>
      </div>
      <div class="p-2.5 flex items-center justify-around">
        <div class="w-6 h-6 rounded-full skeleton-loading"></div>
        <div class="w-6 h-6 rounded-full skeleton-loading"></div>
        <div class="w-6 h-6 rounded-full skeleton-loading"></div>
        <div class="w-6 h-6 rounded-full skeleton-loading"></div>
        <div class="w-6 h-6 rounded-full skeleton-loading"></div>
      </div>
    </div>
  `).join('');
}

function renderFriendsGridSkeleton(count = 8) {
  return Array.from({ length: count }).map(() => `
    <div class="skeleton-glass-card p-4 rounded-3xl flex flex-col justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-full skeleton-loading shrink-0"></div>
        <div class="flex-1 space-y-2">
          <div class="h-3 w-24 rounded-full skeleton-loading"></div>
          <div class="h-2.5 w-16 rounded-full skeleton-loading"></div>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/[0.06]">
        <div class="h-7 rounded-xl skeleton-loading"></div>
        <div class="h-7 rounded-xl skeleton-loading"></div>
        <div class="h-7 rounded-xl skeleton-loading"></div>
      </div>
    </div>
  `).join('');
}

function renderConversationsSkeleton(count = 6) {
  return Array.from({ length: count }).map(() => `
    <div class="p-3 flex items-center gap-3">
      <div class="w-10 h-10 rounded-full skeleton-loading shrink-0"></div>
      <div class="flex-1 space-y-1.5">
        <div class="h-3 w-28 rounded-full skeleton-loading"></div>
        <div class="h-2.5 w-40 rounded-full skeleton-loading"></div>
      </div>
    </div>
  `).join('');
}

function renderChatMessagesSkeleton() {
  return `
    <div class="space-y-3 py-2">
      <div class="flex justify-start"><div class="h-10 w-44 rounded-2xl skeleton-loading"></div></div>
      <div class="flex justify-end"><div class="h-10 w-52 rounded-2xl skeleton-loading"></div></div>
      <div class="flex justify-start"><div class="h-14 w-60 rounded-2xl skeleton-loading"></div></div>
      <div class="flex justify-end"><div class="h-9 w-36 rounded-2xl skeleton-loading"></div></div>
      <div class="flex justify-start"><div class="h-10 w-48 rounded-2xl skeleton-loading"></div></div>
    </div>
  `;
}

function renderUserRowsSkeleton(count = 5) {
  return Array.from({ length: count }).map(() => `
    <div class="p-2.5 rounded-2xl skeleton-glass-card flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 flex-1">
        <div class="w-9 h-9 rounded-full skeleton-loading shrink-0"></div>
        <div class="space-y-1.5 flex-1">
          <div class="h-3 w-28 rounded-full skeleton-loading"></div>
          <div class="h-2.5 w-20 rounded-full skeleton-loading"></div>
        </div>
      </div>
      <div class="h-3 w-20 rounded-full skeleton-loading"></div>
    </div>
  `).join('');
}

function renderFriendMomentsSkeleton(viewMode = 'grid', count = 8) {
  if (viewMode === 'cards') {
    return renderFeedSkeleton(2);
  }
  return Array.from({ length: count }).map(() => `
    <div class="aspect-square rounded-2xl skeleton-glass-card skeleton-loading"></div>
  `).join('');
}

// ================= 4. TAB 1: BẢNG TIN (FEED) =================
function applyFeedFilterVisual(filter, immediate = false) {
  ['recent', 'my', 'rollcall'].forEach(f => {
    const btn = document.getElementById(`feed-sub-${f}`);
    if (!btn) return;
    if (f === filter) {
      btn.className = "px-4 py-2 rounded-full text-xs font-bold liquid-text-active transition flex items-center gap-1.5 whitespace-nowrap";
      moveLiquidIndicator('feed-subtabs-bar', btn, 'amber', immediate);
    } else {
      btn.className = "px-4 py-2 rounded-full text-xs font-semibold text-gray-300 hover:text-white transition flex items-center gap-1.5 whitespace-nowrap";
    }
  });
}

const feedPaginationState = {
  filter: 'recent',
  page: 1,
  limit: 12,
  hasMore: false,
  nextPageToken: null,
  isLoading: false,
  requestSeq: 0,
  loadedIds: new Set(),
  observer: null,
  scrollListenerBound: false
};

function getFeedEndpointForFilter(filter) {
  if (filter === 'my') return '/api/locket/moments/my';
  if (filter === 'rollcall') return '/api/locket/moments/rollcall';
  return '/api/locket/moments/feed';
}

function getMomentUniqueId(moment) {
  return moment?.id || moment?.uid || moment?.moment_uid || moment?.canonical_uid || '';
}

function renderFeedPaginationFooter() {
  const sentinel = document.getElementById('feed-load-more-sentinel');
  if (!sentinel) return;

  if (feedPaginationState.loadedIds.size === 0 || currentFeedFilter === 'rollcall') {
    sentinel.innerHTML = '';
    return;
  }

  if (feedPaginationState.isLoading) {
    sentinel.innerHTML = `
      <p class="text-xs text-gray-400">Đang tải thêm khoảnh khắc cũ hơn...</p>
    `;
    return;
  }

  if (feedPaginationState.hasMore) {
    sentinel.innerHTML = `
      <p class="text-[11px] text-gray-400">Kéo xuống để tải thêm khoảnh khắc cũ hơn</p>
      <button type="button" onclick="loadMoreFeedMoments()" class="px-4 py-2 rounded-full text-xs font-semibold text-gray-200 liquid-btn hover:text-amber-300 transition flex items-center gap-2">
        <i data-lucide="chevrons-down" class="w-3.5 h-3.5"></i>
        <span>Tải thêm khoảnh khắc cũ</span>
      </button>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  sentinel.innerHTML = `
    <p class="text-[11px] text-gray-500">✓ Đã hiển thị tất cả khoảnh khắc</p>
  `;
}

function initFeedInfiniteScroll() {
  const sentinel = document.getElementById('feed-load-more-sentinel');
  if (!sentinel) return;

  if (feedPaginationState.observer) {
    feedPaginationState.observer.disconnect();
    feedPaginationState.observer = null;
  }

  if ('IntersectionObserver' in window) {
    feedPaginationState.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
          loadMoreFeedMoments();
        }
      },
      { root: null, rootMargin: '320px 0px', threshold: 0.01 }
    );
    feedPaginationState.observer.observe(sentinel);
  }

  if (!feedPaginationState.scrollListenerBound) {
    feedPaginationState.scrollListenerBound = true;
    window.addEventListener('scroll', () => {
      if (activeTab !== 'feed') return;
      const docEl = document.documentElement;
      const remaining = docEl.scrollHeight - (window.scrollY + window.innerHeight);
      if (remaining < 360) {
        loadMoreFeedMoments();
      }
    }, { passive: true });
  }
}

function changeFeedFilter(filter, options = {}) {
  const { persist = true, immediateIndicator = false } = options;
  currentFeedFilter = filter;
  if (persist) saveState(LOCKET_STORAGE_KEYS.feedFilter, filter);
  applyFeedFilterVisual(filter, immediateIndicator);
  loadFeed(true);
}

async function loadFeed(reset = true) {
  if (!reset) {
    return loadMoreFeedMoments();
  }

  const container = document.getElementById('feed-container');
  const sentinel = document.getElementById('feed-load-more-sentinel');
  if (!container) return;

  const seq = ++feedPaginationState.requestSeq;
  feedPaginationState.filter = currentFeedFilter;
  feedPaginationState.page = 1;
  feedPaginationState.hasMore = false;
  feedPaginationState.nextPageToken = null;
  feedPaginationState.isLoading = true;
  feedPaginationState.loadedIds.clear();

  container.innerHTML = renderFeedSkeleton(6);
  if (sentinel) sentinel.innerHTML = '';

  const baseEndpoint = getFeedEndpointForFilter(currentFeedFilter);
  const endpoint = currentFeedFilter === 'rollcall'
    ? baseEndpoint
    : `${baseEndpoint}?limit=${feedPaginationState.limit}&page=1`;

  try {
    const res = await apiFetch(endpoint);
    if (seq !== feedPaginationState.requestSeq) return;

    if (!res || !res.success || !res.data || !res.data.length) {
      container.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-500 space-y-2">
          <i data-lucide="image-off" class="w-12 h-12 mx-auto text-gray-600"></i>
          <p class="text-sm font-semibold">Chưa có khoảnh khắc nào</p>
          <p class="text-xs text-gray-600">Hãy là người đầu tiên đăng khoảnh khắc cho bạn bè xem nhé!</p>
          <button onclick="switchTab('post')" class="mt-4 px-4 py-2 rounded-xl btn-locket text-xs font-bold">Đăng khoảnh khắc ngay</button>
        </div>
      `;
      feedPaginationState.hasMore = false;
      feedPaginationState.nextPageToken = null;
      if (sentinel) sentinel.innerHTML = '';
      lucide.createIcons();
      return;
    }

    const items = [];
    for (const moment of res.data) {
      const mid = getMomentUniqueId(moment);
      if (mid) {
        if (feedPaginationState.loadedIds.has(mid)) continue;
        feedPaginationState.loadedIds.add(mid);
      }
      items.push(moment);
    }

    const pg = res.pagination || {};
    feedPaginationState.page = pg.page || 1;
    feedPaginationState.hasMore = currentFeedFilter !== 'rollcall' && Boolean(pg.hasMore);
    feedPaginationState.nextPageToken = pg.nextPageToken || null;

    container.innerHTML = items.map(moment => renderMomentCard(moment)).join('');
    lucide.createIcons();
    feedPaginationState.isLoading = false;
    renderFeedPaginationFooter();
    initFeedInfiniteScroll();
  } finally {
    if (seq === feedPaginationState.requestSeq) {
      feedPaginationState.isLoading = false;
      renderFeedPaginationFooter();
    }
  }
}

async function loadMoreFeedMoments() {
  if (
    feedPaginationState.isLoading ||
    !feedPaginationState.hasMore ||
    currentFeedFilter === 'rollcall' ||
    feedPaginationState.filter !== currentFeedFilter ||
    activeTab !== 'feed'
  ) {
    return;
  }

  const container = document.getElementById('feed-container');
  if (!container) return;

  const seq = feedPaginationState.requestSeq;
  const nextPage = feedPaginationState.page + 1;
  feedPaginationState.isLoading = true;
  renderFeedPaginationFooter();

  // Thêm skeleton card ở cuối lưới khi đang tải trang tiếp theo
  const temp = document.createElement('div');
  temp.innerHTML = renderFeedSkeleton(3);
  Array.from(temp.children).forEach(el => {
    el.classList.add('feed-append-skeleton-card');
    container.appendChild(el);
  });

  const baseEndpoint = getFeedEndpointForFilter(currentFeedFilter);
  const params = new URLSearchParams({
    limit: String(feedPaginationState.limit),
    page: String(nextPage)
  });
  if (feedPaginationState.nextPageToken) {
    params.set('pageToken', feedPaginationState.nextPageToken);
  }

  try {
    const res = await apiFetch(`${baseEndpoint}?${params.toString()}`);
    container.querySelectorAll('.feed-append-skeleton-card').forEach(el => el.remove());

    if (seq !== feedPaginationState.requestSeq) return;
    if (!res || !res.success || !Array.isArray(res.data)) {
      return;
    }

    const newItems = [];
    for (const moment of res.data) {
      const mid = getMomentUniqueId(moment);
      if (mid) {
        if (feedPaginationState.loadedIds.has(mid)) continue;
        feedPaginationState.loadedIds.add(mid);
      }
      newItems.push(moment);
    }

    if (newItems.length > 0) {
      container.insertAdjacentHTML('beforeend', newItems.map(m => renderMomentCard(m)).join(''));
      lucide.createIcons();
    }

    const pg = res.pagination || {};
    feedPaginationState.page = pg.page || nextPage;
    // Dừng phân trang nếu không còn hasMore hoặc server trả 0 phần tử mới
    feedPaginationState.hasMore = Boolean(pg.hasMore) && (res.data.length > 0);
    feedPaginationState.nextPageToken = pg.nextPageToken || null;
  } finally {
    container.querySelectorAll('.feed-append-skeleton-card').forEach(el => el.remove());
    if (seq === feedPaginationState.requestSeq) {
      feedPaginationState.isLoading = false;
      renderFeedPaginationFooter();
    }
  }
}

function formatMomentTime(dateStr) {
  if (!dateStr) return 'Vừa xong';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24 && d.getDate() === now.getDate()) {
    return `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} hôm nay`;
  }
  if (diffHours < 48) {
    return `Hôm qua ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `${d.getDate()}/${d.getMonth()+1} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function extractMomentPillInfo(moment) {
  const pill = moment?.pill_info || null;
  const overlayFirst = (Array.isArray(moment?.overlays) && moment.overlays.length > 0) ? moment.overlays[0] : null;
  const overlayData = overlayFirst?.data || {};

  const text = pill?.text || overlayData?.text || overlayFirst?.alt_text || moment?.caption || '';
  const rawIcon = pill?.icon || overlayData?.icon || overlayFirst?.icon || '';
  const icon = (typeof rawIcon === 'object' && rawIcon !== null)
    ? (rawIcon.data || '')
    : (typeof rawIcon === 'string' ? rawIcon : '');

  const colors = (pill?.colors && Array.isArray(pill.colors) && pill.colors.length)
    ? pill.colors
    : (overlayData?.background?.colors && Array.isArray(overlayData.background.colors) && overlayData.background.colors.length)
      ? overlayData.background.colors
      : null;

  const textColor = pill?.text_color || overlayData?.text_color || '#FFFFFF';
  return { text, icon, colors, textColor };
}

function buildPillBackgroundStyle(colors) {
  if (Array.isArray(colors) && colors.length >= 2) {
    return `background: linear-gradient(135deg, ${colors.join(', ')});`;
  }
  if (Array.isArray(colors) && colors.length === 1) {
    return `background: ${colors[0]};`;
  }
  return 'background: rgba(0,0,0,0.85);';
}

function renderMomentCard(moment) {
  const myLocketUid = (activeLocketAccount && (activeLocketAccount.locket_uid || activeLocketAccount.id)) || '';
  const isMe = moment.is_me === true || (myLocketUid && (moment.user === myLocketUid || moment.user_uid === myLocketUid));
  const authorName = isMe ? 'Tôi (Chính bạn)' : (moment.author_name || (moment.first_name ? `${moment.first_name} ${moment.last_name || ''}`.trim() : (moment.username ? `@${moment.username}` : 'Bạn bè Locket')));
  const authorAvatar = (isMe && activeLocketAccount && activeLocketAccount.avatar_url) ? activeLocketAccount.avatar_url : (moment.profile_picture_url || DEFAULT_AVATAR);
  const timeStr = formatMomentTime(moment.date);
  const isVideo = Boolean(moment.video_url);

  // Caption Pill / Gradient Pill
  let pillHtml = '';
  const { text, icon, colors, textColor } = extractMomentPillInfo(moment);

  if (text) {
    const bgStyle = buildPillBackgroundStyle(colors);
    const colorStyle = `color: ${textColor};`;

    pillHtml = `
      <div class="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-1.5 whitespace-nowrap backdrop-blur-xl border border-white/25 max-w-[88%] truncate pointer-events-none"
           style="${bgStyle} ${colorStyle}">
        ${icon ? `<span class="flex-shrink-0">${escapeHtml(icon)}</span>` : ''}
        <span class="truncate">${escapeHtml(text)}</span>
      </div>
    `;
  }

  const momentId = moment.id || moment.canonical_uid || moment.moment_uid || moment.uid;

  return `
    <div id="moment-card-${momentId}" data-moment-id="${momentId}" class="glass-panel rounded-[30px] overflow-hidden hover:border-amber-400/45 transition-all duration-300 flex flex-col">
      <!-- Card Header -->
      <div class="p-3.5 flex items-center justify-between border-b border-white/[0.08]">
        <div onclick="openUserProfile('${moment.user || moment.user_uid || moment.author_uid || moment.username || ''}')" class="flex items-center gap-2.5 min-w-0 cursor-pointer group/author" title="Nhấn để xem hồ sơ Discord">
          <img src="${authorAvatar}" class="w-8 h-8 rounded-full object-cover border border-amber-500/40 group-hover/author:border-amber-400 group-hover/author:scale-105 transition flex-shrink-0" onerror="this.src=DEFAULT_AVATAR">
          <div class="min-w-0">
            <h4 class="text-xs font-bold text-white group-hover/author:text-amber-400 transition leading-tight truncate">${escapeHtml(authorName)}</h4>
            <p class="text-[10px] text-gray-400 font-mono leading-tight">${timeStr}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          ${isMe ? `
            <span class="text-[9px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-semibold border border-amber-400/35 backdrop-blur-md">Của bạn</span>
            <button onclick="deleteMyMoment('${momentId}')" title="Xóa khoảnh khắc này" class="w-7 h-7 rounded-full liquid-btn text-gray-300 hover:text-rose-300 flex items-center justify-center">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Media Viewport 1:1 -->
      <div class="relative aspect-square w-full bg-black overflow-hidden flex items-center justify-center group">
        ${isVideo ? `
          <video src="${moment.video_url}" poster="${moment.thumbnail_url || moment.image_url || ''}" controls playsinline class="w-full h-full object-cover"></video>
        ` : `
          <img src="${moment.thumbnail_url || moment.image_url}" alt="Moment" class="w-full h-full object-cover">
        `}
        ${pillHtml}
      </div>

      <!-- Card Actions -->
      <div class="p-3 flex items-center justify-between text-xs text-gray-200 border-b border-white/[0.06] gap-2">
        <button onclick="viewMomentViews('${momentId}', '${moment.user || moment.user_uid || ''}')" class="px-3 py-1.5 rounded-full liquid-btn hover:text-amber-300 flex items-center gap-1.5 font-medium" title="Xem người xem & người tương tác">
          <i data-lucide="eye" class="w-3.5 h-3.5 text-amber-400"></i>
          <span>Lượt xem & Cảm xúc</span>
        </button>
        ${isMe ? `
          <button onclick="deleteMyMoment('${momentId}')" class="text-rose-200 hover:text-rose-100 bg-rose-500/20 hover:bg-rose-500/30 px-3 py-1.5 rounded-full flex items-center gap-1.5 transition font-semibold border border-rose-400/35 backdrop-blur-md">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Xóa locket</span>
          </button>
        ` : `
          <button onclick="openChatWithAuthor('${moment.user || moment.user_uid}', '${escapeHtml(authorName)}', '${authorAvatar}')" class="px-3 py-1.5 rounded-full liquid-btn hover:text-amber-300 flex items-center gap-1.5 font-medium">
            <i data-lucide="message-circle" class="w-3.5 h-3.5 text-amber-400"></i>
            <span>Nhắn tin</span>
          </button>
        `}
      </div>

      <!-- Reaction Emojis Bar (Liquid Glass Strip) -->
      <div class="p-2.5 bg-white/[0.03] backdrop-blur-xl flex items-center justify-around text-base">
        <button onclick="sendMomentReaction('${momentId}', '❤️')" class="hover:scale-125 transition" title="Yêu thích">❤️</button>
        <button onclick="sendMomentReaction('${momentId}', '💗')" class="hover:scale-125 transition" title="Trái tim đập">💗</button>
        <button onclick="sendMomentReaction('${momentId}', '🔥')" class="hover:scale-125 transition" title="Lửa nóng">🔥</button>
        <button onclick="sendMomentReaction('${momentId}', '😍')" class="hover:scale-125 transition" title="Mê ly">😍</button>
        <button onclick="sendMomentReaction('${momentId}', '🥰')" class="hover:scale-125 transition" title="Hạnh phúc">🥰</button>
        <button onclick="sendMomentReaction('${momentId}', '😂')" class="hover:scale-125 transition" title="Cười lớn">😂</button>
        <button onclick="sendMomentReaction('${momentId}', '💛')" class="hover:scale-125 transition" title="Trái tim vàng Locket">💛</button>
        <button onclick="sendMomentReaction('${momentId}', '🫶')" class="hover:scale-125 transition" title="Bắn tim">🫶</button>
      </div>
    </div>
  `;
}

async function deleteMyMoment(momentUid) {
  if (!momentUid) return;
  const confirmed = confirm('Bạn có chắc chắn muốn xóa khoảnh khắc Locket này không?\nThao tác này sẽ xóa vĩnh viễn bài đăng này trên Locket.');
  if (!confirmed) return;

  showToast('Đang tiến hành xóa khoảnh khắc...', 'info');

  try {
    const res = await apiFetch(`/api/locket/moments/${momentUid}`, {
      method: 'DELETE'
    });

    if (res && res.success) {
      showToast('Đã xóa khoảnh khắc Locket thành công!', 'success');
      closeMomentDetailModal();
      const card = document.getElementById(`moment-card-${momentUid}`) || document.querySelector(`[data-moment-id="${momentUid}"]`);
      if (card) {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.9)';
        setTimeout(() => {
          card.remove();
          const container = document.getElementById('feed-container');
          if (container && !container.children.length) {
            loadFeed();
          }
        }, 300);
      } else {
        loadFeed();
      }
    } else {
      showToast(res ? res.msg : 'Xóa khoảnh khắc thất bại', 'error');
    }
  } catch (err) {
    console.error('Lỗi khi xóa khoảnh khắc:', err);
    showToast('Lỗi khi xóa khoảnh khắc: ' + err.message, 'error');
  }
}

async function sendMomentReaction(momentUid, emoji) {
  const res = await apiFetch(`/api/locket/moments/${momentUid}/react`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reaction: emoji })
  });
  if (res && res.success) {
    showToast(`Đã thả ${emoji} vào khoảnh khắc!`, 'success');
  } else {
    showToast(res ? res.msg : 'Không thể thả cảm xúc', 'error');
  }
}

let currentMomentInteractions = {
  momentUid: null,
  authorUid: null,
  viewers: [],
  reactions: [],
  activeSubTab: 'viewers'
};

async function viewMomentViews(momentUid, authorUid = '') {
  if (!momentUid) return;
  const modal = document.getElementById('modal-viewers');
  const content = document.getElementById('modal-viewers-content');
  const lblViewers = document.getElementById('label-count-viewers');
  const lblReactions = document.getElementById('label-count-reactions');

  currentMomentInteractions = {
    momentUid,
    authorUid,
    viewers: [],
    reactions: [],
    activeSubTab: 'viewers'
  };

  if (lblViewers) lblViewers.textContent = 'Người xem (...)';
  if (lblReactions) lblReactions.textContent = 'Cảm xúc (...)';

  content.innerHTML = renderUserRowsSkeleton(5);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  switchViewersModalTab('viewers', true);
  lucide.createIcons();

  const url = authorUid 
    ? `/api/locket/moments/${momentUid}/views?authorUid=${encodeURIComponent(authorUid)}` 
    : `/api/locket/moments/${momentUid}/views`;

  try {
    const res = await apiFetch(url);
    if (!res || !res.success || !res.data) {
      const errMsg = (res && res.msg) || 'Không thể xem lượt tương tác của bài viết này.';
      content.innerHTML = `
        <div class="py-10 text-center text-gray-400 text-xs px-4 space-y-2">
          <i data-lucide="shield-alert" class="w-8 h-8 mx-auto text-amber-400"></i>
          <p class="font-semibold text-white">${escapeHtml(errMsg)}</p>
          <p class="text-[11px] text-gray-500">Tác giả có thể đã ẩn lượt tương tác hoặc bạn không có quyền xem.</p>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    currentMomentInteractions.viewers = res.data.moment_views || [];
    currentMomentInteractions.reactions = res.data.reactions || [];

    if (lblViewers) lblViewers.textContent = `Người xem (${currentMomentInteractions.viewers.length})`;
    if (lblReactions) lblReactions.textContent = `Cảm xúc (${currentMomentInteractions.reactions.length})`;

    switchViewersModalTab('viewers');
  } catch (err) {
    content.innerHTML = `
      <div class="py-8 text-center text-rose-400 text-xs px-4">
        Lỗi khi tải thông tin: ${escapeHtml(err.message)}
      </div>
    `;
  }
}

function switchViewersModalTab(tab, immediate = false) {
  currentMomentInteractions.activeSubTab = tab;
  const btnViewers = document.getElementById('tab-btn-modal-viewers');
  const btnReactions = document.getElementById('tab-btn-modal-reactions');

  if (tab === 'viewers') {
    if (btnViewers) {
      btnViewers.className = "flex-1 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 liquid-text-active";
      moveLiquidIndicator('viewers-modal-tabs-bar', btnViewers, 'amber', immediate);
    }
    if (btnReactions) {
      btnReactions.className = "flex-1 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 text-gray-300 hover:text-white";
    }
  } else {
    if (btnReactions) {
      btnReactions.className = "flex-1 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 liquid-text-active";
      moveLiquidIndicator('viewers-modal-tabs-bar', btnReactions, 'amber', immediate);
    }
    if (btnViewers) {
      btnViewers.className = "flex-1 py-1.5 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 text-gray-300 hover:text-white";
    }
  }

  renderViewersModalContent();
}

function renderViewersModalContent() {
  const content = document.getElementById('modal-viewers-content');
  if (!content) return;

  const isViewersTab = (currentMomentInteractions.activeSubTab === 'viewers');
  const items = isViewersTab ? currentMomentInteractions.viewers : currentMomentInteractions.reactions;

  if (!items || !items.length) {
    content.innerHTML = `
      <div class="py-10 text-center text-gray-500 text-xs space-y-2">
        <i data-lucide="${isViewersTab ? 'eye-off' : 'heart-off'}" class="w-8 h-8 mx-auto text-gray-600"></i>
        <p class="font-semibold text-gray-400">Chưa có ${isViewersTab ? 'người xem' : 'người thả cảm xúc'} nào</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  if (isViewersTab) {
    content.innerHTML = items.map(v => `
      <div onclick="openUserProfile('${v.user_uid}')" 
           class="p-2.5 rounded-2xl bg-black/40 hover:bg-white/5 border border-white/5 hover:border-amber-400/50 flex items-center justify-between gap-3 cursor-pointer transition group" 
           title="Nhấn để xem full hồ sơ Discord">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${v.avatar_url || DEFAULT_AVATAR}" class="w-9 h-9 rounded-full object-cover border border-amber-400/40 group-hover:scale-105 transition flex-shrink-0" onerror="this.src=DEFAULT_AVATAR">
          <div class="min-w-0">
            <h4 class="text-xs font-bold text-white group-hover:text-amber-400 transition truncate">${escapeHtml(v.display_name)}</h4>
            <p class="text-[10px] text-gray-400 font-mono truncate">${v.username ? '@' + v.username : 'UID: ' + v.user_uid.substring(0, 8) + '...'}</p>
          </div>
        </div>
        <div class="text-right flex-shrink-0">
          <span class="text-[10px] text-gray-400 font-mono block">${formatExactDateTime(v.viewed_at)}</span>
        </div>
      </div>
    `).join('');
  } else {
    content.innerHTML = items.map(r => `
      <div onclick="openUserProfile('${r.user_uid}')" 
           class="p-2.5 rounded-2xl bg-black/40 hover:bg-white/5 border border-white/5 hover:border-amber-400/50 flex items-center justify-between gap-3 cursor-pointer transition group" 
           title="Nhấn để xem full hồ sơ Discord">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${r.avatar_url || DEFAULT_AVATAR}" class="w-9 h-9 rounded-full object-cover border border-amber-400/40 group-hover:scale-105 transition flex-shrink-0" onerror="this.src=DEFAULT_AVATAR">
          <div class="min-w-0">
            <h4 class="text-xs font-bold text-white group-hover:text-amber-400 transition truncate">${escapeHtml(r.display_name)}</h4>
            <p class="text-[10px] text-gray-400 font-mono truncate">${r.username ? '@' + r.username : 'UID: ' + r.user_uid.substring(0, 8) + '...'}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <span class="text-xl hover:scale-125 transition drop-shadow">${r.emoji}</span>
          <span class="text-[10px] text-gray-400 font-mono">${formatExactDateTime(r.created_at)}</span>
        </div>
      </div>
    `).join('');
  }

  lucide.createIcons();
}

function closeViewersModal() {
  document.getElementById('modal-viewers').classList.add('hidden');
  document.getElementById('modal-viewers').classList.remove('flex');
}

// ================= 5. TAB 2: ĐĂNG KHOẢNH KHẮC & 158 PRESETS =================
let lastAutoFilledCaption = null;

function markCaptionManualInput() {
  lastAutoFilledCaption = null;
}

function setAutoFilledCaption(text) {
  const captionInput = document.getElementById('post-caption-input');
  if (captionInput) {
    captionInput.value = text || '';
  }
  lastAutoFilledCaption = (text || '').trim() || null;
}

async function loadPresets() {
  const res = await apiFetch('/api/locket/moments/presets');
  if (res && res.success && res.data.presets) {
    allPresets = res.data.presets;
    allCategories = res.data.categories || [];
    renderCategories();
    if (activeCategory && activeCategory !== 'all' && !allCategories.includes(activeCategory)) {
      activeCategory = 'all';
    }
    selectCategory(activeCategory, false);
  }
}

function renderCategories() {
  const container = document.getElementById('presets-categories');
  const total = Object.keys(allPresets).length;
  let html = `<button type="button" data-category="all" onclick="selectCategory('all')" id="cat-all" class="cat-btn px-3 py-1 rounded-full text-[11px] font-bold liquid-pill-active whitespace-nowrap">Tất cả (${total})</button>`;
  
  allCategories.forEach(cat => {
    const safeCatAttr = escapeHtml(cat);
    const safeCatId = `cat-${cat.replace(/[^a-zA-Z0-9_-]+/g, '_')}`;
    html += `
      <button type="button" data-category="${safeCatAttr}" onclick="selectCategory(this.dataset.category)" id="${safeCatId}" class="cat-btn px-3 py-1 rounded-full text-[11px] font-semibold text-gray-300 hover:text-white liquid-btn whitespace-nowrap">
        ${escapeHtml(cat)}
      </button>
    `;
  });
  container.innerHTML = html;
}

function selectCategory(cat, persist = true) {
  activeCategory = cat;
  if (persist) saveState(LOCKET_STORAGE_KEYS.presetCategory, cat);
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.className = "cat-btn px-3 py-1 rounded-full text-[11px] font-semibold text-gray-300 hover:text-white liquid-btn whitespace-nowrap";
  });
  const activeBtn = cat === 'all'
    ? document.getElementById('cat-all')
    : Array.from(document.querySelectorAll('.cat-btn')).find(b => b.dataset.category === cat);
  if (activeBtn) {
    activeBtn.className = "cat-btn px-3 py-1 rounded-full text-[11px] font-bold liquid-pill-active whitespace-nowrap";
  }
  renderPresets();
}

function filterPresets() {
  renderPresets();
}

function renderPresets() {
  const container = document.getElementById('presets-grid');
  const search = (document.getElementById('preset-search-input')?.value || '').toLowerCase().trim();

  const filteredKeys = Object.keys(allPresets).filter(key => {
    const p = allPresets[key];
    const matchCategory = activeCategory === 'all' || p.section === activeCategory;
    const matchSearch = !search || key.toLowerCase().includes(search) || (p.text && p.text.toLowerCase().includes(search));
    return matchCategory && matchSearch;
  });

  if (!filteredKeys.length) {
    container.innerHTML = `<div class="col-span-full py-6 text-center text-xs text-gray-400">Không tìm thấy mẫu phù hợp với "${escapeHtml(search)}"</div>`;
    return;
  }

  container.innerHTML = filteredKeys.map(key => {
    const p = allPresets[key];
    const isSelected = selectedPresetKey === key;
    const bg = p.colors && p.colors.length >= 2 
      ? `linear-gradient(135deg, ${p.colors.join(', ')})` 
      : (p.colors && p.colors.length === 1 ? p.colors[0] : 'rgba(30, 36, 48, 0.9)');
    const color = p.text_color || '#FFFFFF';

    return `
      <button type="button" data-preset-key="${escapeHtml(key)}" onclick="selectPreset(this.dataset.presetKey)" 
              class="p-2.5 rounded-xl border ${isSelected ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-white/[0.08] hover:border-white/20'} flex flex-col justify-between text-left transition h-16 relative overflow-hidden"
              style="background: ${bg}; color: ${color};">
        <span class="text-[9px] uppercase font-bold tracking-wider opacity-60 truncate w-full">${escapeHtml(key)}</span>
        <div class="flex items-center gap-1 text-xs font-bold truncate w-full">
          ${p.icon ? `<span>${escapeHtml(p.icon)}</span>` : ''}
          <span class="truncate">${escapeHtml(p.text || key)}</span>
        </div>
        ${isSelected ? '<span class="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400"></span>' : ''}
      </button>
    `;
  }).join('');
}

function getFormattedBrowserTime() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function refreshBrowserTime() {
  const timeStr = getFormattedBrowserTime();
  setAutoFilledCaption(timeStr);
  if (allPresets['browser_time']) {
    allPresets['browser_time'].text = timeStr;
  }
  updateLivePreview();
  showToast(`Đã lấy giờ hiện tại: ${timeStr} ⏰`, 'info');
}

function setQuickLocation(cityName) {
  setAutoFilledCaption(cityName);
  updateLivePreview();
  showToast(`Đã chọn vị trí: ${cityName} 📍`, 'info');
}

async function getBrowserGPSLocation() {
  const statusText = document.getElementById('gps-status-text');
  if (!navigator.geolocation) {
    showToast('Trình duyệt của bạn không hỗ trợ Geolocation GPS.', 'error');
    return;
  }

  if (statusText) statusText.textContent = 'Đang tìm GPS...';
  showToast('Đang lấy vị trí GPS từ trình duyệt...', 'info');

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      
      try {
        const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1`, {
          headers: { 'Accept-Language': 'vi,en' }
        });
        if (resp.ok) {
          const data = await resp.json();
          const addr = data.address || {};
          const city = addr.city || addr.town || addr.county || addr.suburb || addr.state_district || addr.state || 'Vị trí hiện tại';
          setAutoFilledCaption(city);
          if (allPresets['browser_location_gps']) {
            allPresets['browser_location_gps'].text = city;
          }
          updateLivePreview();
          showToast(`Đã xác định vị trí GPS: ${city} 📍`, 'success');
        } else {
          fallbackLocation(lat, lon);
        }
      } catch (e) {
        fallbackLocation(lat, lon);
      } finally {
        if (statusText) statusText.textContent = 'Lấy vị trí GPS';
      }
    },
    (err) => {
      console.warn('Geolocation error:', err);
      if (statusText) statusText.textContent = 'Lấy vị trí GPS';
      showToast('Không lấy được GPS (chưa cấp quyền). Bạn có thể bấm chọn nhanh các tỉnh thành bên dưới!', 'info');
    },
    { timeout: 8000, enableHighAccuracy: true }
  );
}

function fallbackLocation(lat, lon) {
  const coordStr = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
  setAutoFilledCaption(coordStr);
  updateLivePreview();
  showToast(`Tọa độ GPS: ${coordStr}`, 'info');
}

function selectPreset(key) {
  if (!key || !allPresets[key]) return;
  selectedPresetKey = key;

  // Tắt Custom Gradient nếu đang bật để preset được chọn hiển thị & đăng đúng ngay lập tức
  const customToggle = document.getElementById('custom-gradient-toggle');
  if (customToggle && customToggle.checked) {
    customToggle.checked = false;
    const customBox = document.getElementById('custom-gradient-box');
    if (customBox) customBox.classList.add('hidden');
  }

  renderPresets();
  const p = allPresets[key] || {};
  const captionInput = document.getElementById('post-caption-input');

  // Nếu ô caption chỉ đang giữ chữ tự điền từ preset trước (chưa gõ tay) -> xóa để dùng mẫu mới
  if (captionInput && lastAutoFilledCaption !== null && captionInput.value.trim() === lastAutoFilledCaption) {
    captionInput.value = '';
    lastAutoFilledCaption = null;
  }

  // Dynamic Time presets
  if (key === 'browser_time' || key === 'browser_time_sunset' || key === 'browser_time_night' || key === 'time') {
    const timeStr = getFormattedBrowserTime();
    setAutoFilledCaption(timeStr);
    p.text = timeStr;
  } else if (key === 'browser_location_gps' || key === 'location') {
    getBrowserGPSLocation();
  } else if (key.startsWith('location_')) {
    if (captionInput && p.text) {
      setAutoFilledCaption(p.text);
    }
  } else if (key === 'spotify_music' || key === 'spotify_vibes' || key === 'spotify_chill' || key === 'spotify_acoustic') {
    if (!selectedSpotifyTrack) {
      openSpotifyModal();
    } else if (captionInput && allPresets['spotify_music']?.text) {
      setAutoFilledCaption(allPresets['spotify_music'].text);
    }
  } else {
    if (captionInput) {
      captionInput.placeholder = p.text ? `Mẫu: "${p.text}" (Nhập nếu muốn đổi)...` : 'Nhập caption tùy thích...';
    }
  }

  updateLivePreview();
}

function toggleCustomGradient(isCustom) {
  const box = document.getElementById('custom-gradient-box');
  if (isCustom) {
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
  updateLivePreview();
}

function updateLivePreview() {
  const isCustom = document.getElementById('custom-gradient-toggle').checked;
  const customCaption = document.getElementById('post-caption-input').value.trim();
  
  const pill = document.getElementById('live-preview-pill');
  const pillIcon = document.getElementById('preview-pill-icon');
  const pillText = document.getElementById('preview-pill-text');

  if (isCustom) {
    const c1 = document.getElementById('custom-color-1').value;
    const c2 = document.getElementById('custom-color-2').value;
    const textColor = document.getElementById('custom-text-color').value;
    const emoji = document.getElementById('custom-emoji').value;

    pill.style.background = `linear-gradient(135deg, ${c1}, ${c2})`;
    pill.style.color = textColor;
    pillIcon.textContent = emoji || '✨';
    pillIcon.classList.toggle('hidden', !(emoji || '✨'));
    pillText.textContent = customCaption || 'Custom Gradient';
  } else {
    const p = allPresets[selectedPresetKey] || {};
    pill.style.background = buildPillBackgroundStyle(p.colors).replace(/^background:\s*/, '').replace(/;$/, '');
    pill.style.color = p.text_color || '#FFFFFF';
    const resolvedIcon = p.icon || '';
    pillIcon.textContent = resolvedIcon;
    pillIcon.classList.toggle('hidden', !resolvedIcon);
    pillText.textContent = customCaption || p.text || 'Locket';
  }

  const quickCap = document.getElementById('quick-photo-caption');
  if (quickCap && document.activeElement !== quickCap) {
    quickCap.value = document.getElementById('post-caption-input')?.value || '';
  }
}

// Media Upload & Webcam Handling
function applyUploadModeVisual(mode, immediate = false) {
  const fileZone = document.getElementById('file-upload-zone');
  const webcamZone = document.getElementById('webcam-zone');
  const btnFile = document.getElementById('upload-mode-file');
  const btnWebcam = document.getElementById('upload-mode-webcam');

  if (mode === 'file') {
    if (fileZone) fileZone.classList.remove('hidden');
    if (webcamZone) webcamZone.classList.add('hidden');
    disableScreenFlash();
    if (isCameraTrueFullscreen) toggleCameraFullscreen(false);
    if (btnFile) {
      btnFile.className = "px-3 py-1 rounded-full text-[11px] font-bold liquid-text-active transition";
      moveLiquidIndicator('upload-mode-bar', btnFile, 'amber', immediate);
    }
    if (btnWebcam) btnWebcam.className = "px-3 py-1 rounded-full text-[11px] font-medium text-gray-300 hover:text-white transition";
  } else {
    if (fileZone) fileZone.classList.add('hidden');
    if (webcamZone) webcamZone.classList.remove('hidden');
    if (btnWebcam) {
      btnWebcam.className = "px-3 py-1 rounded-full text-[11px] font-bold liquid-text-active transition";
      moveLiquidIndicator('upload-mode-bar', btnWebcam, 'amber', immediate);
    }
    if (btnFile) btnFile.className = "px-3 py-1 rounded-full text-[11px] font-medium text-gray-300 hover:text-white transition";
  }
}

function setUploadMode(mode, options = {}) {
  const { persist = true, immediateIndicator = false } = options;
  currentUploadMode = mode;
  if (persist) saveState(LOCKET_STORAGE_KEYS.uploadMode, mode);
  applyUploadModeVisual(mode, immediateIndicator);

  if (mode === 'file') {
    stopWebcam();
  } else {
    startWebcam();
  }
}

function handleFileSelected(files) {
  if (!files || !files.length) return;
  selectedFile = files[0];
  window.capturedWebcamBase64 = null;
  const label = document.getElementById('selected-file-label');
  label.textContent = `✓ Đã chọn: ${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)`;
  label.classList.remove('hidden');

  const liveImg = document.getElementById('live-preview-img');
  const liveVideo = document.getElementById('live-preview-video');
  const defaultOverlay = document.getElementById('live-preview-default-overlay');
  if (defaultOverlay) defaultOverlay.classList.add('hidden');

  const fileUrl = URL.createObjectURL(selectedFile);
  if (selectedFile.type.startsWith('video/')) {
    liveImg.classList.add('hidden');
    liveVideo.classList.remove('hidden');
    liveVideo.src = fileUrl;
  } else {
    liveVideo.classList.add('hidden');
    liveImg.classList.remove('hidden');
    liveImg.src = fileUrl;
  }
}

function syncCameraGridAndTimerUI() {
  const gridOverlay = document.getElementById('webcam-grid-overlay');
  const gridBtn = document.getElementById('btn-cam-grid');
  if (gridOverlay) gridOverlay.classList.toggle('hidden', !camGridEnabled);
  if (gridBtn) gridBtn.classList.toggle('liquid-transform-active', camGridEnabled);

  const timerBtn = document.getElementById('btn-cam-timer');
  const timerLabel = document.getElementById('webcam-timer-label');
  const gestureBtn = document.getElementById('btn-cam-gesture');
  const gestureHud = document.getElementById('webcam-gesture-hud');

  if (timerBtn) timerBtn.classList.toggle('liquid-transform-active', camTimerSeconds > 0 || camRecordDuration !== 30);
  if (timerLabel) {
    if (camTimerSeconds > 0) timerLabel.textContent = `Hẹn giờ ${camTimerSeconds}s`;
    else if (webcamMode === 'video' && camRecordDuration !== 30) timerLabel.textContent = `Quay ${camRecordDuration}s`;
    else timerLabel.textContent = 'Hẹn giờ';
  }
  if (gestureBtn) gestureBtn.classList.toggle('liquid-transform-active', camGestureEnabled);

  const isPreviewOpen =
    !document.getElementById('webcam-photo-preview-overlay')?.classList.contains('hidden') ||
    !document.getElementById('webcam-recorded-preview-overlay')?.classList.contains('hidden');

  if (gestureHud) {
    gestureHud.classList.toggle('hidden', isPreviewOpen || !camGestureEnabled || !webcamStream);
  }
  if (isPreviewOpen && isFilterDrawerOpen && typeof closeCameraEffectsSheet === 'function') {
    closeCameraEffectsSheet();
  }

  if (typeof syncCameraFilterUI === 'function') {
    syncCameraFilterUI(isPreviewOpen);
  }

  document.querySelectorAll('.cam-timer-chip').forEach(chip => {
    const val = parseInt(chip.dataset.delay, 10);
    const active = val === camTimerSeconds;
    chip.className = active
      ? 'cam-timer-chip px-3 py-1.5 rounded-full text-xs font-bold bg-amber-400 text-black shadow transition'
      : 'cam-timer-chip px-3 py-1.5 rounded-full text-xs font-bold text-gray-200 bg-white/10 hover:bg-white/20 transition';
  });

  document.querySelectorAll('.cam-duration-chip').forEach(chip => {
    const val = parseInt(chip.dataset.duration, 10);
    const active = val === camRecordDuration;
    chip.className = active
      ? 'cam-duration-chip px-3 py-1.5 rounded-full text-xs font-bold bg-rose-500 text-white shadow transition'
      : 'cam-duration-chip px-3 py-1.5 rounded-full text-xs font-bold text-gray-200 bg-white/10 hover:bg-white/20 transition';
  });
}

// ================= TIKTOK / MESSENGER FACE AR & BEAUTY FILTERS =================
const CAMERA_AR_FILTERS = [
  { id: 'none', icon: '🚫', label: 'Không AR' },
  { id: 'cat', icon: '🐱', label: 'Mèo con' },
  { id: 'puppy', icon: '🐶', label: 'Cún con' },
  { id: 'bunny', icon: '🐰', label: 'Thỏ hồng' },
  { id: 'bear', icon: '🐻', label: 'Gấu Teddy' },
  { id: 'glasses', icon: '😎', label: 'Kính Y2K' },
  { id: 'hearts_glasses', icon: '💖', label: 'Kính Tim' },
  { id: 'crown', icon: '👑', label: 'Vương miện' },
  { id: 'devil', icon: '😈', label: 'Quỷ cute' },
  { id: 'angel', icon: '👼', label: 'Thiên thần' },
  { id: 'blush', icon: '🌸', label: 'Má đào' },
  { id: 'butterfly', icon: '🦋', label: 'Bướm tiên' },
  { id: 'star_eyes', icon: '🤩', label: 'Mắt sao' },
  { id: 'clown', icon: '🤡', label: 'Chú hề' }
];

const CAMERA_COLOR_FILTERS = [
  { id: 'none', icon: '✨', label: 'Gốc', cssFilter: 'none' },
  { id: 'beauty', icon: '🫧', label: 'Mịn da', cssFilter: 'brightness(1.07) contrast(0.95) saturate(1.10)' },
  { id: 'warm', icon: '🌅', label: 'Nắng vàng', cssFilter: 'sepia(0.22) saturate(1.26) brightness(1.05) contrast(1.04)' },
  { id: 'peach', icon: '🍑', label: 'Đào ngọt', cssFilter: 'saturate(1.22) brightness(1.06) hue-rotate(-7deg) contrast(0.96)' },
  { id: 'film', icon: '🎞️', label: 'Film cổ', cssFilter: 'sepia(0.32) contrast(1.14) brightness(0.96) saturate(0.86)' },
  { id: 'cool', icon: '❄️', label: 'Y2K Cool', cssFilter: 'saturate(1.08) contrast(1.08) hue-rotate(12deg) brightness(1.02)' },
  { id: 'neon', icon: '💜', label: 'Neon', cssFilter: 'saturate(1.48) contrast(1.16) hue-rotate(-14deg) brightness(1.02)' },
  { id: 'bw', icon: '🖤', label: 'Trắng đen', cssFilter: 'grayscale(1) contrast(1.18) brightness(1.03)' }
];

const CAMERA_WARP_FILTERS = [
  { id: 'none', mode: 0, icon: '🚫', label: 'Bình thường', needsFace: false },
  { id: 'hat_gao', mode: 1, icon: '🍚', label: 'Mặt hạt gạo', needsFace: true },
  { id: 'banh_bau', mode: 2, icon: '🐡', label: 'Mặt bánh bầu', needsFace: true },
  { id: 'light_tunnel', mode: 3, icon: '🌀', label: 'Đường hầm Ánh sáng', needsFace: false },
  { id: 'stretch', mode: 4, icon: '↔️', label: 'Kéo giãn', needsFace: false },
  { id: 'twirl', mode: 5, icon: '🌪️', label: 'Xoay tròn', needsFace: false },
  { id: 'kaleidoscope', mode: 6, icon: '🔮', label: 'Kính vạn hoa', needsFace: false },
  { id: 'squeeze', mode: 7, icon: '🥨', label: 'Vặn xoắn', needsFace: false },
  { id: 'mirror', mode: 8, icon: '🪞', label: 'Đối xứng gương', needsFace: false },
  { id: 'thermal', mode: 9, icon: '🌡️', label: 'Ảnh nhiệt', needsFace: false },
  { id: 'xray', mode: 10, icon: '🩻', label: 'X-Quang', needsFace: false },
  { id: 'fisheye', mode: 11, icon: '🐠', label: 'Mắt cá', needsFace: false },
  { id: 'big_eyes', mode: 12, icon: '👽', label: 'Đầu to', needsFace: true }
];

const COLOR_FILTER_MODES = { none: 0, beauty: 1, warm: 2, peach: 3, film: 4, cool: 5, neon: 6, bw: 7 };

function getColorFilterMeta(id) {
  return CAMERA_COLOR_FILTERS.find(f => f.id === id) || CAMERA_COLOR_FILTERS[0];
}

function getArFilterMeta(id) {
  return CAMERA_AR_FILTERS.find(f => f.id === id) || CAMERA_AR_FILTERS[0];
}

function getWarpFilterMeta(id) {
  return CAMERA_WARP_FILTERS.find(f => f.id === id) || CAMERA_WARP_FILTERS[0];
}

function needsFaceTracking() {
  return activeFaceFilter !== 'none' || getWarpFilterMeta(activeWarpFilter).needsFace === true;
}

const FILTER_TILE_BASE_CLASS = 'webcam-filter-tile flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition active:scale-95 select-none';
const FILTER_TILE_INACTIVE_CLASS = 'border-white/10 bg-white/5 hover:bg-white/15 text-gray-200';
const FILTER_TILE_ICON_BASE_CLASS = 'webcam-filter-tile-icon w-10 h-10 rounded-full flex items-center justify-center text-xl pointer-events-none';

function renderTikTokFilterRow(rowEl, items, activeId, kind, clickHandlerName, activeRingClass) {
  if (!rowEl) return;
  const existingBtns = rowEl.querySelectorAll('.webcam-filter-tile');
  const needsRebuild =
    existingBtns.length !== items.length ||
    items.some((f, idx) => existingBtns[idx]?.dataset?.filterId !== f.id || existingBtns[idx]?.dataset?.filterKind !== kind);

  if (needsRebuild) {
    rowEl.innerHTML = items.map(f => {
      const active = f.id === activeId;
      return `
        <button type="button" draggable="false" data-filter-kind="${kind}" data-filter-id="${f.id}" data-filter-label="${f.icon} ${f.label}" oncontextmenu="return false;" style="-webkit-touch-callout: none; -webkit-user-select: none; user-select: none; touch-action: pan-y;" onclick="if(Date.now() < suppressFilterTileClickUntil) return; ${clickHandlerName}('${f.id}')" class="${FILTER_TILE_BASE_CLASS} ${active ? activeRingClass : FILTER_TILE_INACTIVE_CLASS}">
          <span class="${FILTER_TILE_ICON_BASE_CLASS} ${active ? 'bg-black/15' : 'bg-white/10'}">${f.icon}</span>
          <span class="text-[10px] font-bold leading-tight text-center line-clamp-1 w-full pointer-events-none">${f.label}</span>
        </button>
      `;
    }).join('');
    return;
  }

  // Update active styling in-place so the pressed button stays in DOM and mobile touchend always fires
  existingBtns.forEach((btn, idx) => {
    const f = items[idx];
    const active = f.id === activeId;
    btn.className = `${FILTER_TILE_BASE_CLASS} ${active ? activeRingClass : FILTER_TILE_INACTIVE_CLASS}`;
    const iconEl = btn.querySelector('.webcam-filter-tile-icon');
    if (iconEl) {
      iconEl.className = `${FILTER_TILE_ICON_BASE_CLASS} ${active ? 'bg-black/15' : 'bg-white/10'}`;
    }
  });
}

let suppressFilterTileClickUntil = 0;
let isFilterHoldPeeking = false;

function renderCameraFilterCarousel() {
  renderTikTokFilterRow(
    document.getElementById('webcam-ar-filter-row'),
    CAMERA_AR_FILTERS,
    activeFaceFilter,
    'ar',
    'selectCameraArFilter',
    'border-amber-400 bg-amber-400/20 text-amber-200 ring-2 ring-amber-400/40'
  );
  renderTikTokFilterRow(
    document.getElementById('webcam-warp-filter-row'),
    CAMERA_WARP_FILTERS,
    activeWarpFilter,
    'warp',
    'selectCameraWarpFilter',
    'border-cyan-400 bg-cyan-400/20 text-cyan-200 ring-2 ring-cyan-400/40'
  );
  renderTikTokFilterRow(
    document.getElementById('webcam-color-filter-row'),
    CAMERA_COLOR_FILTERS,
    activeColorFilter,
    'color',
    'selectCameraColorFilter',
    'border-rose-400 bg-rose-500/25 text-rose-200 ring-2 ring-rose-400/40'
  );
}

function switchEffectsSheetTab(tabId, persist = true) {
  const valid = ['ar', 'warp', 'color', 'timer'];
  activeEffectsSheetTab = valid.includes(tabId) ? tabId : 'ar';
  if (persist) saveCameraState(CAMERA_STORAGE_KEYS.effectsTab, activeEffectsSheetTab);
  const activeColors = {
    ar: 'bg-amber-400 text-black shadow font-bold',
    warp: 'bg-cyan-400 text-black shadow font-bold',
    color: 'bg-rose-500 text-white shadow font-bold',
    timer: 'bg-amber-400 text-black shadow font-bold'
  };
  valid.forEach(id => {
    const btn = document.getElementById(`effects-tab-${id}`);
    const pane = document.getElementById(`effects-pane-${id}`);
    const isActive = id === activeEffectsSheetTab;
    if (btn) {
      btn.className = `effects-tab-btn px-3 py-1.5 rounded-full text-[11px] whitespace-nowrap shrink-0 transition ${isActive ? activeColors[id] : 'font-semibold bg-white/10 text-gray-200 hover:bg-white/20'}`;
    }
    if (pane) pane.classList.toggle('hidden', !isActive);
  });
}

function openCameraEffectsSheet(tab = null) {
  const sheet = document.getElementById('webcam-effects-sheet');
  const backdrop = document.getElementById('webcam-effects-backdrop');
  const panel = document.getElementById('webcam-effects-panel');
  if (!sheet) return;

  let targetTab = tab;
  if (!targetTab) {
    if (activeWarpFilter !== 'none') targetTab = 'warp';
    else if (activeFaceFilter !== 'none') targetTab = 'ar';
    else if (activeColorFilter !== 'none') targetTab = 'color';
    else targetTab = activeEffectsSheetTab || 'ar';
  }
  switchEffectsSheetTab(targetTab);
  isFilterDrawerOpen = true;
  isFilterHoldPeeking = false;
  const peekBadge = document.getElementById('webcam-filter-peek-badge');
  if (peekBadge) peekBadge.classList.add('hidden');
  if (backdrop) {
    backdrop.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
  }
  if (panel) panel.style.transform = '';
  sheet.classList.remove('translate-y-full', 'opacity-0', 'pointer-events-none');
  sheet.classList.add('translate-y-0');
  syncCameraFilterUI();
  try { navigator.vibrate?.(10); } catch (_) {}
}

function closeCameraEffectsSheet() {
  const sheet = document.getElementById('webcam-effects-sheet');
  const backdrop = document.getElementById('webcam-effects-backdrop');
  const panel = document.getElementById('webcam-effects-panel');
  const peekBadge = document.getElementById('webcam-filter-peek-badge');
  isFilterDrawerOpen = false;
  isFilterHoldPeeking = false;
  if (peekBadge) peekBadge.classList.add('hidden');
  if (panel) panel.style.transform = '';
  if (sheet) {
    sheet.classList.add('translate-y-full', 'pointer-events-none');
    sheet.classList.remove('translate-y-0', 'opacity-0');
  }
  if (backdrop) {
    backdrop.classList.add('hidden');
    backdrop.classList.remove('opacity-0', 'pointer-events-none');
  }
  syncCameraFilterUI();
}

async function clearAllCameraEffects() {
  activeFaceFilter = 'none';
  activeWarpFilter = 'none';
  activeColorFilter = 'none';
  saveCameraState(CAMERA_STORAGE_KEYS.arFilter, 'none');
  saveCameraState(CAMERA_STORAGE_KEYS.warpFilter, 'none');
  saveCameraState(CAMERA_STORAGE_KEYS.colorFilter, 'none');
  stopCameraFxLoop();
  stopCameraFaceFilterLoop();
  syncCameraFilterUI();
  showToast('Đã đưa bộ lọc về camera gốc', 'info');
}

function initCameraEffectsSheetGestures() {
  const dragArea = document.getElementById('webcam-effects-drag-area');
  const panel = document.getElementById('webcam-effects-panel');
  const webcamZone = document.getElementById('webcam-zone');

  if (dragArea && panel) {
    let startY = 0;
    let deltaY = 0;
    dragArea.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      deltaY = 0;
      panel.style.transition = 'none';
    }, { passive: true });
    dragArea.addEventListener('touchmove', (e) => {
      if (!startY || e.touches.length !== 1) return;
      deltaY = Math.max(0, e.touches[0].clientY - startY);
      if (deltaY > 0) panel.style.transform = `translateY(${deltaY}px)`;
    }, { passive: true });
    dragArea.addEventListener('touchend', () => {
      panel.style.transition = '';
      if (deltaY > 52) {
        closeCameraEffectsSheet();
      } else {
        panel.style.transform = '';
      }
      startY = 0;
      deltaY = 0;
    }, { passive: true });
  }

  // Kéo từ phần dưới màn hình camera lên để mở bảng Filter kiểu TikTok
  if (webcamZone) {
    let upStartX = 0;
    let upStartY = 0;
    let canSwipeUp = false;
    webcamZone.addEventListener('touchstart', (e) => {
      if (activeTab !== 'post' || currentUploadMode !== 'webcam' || isFilterDrawerOpen || e.touches.length !== 1) {
        canSwipeUp = false;
        return;
      }
      // Không kích hoạt khi đang chạm bên trong viewfinder (để dành cho pinch zoom) hoặc nút chụp
      if (e.target.closest('#webcam-viewfinder, #btn-webcam-photo-snap, #btn-webcam-video-record')) {
        canSwipeUp = false;
        return;
      }
      upStartX = e.touches[0].clientX;
      upStartY = e.touches[0].clientY;
      canSwipeUp = true;
    }, { passive: true });

    webcamZone.addEventListener('touchend', (e) => {
      if (!canSwipeUp || e.changedTouches.length !== 1) return;
      canSwipeUp = false;
      const dx = e.changedTouches[0].clientX - upStartX;
      const dy = e.changedTouches[0].clientY - upStartY;
      if (dy < -42 && Math.abs(dy) > Math.abs(dx) * 1.35) {
        openCameraEffectsSheet();
      }
    }, { passive: true });
  }

  // Bấm giữ vào ô filter/hiệu ứng -> Tạm ẩn bảng xuống để xem thử toàn màn hình cho tới khi thả tay
  if (panel) {
    let holdTimer = null;
    let holdStartX = 0;
    let holdStartY = 0;
    let lastTouchTime = 0;
    let activeHoldMode = null; // 'touch' | 'mouse' | null
    let activeTouchId = null;
    let activeTileBtn = null;

    const clearAnyTextSelection = () => {
      try { window.getSelection?.()?.removeAllRanges?.(); } catch (_) {}
    };

    const detachActiveTileListeners = () => {
      if (!activeTileBtn) return;
      activeTileBtn.removeEventListener('touchend', onTouchRelease);
      activeTileBtn.removeEventListener('touchcancel', onTouchRelease);
      activeTileBtn = null;
    };

    const enterHoldPeek = (tileBtn) => {
      clearAnyTextSelection();
      document.body.classList.add('filter-hold-peeking');
      const sheet = document.getElementById('webcam-effects-sheet');
      const backdrop = document.getElementById('webcam-effects-backdrop');
      const peekBadge = document.getElementById('webcam-filter-peek-badge');
      const peekLabel = document.getElementById('webcam-filter-peek-label');
      const kind = tileBtn.dataset.filterKind;
      const id = tileBtn.dataset.filterId;
      const label = tileBtn.dataset.filterLabel || id;

      if (kind === 'ar') selectCameraArFilter(id);
      else if (kind === 'warp') selectCameraWarpFilter(id);
      else if (kind === 'color') selectCameraColorFilter(id);

      isFilterHoldPeeking = true;
      suppressFilterTileClickUntil = Date.now() + 1200;
      if (sheet) {
        // Không thêm pointer-events-none trong lúc đang giữ để tránh WebKit/Android tự hủy touch event
        sheet.classList.add('translate-y-full', 'opacity-0');
        sheet.classList.remove('translate-y-0');
      }
      if (backdrop) backdrop.classList.add('opacity-0', 'pointer-events-none');
      if (peekLabel) peekLabel.textContent = `Đang xem thử: ${label} • Thả tay để quay lại`;
      if (peekBadge) peekBadge.classList.remove('hidden');
      clearAnyTextSelection();
      try { navigator.vibrate?.(15); } catch (_) {}
    };

    const exitHoldPeek = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      detachActiveTileListeners();
      document.body.classList.remove('filter-hold-peeking');
      clearAnyTextSelection();
      activeHoldMode = null;
      activeTouchId = null;

      if (!isFilterHoldPeeking) return;
      isFilterHoldPeeking = false;
      suppressFilterTileClickUntil = Date.now() + 450;

      const sheet = document.getElementById('webcam-effects-sheet');
      const backdrop = document.getElementById('webcam-effects-backdrop');
      const peekBadge = document.getElementById('webcam-filter-peek-badge');
      if (peekBadge) peekBadge.classList.add('hidden');
      if (isFilterDrawerOpen) {
        if (backdrop) backdrop.classList.remove('opacity-0', 'pointer-events-none');
        if (sheet) {
          sheet.classList.remove('translate-y-full', 'opacity-0', 'pointer-events-none');
          sheet.classList.add('translate-y-0');
        }
      }
    };

    const onTouchRelease = (e) => {
      if (activeHoldMode !== 'touch') {
        if (isFilterHoldPeeking) exitHoldPeek();
        return;
      }
      if (e && e.touches && activeTouchId !== null) {
        const stillDown = Array.from(e.touches).some(t => t.identifier === activeTouchId);
        if (stillDown && e.type !== 'touchcancel') return;
      }
      exitHoldPeek();
    };

    const startHoldCheck = (tileBtn, mode, touchId, x, y) => {
      if (!tileBtn || !isFilterDrawerOpen) return;
      if (holdTimer) clearTimeout(holdTimer);
      detachActiveTileListeners();
      clearAnyTextSelection();
      document.body.classList.add('filter-hold-peeking');

      activeHoldMode = mode;
      activeTouchId = touchId;
      activeTileBtn = tileBtn;
      holdStartX = x;
      holdStartY = y;

      if (mode === 'touch') {
        tileBtn.addEventListener('touchend', onTouchRelease, { passive: true });
        tileBtn.addEventListener('touchcancel', onTouchRelease, { passive: true });
      }

      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (isFilterDrawerOpen && activeHoldMode === mode && activeTileBtn === tileBtn) {
          enterHoldPeek(tileBtn);
        }
      }, 220);
    };

    document.addEventListener('selectstart', (e) => {
      if (
        isFilterHoldPeeking ||
        document.body.classList.contains('filter-hold-peeking') ||
        e.target?.closest?.('#webcam-effects-sheet, #webcam-filter-peek-badge, .webcam-filter-tile')
      ) {
        e.preventDefault();
      }
    });

    panel.addEventListener('contextmenu', (e) => {
      if (e.target?.closest('.webcam-filter-tile') || isFilterHoldPeeking) {
        e.preventDefault();
      }
    });

    panel.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) {
        if (!isFilterHoldPeeking && holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        return;
      }
      const tileBtn = e.target.closest('.webcam-filter-tile');
      if (!tileBtn) return;
      lastTouchTime = Date.now();
      const t = e.touches[0];
      startHoldCheck(tileBtn, 'touch', t.identifier, t.clientX, t.clientY);
    }, { passive: true });

    const onTouchMoveCheck = (e) => {
      if (activeHoldMode !== 'touch' || !holdTimer) return;
      const t = Array.from(e.touches).find(item => item.identifier === activeTouchId) || e.touches[0];
      if (!t) return;
      const dist = Math.hypot(t.clientX - holdStartX, t.clientY - holdStartY);
      if (dist > 18) {
        clearTimeout(holdTimer);
        holdTimer = null;
        detachActiveTileListeners();
        document.body.classList.remove('filter-hold-peeking');
        activeHoldMode = null;
        activeTouchId = null;
      }
    };

    panel.addEventListener('touchmove', onTouchMoveCheck, { passive: true });
    window.addEventListener('touchmove', onTouchMoveCheck, { passive: true });

    panel.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || Date.now() - lastTouchTime < 800) return;
      const tileBtn = e.target.closest('.webcam-filter-tile');
      if (!tileBtn) return;
      startHoldCheck(tileBtn, 'mouse', null, e.clientX, e.clientY);
    });

    document.addEventListener('touchend', onTouchRelease, { passive: true, capture: true });
    document.addEventListener('touchcancel', onTouchRelease, { passive: true, capture: true });
    window.addEventListener('touchend', onTouchRelease, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchRelease, { passive: true, capture: true });
    window.addEventListener('mouseup', () => {
      if (activeHoldMode === 'mouse' || isFilterHoldPeeking) exitHoldPeek();
    });
    window.addEventListener('blur', exitHoldPeek);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) exitHoldPeek();
    });
  }
}

function syncCameraFilterUI(isPreviewOpen = false) {
  const filterBtn = document.getElementById('btn-cam-filter');
  const filterLabel = document.getElementById('webcam-filter-btn-label');
  const fxCanvas = document.getElementById('webcam-fx-canvas');
  const arCanvas = document.getElementById('webcam-ar-canvas');
  const video = document.getElementById('webcam-video');
  const faceStatus = document.getElementById('webcam-face-status-pill');

  const hasActiveFilter = activeFaceFilter !== 'none' || activeColorFilter !== 'none' || activeWarpFilter !== 'none';
  if (filterBtn) filterBtn.classList.toggle('liquid-transform-active', hasActiveFilter || isFilterDrawerOpen);
  if (filterLabel) {
    const activeAr = getArFilterMeta(activeFaceFilter);
    const activeWarp = getWarpFilterMeta(activeWarpFilter);
    const activeCol = getColorFilterMeta(activeColorFilter);
    if (activeWarpFilter !== 'none') filterLabel.textContent = `${activeWarp.icon} ${activeWarp.label}`;
    else if (activeFaceFilter !== 'none') filterLabel.textContent = `${activeAr.icon} ${activeAr.label}`;
    else if (activeColorFilter !== 'none') filterLabel.textContent = `${activeCol.icon} ${activeCol.label}`;
    else filterLabel.textContent = 'Filter';
  }
  if (video) {
    video.style.filter = (activeWarpFilter === 'none') ? (getColorFilterMeta(activeColorFilter).cssFilter || 'none') : 'none';
  }
  if (fxCanvas) {
    const showFx = !isPreviewOpen && activeWarpFilter !== 'none' && Boolean(webcamStream);
    fxCanvas.classList.toggle('hidden', !showFx);
  }
  if (arCanvas) {
    const showAr = !isPreviewOpen && activeFaceFilter !== 'none' && Boolean(webcamStream);
    arCanvas.classList.toggle('hidden', !showAr);
    if (!showAr) {
      const ctx = arCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, arCanvas.width, arCanvas.height);
    }
  }
  if (faceStatus && !needsFaceTracking()) {
    if (activeWarpFilter !== 'none') faceStatus.textContent = `FX: ${getWarpFilterMeta(activeWarpFilter).label}`;
    else if (activeColorFilter !== 'none') faceStatus.textContent = `Màu: ${getColorFilterMeta(activeColorFilter).label}`;
    else faceStatus.textContent = 'Chọn filter';
    faceStatus.className = 'text-[10px] font-semibold text-gray-400';
  }
  renderCameraFilterCarousel();
}

function toggleCameraFilterDrawer() {
  if (isFilterDrawerOpen) closeCameraEffectsSheet();
  else openCameraEffectsSheet();
}

async function selectCameraArFilter(filterId) {
  if (!CAMERA_AR_FILTERS.some(f => f.id === filterId)) filterId = 'none';
  activeFaceFilter = filterId;
  saveCameraState(CAMERA_STORAGE_KEYS.arFilter, filterId);
  syncCameraFilterUI();
  try { navigator.vibrate?.(10); } catch (_) {}

  if (needsFaceTracking() && webcamStream) {
    await startCameraFaceFilterLoop();
  } else {
    stopCameraFaceFilterLoop();
  }
}

async function selectCameraWarpFilter(filterId) {
  if (!CAMERA_WARP_FILTERS.some(f => f.id === filterId)) filterId = 'none';
  activeWarpFilter = filterId;
  saveCameraState(CAMERA_STORAGE_KEYS.warpFilter, filterId);
  syncCameraFilterUI();
  try { navigator.vibrate?.(10); } catch (_) {}

  if (filterId !== 'none' && webcamStream) {
    startCameraFxLoop();
  } else {
    stopCameraFxLoop();
  }

  if (needsFaceTracking() && webcamStream) {
    await startCameraFaceFilterLoop();
  } else {
    stopCameraFaceFilterLoop();
  }
}

function selectCameraColorFilter(filterId) {
  if (!CAMERA_COLOR_FILTERS.some(f => f.id === filterId)) filterId = 'none';
  activeColorFilter = filterId;
  saveCameraState(CAMERA_STORAGE_KEYS.colorFilter, filterId);
  syncCameraFilterUI();
  try { navigator.vibrate?.(10); } catch (_) {}
}

// WebGL2/WebGL1 Fragment Shader for Photo Booth + TikTok Face Distortion Filters
const FX_VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_screenUv;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
    v_screenUv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  }
`;

const FX_FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_screenUv;
  uniform sampler2D u_tex;
  uniform float u_warpMode;
  uniform float u_colorMode;
  uniform vec2 u_faceCenter;
  uniform float u_faceRadius;
  uniform float u_flipH;
  uniform float u_flipV;
  uniform float u_rotateRad;
  uniform float u_scale;
  uniform float u_texAspect;

  vec3 applyColorGrade(vec3 c, float cm, vec2 suv) {
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    if (abs(cm - 1.0) < 0.1) { // beauty
      c = clamp((c - 0.5) * 0.95 + 0.5, 0.0, 1.0) * 1.06;
      c = mix(vec3(lum), c, 1.10);
      c = mix(c, vec3(1.0, 0.91, 0.87), 0.05);
    } else if (abs(cm - 2.0) < 0.1) { // warm
      c = mix(vec3(lum), c, 1.24);
      c *= vec3(1.09, 1.03, 0.91);
    } else if (abs(cm - 3.0) < 0.1) { // peach
      c = mix(vec3(lum), c, 1.18);
      c *= vec3(1.10, 0.98, 1.01);
    } else if (abs(cm - 4.0) < 0.1) { // film
      vec3 sepia = vec3(
        dot(c, vec3(0.393, 0.769, 0.189)),
        dot(c, vec3(0.349, 0.686, 0.168)),
        dot(c, vec3(0.272, 0.534, 0.131))
      );
      c = mix(c, sepia, 0.34);
      c = clamp((c - 0.5) * 1.12 + 0.5, 0.0, 1.0);
      float vig = smoothstep(0.75, 0.32, length(suv - 0.5));
      c *= mix(0.68, 1.0, vig);
    } else if (abs(cm - 5.0) < 0.1) { // cool
      c = clamp((c - 0.5) * 1.07 + 0.5, 0.0, 1.0);
      c *= vec3(0.92, 1.03, 1.12);
    } else if (abs(cm - 6.0) < 0.1) { // neon
      c = mix(vec3(lum), c, 1.46);
      c = clamp((c - 0.5) * 1.15 + 0.5, 0.0, 1.0);
      c *= vec3(1.06, 0.92, 1.14);
    } else if (abs(cm - 7.0) < 0.1) { // bw
      float g = clamp((lum - 0.5) * 1.18 + 0.5, 0.0, 1.0);
      c = vec3(g);
    }
    return clamp(c, 0.0, 1.0);
  }

  vec3 thermalRamp(float t) {
    t = clamp(t, 0.0, 1.0);
    if (t < 0.25) return mix(vec3(0.03, 0.05, 0.45), vec3(0.0, 0.75, 0.95), t / 0.25);
    if (t < 0.50) return mix(vec3(0.0, 0.75, 0.95), vec3(0.05, 0.95, 0.30), (t - 0.25) / 0.25);
    if (t < 0.75) return mix(vec3(0.05, 0.95, 0.30), vec3(1.0, 0.92, 0.05), (t - 0.50) / 0.25);
    return mix(vec3(1.0, 0.92, 0.05), vec3(1.0, 0.12, 0.06), (t - 0.75) / 0.25);
  }

  void main() {
    vec2 uv = v_screenUv;
    float wm = u_warpMode;

    if (abs(wm - 1.0) < 0.1) { // hat_gao (Pinched tiny face in center)
      float rMax = clamp(u_faceRadius * 1.18, 0.16, 0.42);
      vec2 d = uv - u_faceCenter;
      float dist = length(d);
      if (dist < rMax && dist > 0.0001) {
        float k = dist / rMax;
        float dNew = pow(k, 0.46) * rMax;
        uv = u_faceCenter + (d / dist) * dNew;
      }
    } else if (abs(wm - 2.0) < 0.1) { // banh_bau (Chubby bloated cheeks & face)
      vec2 c = vec2(u_faceCenter.x, clamp(u_faceCenter.y + u_faceRadius * 0.14, 0.16, 0.84));
      float rMax = clamp(u_faceRadius * 1.55, 0.24, 0.52);
      vec2 d = uv - c;
      float dist = length(d);
      if (dist < rMax && dist > 0.0001) {
        float k = dist / rMax;
        float dNew = mix(pow(k, 1.95), k, 0.12) * rMax;
        uv = c + (d / dist) * dNew;
      }
    } else if (abs(wm - 3.0) < 0.1) { // light_tunnel (Photo Booth radial tunnel)
      vec2 d = uv - 0.5;
      float dist = length(d);
      float rCore = 0.27;
      if (dist > rCore) {
        uv = 0.5 + (d / dist) * rCore;
      }
    } else if (abs(wm - 4.0) < 0.1) { // stretch (Photo Booth stretch)
      vec2 d = uv - 0.5;
      float sx = clamp(abs(d.x) * 2.0, 0.0, 1.0);
      float sy = clamp(abs(d.y) * 2.0, 0.0, 1.0);
      float newX = sign(d.x) * mix(pow(sx, 1.55), sx, 0.20) * 0.5;
      float pullY = d.y * (1.0 + 0.34 * exp(-d.x * d.x * 12.0));
      uv = vec2(0.5 + newX, 0.5 + clamp(pullY, -0.495, 0.495));
      if (abs(uv.y - 0.5) > 0.495) uv.y = 0.5 + sign(sy) * 0.495;
    } else if (abs(wm - 5.0) < 0.1) { // twirl (Photo Booth swirl)
      vec2 d = uv - 0.5;
      float dist = length(d);
      float rMax = 0.48;
      if (dist < rMax) {
        float pct = 1.0 - dist / rMax;
        float theta = pct * pct * 3.4;
        float cs = cos(theta);
        float sn = sin(theta);
        uv = 0.5 + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
      }
    } else if (abs(wm - 6.0) < 0.1) { // kaleidoscope (Photo Booth 6-way mirror mandala)
      vec2 d = uv - 0.5;
      float r = length(d);
      float a = atan(d.y, d.x);
      float seg = 3.14159265 / 3.0;
      a = mod(a, seg);
      if (a > seg * 0.5) a = seg - a;
      uv = 0.5 + vec2(cos(a), sin(a)) * r;
    } else if (abs(wm - 7.0) < 0.1) { // squeeze (Photo Booth pinch squeeze)
      vec2 d = uv - 0.5;
      float dist = length(d);
      float rMax = 0.48;
      if (dist < rMax && dist > 0.0001) {
        float k = dist / rMax;
        float dNew = pow(k, 0.45) * rMax;
        uv = 0.5 + (d / dist) * dNew;
      }
    } else if (abs(wm - 8.0) < 0.1) { // mirror (Photo Booth half symmetry)
      uv.x = uv.x < 0.5 ? uv.x : 1.0 - uv.x;
    } else if (abs(wm - 11.0) < 0.1) { // fisheye
      vec2 d = uv - 0.5;
      float dist = length(d);
      float rMax = 0.50;
      if (dist < rMax && dist > 0.0001) {
        float k = dist / rMax;
        float dNew = pow(k, 1.65) * rMax;
        uv = 0.5 + (d / dist) * dNew;
      }
    } else if (abs(wm - 12.0) < 0.1) { // big_eyes / big_head
      vec2 c = vec2(u_faceCenter.x, clamp(u_faceCenter.y - u_faceRadius * 0.25, 0.15, 0.85));
      float rMax = clamp(u_faceRadius * 1.40, 0.22, 0.48);
      vec2 d = uv - c;
      float dist = length(d);
      if (dist < rMax && dist > 0.0001) {
        float k = dist / rMax;
        float dNew = pow(k, 1.82) * rMax;
        uv = c + (d / dist) * dNew;
      }
    }

    uv = clamp(uv, 0.001, 0.999);
    vec2 p = (uv - 0.5) / max(1.0, u_scale);
    float cr = cos(u_rotateRad);
    float sr = sin(u_rotateRad);
    p = vec2(p.x * cr + p.y * sr, -p.x * sr + p.y * cr);
    if (u_flipH > 0.5) p.x = -p.x;
    if (u_flipV > 0.5) p.y = -p.y;
    if (u_texAspect > 1.0) p.x /= u_texAspect;
    else p.y *= u_texAspect;

    vec2 texUv = clamp(p + 0.5, 0.001, 0.999);
    vec3 col = texture2D(u_tex, texUv).rgb;

    if (abs(wm - 9.0) < 0.1) { // thermal
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = thermalRamp(pow(lum, 0.92));
    } else if (abs(wm - 10.0) < 0.1) { // xray
      float lum = 1.0 - dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(0.02, 0.04, 0.07), vec3(0.92, 0.96, 0.84), pow(clamp(lum, 0.0, 1.0), 1.45));
    }

    col = applyColorGrade(col, u_colorMode, v_screenUv);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function initWebcamGlFxEngine(canvas) {
  if (!canvas) return null;
  if (webcamGlFxEngine && webcamGlFxEngine.canvas === canvas) return webcamGlFxEngine;

  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: false, antialias: false })
    || canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true, alpha: false });
  if (!gl) return null;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('FX shader error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, FX_VERTEX_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, FX_FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('FX program link error:', gl.getProgramInfoLog(prog));
    return null;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  webcamGlFxEngine = {
    canvas,
    gl,
    prog,
    buf,
    tex,
    aPos: gl.getAttribLocation(prog, 'a_pos'),
    uTex: gl.getUniformLocation(prog, 'u_tex'),
    uWarpMode: gl.getUniformLocation(prog, 'u_warpMode'),
    uColorMode: gl.getUniformLocation(prog, 'u_colorMode'),
    uFaceCenter: gl.getUniformLocation(prog, 'u_faceCenter'),
    uFaceRadius: gl.getUniformLocation(prog, 'u_faceRadius'),
    uFlipH: gl.getUniformLocation(prog, 'u_flipH'),
    uFlipV: gl.getUniformLocation(prog, 'u_flipV'),
    uRotateRad: gl.getUniformLocation(prog, 'u_rotateRad'),
    uScale: gl.getUniformLocation(prog, 'u_scale'),
    uTexAspect: gl.getUniformLocation(prog, 'u_texAspect')
  };
  return webcamGlFxEngine;
}

function getScreenFaceCenterAndRadius(vw, vh) {
  if (!lastSmoothedFaceLandmarks || lastSmoothedFaceLandmarks.length < 468) {
    return { cx: 0.5, cy: 0.48, radius: 0.27 };
  }
  const nose = mapLandmarkToSquareCanvas(lastSmoothedFaceLandmarks[1], vw, vh, 1);
  const le = mapLandmarkToSquareCanvas(lastSmoothedFaceLandmarks[33], vw, vh, 1);
  const re = mapLandmarkToSquareCanvas(lastSmoothedFaceLandmarks[263], vw, vh, 1);
  const eyeDist = Math.max(0.08, Math.hypot(re.x - le.x, re.y - le.y));
  return {
    cx: Math.max(0.15, Math.min(0.85, nose.x)),
    cy: Math.max(0.15, Math.min(0.85, nose.y)),
    radius: Math.max(0.16, Math.min(0.42, eyeDist * 1.45))
  };
}

function renderWebglFxFrame(video) {
  const fxCanvas = document.getElementById('webcam-fx-canvas');
  if (!fxCanvas || !video || video.readyState < 2 || !video.videoWidth) return null;
  const eng = initWebcamGlFxEngine(fxCanvas);
  if (!eng) return null;

  const { gl, prog, buf, tex } = eng;
  const vw = video.videoWidth || 1080;
  const vh = video.videoHeight || 1080;
  const { digitalScale } = getCameraZoomBreakdown();
  const faceMeta = getScreenFaceCenterAndRadius(vw, vh);
  const warpMeta = getWarpFilterMeta(activeWarpFilter);

  gl.viewport(0, 0, fxCanvas.width, fxCanvas.height);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.enableVertexAttribArray(eng.aPos);
  gl.vertexAttribPointer(eng.aPos, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
  gl.uniform1i(eng.uTex, 0);

  gl.uniform1f(eng.uWarpMode, warpMeta.mode || 0);
  gl.uniform1f(eng.uColorMode, COLOR_FILTER_MODES[activeColorFilter] || 0);
  gl.uniform2f(eng.uFaceCenter, faceMeta.cx, faceMeta.cy);
  gl.uniform1f(eng.uFaceRadius, faceMeta.radius);
  gl.uniform1f(eng.uFlipH, getEffectiveFlipH() ? 1.0 : 0.0);
  gl.uniform1f(eng.uFlipV, camFlipV ? 1.0 : 0.0);
  gl.uniform1f(eng.uRotateRad, (camRotate * Math.PI) / 180);
  gl.uniform1f(eng.uScale, Math.max(1, digitalScale) * streamPillarboxScale);
  gl.uniform1f(eng.uTexAspect, vw / Math.max(1, vh));

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return fxCanvas;
}

function stopCameraFxLoop() {
  if (fxLoopRafId) {
    cancelAnimationFrame(fxLoopRafId);
    fxLoopRafId = null;
  }
  syncCameraFilterUI();
}

function startCameraFxLoop() {
  if (activeWarpFilter === 'none' || !webcamStream) {
    stopCameraFxLoop();
    return;
  }
  syncCameraFilterUI();
  if (fxLoopRafId) cancelAnimationFrame(fxLoopRafId);

  const step = () => {
    if (activeWarpFilter === 'none' || !webcamStream) {
      stopCameraFxLoop();
      return;
    }
    const video = document.getElementById('webcam-video');
    const isPreviewOpen =
      !document.getElementById('webcam-photo-preview-overlay')?.classList.contains('hidden') ||
      !document.getElementById('webcam-recorded-preview-overlay')?.classList.contains('hidden');
    if (activeTab === 'post' && currentUploadMode === 'webcam' && !isPreviewOpen && video && video.readyState >= 2) {
      renderWebglFxFrame(video);
    }
    fxLoopRafId = requestAnimationFrame(step);
  };
  fxLoopRafId = requestAnimationFrame(step);
}

async function ensureFaceLandmarkerLoaded() {
  if (faceLandmarkerInstance) return faceLandmarkerInstance;
  if (faceLandmarkerLoadPromise) return faceLandmarkerLoadPromise;

  faceLandmarkerLoadPromise = (async () => {
    const visionModule = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const { FilesetResolver, FaceLandmarker } = visionModule;
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    const modelUrl = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

    try {
      faceLandmarkerInstance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      });
    } catch (_) {
      faceLandmarkerInstance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      });
    }
    return faceLandmarkerInstance;
  })().catch((err) => {
    faceLandmarkerLoadPromise = null;
    throw err;
  });

  return faceLandmarkerLoadPromise;
}

function smoothFaceLandmarks(prev, next) {
  if (!next || !next.length) return null;
  if (!prev || prev.length !== next.length) {
    return next.map(p => ({ x: p.x, y: p.y, z: p.z || 0 }));
  }
  const alpha = 0.58;
  return next.map((p, i) => ({
    x: prev[i].x + (p.x - prev[i].x) * alpha,
    y: prev[i].y + (p.y - prev[i].y) * alpha,
    z: (prev[i].z || 0) + ((p.z || 0) - (prev[i].z || 0)) * alpha
  }));
}

function mapLandmarkToSquareCanvas(lm, vw, vh, size) {
  const baseCrop = Math.min(vw || 720, vh || 720);
  const srcX = ((vw || 720) - baseCrop) / 2;
  const srcY = ((vh || 720) - baseCrop) / 2;
  let nx = (lm.x * (vw || 720) - srcX) / baseCrop - 0.5;
  let ny = (lm.y * (vh || 720) - srcY) / baseCrop - 0.5;
  if (getEffectiveFlipH()) nx = -nx;
  if (camFlipV) ny = -ny;
  const rad = (camRotate * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = nx * cos - ny * sin;
  const ry = nx * sin + ny * cos;
  const { digitalScale } = getCameraZoomBreakdown();
  const safeScale = Math.max(1, digitalScale);
  return {
    x: size / 2 + rx * safeScale * size,
    y: size / 2 + ry * safeScale * size
  };
}

function drawHeartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.32);
  ctx.bezierCurveTo(cx - s * 0.65, cy - s * 0.28, cx - s * 0.58, cy - s * 0.92, cx, cy - s * 0.44);
  ctx.bezierCurveTo(cx + s * 0.58, cy - s * 0.92, cx + s * 0.65, cy - s * 0.28, cx, cy + s * 0.32);
  ctx.closePath();
}

function drawStarPath(ctx, cx, cy, outerR, innerR, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawCheekGlow(ctx, pt, radius, rgba) {
  const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius);
  grad.addColorStop(0, rgba);
  grad.addColorStop(1, 'rgba(255, 105, 140, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawColorPostEffects(ctx, size, colorFilterId) {
  if (!colorFilterId || colorFilterId === 'none') return;
  if (colorFilterId === 'beauty') {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, size * 0.15, size * 0.5, size * 0.5, size * 0.7);
    grad.addColorStop(0, 'rgba(255, 224, 210, 0.10)');
    grad.addColorStop(1, 'rgba(255, 190, 175, 0.03)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (colorFilterId === 'film') {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.32, size * 0.5, size * 0.5, size * 0.72);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(10, 8, 4, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
}

function renderFaceArOverlay(ctx, size, vw, vh, landmarks, filterId) {
  if (!landmarks || landmarks.length < 468 || !filterId || filterId === 'none') return;

  const P = (idx) => mapLandmarkToSquareCanvas(landmarks[idx], vw, vh, size);
  const pLeftEyeOuter = P(33);
  const pLeftEyeInner = P(133);
  const pRightEyeInner = P(362);
  const pRightEyeOuter = P(263);

  const leftEye = { x: (pLeftEyeOuter.x + pLeftEyeInner.x) / 2, y: (pLeftEyeOuter.y + pLeftEyeInner.y) / 2 };
  const rightEye = { x: (pRightEyeOuter.x + pRightEyeInner.x) / 2, y: (pRightEyeOuter.y + pRightEyeInner.y) / 2 };
  // Đảm bảo e1 luôn nằm bên trái e2 trên màn hình để giữ roll đúng bất kể flip gương
  const e1 = leftEye.x <= rightEye.x ? leftEye : rightEye;
  const e2 = leftEye.x <= rightEye.x ? rightEye : leftEye;
  const eyeCenter = { x: (e1.x + e2.x) / 2, y: (e1.y + e2.y) / 2 };
  const eyeDist = Math.max(12, Math.hypot(e2.x - e1.x, e2.y - e1.y));
  const roll = Math.atan2(e2.y - e1.y, e2.x - e1.x);

  const noseTip = P(1);
  const forehead = P(10);
  const leftCheek = P(50);
  const rightCheek = P(280);
  const upperLip = P(13);
  const lowerLip = P(14);
  const mouthOpenRatio = Math.hypot(lowerLip.x - upperLip.x, lowerLip.y - upperLip.y) / eyeDist;
  const t = performance.now() * 0.004;

  // Điểm đỉnh trán theo trục vuông góc với đường nối 2 mắt
  const upX = Math.sin(roll);
  const upY = -Math.cos(roll);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (filterId === 'cat') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.36, 'rgba(255, 118, 158, 0.38)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.36, 'rgba(255, 118, 158, 0.38)');

    [-1, 1].forEach(side => {
      const earBase = {
        x: forehead.x + upX * eyeDist * 0.12 + side * Math.cos(roll) * eyeDist * 0.72,
        y: forehead.y + upY * eyeDist * 0.12 + side * Math.sin(roll) * eyeDist * 0.72
      };
      ctx.save();
      ctx.translate(earBase.x, earBase.y);
      ctx.rotate(roll + side * 0.28);
      ctx.fillStyle = '#2B2B33';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, eyeDist * 0.04);
      ctx.beginPath();
      ctx.moveTo(-eyeDist * 0.32, eyeDist * 0.08);
      ctx.quadraticCurveTo(0, -eyeDist * 0.92, eyeDist * 0.32, eyeDist * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FF94B8';
      ctx.beginPath();
      ctx.moveTo(-eyeDist * 0.17, eyeDist * 0.02);
      ctx.quadraticCurveTo(0, -eyeDist * 0.62, eyeDist * 0.17, eyeDist * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Cute pink cat nose & whiskers
    ctx.save();
    ctx.translate(noseTip.x, noseTip.y);
    ctx.rotate(roll);
    ctx.fillStyle = '#FF75A0';
    drawHeartPath(ctx, 0, eyeDist * 0.04, eyeDist * 0.24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = Math.max(1.5, eyeDist * 0.032);
    [-1, 1].forEach(side => {
      for (let w = -1; w <= 1; w++) {
        ctx.beginPath();
        ctx.moveTo(side * eyeDist * 0.34, w * eyeDist * 0.11);
        ctx.quadraticCurveTo(side * eyeDist * 0.68, w * eyeDist * 0.14 - eyeDist * 0.03, side * eyeDist * 0.95, w * eyeDist * 0.20);
        ctx.stroke();
      }
    });
    ctx.restore();
  } else if (filterId === 'bunny') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.38, 'rgba(255, 130, 175, 0.42)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.38, 'rgba(255, 130, 175, 0.42)');
    const bounce = Math.sin(t * 1.4) * 0.05;
    [-1, 1].forEach(side => {
      const earBase = {
        x: forehead.x + upX * eyeDist * 0.16 + side * Math.cos(roll) * eyeDist * 0.46,
        y: forehead.y + upY * eyeDist * 0.16 + side * Math.sin(roll) * eyeDist * 0.46
      };
      ctx.save();
      ctx.translate(earBase.x, earBase.y);
      ctx.rotate(roll + side * (0.16 + bounce));
      ctx.fillStyle = '#FFFDFD';
      ctx.strokeStyle = 'rgba(255, 182, 210, 0.95)';
      ctx.lineWidth = Math.max(2, eyeDist * 0.035);
      ctx.beginPath();
      ctx.ellipse(0, -eyeDist * 0.72, eyeDist * 0.22, eyeDist * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFA3C4';
      ctx.beginPath();
      ctx.ellipse(0, -eyeDist * 0.70, eyeDist * 0.11, eyeDist * 0.50, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.save();
    ctx.translate(noseTip.x, noseTip.y);
    ctx.rotate(roll);
    ctx.fillStyle = '#FF7EA8';
    ctx.beginPath();
    ctx.ellipse(0, 0, eyeDist * 0.12, eyeDist * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (filterId === 'puppy') {
    [-1, 1].forEach(side => {
      const earBase = {
        x: forehead.x + upX * eyeDist * 0.05 + side * Math.cos(roll) * eyeDist * 0.85,
        y: forehead.y + upY * eyeDist * 0.05 + side * Math.sin(roll) * eyeDist * 0.85
      };
      ctx.save();
      ctx.translate(earBase.x, earBase.y);
      ctx.rotate(roll + side * (0.35 + Math.sin(t) * 0.05));
      ctx.fillStyle = '#7C4A26';
      ctx.strokeStyle = '#532F16';
      ctx.lineWidth = Math.max(2, eyeDist * 0.035);
      ctx.beginPath();
      ctx.ellipse(side * eyeDist * 0.12, eyeDist * 0.35, eyeDist * 0.26, eyeDist * 0.62, side * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.save();
    ctx.translate(noseTip.x, noseTip.y);
    ctx.rotate(roll);
    ctx.fillStyle = '#1E1B18';
    ctx.beginPath();
    ctx.ellipse(0, 0, eyeDist * 0.18, eyeDist * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-eyeDist * 0.05, -eyeDist * 0.04, eyeDist * 0.05, eyeDist * 0.025, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Thè lưỡi hồng dễ thương khi mở miệng!
    if (mouthOpenRatio > 0.20) {
      const mouthMid = { x: (upperLip.x + lowerLip.x) / 2, y: lowerLip.y + eyeDist * 0.04 };
      ctx.save();
      ctx.translate(mouthMid.x, mouthMid.y);
      ctx.rotate(roll);
      const tongueLen = Math.min(eyeDist * 0.58, eyeDist * (0.32 + mouthOpenRatio * 0.65));
      ctx.fillStyle = '#FF6F91';
      ctx.strokeStyle = '#C94466';
      ctx.lineWidth = Math.max(1.5, eyeDist * 0.03);
      ctx.beginPath();
      ctx.roundRect(-eyeDist * 0.19, -eyeDist * 0.04, eyeDist * 0.38, tongueLen, eyeDist * 0.19);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, eyeDist * 0.04);
      ctx.lineTo(0, tongueLen * 0.72);
      ctx.strokeStyle = 'rgba(180,45,80,0.55)';
      ctx.stroke();
      ctx.restore();
    }
  } else if (filterId === 'bear') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.34, 'rgba(255, 130, 150, 0.38)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.34, 'rgba(255, 130, 150, 0.38)');
    [-1, 1].forEach(side => {
      const earBase = {
        x: forehead.x + upX * eyeDist * 0.08 + side * Math.cos(roll) * eyeDist * 0.75,
        y: forehead.y + upY * eyeDist * 0.08 + side * Math.sin(roll) * eyeDist * 0.75
      };
      ctx.save();
      ctx.translate(earBase.x, earBase.y);
      ctx.rotate(roll);
      ctx.fillStyle = '#8B5A2B';
      ctx.beginPath();
      ctx.arc(0, -eyeDist * 0.18, eyeDist * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E6BE8A';
      ctx.beginPath();
      ctx.arc(0, -eyeDist * 0.16, eyeDist * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.save();
    ctx.translate(noseTip.x, noseTip.y + eyeDist * 0.04);
    ctx.rotate(roll);
    ctx.fillStyle = 'rgba(245, 222, 185, 0.88)';
    ctx.beginPath();
    ctx.ellipse(0, eyeDist * 0.04, eyeDist * 0.28, eyeDist * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3E2723';
    ctx.beginPath();
    ctx.ellipse(0, -eyeDist * 0.02, eyeDist * 0.13, eyeDist * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (filterId === 'glasses') {
    ctx.save();
    ctx.translate(eyeCenter.x, eyeCenter.y);
    ctx.rotate(roll);
    const lensW = eyeDist * 0.76;
    const lensH = eyeDist * 0.48;
    const gap = eyeDist * 0.14;

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = Math.max(2.5, eyeDist * 0.055);
    ctx.beginPath();
    ctx.moveTo(-gap * 0.9, -lensH * 0.12);
    ctx.lineTo(gap * 0.9, -lensH * 0.12);
    ctx.stroke();

    [-1, 1].forEach(side => {
      const lx = side * (gap + lensW * 0.5) - lensW * 0.5;
      const ly = -lensH * 0.48;
      const grad = ctx.createLinearGradient(lx, ly, lx + lensW, ly + lensH);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
      grad.addColorStop(0.55, 'rgba(30, 41, 59, 0.85)');
      grad.addColorStop(1, 'rgba(88, 28, 135, 0.88)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(lx, ly, lensW, lensH, eyeDist * 0.14);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(2, eyeDist * 0.045);
      ctx.stroke();
      // Glossy diagonal reflection
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(2, eyeDist * 0.04);
      ctx.beginPath();
      ctx.moveTo(lx + lensW * 0.18, ly + lensH * 0.78);
      ctx.lineTo(lx + lensW * 0.45, ly + lensH * 0.18);
      ctx.stroke();
    });
    ctx.restore();
  } else if (filterId === 'hearts_glasses') {
    ctx.save();
    ctx.translate(eyeCenter.x, eyeCenter.y);
    ctx.rotate(roll);
    const s = eyeDist * 0.62;
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = Math.max(2.5, eyeDist * 0.05);
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.18, -eyeDist * 0.05);
    ctx.lineTo(eyeDist * 0.18, -eyeDist * 0.05);
    ctx.stroke();
    [-1, 1].forEach(side => {
      const cx = side * eyeDist * 0.52;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.62)';
      drawHeartPath(ctx, cx, eyeDist * 0.14, s);
      ctx.fill();
      ctx.strokeStyle = '#FFE4E6';
      ctx.lineWidth = Math.max(2, eyeDist * 0.04);
      ctx.stroke();
    });
    ctx.restore();
  } else if (filterId === 'crown') {
    const cx = forehead.x + upX * eyeDist * 0.36;
    const cy = forehead.y + upY * eyeDist * 0.36;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    const w = eyeDist * 1.15;
    const h = eyeDist * 0.72;
    const grad = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
    grad.addColorStop(0, '#FDE047');
    grad.addColorStop(0.5, '#F59E0B');
    grad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(2, eyeDist * 0.038);
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, 0);
    ctx.lineTo(-w * 0.55, -h * 0.75);
    ctx.lineTo(-w * 0.22, -h * 0.32);
    ctx.lineTo(0, -h * 0.98);
    ctx.lineTo(w * 0.22, -h * 0.32);
    ctx.lineTo(w * 0.55, -h * 0.75);
    ctx.lineTo(w * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.arc(0, -h * 0.28, eyeDist * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-w * 0.27, -h * 0.18, eyeDist * 0.06, 0, Math.PI * 2);
    ctx.arc(w * 0.27, -h * 0.18, eyeDist * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (filterId === 'devil') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.30, 'rgba(192, 38, 211, 0.30)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.30, 'rgba(192, 38, 211, 0.30)');
    [-1, 1].forEach(side => {
      const base = {
        x: forehead.x + upX * eyeDist * 0.10 + side * Math.cos(roll) * eyeDist * 0.54,
        y: forehead.y + upY * eyeDist * 0.10 + side * Math.sin(roll) * eyeDist * 0.54
      };
      ctx.save();
      ctx.translate(base.x, base.y);
      ctx.rotate(roll);
      const grad = ctx.createLinearGradient(0, 0, 0, -eyeDist * 0.75);
      grad.addColorStop(0, '#991B1B');
      grad.addColorStop(1, '#F43F5E');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = Math.max(1.5, eyeDist * 0.03);
      ctx.beginPath();
      ctx.moveTo(-side * eyeDist * 0.16, 0);
      ctx.quadraticCurveTo(side * eyeDist * 0.08, -eyeDist * 0.45, side * eyeDist * 0.30, -eyeDist * 0.72);
      ctx.quadraticCurveTo(side * eyeDist * 0.28, -eyeDist * 0.25, side * eyeDist * 0.15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  } else if (filterId === 'angel') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.34, 'rgba(255, 180, 200, 0.38)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.34, 'rgba(255, 180, 200, 0.38)');
    const haloPt = { x: forehead.x + upX * eyeDist * 0.58, y: forehead.y + upY * eyeDist * 0.58 + Math.sin(t) * eyeDist * 0.04 };
    ctx.save();
    ctx.translate(haloPt.x, haloPt.y);
    ctx.rotate(roll);
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = eyeDist * 0.25;
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = Math.max(3, eyeDist * 0.085);
    ctx.beginPath();
    ctx.ellipse(0, 0, eyeDist * 0.75, eyeDist * 0.20, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (filterId === 'blush') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.44, 'rgba(255, 110, 145, 0.48)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.44, 'rgba(255, 110, 145, 0.48)');
    ctx.fillStyle = '#FB7185';
    [leftCheek, rightCheek].forEach(c => {
      drawHeartPath(ctx, c.x, c.y, eyeDist * 0.16);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(180, 90, 70, 0.55)';
    [leftCheek, rightCheek].forEach((c, idx) => {
      const dir = idx === 0 ? -1 : 1;
      for (let d = 0; d < 4; d++) {
        ctx.beginPath();
        ctx.arc(c.x + dir * (d - 1.5) * eyeDist * 0.09, c.y + (d % 2) * eyeDist * 0.07 - eyeDist * 0.05, Math.max(1.2, eyeDist * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (filterId === 'butterfly') {
    drawCheekGlow(ctx, leftCheek, eyeDist * 0.36, 'rgba(244, 114, 182, 0.36)');
    drawCheekGlow(ctx, rightCheek, eyeDist * 0.36, 'rgba(244, 114, 182, 0.36)');
    const bCount = 4;
    for (let i = 0; i < bCount; i++) {
      const ang = t * 0.8 + (i * Math.PI * 2) / bCount;
      const bx = forehead.x + upX * eyeDist * 0.45 + Math.cos(ang) * eyeDist * 0.85;
      const by = forehead.y + upY * eyeDist * 0.45 + Math.sin(ang) * eyeDist * 0.32;
      const flap = 0.65 + 0.35 * Math.abs(Math.sin(t * 3 + i));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(roll + Math.sin(ang) * 0.25);
      ctx.scale(flap, 1);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(167, 139, 250, 0.92)' : 'rgba(244, 114, 182, 0.92)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.ellipse(side * eyeDist * 0.11, -eyeDist * 0.06, eyeDist * 0.14, eyeDist * 0.10, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(side * eyeDist * 0.09, eyeDist * 0.07, eyeDist * 0.10, eyeDist * 0.07, -side * 0.4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  } else if (filterId === 'star_eyes') {
    [e1, e2].forEach((eye, i) => {
      ctx.save();
      ctx.translate(eye.x, eye.y);
      ctx.rotate(roll + t * (i === 0 ? 0.6 : -0.6));
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = eyeDist * 0.18;
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, eyeDist * 0.03);
      drawStarPath(ctx, 0, 0, eyeDist * 0.24, eyeDist * 0.10, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    if (mouthOpenRatio > 0.18) {
      for (let h = 0; h < 3; h++) {
        const offset = ((t * 0.6 + h * 0.33) % 1);
        ctx.fillStyle = `rgba(251, 113, 133, ${1 - offset})`;
        drawHeartPath(ctx, eyeCenter.x + (h - 1) * eyeDist * 0.48, forehead.y - offset * eyeDist * 0.75, eyeDist * 0.22);
        ctx.fill();
      }
    }
  } else if (filterId === 'clown') {
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(leftCheek.x, leftCheek.y, eyeDist * 0.18, 0, Math.PI * 2);
    ctx.arc(rightCheek.x, rightCheek.y, eyeDist * 0.18, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(noseTip.x - eyeDist * 0.06, noseTip.y - eyeDist * 0.06, eyeDist * 0.02, noseTip.x, noseTip.y, eyeDist * 0.24);
    grad.addColorStop(0, '#FF8A8A');
    grad.addColorStop(0.5, '#EF4444');
    grad.addColorStop(1, '#991B1B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(noseTip.x, noseTip.y, eyeDist * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function stopCameraFaceFilterLoop() {
  if (faceFilterRafId) {
    cancelAnimationFrame(faceFilterRafId);
    faceFilterRafId = null;
  }
  lastSmoothedFaceLandmarks = null;
  faceMissedFrames = 0;
  const arCanvas = document.getElementById('webcam-ar-canvas');
  if (arCanvas) {
    const ctx = arCanvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, arCanvas.width, arCanvas.height);
  }
}

async function startCameraFaceFilterLoop() {
  if (!needsFaceTracking() || !webcamStream) {
    stopCameraFaceFilterLoop();
    return;
  }
  syncCameraFilterUI();
  const faceStatus = document.getElementById('webcam-face-status-pill');
  if (faceStatus) {
    faceStatus.textContent = 'Đang tải AI khuôn mặt...';
    faceStatus.className = 'text-[10px] font-semibold text-amber-300';
  }

  let detector;
  try {
    detector = await ensureFaceLandmarkerLoaded();
  } catch (err) {
    console.warn('FaceLandmarker load error:', err);
    if (faceStatus) {
      faceStatus.textContent = 'Không tải được AI AR';
      faceStatus.className = 'text-[10px] font-semibold text-rose-400';
    }
    showToast('Không thể tải AI nhận diện khuôn mặt (kiểm tra kết nối mạng).', 'error');
    return;
  }

  if (!needsFaceTracking() || !webcamStream) return;
  if (faceFilterRafId) cancelAnimationFrame(faceFilterRafId);

  const loop = (now) => {
    if (!needsFaceTracking() || !webcamStream) {
      stopCameraFaceFilterLoop();
      return;
    }

    const video = document.getElementById('webcam-video');
    const arCanvas = document.getElementById('webcam-ar-canvas');
    const statusPill = document.getElementById('webcam-face-status-pill');
    const isPreviewOpen =
      !document.getElementById('webcam-photo-preview-overlay')?.classList.contains('hidden') ||
      !document.getElementById('webcam-recorded-preview-overlay')?.classList.contains('hidden');

    if (
      activeTab === 'post' &&
      currentUploadMode === 'webcam' &&
      !isPreviewOpen &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      (now - faceLastDetectMs >= 32)
    ) {
      faceLastDetectMs = now;
      try {
        const result = detector.detectForVideo(video, performance.now());
        const firstFace = result && Array.isArray(result.faceLandmarks) ? result.faceLandmarks[0] : null;
        if (firstFace && firstFace.length >= 468) {
          faceMissedFrames = 0;
          lastSmoothedFaceLandmarks = smoothFaceLandmarks(lastSmoothedFaceLandmarks, firstFace);
          if (statusPill) {
            statusPill.textContent = '✓ Đang bám mặt';
            statusPill.className = 'text-[10px] font-semibold text-emerald-400';
          }
        } else {
          faceMissedFrames++;
          if (faceMissedFrames > 6) {
            lastSmoothedFaceLandmarks = null;
            if (statusPill) {
              statusPill.textContent = 'Đưa mặt vào khung hình';
              statusPill.className = 'text-[10px] font-semibold text-amber-300';
            }
          }
        }
      } catch (_) {}

      if (arCanvas && activeFaceFilter !== 'none') {
        const arCtx = arCanvas.getContext('2d');
        if (arCtx) {
          arCtx.clearRect(0, 0, arCanvas.width, arCanvas.height);
          if (lastSmoothedFaceLandmarks) {
            renderFaceArOverlay(arCtx, arCanvas.width, video.videoWidth, video.videoHeight, lastSmoothedFaceLandmarks, activeFaceFilter);
          }
        }
      }
    }

    faceFilterRafId = requestAnimationFrame(loop);
  };

  faceFilterRafId = requestAnimationFrame(loop);
}

function updateGestureHud(icon, text, progressPct = 0) {
  const hud = document.getElementById('webcam-gesture-hud');
  const iconEl = document.getElementById('webcam-gesture-hud-icon');
  const textEl = document.getElementById('webcam-gesture-hud-text');
  const progWrap = document.getElementById('webcam-gesture-progress-wrap');
  const progBar = document.getElementById('webcam-gesture-progress-bar');

  const isRecording = Boolean(mediaRecorder && mediaRecorder.state === 'recording');
  if (hud) {
    hud.classList.toggle('top-14', isRecording);
    hud.classList.toggle('top-3.5', !isRecording);
  }
  if (iconEl) iconEl.textContent = icon || '🖐';
  if (textEl) textEl.textContent = text || '';
  if (progWrap && progBar) {
    const clamped = Math.max(0, Math.min(100, progressPct || 0));
    progWrap.classList.toggle('hidden', clamped <= 0);
    progBar.style.width = `${clamped}%`;
  }
}

async function ensureHandLandmarkerLoaded() {
  if (handLandmarkerInstance) return handLandmarkerInstance;
  if (handLandmarkerLoadPromise) return handLandmarkerLoadPromise;

  handLandmarkerLoadPromise = (async () => {
    const visionModule = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const { FilesetResolver, HandLandmarker } = visionModule;
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    const modelUrl = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

    try {
      handLandmarkerInstance = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.6
      });
    } catch (_) {
      handLandmarkerInstance = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.6
      });
    }
    return handLandmarkerInstance;
  })().catch((err) => {
    handLandmarkerLoadPromise = null;
    throw err;
  });

  return handLandmarkerLoadPromise;
}

function analyzeHandOpenFist(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return { state: 'none', extendedCount: 0, curledFingers: 0 };
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const wrist = landmarks[0];
  const palmCenter = landmarks[9];
  const palmSize = dist(wrist, palmCenter);
  if (palmSize < 0.055) {
    return { state: 'none', extendedCount: 0, curledFingers: 0 };
  }

  let extendedCount = 0;
  // Ngón cái: so khoảng cách đầu ngón (4) tới gốc ngón út (17) so với đốt (3) tới (17), bất biến theo xoay/lật
  if (dist(landmarks[4], landmarks[17]) > dist(landmarks[3], landmarks[17]) * 1.12 &&
      dist(landmarks[4], landmarks[5]) > palmSize * 0.35) {
    extendedCount++;
  }

  // 4 ngón còn lại: trỏ (5,6,8), giữa (9,10,12), áp út (13,14,16), út (17,18,20)
  const fingerIndices = [
    [5, 6, 8],
    [9, 10, 12],
    [13, 14, 16],
    [17, 18, 20]
  ];
  let curledFingers = 0;
  for (const [mcpIdx, pipIdx, tipIdx] of fingerIndices) {
    const tipDist = dist(wrist, landmarks[tipIdx]);
    const pipDist = dist(wrist, landmarks[pipIdx]);
    const mcpToTip = dist(landmarks[mcpIdx], landmarks[tipIdx]);
    const centerToTip = dist(palmCenter, landmarks[tipIdx]);
    if (tipDist > pipDist * 1.10 && mcpToTip > palmSize * 0.50) {
      extendedCount++;
    } else if (tipDist <= pipDist * 1.06 || mcpToTip < palmSize * 0.55 || centerToTip < palmSize * 0.72) {
      curledFingers++;
    }
  }

  let state = 'partial';
  if (extendedCount === 5) {
    state = 'open';
  } else if (curledFingers === 4 && extendedCount <= 1) {
    state = 'fist';
  }
  return { state, extendedCount, curledFingers };
}

function stopCameraHandGestureLoop() {
  if (gestureRafId) {
    cancelAnimationFrame(gestureRafId);
    gestureRafId = null;
  }
  gestureHoldStartMs = 0;
  gestureMissedFrames = 0;
  syncCameraGridAndTimerUI();
}

async function startCameraHandGestureLoop() {
  if (!camGestureEnabled || !webcamStream) {
    stopCameraHandGestureLoop();
    return;
  }
  syncCameraGridAndTimerUI();
  updateGestureHud('⏳', 'Đang tải AI nhận diện bàn tay...', 0);

  let detector;
  try {
    detector = await ensureHandLandmarkerLoaded();
  } catch (err) {
    console.warn('HandLandmarker load error:', err);
    camGestureEnabled = false;
    saveCameraState(CAMERA_STORAGE_KEYS.gesture, 'false');
    stopCameraHandGestureLoop();
    showToast('Không thể tải AI nhận diện cử chỉ tay (kiểm tra kết nối mạng).', 'error');
    return;
  }

  if (!camGestureEnabled || !webcamStream) return;
  if (gestureRafId) cancelAnimationFrame(gestureRafId);

  const ARM_EXPIRE_MS = 3200;
  let gestureOpenFrames = 0;
  let gesturePalmArmedAt = 0;
  let gestureFistFrames = 0;

  const resetGestureSequence = () => {
    gestureOpenFrames = 0;
    gesturePalmArmedAt = 0;
    gestureFistFrames = 0;
    gestureHoldStartMs = 0;
  };

  const loop = (now) => {
    if (!camGestureEnabled || !webcamStream) {
      stopCameraHandGestureLoop();
      return;
    }

    const video = document.getElementById('webcam-video');
    const isPreviewOpen =
      !document.getElementById('webcam-photo-preview-overlay')?.classList.contains('hidden') ||
      !document.getElementById('webcam-recorded-preview-overlay')?.classList.contains('hidden');

    if (
      activeTab === 'post' &&
      currentUploadMode === 'webcam' &&
      !isPreviewOpen &&
      !isCountdownActive &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      (now - gestureLastDetectMs >= 85)
    ) {
      gestureLastDetectMs = now;
      const inCooldown = Date.now() < gestureCooldownUntil;
      const isRec = Boolean(mediaRecorder && mediaRecorder.state === 'recording');

      if (inCooldown) {
        resetGestureSequence();
        gestureMissedFrames = 0;
        updateGestureHud('✓', isRec ? 'Đang quay... Xòe rồi nắm lại để dừng' : 'Đã kích hoạt!', 0);
      } else {
        let handAnalysis = { state: 'none', extendedCount: 0, curledFingers: 0 };
        try {
          const result = detector.detectForVideo(video, performance.now());
          const firstHand = result && Array.isArray(result.landmarks) ? result.landmarks[0] : null;
          if (firstHand) {
            handAnalysis = analyzeHandOpenFist(firstHand);
          }
        } catch (_) {}

        if (handAnalysis.state === 'none') {
          gestureMissedFrames++;
          if (gestureMissedFrames > 10) {
            resetGestureSequence();
          }
        } else {
          gestureMissedFrames = 0;
        }

        const isArmed = gesturePalmArmedAt > 0 && (Date.now() - gesturePalmArmedAt <= ARM_EXPIRE_MS);
        if (gesturePalmArmedAt > 0 && !isArmed) {
          resetGestureSequence();
        }

        if (handAnalysis.state === 'open') {
          gestureFistFrames = 0;
          gestureOpenFrames++;
          if (gestureOpenFrames >= 2) {
            gesturePalmArmedAt = Date.now();
            gestureHoldStartMs = gesturePalmArmedAt;
            updateGestureHud(
              '🖐',
              isRec ? 'Đã thấy xòe tay — NẮM LẠI để dừng!' : (webcamMode === 'video' ? 'Đã thấy xòe tay — NẮM LẠI để quay!' : 'Đã thấy xòe tay — NẮM LẠI để chụp!'),
              55
            );
          } else {
            updateGestureHud('🖐', 'Giữ xòe bàn tay...', 25);
          }
        } else if (isArmed && handAnalysis.state === 'fist') {
          gestureFistFrames++;
          if (gestureFistFrames >= 2) {
            resetGestureSequence();
            gestureCooldownUntil = Date.now() + 3600;
            updateGestureHud('✊', isRec ? 'Đang dừng quay!' : (webcamMode === 'video' ? 'Bắt đầu quay!' : 'Chụp ảnh!'), 100);
            try { navigator.vibrate?.(20); } catch (_) {}
            if (webcamMode === 'video') {
              toggleWebcamRecording();
            } else {
              triggerPhotoShutterAction();
            }
          } else {
            gesturePalmArmedAt = Date.now();
            updateGestureHud('✊', 'Đang xác nhận nắm tay...', 85);
          }
        } else if (isArmed && handAnalysis.state === 'partial') {
          updateGestureHud('🤏', 'Nắm chặt bàn tay lại...', 70);
        } else {
          gestureOpenFrames = 0;
          gestureFistFrames = 0;
          if (!isArmed) {
            const idleLabel = isRec
              ? 'Xòe bàn tay rồi nắm lại để dừng'
              : (webcamMode === 'video'
                  ? 'Xòe bàn tay rồi nắm lại để quay'
                  : 'Xòe bàn tay rồi nắm lại để chụp');
            updateGestureHud('🖐', idleLabel, 0);
          }
        }
      }
    } else if (isPreviewOpen || isCountdownActive) {
      resetGestureSequence();
      gestureMissedFrames = 0;
    }

    gestureRafId = requestAnimationFrame(loop);
  };

  gestureRafId = requestAnimationFrame(loop);
}

async function toggleCameraHandGesture() {
  camGestureEnabled = !camGestureEnabled;
  saveCameraState(CAMERA_STORAGE_KEYS.gesture, camGestureEnabled ? 'true' : 'false');
  syncCameraGridAndTimerUI();
  try { navigator.vibrate?.(12); } catch (_) {}

  if (camGestureEnabled) {
    showToast('Đã bật cử chỉ tay: Xòe bàn tay rồi nắm lại 🖐✊', 'info');
    if (webcamStream) {
      await startCameraHandGestureLoop();
    }
  } else {
    stopCameraHandGestureLoop();
    showToast('Đã tắt nhận diện cử chỉ tay', 'info');
  }
}

function toggleCameraGrid() {
  camGridEnabled = !camGridEnabled;
  saveCameraState(CAMERA_STORAGE_KEYS.grid, camGridEnabled ? 'true' : 'false');
  syncCameraGridAndTimerUI();
  try { navigator.vibrate?.(10); } catch (_) {}
  showToast(camGridEnabled ? 'Đã bật lưới căn bố cục 3x3' : 'Đã tắt lưới 3x3', 'info');
}

function toggleCameraTimerPanel() {
  openCameraEffectsSheet('timer');
}

function setCameraTimerDelay(seconds) {
  const valid = [0, 3, 5, 10];
  const parsed = valid.includes(Number(seconds)) ? Number(seconds) : 0;
  camTimerSeconds = parsed;
  isTimerDrawerOpen = parsed > 0;
  saveCameraState(CAMERA_STORAGE_KEYS.timer, String(parsed));
  applyWebcamModeVisual(webcamMode, true);
  try { navigator.vibrate?.(10); } catch (_) {}
  showToast(parsed > 0 ? `Đã đặt hẹn giờ đếm ngược ${parsed} giây` : 'Đã tắt hẹn giờ đếm ngược', 'info');
}

function setRecordAutoStopDuration(seconds) {
  const valid = [5, 10, 15, 30];
  const parsed = valid.includes(Number(seconds)) ? Number(seconds) : 30;
  camRecordDuration = parsed;
  saveCameraState(CAMERA_STORAGE_KEYS.recordDuration, String(parsed));
  applyWebcamModeVisual(webcamMode, true);
  try { navigator.vibrate?.(10); } catch (_) {}
  showToast(`Đã đặt tự dừng quay sau ${parsed} giây`, 'info');
}

function cancelCameraCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  isCountdownActive = false;
  const overlay = document.getElementById('webcam-countdown-overlay');
  if (overlay) overlay.classList.add('hidden');
}

function startCameraCountdown(targetAction = 'photo') {
  if (!webcamStream) {
    showToast('Camera chưa sẵn sàng!', 'error');
    return;
  }
  if (isCountdownActive) {
    cancelCameraCountdown();
    return;
  }

  let remaining = camTimerSeconds;
  if (remaining <= 0) {
    if (targetAction === 'video') startWebcamRecording();
    else captureWebcamSnapshot();
    return;
  }

  const overlay = document.getElementById('webcam-countdown-overlay');
  const numEl = document.getElementById('webcam-countdown-number');
  const labelEl = document.getElementById('webcam-countdown-label');

  isCountdownActive = true;
  const renderStep = () => {
    if (numEl) {
      numEl.textContent = String(remaining);
      numEl.classList.remove('animate-countdown-pop');
      void numEl.offsetWidth;
      numEl.classList.add('animate-countdown-pop');
    }
    if (labelEl) {
      labelEl.textContent = targetAction === 'video'
        ? `Chuẩn bị quay ${camRecordDuration}s...`
        : 'Giữ nguyên tư thế để chụp...';
    }
    try { navigator.vibrate?.(12); } catch (_) {}
  };

  if (overlay) overlay.classList.remove('hidden');
  renderStep();

  countdownInterval = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      cancelCameraCountdown();
      if (targetAction === 'video') {
        startWebcamRecording();
      } else {
        captureWebcamSnapshot();
      }
      return;
    }
    renderStep();
  }, 1000);
}

function triggerPhotoShutterAction() {
  if (isCountdownActive) {
    cancelCameraCountdown();
    showToast('Đã hủy hẹn giờ chụp', 'info');
    return;
  }
  if (camTimerSeconds > 0) {
    startCameraCountdown('photo');
  } else {
    captureWebcamSnapshot();
  }
}

function applyWebcamModeVisual(mode, immediate = false) {
  const btnPhoto = document.getElementById('webcam-mode-photo');
  const btnVideo = document.getElementById('webcam-mode-video');
  const snapBtn = document.getElementById('btn-webcam-photo-snap');
  const recordBtn = document.getElementById('btn-webcam-video-record');
  const miniVideoBtn = document.getElementById('btn-switch-to-video-mini');
  const miniPhotoBtn = document.getElementById('btn-switch-to-photo-mini');
  const hint = document.getElementById('webcam-mode-hint');

  if (mode === 'photo') {
    if (btnPhoto) {
      btnPhoto.className = "px-4 py-1.5 rounded-full text-xs font-bold liquid-text-active flex items-center gap-1.5 transition";
      moveLiquidIndicator('webcam-mode-bar', btnPhoto, 'amber', immediate);
    }
    if (btnVideo) btnVideo.className = "px-4 py-1.5 rounded-full text-xs font-medium text-gray-300 hover:text-white flex items-center gap-1.5 transition";
    if (snapBtn) {
      snapBtn.classList.remove('hidden', 'quicktake-recording');
    }
    if (miniVideoBtn) miniVideoBtn.classList.remove('hidden');
    if (recordBtn) recordBtn.classList.add('hidden');
    if (miniPhotoBtn) miniPhotoBtn.classList.add('hidden');
    if (hint) {
      hint.textContent = camTimerSeconds > 0
        ? `Hẹn giờ ${camTimerSeconds}s đang bật: chạm nút trắng để đếm ngược chụp • Giữ lâu để quay nhanh`
        : 'Chạm nút tròn trắng để chụp • Giữ lâu để quay video ngay • Kéo 2 ngón để zoom';
    }
  } else {
    if (btnVideo) {
      btnVideo.className = "px-4 py-1.5 rounded-full text-xs font-bold liquid-text-active flex items-center gap-1.5 transition";
      moveLiquidIndicator('webcam-mode-bar', btnVideo, 'amber', immediate);
    }
    if (btnPhoto) btnPhoto.className = "px-4 py-1.5 rounded-full text-xs font-medium text-gray-300 hover:text-white flex items-center gap-1.5 transition";
    // Trong lúc đang giữ tay QuickTake -> giữ nguyên nút snapBtn hiển thị và biến hình thành nút đỏ quay để tránh trình duyệt hủy touch/pointer!
    if (isQuickTakeHolding) {
      if (snapBtn) snapBtn.classList.add('quicktake-recording');
      if (miniVideoBtn) miniVideoBtn.classList.add('hidden');
      if (recordBtn) recordBtn.classList.add('hidden');
      if (miniPhotoBtn) miniPhotoBtn.classList.add('hidden');
      if (hint) hint.textContent = 'Đang quay video... Thả tay để dừng quay';
    } else {
      if (snapBtn) {
        snapBtn.classList.add('hidden');
        snapBtn.classList.remove('quicktake-recording');
      }
      if (miniVideoBtn) miniVideoBtn.classList.add('hidden');
      if (recordBtn) recordBtn.classList.remove('hidden');
      if (miniPhotoBtn) miniPhotoBtn.classList.remove('hidden');
      if (hint) {
        hint.textContent = camTimerSeconds > 0
          ? `Nhấn nút đỏ để đếm ngược ${camTimerSeconds}s rồi quay (tự dừng sau ${camRecordDuration}s)`
          : `Nhấn nút đỏ để quay clip (tự dừng sau ${camRecordDuration}s) hoặc chạm nút trắng nhỏ để về Chụp ảnh`;
      }
    }
  }
  syncCameraGridAndTimerUI();
}

function setWebcamMode(mode, options = {}) {
  const { persist = true, immediateIndicator = false, keepRecording = false, skipIcons = false } = options;
  if (webcamMode === mode && persist && !keepRecording) return;
  if (!keepRecording) cancelCameraCountdown();
  webcamMode = mode;
  if (persist) saveCameraState(CAMERA_STORAGE_KEYS.webcamMode, mode);

  if (!keepRecording) {
    // Dừng quay nếu đang dở dang
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      stopWebcamRecording(false);
    }
    retakeWebcamPhoto();
    retakeWebcamRecording();
  }

  applyWebcamModeVisual(mode, immediateIndicator);

  if (webcamStream) {
    webcamStream.getAudioTracks().forEach(track => {
      track.enabled = (mode === 'video');
    });
    if (mode === 'video' && webcamStream.getAudioTracks().length === 0 && !keepRecording) {
      startWebcam();
    }
  }
  if (!skipIcons) {
    lucide.createIcons();
  }
}

let isStartingWebcam = false;
let hwZoomTimer = null;
let lastAppliedHwZoom = null;
let focusRingTimeout = null;
let streamPillarboxScale = 1;
let activeStreamScanToken = 0;
let pillarboxScanCanvas = null;
let webcamVideoLayoutBound = false;
const cameraCapabilitiesState = {
  minHwZoom: 1,
  maxHwZoom: 1,
  hasSub1HwZoom: false,
  supportsHwZoom: false,
  ultraWideDeviceId: null,
  wideDeviceId: null,
  usingUltraWideDevice: false,
  supportsContinuousFocus: false,
  supportsSingleShotFocus: false,
  supportsPointsOfInterest: false
};

function isSub1ZoomSupported() {
  return Boolean(
    cameraCapabilitiesState.hasSub1HwZoom ||
    (currentFacingMode === 'environment' && cameraCapabilitiesState.ultraWideDeviceId)
  );
}

function getCameraZoomBreakdown() {
  // Khi dùng ống kính góc siêu rộng (ultraWideDeviceId) ở mức < 0.85x, ống kính vật lý tự đảm nhiệm 0.5x nên digitalScale = 1
  if (cameraCapabilitiesState.usingUltraWideDevice && camZoom < 0.85) {
    return {
      hwZoom: 1,
      digitalScale: 1
    };
  }
  // Nếu phần cứng hỗ trợ zoom quang/ISP (kể cả < 1x hoặc > 1x), ưu tiên phần cứng trước để giữ độ nét tối đa
  if (cameraCapabilitiesState.supportsHwZoom) {
    const hw = Math.max(
      cameraCapabilitiesState.minHwZoom,
      Math.min(cameraCapabilitiesState.maxHwZoom, camZoom)
    );
    const digital = hw > 0 ? Math.max(1, camZoom / hw) : 1;
    return { hwZoom: hw, digitalScale: digital };
  }
  // Camera đơn/webcam: KHÔNG bao giờ thu nhỏ digitalScale < 1 để tránh đen viền khung hình
  return {
    hwZoom: 1,
    digitalScale: Math.max(1, camZoom)
  };
}

function syncZoomAvailabilityUI() {
  const chip05 = document.querySelector('.webcam-zoom-chip[data-zoom="0.5"]');
  const supported = isSub1ZoomSupported();
  if (chip05) {
    chip05.title = supported
      ? 'Chuyển góc siêu rộng 0.5x'
      : 'Camera hiện tại chỉ hỗ trợ từ 1x trở lên';
    chip05.classList.toggle('opacity-40', !supported && Math.abs(camZoom - 0.5) > 0.08);
  }
}

async function applyOptimalCameraFocusAndQuality(videoTrack) {
  if (!videoTrack || typeof videoTrack.getCapabilities !== 'function') return;
  try {
    const caps = videoTrack.getCapabilities() || {};
    cameraCapabilitiesState.supportsContinuousFocus = Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous');
    cameraCapabilitiesState.supportsSingleShotFocus = Array.isArray(caps.focusMode) && caps.focusMode.includes('single-shot');
    cameraCapabilitiesState.supportsPointsOfInterest = Boolean(caps.pointsOfInterest);

    if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
      cameraCapabilitiesState.minHwZoom = caps.zoom.min;
      cameraCapabilitiesState.maxHwZoom = caps.zoom.max;
      cameraCapabilitiesState.supportsHwZoom = caps.zoom.max > caps.zoom.min || caps.zoom.min < 1;
      cameraCapabilitiesState.hasSub1HwZoom = caps.zoom.min <= 0.75;
    } else {
      cameraCapabilitiesState.minHwZoom = 1;
      cameraCapabilitiesState.maxHwZoom = 1;
      cameraCapabilitiesState.supportsHwZoom = false;
      cameraCapabilitiesState.hasSub1HwZoom = false;
    }

    const adv = {};
    if (cameraCapabilitiesState.supportsContinuousFocus) adv.focusMode = 'continuous';
    if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) adv.exposureMode = 'continuous';
    if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) adv.whiteBalanceMode = 'continuous';

    if (Object.keys(adv).length > 0) {
      await videoTrack.applyConstraints({ advanced: [adv] });
    }
  } catch (err) {
    console.warn('applyOptimalCameraFocusAndQuality warning:', err.message);
  }
}

async function discoverUltraWideRearLens(videoTrack) {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
  if (currentFacingMode !== 'environment') {
    cameraCapabilitiesState.ultraWideDeviceId = null;
    cameraCapabilitiesState.usingUltraWideDevice = false;
    return;
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter(d => d.kind === 'videoinput');
    const activeId = videoTrack?.getSettings?.().deviceId || null;

    const ultraWide = videoInputs.find(d =>
      /ultra[\s_-]*wide|ultrawide|0\.5x?|siêu\s*rộng/i.test(d.label || '') &&
      !/front|trước|selfie/i.test(d.label || '')
    );
    const wide = videoInputs.find(d =>
      !/ultra[\s_-]*wide|ultrawide|0\.5x?|tele|zoom|macro|front|trước|selfie/i.test(d.label || '') &&
      (/back|rear|wide|camera\s*0|sau/i.test(d.label || '') || d.deviceId === activeId)
    );

    cameraCapabilitiesState.ultraWideDeviceId = ultraWide ? ultraWide.deviceId : null;
    if (wide && wide.deviceId) {
      cameraCapabilitiesState.wideDeviceId = wide.deviceId;
    } else if (activeId && (!ultraWide || activeId !== ultraWide.deviceId)) {
      cameraCapabilitiesState.wideDeviceId = activeId;
    }
    cameraCapabilitiesState.usingUltraWideDevice = Boolean(ultraWide && activeId && activeId === ultraWide.deviceId);
  } catch (_) {}
}

function scheduleApplyHardwareZoom(hwZoom) {
  if (!webcamStream || !cameraCapabilitiesState.supportsHwZoom) return;
  if (lastAppliedHwZoom !== null && Math.abs(hwZoom - lastAppliedHwZoom) < 0.02) return;
  if (hwZoomTimer) clearTimeout(hwZoomTimer);
  hwZoomTimer = setTimeout(async () => {
    const videoTrack = webcamStream?.getVideoTracks?.()[0];
    if (!videoTrack || typeof videoTrack.applyConstraints !== 'function') return;
    try {
      await videoTrack.applyConstraints({ advanced: [{ zoom: hwZoom }] });
      lastAppliedHwZoom = hwZoom;
    } catch (_) {}
  }, 30);
}

async function triggerCameraRefocus(normX = 0.5, normY = 0.5) {
  const videoTrack = webcamStream?.getVideoTracks?.()[0];
  if (!videoTrack || typeof videoTrack.applyConstraints !== 'function') return;
  try {
    if (cameraCapabilitiesState.supportsPointsOfInterest) {
      await videoTrack.applyConstraints({
        advanced: [{ pointsOfInterest: [{ x: normX, y: normY }] }]
      });
    }
    if (cameraCapabilitiesState.supportsSingleShotFocus) {
      await videoTrack.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] });
      if (cameraCapabilitiesState.supportsContinuousFocus) {
        setTimeout(() => {
          const track = webcamStream?.getVideoTracks?.()[0];
          if (track && track.readyState === 'live') {
            track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
          }
        }, 450);
      }
    } else if (cameraCapabilitiesState.supportsContinuousFocus) {
      await videoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
    }
  } catch (_) {}
}

function showFocusRingAt(relX, relY) {
  const ring = document.getElementById('webcam-focus-ring');
  if (!ring) return;
  ring.style.left = `${relX}px`;
  ring.style.top = `${relY}px`;
  ring.classList.remove('hidden');
  ring.style.opacity = '1';
  ring.style.transform = 'scale(1.22)';
  requestAnimationFrame(() => {
    ring.style.transform = 'scale(1)';
  });
  if (focusRingTimeout) clearTimeout(focusRingTimeout);
  focusRingTimeout = setTimeout(() => {
    ring.style.opacity = '0';
    setTimeout(() => ring.classList.add('hidden'), 180);
  }, 900);
}

function syncWebcamVideoLayout(video) {
  if (!video) return { widthPct: 100, heightPct: 100 };
  const viewfinder = document.getElementById('webcam-viewfinder');
  const vw = video.videoWidth || 0;
  const vh = video.videoHeight || 0;
  const cw = viewfinder?.clientWidth || 0;
  const ch = viewfinder?.clientHeight || 0;

  if (!vw || !vh || !cw || !ch) {
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.maxWidth = 'none';
    video.style.maxHeight = 'none';
    return { widthPct: 100, heightPct: 100 };
  }

  // Tính kích thước vật lý của thẻ <video> sao cho đúng tỷ lệ khung hình thật và luôn phủ kín 100% khung ngắm,
  // khắc phục lỗi WebKit/iOS Safari đôi khi bỏ qua object-fit: cover khi đổi độ phân giải hoặc gắn transform.
  const isQuarterTurn = (camRotate % 180 !== 0);
  const k = isQuarterTurn ? Math.max(cw / vh, ch / vw) : Math.max(cw / vw, ch / vh);
  const widthPct = ((vw * k) / cw) * 100;
  const heightPct = ((vh * k) / ch) * 100;

  video.style.width = `${widthPct.toFixed(3)}%`;
  video.style.height = `${heightPct.toFixed(3)}%`;
  video.style.maxWidth = 'none';
  video.style.maxHeight = 'none';
  return { widthPct, heightPct };
}

function detectAndFixStreamPillarbox(video, token) {
  if (!video || token !== activeStreamScanToken || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
  try {
    const W = 64;
    const H = 36;
    if (!pillarboxScanCanvas) {
      pillarboxScanCanvas = document.createElement('canvas');
      pillarboxScanCanvas.width = W;
      pillarboxScanCanvas.height = H;
    }
    const ctx = pillarboxScanCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, W, H);
    const data = ctx.getImageData(0, 0, W, H).data;

    // Kiểm tra vùng giữa có sáng thực sự (tránh phóng đại nhầm khi đang quay trong phòng tối)
    let maxCenterLum = 0;
    for (let y = 8; y < 28; y++) {
      for (let x = 22; x < 42; x++) {
        const idx = (y * W + x) * 4;
        const lum = (data[idx] * 299 + data[idx + 1] * 587 + data[idx + 2] * 114) / 1000;
        if (lum > maxCenterLum) maxCenterLum = lum;
      }
    }
    if (maxCenterLum < 26) return;

    const isColBlack = (x) => {
      let sum = 0;
      let max = 0;
      const rows = H - 4;
      for (let y = 2; y < H - 2; y++) {
        const idx = (y * W + x) * 4;
        const lum = (data[idx] * 299 + data[idx + 1] * 587 + data[idx + 2] * 114) / 1000;
        sum += lum;
        if (lum > max) max = lum;
      }
      return (sum / rows) <= 4 && max <= 9;
    };

    const isRowBlack = (y) => {
      let sum = 0;
      let max = 0;
      const cols = W - 6;
      for (let x = 3; x < W - 3; x++) {
        const idx = (y * W + x) * 4;
        const lum = (data[idx] * 299 + data[idx + 1] * 587 + data[idx + 2] * 114) / 1000;
        sum += lum;
        if (lum > max) max = lum;
      }
      return (sum / cols) <= 4 && max <= 9;
    };

    let leftBlack = 0;
    while (leftBlack < 22 && isColBlack(leftBlack)) leftBlack++;
    let rightBlack = 0;
    while (rightBlack < 22 && isColBlack(W - 1 - rightBlack)) rightBlack++;

    let topBlack = 0;
    while (topBlack < 12 && isRowBlack(topBlack)) topBlack++;
    let bottomBlack = 0;
    while (bottomBlack < 12 && isRowBlack(H - 1 - bottomBlack)) bottomBlack++;

    const { widthPct, heightPct } = syncWebcamVideoLayout(video);
    const visibleFracX = Math.min(1, 100 / Math.max(100, widthPct));
    const visibleFracY = Math.min(1, 100 / Math.max(100, heightPct));
    const hiddenMarginX = (1 - visibleFracX) / 2;
    const hiddenMarginY = (1 - visibleFracY) / 2;

    let nextScale = 1;
    if (leftBlack >= 3 && rightBlack >= 3 && Math.abs(leftBlack - rightBlack) <= 3) {
      const leftFrac = leftBlack / W;
      const rightFrac = rightBlack / W;
      if (leftFrac > hiddenMarginX + 0.02 || rightFrac > hiddenMarginX + 0.02) {
        const activeFracX = Math.max(0.25, 1 - leftFrac - rightFrac);
        nextScale = Math.max(nextScale, (visibleFracX * 1.03) / activeFracX);
      }
    }
    if (topBlack >= 2 && bottomBlack >= 2 && Math.abs(topBlack - bottomBlack) <= 2) {
      const topFrac = topBlack / H;
      const bottomFrac = bottomBlack / H;
      if (topFrac > hiddenMarginY + 0.02 || bottomFrac > hiddenMarginY + 0.02) {
        const activeFracY = Math.max(0.25, 1 - topFrac - bottomFrac);
        nextScale = Math.max(nextScale, (visibleFracY * 1.03) / activeFracY);
      }
    }

    const clampedScale = Math.min(2.2, Math.max(1, nextScale));
    if (Math.abs(clampedScale - streamPillarboxScale) > 0.02) {
      streamPillarboxScale = clampedScale;
      applyWebcamVideoTransform(false);
    }
  } catch (_) {}
}

function bindWebcamVideoLayoutListeners(video) {
  if (!video || webcamVideoLayoutBound) return;
  webcamVideoLayoutBound = true;
  const refreshLayout = () => applyWebcamVideoTransform(false);
  video.addEventListener('loadedmetadata', refreshLayout);
  video.addEventListener('resize', refreshLayout);
  video.addEventListener('loadeddata', () => {
    refreshLayout();
    detectAndFixStreamPillarbox(video, activeStreamScanToken);
  });
  video.addEventListener('playing', () => {
    refreshLayout();
    const token = activeStreamScanToken;
    detectAndFixStreamPillarbox(video, token);
    setTimeout(() => detectAndFixStreamPillarbox(video, token), 350);
    setTimeout(() => detectAndFixStreamPillarbox(video, token), 900);
  });
  window.addEventListener('resize', refreshLayout);
  window.addEventListener('orientationchange', () => setTimeout(refreshLayout, 120));
}

async function startWebcam(overrideDeviceId = null) {
  if (isStartingWebcam) return;
  isStartingWebcam = true;
  stopWebcam();
  streamPillarboxScale = 1;
  activeStreamScanToken++;
  lastAppliedHwZoom = null;
  const video = document.getElementById('webcam-video');
  bindWebcamVideoLayoutListeners(video);

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    isStartingWebcam = false;
    showToast('Trình duyệt yêu cầu HTTPS hoặc không hỗ trợ camera trực tiếp.', 'info');
    return;
  }

  // Đảm bảo video live preview LUÔN TẮT TIẾNG để triệt tiêu hiện tượng vòng lặp hồi tiếp âm thanh (Acoustic Feedback Loop)
  if (video) {
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
  }

  // Chọn tỷ lệ ưu tiên theo hướng màn hình (dọc trên mobile dùng 3:4 toàn cảm biến, ngang dùng Full-HD) để tránh đen viền 2 bên
  const isPortraitViewport = window.innerHeight > window.innerWidth;
  const targetSource = overrideDeviceId
    ? { deviceId: { exact: overrideDeviceId } }
    : { facingMode: currentFacingMode };

  const hdConstraints = {
    ...targetSource,
    width: isPortraitViewport ? { ideal: 1080, min: 720 } : { ideal: 1920, min: 720 },
    height: isPortraitViewport ? { ideal: 1440, min: 720 } : { ideal: 1080, min: 720 },
    frameRate: { ideal: 30, max: 60 }
  };

  const fallbackVideoConstraints = {
    ...targetSource,
    width: isPortraitViewport ? { ideal: 1080 } : { ideal: 1920 },
    height: isPortraitViewport ? { ideal: 1440 } : { ideal: 1080 }
  };

  // Cấu hình âm thanh nâng cao sẵn sàng cho QuickTake (giữ track audio tắt cho đến khi quay)
  const audioConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: { ideal: 1 }
  };

  try {
    webcamStream = await navigator.mediaDevices.getUserMedia({
      video: hdConstraints,
      audio: audioConstraints
    });
  } catch (err) {
    console.warn('HD getUserMedia failed, trying standard HD fallback:', err.message);
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({
        video: fallbackVideoConstraints,
        audio: audioConstraints
      });
    } catch (e1) {
      try {
        webcamStream = await navigator.mediaDevices.getUserMedia({
          video: fallbackVideoConstraints,
          audio: false
        });
      } catch (e2) {
        try {
          webcamStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (e3) {
          showToast('Không thể mở camera webcam: ' + e3.message, 'error');
        }
      }
    }
  } finally {
    if (webcamStream) {
      webcamStream.getAudioTracks().forEach(t => { t.enabled = (webcamMode === 'video'); });
      const videoTrack = webcamStream.getVideoTracks()[0];
      if (videoTrack) {
        await applyOptimalCameraFocusAndQuality(videoTrack);
        await discoverUltraWideRearLens(videoTrack);
      }
      if (!isSub1ZoomSupported() && camZoom < 1) {
        camZoom = 1;
      }
      if (video) {
        video.muted = true;
        video.defaultMuted = true;
        video.volume = 0;
        video.srcObject = webcamStream;
        applyWebcamVideoTransform();
      }
    }
    syncZoomAvailabilityUI();
    isStartingWebcam = false;
    if (
      webcamStream &&
      !overrideDeviceId &&
      !cameraCapabilitiesState.hasSub1HwZoom &&
      cameraCapabilitiesState.ultraWideDeviceId &&
      currentFacingMode === 'environment' &&
      camZoom < 0.85 &&
      !cameraCapabilitiesState.usingUltraWideDevice
    ) {
      startWebcam(cameraCapabilitiesState.ultraWideDeviceId);
      return;
    }
    syncWebcamFlashState();
    if (camGestureEnabled && webcamStream) {
      startCameraHandGestureLoop();
    }
    if (activeWarpFilter !== 'none' && webcamStream) {
      startCameraFxLoop();
    }
    if (needsFaceTracking() && webcamStream) {
      startCameraFaceFilterLoop();
    }
  }
}

function getEffectiveFlipH() {
  // Cam trước mặc định soi gương (true); nhấn Lật ngang sẽ đảo trạng thái
  return currentFacingMode === 'user' ? !camFlipH : camFlipH;
}

function applyWebcamVideoTransform(withTransition = true) {
  const video = document.getElementById('webcam-video');
  const sx = getEffectiveFlipH() ? -1 : 1;
  const sy = camFlipV ? -1 : 1;
  const { hwZoom, digitalScale } = getCameraZoomBreakdown();
  if (cameraCapabilitiesState.supportsHwZoom) {
    scheduleApplyHardwareZoom(hwZoom);
  }
  if (video) {
    syncWebcamVideoLayout(video);
    const effectiveScale = digitalScale * streamPillarboxScale;
    video.style.transitionDuration = withTransition ? '150ms' : '0ms';
    video.style.transform = `translate(-50%, -50%) scale(${effectiveScale}) rotate(${camRotate}deg) scale(${sx}, ${sy})`;
  }

  const btnFlipH = document.getElementById('btn-cam-flip-h');
  const btnFlipV = document.getElementById('btn-cam-flip-v');
  const btnRotate = document.getElementById('btn-cam-rotate');
  const btnReset = document.getElementById('btn-cam-reset-transform');
  const rotateLabel = document.getElementById('webcam-rotate-label');
  const zoomLabel = document.getElementById('webcam-zoom-label');
  const badge = document.getElementById('webcam-transform-badge');

  if (btnFlipH) btnFlipH.classList.toggle('liquid-transform-active', camFlipH);
  if (btnFlipV) btnFlipV.classList.toggle('liquid-transform-active', camFlipV);
  if (btnRotate) btnRotate.classList.toggle('liquid-transform-active', camRotate !== 0);
  if (rotateLabel) rotateLabel.textContent = camRotate ? `Xoay ${camRotate}°` : 'Xoay 90°';

  const zoomFormatted = `${Number(camZoom.toFixed(1))}x`;
  if (zoomLabel) zoomLabel.textContent = zoomFormatted;

  document.querySelectorAll('.webcam-zoom-chip').forEach(chip => {
    const val = parseFloat(chip.dataset.zoom);
    const isMatch = Math.abs(camZoom - val) < 0.08;
    if (isMatch) {
      chip.className = "webcam-zoom-chip px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-black shadow transition";
    } else {
      chip.className = "webcam-zoom-chip px-2 py-0.5 rounded-full text-[10px] font-bold text-gray-200 hover:text-white transition";
    }
  });
  syncZoomAvailabilityUI();

  const hasTransform = camFlipH || camFlipV || camRotate !== 0 || Math.abs(camZoom - 1) > 0.02;
  if (btnReset) btnReset.classList.toggle('hidden', !hasTransform);

  if (badge) {
    const parts = [];
    if (camFlipH) parts.push('↔ Lật ngang');
    if (camFlipV) parts.push('↕ Lật dọc');
    if (camRotate) parts.push(`↻ ${camRotate}°`);
    if (Math.abs(camZoom - 1) > 0.02) parts.push(zoomFormatted);
    if (parts.length) {
      badge.textContent = parts.join(' • ');
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
}

function toggleWebcamFlipH() {
  camFlipH = !camFlipH;
  saveCameraState(CAMERA_STORAGE_KEYS.flipH, camFlipH ? 'true' : 'false');
  applyWebcamVideoTransform();
  try { navigator.vibrate?.(10); } catch (_) {}
}

function toggleWebcamFlipV() {
  camFlipV = !camFlipV;
  saveCameraState(CAMERA_STORAGE_KEYS.flipV, camFlipV ? 'true' : 'false');
  applyWebcamVideoTransform();
  try { navigator.vibrate?.(10); } catch (_) {}
}

function rotateWebcam() {
  camRotate = (camRotate + 90) % 360;
  saveCameraState(CAMERA_STORAGE_KEYS.rotate, String(camRotate));
  applyWebcamVideoTransform();
  try { navigator.vibrate?.(10); } catch (_) {}
}

function setWebcamZoom(val, withTransition = true) {
  const rawVal = Number(val) || 1;
  const sub1Ok = isSub1ZoomSupported();

  // Tránh đen viền khi camera không có ống kính 0.5x thực tế
  if (rawVal < 0.99 && !sub1Ok) {
    camZoom = 1;
    saveCameraState(CAMERA_STORAGE_KEYS.zoom, '1');
    applyWebcamVideoTransform(withTransition);
    if (withTransition && rawVal <= 0.6) {
      showToast('Camera hiện tại không có ống kính 0.5x, giữ khung hình rộng nhất (1x)', 'info');
    }
    return;
  }

  const minZoom = sub1Ok ? 0.5 : 1;
  const clamped = Math.max(minZoom, Math.min(3.0, rawVal));
  const nextZoom = Math.round(clamped * 100) / 100;

  // Chuyển qua ống kính góc siêu rộng nếu điện thoại tách 2 camera vật lý (Back Ultra Wide vs Wide)
  if (!cameraCapabilitiesState.hasSub1HwZoom && cameraCapabilitiesState.ultraWideDeviceId && currentFacingMode === 'environment') {
    const wantUltraWide = nextZoom < 0.85;
    if (wantUltraWide && !cameraCapabilitiesState.usingUltraWideDevice && !isStartingWebcam) {
      camZoom = nextZoom;
      saveCameraState(CAMERA_STORAGE_KEYS.zoom, String(camZoom));
      startWebcam(cameraCapabilitiesState.ultraWideDeviceId);
      return;
    }
    if (!wantUltraWide && cameraCapabilitiesState.usingUltraWideDevice && !isStartingWebcam) {
      camZoom = nextZoom;
      saveCameraState(CAMERA_STORAGE_KEYS.zoom, String(camZoom));
      startWebcam(cameraCapabilitiesState.wideDeviceId || null);
      return;
    }
  }

  camZoom = nextZoom;
  saveCameraState(CAMERA_STORAGE_KEYS.zoom, String(camZoom));
  applyWebcamVideoTransform(withTransition);
}

function cycleWebcamZoom() {
  const levels = isSub1ZoomSupported() ? [0.5, 1, 1.5, 2, 3] : [1, 1.5, 2, 3];
  let nextIdx = levels.findIndex(v => v > camZoom + 0.05);
  if (nextIdx === -1) nextIdx = 0;
  setWebcamZoom(levels[nextIdx], true);
  try { navigator.vibrate?.(10); } catch (_) {}
}

function initCameraZoomGestures() {
  const viewfinder = document.getElementById('webcam-viewfinder');
  if (!viewfinder) return;

  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let isPinching = false;
  let lastPinchAt = 0;

  const getTouchDist = (t1, t2) => Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

  // Chạm vào khung ngắm để lấy nét (Tap-to-Focus)
  viewfinder.addEventListener('click', (e) => {
    if (isPinching || (Date.now() - lastPinchAt < 350)) return;
    if (e.target.closest('button, input, a, #webcam-photo-preview-overlay, #webcam-recorded-preview-overlay, #webcam-zoom-pills')) return;
    if (!webcamStream) return;
    const rect = viewfinder.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    showFocusRingAt(relX, relY);

    let normX = rect.width ? relX / rect.width : 0.5;
    let normY = rect.height ? relY / rect.height : 0.5;
    if (getEffectiveFlipH()) normX = 1 - normX;
    if (camFlipV) normY = 1 - normY;
    triggerCameraRefocus(normX, normY);
    try { navigator.vibrate?.(8); } catch (_) {}
  });

  viewfinder.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      isPinching = true;
      lastPinchAt = Date.now();
      pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
      pinchStartZoom = camZoom;
    }
  }, { passive: true });

  viewfinder.addEventListener('touchmove', (e) => {
    if (!isPinching || e.touches.length !== 2 || !pinchStartDist) return;
    e.preventDefault();
    lastPinchAt = Date.now();
    const dist = getTouchDist(e.touches[0], e.touches[1]);
    const ratio = dist / pinchStartDist;
    setWebcamZoom(pinchStartZoom * ratio, false);
  }, { passive: false });

  viewfinder.addEventListener('touchend', (e) => {
    if (isPinching && e.touches.length < 2) {
      isPinching = false;
      lastPinchAt = Date.now();
      pinchStartDist = 0;
      applyWebcamVideoTransform(true);
    }
  }, { passive: true });

  // Safari iOS native gesture events fallback
  let gestureBaseZoom = 1;
  viewfinder.addEventListener('gesturestart', (e) => {
    e.preventDefault();
    lastPinchAt = Date.now();
    gestureBaseZoom = camZoom;
  }, { passive: false });
  viewfinder.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    lastPinchAt = Date.now();
    setWebcamZoom(gestureBaseZoom * e.scale, false);
  }, { passive: false });
  viewfinder.addEventListener('gestureend', (e) => {
    e.preventDefault();
    lastPinchAt = Date.now();
    applyWebcamVideoTransform(true);
  }, { passive: false });

  // Desktop mouse wheel / trackpad pinch zoom inside viewfinder
  viewfinder.addEventListener('wheel', (e) => {
    // Chỉ chặn scroll khi đang thao tác zoom trong viewfinder
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.1 : -0.1;
    setWebcamZoom(camZoom + step, false);
  }, { passive: false });
}

function resetWebcamTransform() {
  camFlipH = false;
  camFlipV = false;
  camRotate = 0;
  saveCameraState(CAMERA_STORAGE_KEYS.flipH, 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.flipV, 'false');
  saveCameraState(CAMERA_STORAGE_KEYS.rotate, '0');
  setWebcamZoom(1, true);
  showToast('Đã đưa góc camera về mặc định', 'info');
}

function disableScreenFlash() {
  document.body.classList.remove('screen-flash-active', 'screen-flash-pulse');
}

async function syncWebcamFlashState() {
  const btn = document.getElementById('btn-webcam-flash');
  const dot = document.getElementById('flash-status-dot');

  if (btn) {
    btn.classList.toggle('flash-on', camFlashEnabled);
  }
  if (dot) {
    dot.classList.toggle('hidden', !camFlashEnabled);
  }

  // Cam trước -> Sáng toàn màn hình (Screen Flash) để quay/chụp mà vẫn thấy rõ cam & nút
  if (camFlashEnabled && activeTab === 'post' && currentUploadMode === 'webcam' && currentFacingMode === 'user') {
    document.body.classList.add('screen-flash-active');
  } else {
    disableScreenFlash();
  }

  // Cam sau -> Thử bật đèn Torch phần cứng nếu thiết bị hỗ trợ
  if (webcamStream) {
    const videoTrack = webcamStream.getVideoTracks()[0];
    if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
      try {
        const caps = videoTrack.getCapabilities();
        if (caps && 'torch' in caps) {
          await videoTrack.applyConstraints({
            advanced: [{ torch: Boolean(camFlashEnabled && currentFacingMode === 'environment') }]
          });
        }
      } catch (_) {}
    }
  }
}

async function toggleWebcamFlash() {
  camFlashEnabled = !camFlashEnabled;
  saveCameraState(CAMERA_STORAGE_KEYS.flash, camFlashEnabled ? 'true' : 'false');
  await syncWebcamFlashState();
  try { navigator.vibrate?.(12); } catch (_) {}
  if (camFlashEnabled) {
    showToast(
      currentFacingMode === 'user'
        ? 'Đã bật Flash màn hình (Cam trước)'
        : 'Đã bật Flash Camera sau',
      'info'
    );
  } else {
    showToast('Đã tắt Flash', 'info');
  }
}

function toggleCameraFullscreen(forceState = null, options = {}) {
  const { persist = true, skipIcons = false } = options;
  const zone = document.getElementById('webcam-zone');
  const btn = document.getElementById('btn-camera-fullscreen');
  if (!zone) return;

  isCameraTrueFullscreen = forceState !== null ? Boolean(forceState) : !isCameraTrueFullscreen;
  if (persist) {
    saveState(LOCKET_STORAGE_KEYS.cameraFullscreen, isCameraTrueFullscreen ? 'true' : 'false');
  }
  zone.classList.toggle('camera-true-fullscreen', isCameraTrueFullscreen);

  if (btn) {
    btn.innerHTML = isCameraTrueFullscreen
      ? `<i data-lucide="minimize-2" class="w-4 h-4 text-amber-300"></i>`
      : `<i data-lucide="maximize-2" class="w-4 h-4"></i>`;
    btn.title = isCameraTrueFullscreen ? 'Thu nhỏ màn hình camera' : 'Phóng to toàn màn hình';
    if (!skipIcons) lucide.createIcons();
  }

  requestAnimationFrame(() => syncAllLiquidIndicators(true));
}

function scrollToPostComposer() {
  if (isCameraTrueFullscreen) {
    toggleCameraFullscreen(false);
  }
  const composer = document.getElementById('post-composer-section');
  if (composer) {
    composer.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  setTimeout(() => {
    const input = document.getElementById('post-caption-input');
    if (input) input.focus({ preventScroll: true });
  }, 350);
}

function syncQuickCaption(val) {
  const mainInput = document.getElementById('post-caption-input');
  if (mainInput && mainInput.value !== val) {
    mainInput.value = val;
    updateLivePreview();
  }
}

function retakeWebcamPhoto() {
  window.capturedWebcamBase64 = null;
  const overlay = document.getElementById('webcam-photo-preview-overlay');
  const quickCap = document.getElementById('quick-photo-caption');
  const liveControls = document.getElementById('webcam-live-controls');
  const transformBar = document.getElementById('webcam-transform-bar');
  if (overlay) overlay.classList.add('hidden');
  if (quickCap) quickCap.value = '';
  if (liveControls) liveControls.classList.remove('hidden');
  if (transformBar) transformBar.classList.remove('hidden');
  syncCameraGridAndTimerUI();
}

async function flipWebcam() {
  currentFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
  saveCameraState(CAMERA_STORAGE_KEYS.facingMode, currentFacingMode);
  showToast(`Đang chuyển camera sang ${currentFacingMode === 'user' ? 'Trước (Selfie)' : 'Sau'}...`, 'info');
  await startWebcam();
}

function stopWebcam() {
  disableScreenFlash();
  cancelCameraCountdown();
  stopCameraHandGestureLoop();
  stopCameraFaceFilterLoop();
  stopCameraFxLoop();
  if (isFilterDrawerOpen) closeCameraEffectsSheet();
  if (hwZoomTimer) {
    clearTimeout(hwZoomTimer);
    hwZoomTimer = null;
  }
  if (focusRingTimeout) {
    clearTimeout(focusRingTimeout);
    focusRingTimeout = null;
  }
  lastAppliedHwZoom = null;
  streamPillarboxScale = 1;
  activeStreamScanToken++;
  if (recordingCanvasAnimId) {
    cancelAnimationFrame(recordingCanvasAnimId);
    recordingCanvasAnimId = null;
  }
  if (recordingCanvasStream) {
    recordingCanvasStream.getTracks().forEach(t => t.stop());
    recordingCanvasStream = null;
  }
  if (recordingTimer) {
    clearInterval(recordingTimer);
    recordingTimer = null;
  }
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    try { mediaRecorder.stop(); } catch (_) {}
  }
  if (webcamStream) {
    webcamStream.getTracks().forEach(track => track.stop());
    webcamStream = null;
  }
  const previewVideo = document.getElementById('webcam-recorded-video');
  if (previewVideo) {
    previewVideo.pause();
    previewVideo.src = '';
  }
}

function drawTransformedSquareFrame(ctx, video, size) {
  const vw = video.videoWidth || 1080;
  const vh = video.videoHeight || 1080;
  const fxCanvas = (activeWarpFilter !== 'none') ? renderWebglFxFrame(video) : null;

  if (fxCanvas) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fxCanvas, 0, 0, size, size);
    ctx.restore();
  } else {
    const baseCrop = Math.min(vw, vh);
    const srcX = (vw - baseCrop) / 2;
    const srcY = (vh - baseCrop) / 2;
    const { digitalScale } = getCameraZoomBreakdown();
    const safeScale = Math.max(1, digitalScale) * streamPillarboxScale;
    const colorMeta = getColorFilterMeta(activeColorFilter);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    ctx.scale(safeScale, safeScale);
    ctx.rotate((camRotate * Math.PI) / 180);
    ctx.scale(getEffectiveFlipH() ? -1 : 1, camFlipV ? -1 : 1);
    if (colorMeta.cssFilter && colorMeta.cssFilter !== 'none' && 'filter' in ctx) {
      ctx.filter = colorMeta.cssFilter;
    }
    ctx.drawImage(video, srcX, srcY, baseCrop, baseCrop, -size / 2, -size / 2, size, size);
    if ('filter' in ctx) ctx.filter = 'none';
    ctx.restore();

    drawColorPostEffects(ctx, size, activeColorFilter);
  }

  if (activeFaceFilter !== 'none' && lastSmoothedFaceLandmarks) {
    renderFaceArOverlay(ctx, size, vw, vh, lastSmoothedFaceLandmarks, activeFaceFilter);
  }
}

function captureWebcamSnapshot() {
  const video = document.getElementById('webcam-video');
  if (!video || !video.videoWidth) {
    showToast('Camera chưa sẵn sàng, vui lòng đợi giây lát...', 'error');
    return;
  }

  // Nếu bật flash màn hình cam trước -> tăng sáng tức thời khi bấm chụp
  if (camFlashEnabled && currentFacingMode === 'user') {
    document.body.classList.add('screen-flash-pulse');
    setTimeout(() => document.body.classList.remove('screen-flash-pulse'), 280);
  }

  const canvas = document.getElementById('webcam-canvas') || document.createElement('canvas');
  const nativeSquare = Math.min(video.videoWidth || 1080, video.videoHeight || 1080);
  const outSize = nativeSquare >= 1080 ? 1080 : Math.max(720, nativeSquare);
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  drawTransformedSquareFrame(ctx, video, outSize);

  const base64 = canvas.toDataURL('image/jpeg', 0.95);
  
  // Hiệu ứng chớp shutter mượt mà như Camera iOS
  const flashEl = document.getElementById('webcam-flash-overlay');
  if (flashEl) {
    flashEl.classList.remove('animate-shutter-flash');
    void flashEl.offsetWidth;
    flashEl.classList.add('animate-shutter-flash');
  }
  try { navigator.vibrate?.(15); } catch (_) {}

  // Hiển thị ngay trên preview overlay của Camera Stage
  const photoOverlay = document.getElementById('webcam-photo-preview-overlay');
  const capturedImg = document.getElementById('webcam-captured-img');
  const liveControls = document.getElementById('webcam-live-controls');
  const transformBar = document.getElementById('webcam-transform-bar');
  const quickCap = document.getElementById('quick-photo-caption');
  const mainCap = document.getElementById('post-caption-input');

  if (capturedImg) capturedImg.src = base64;
  if (quickCap && mainCap) quickCap.value = mainCap.value || '';
  if (photoOverlay) photoOverlay.classList.remove('hidden');
  if (liveControls) liveControls.classList.add('hidden');
  if (transformBar) transformBar.classList.add('hidden');
  syncCameraGridAndTimerUI();

  // Hiển thị lên Live Preview Phone Mockup
  const liveImg = document.getElementById('live-preview-img');
  const liveVideo = document.getElementById('live-preview-video');
  const defaultOverlay = document.getElementById('live-preview-default-overlay');
  if (defaultOverlay) defaultOverlay.classList.add('hidden');
  if (liveVideo) liveVideo.classList.add('hidden');
  if (liveImg) {
    liveImg.classList.remove('hidden');
    liveImg.src = base64;
    liveImg.classList.remove('opacity-60');
  }

  window.capturedWebcamBase64 = base64;
  selectedFile = null;
  const label = document.getElementById('selected-file-label');
  if (label) {
    label.textContent = `✓ Đã chụp từ Camera (${currentFacingMode === 'user' ? 'Trước' : 'Sau'})`;
    label.classList.remove('hidden');
  }
  showToast('Đã chụp ảnh! Bạn có thể gửi ngay hoặc tùy chỉnh 158 Presets.', 'success');
}
const captureWebcam = captureWebcamSnapshot;

// iPhone-Style QuickTake: Tap to snap, Hold >= 320ms to switch to Video & Record while held
function initPhotoShutterHoldGesture() {
  const snapBtn = document.getElementById('btn-webcam-photo-snap');
  if (!snapBtn) return;

  let holdTimer = null;
  let activeMode = null; // 'touch' | 'mouse'
  let activeTouchId = null;
  let lastTouchTimestamp = 0;

  const clearTimerOnly = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    snapBtn.style.transform = '';
  };

  const beginPress = (mode, touchId = null) => {
    if (webcamMode !== 'photo') return;
    if (activeMode !== null || isQuickTakeHolding) return;
    clearTimerOnly();
    activeMode = mode;
    activeTouchId = touchId;
    snapBtn.style.transform = 'scale(0.92)';

    holdTimer = setTimeout(() => {
      if (activeMode === null) return;
      if (!webcamStream) {
        activeMode = null;
        activeTouchId = null;
        clearTimerOnly();
        showToast('Camera chưa sẵn sàng!', 'error');
        return;
      }

      isQuickTakeHolding = true;
      holdTimer = null;
      snapBtn.style.transform = '';
      try { navigator.vibrate?.(22); } catch (_) {}

      // Chuyển UI chế độ sang Video nhưng giữ nguyên nút hiện tại biến hình thành nút quay đỏ để không làm đứt touch/pointer
      setWebcamMode('video', { persist: true, immediateIndicator: false, keepRecording: true, skipIcons: true });
      startWebcamRecording();
    }, 320);
  };

  const endPress = (mode, shouldTapCapture = true) => {
    if (isQuickTakeHolding) {
      if (mode && activeMode && mode !== activeMode) return;
      isQuickTakeHolding = false;
      activeMode = null;
      activeTouchId = null;
      clearTimerOnly();
      snapBtn.classList.remove('quicktake-recording');
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        stopWebcamRecording(true);
      }
      applyWebcamModeVisual(webcamMode, true);
      return;
    }

    if (activeMode !== mode) return;
    activeMode = null;
    activeTouchId = null;
    clearTimerOnly();
    if (shouldTapCapture && webcamMode === 'photo') {
      triggerPhotoShutterAction();
    }
  };

  // Touch events (iOS Safari / Android Chrome - dùng preventDefault() ở touchstart để chặn hoàn toàn gesture hủy/bôi đen)
  snapBtn.addEventListener('touchstart', (e) => {
    if (webcamMode !== 'photo') return;
    e.preventDefault();
    lastTouchTimestamp = Date.now();
    const touch = e.changedTouches[0];
    beginPress('touch', touch ? touch.identifier : null);
  }, { passive: false });

  window.addEventListener('touchend', (e) => {
    if (activeMode !== 'touch' && !isQuickTakeHolding) return;
    if (activeTouchId !== null) {
      const matched = Array.from(e.changedTouches).some(t => t.identifier === activeTouchId);
      if (!matched) return;
    }
    endPress('touch', true);
  }, { passive: true });

  window.addEventListener('touchcancel', (e) => {
    if (activeMode !== 'touch') return;
    if (activeTouchId !== null) {
      const matched = Array.from(e.changedTouches).some(t => t.identifier === activeTouchId);
      if (!matched) return;
    }
    endPress('touch', false);
  }, { passive: true });

  // Mouse events (Desktop)
  snapBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (Date.now() - lastTouchTimestamp < 700) return;
    if (webcamMode !== 'photo') return;
    e.preventDefault();
    beginPress('mouse', null);
  });

  window.addEventListener('mouseup', () => {
    if (activeMode !== 'mouse') return;
    endPress('mouse', true);
  });

  snapBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (webcamMode === 'photo') triggerPhotoShutterAction();
    }
  });
}

// Video Recording Methods
function formatTimerSec(totalSec) {
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min < 10 ? '0' + min : min}:${sec < 10 ? '0' + sec : sec}`;
}

function toggleWebcamRecording() {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    stopWebcamRecording(true);
  } else if (isCountdownActive) {
    cancelCameraCountdown();
    showToast('Đã hủy hẹn giờ quay', 'info');
  } else if (camTimerSeconds > 0) {
    startCameraCountdown('video');
  } else {
    startWebcamRecording();
  }
}

function startWebcamRecording() {
  if (!webcamStream) {
    showToast('Camera chưa sẵn sàng!', 'error');
    return;
  }

  // Bật lại micro để thu âm khi bắt đầu quay
  webcamStream.getAudioTracks().forEach(track => { track.enabled = true; });
  const miniPhotoBtn = document.getElementById('btn-switch-to-photo-mini');
  if (miniPhotoBtn) miniPhotoBtn.classList.add('hidden');

  // Quay qua Canvas để giữ đúng khung vuông 1:1 sắc nét, hiệu ứng lật/xoay/zoom đồng bộ preview
  const videoEl = document.getElementById('webcam-video');
  let targetStream = webcamStream;
  const { digitalScale } = getCameraZoomBreakdown();
  const isNonSquare = Boolean(videoEl && videoEl.videoWidth && videoEl.videoHeight && videoEl.videoWidth !== videoEl.videoHeight);
  const needsCanvasTransform = Boolean(
    camFlipH || camFlipV || camRotate !== 0 || digitalScale !== 1 ||
    currentFacingMode === 'user' || isNonSquare ||
    activeFaceFilter !== 'none' || activeColorFilter !== 'none' || activeWarpFilter !== 'none'
  );

  if (needsCanvasTransform && videoEl && typeof HTMLCanvasElement.prototype.captureStream === 'function') {
    const recCanvas = document.getElementById('webcam-canvas') || document.createElement('canvas');
    const nativeSquare = Math.min(videoEl.videoWidth || 1080, videoEl.videoHeight || 1080);
    const size = nativeSquare >= 1080 ? 1080 : Math.max(720, nativeSquare);
    recCanvas.width = size;
    recCanvas.height = size;
    const recCtx = recCanvas.getContext('2d');

    const drawLoop = () => {
      if (videoEl.readyState >= 2) {
        drawTransformedSquareFrame(recCtx, videoEl, size);
      }
      recordingCanvasAnimId = requestAnimationFrame(drawLoop);
    };
    if (recordingCanvasAnimId) cancelAnimationFrame(recordingCanvasAnimId);
    drawLoop();

    const canvasStream = recCanvas.captureStream(30);
    recordingCanvasStream = canvasStream;
    targetStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...webcamStream.getAudioTracks()
    ]);
  }

  let mimeType = 'video/webm;codecs=vp8,opus';
  if (window.MediaRecorder) {
    if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')) {
      mimeType = 'video/mp4;codecs=avc1,mp4a.40.2';
    } else if (MediaRecorder.isTypeSupported('video/mp4')) {
      mimeType = 'video/mp4';
    } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      mimeType = 'video/webm;codecs=vp9,opus';
    } else if (MediaRecorder.isTypeSupported('video/webm')) {
      mimeType = 'video/webm';
    }
  }

  try {
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(targetStream, {
      mimeType,
      videoBitsPerSecond: 6000000,
      audioBitsPerSecond: 128000
    });
  } catch (err) {
    try {
      mediaRecorder = new MediaRecorder(targetStream, { mimeType });
    } catch (e2) {
      try {
        mediaRecorder = new MediaRecorder(targetStream);
      } catch (e3) {
        showToast('Trình duyệt không hỗ trợ quay video từ webcam: ' + e3.message, 'error');
        return;
      }
    }
  }

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      recordedChunks.push(e.data);
    }
  };

  mediaRecorder.onstop = () => {
    handleRecordingFinished();
  };

  mediaRecorder.start(100);
  recordingSeconds = 0;
  const targetDuration = isQuickTakeHolding ? MAX_RECORDING_SECONDS : Math.min(MAX_RECORDING_SECONDS, Math.max(5, camRecordDuration || 30));
  const targetFormatted = formatTimerSec(targetDuration);

  // Update UI to recording state
  const statusBadge = document.getElementById('webcam-record-status');
  const timerText = document.getElementById('webcam-record-timer');
  const progressBar = document.getElementById('webcam-record-progress');
  const recordBtnText = document.getElementById('btn-webcam-record-text');
  const recordIcon = document.getElementById('webcam-record-icon');

  if (statusBadge) statusBadge.classList.remove('hidden');
  if (timerText) timerText.textContent = `00:00 / ${targetFormatted}`;
  if (progressBar) {
    progressBar.classList.remove('hidden');
    progressBar.style.width = '0%';
  }
  if (recordBtnText) recordBtnText.textContent = 'Dừng quay (00:00)';
  if (recordIcon) {
    recordIcon.className = 'w-7 h-7 rounded-lg bg-gradient-to-br from-rose-500 to-red-600 shadow-[0_0_20px_rgba(244,63,94,0.85)] animate-pulse transition-all duration-200';
  }

  if (recordingTimer) clearInterval(recordingTimer);
  recordingTimer = setInterval(() => {
    recordingSeconds++;
    const formatted = formatTimerSec(recordingSeconds);
    
    if (timerText) timerText.textContent = `${formatted} / ${targetFormatted}`;
    if (recordBtnText) recordBtnText.textContent = `Dừng quay (${formatted})`;
    if (progressBar) {
      const pct = Math.min(100, (recordingSeconds / targetDuration) * 100);
      progressBar.style.width = `${pct}%`;
    }

    if (recordingSeconds >= targetDuration) {
      stopWebcamRecording(true);
    }
  }, 1000);
}

function stopWebcamRecording(shouldSave = true) {
  if (isQuickTakeHolding) {
    isQuickTakeHolding = false;
    const snapBtn = document.getElementById('btn-webcam-photo-snap');
    if (snapBtn) snapBtn.classList.remove('quicktake-recording');
    applyWebcamModeVisual(webcamMode, true);
  }
  if (recordingCanvasAnimId) {
    cancelAnimationFrame(recordingCanvasAnimId);
    recordingCanvasAnimId = null;
  }
  if (recordingCanvasStream) {
    recordingCanvasStream.getTracks().forEach(t => t.stop());
    recordingCanvasStream = null;
  }
  if (recordingTimer) {
    clearInterval(recordingTimer);
    recordingTimer = null;
  }

  const statusBadge = document.getElementById('webcam-record-status');
  const progressBar = document.getElementById('webcam-record-progress');
  const recordBtnText = document.getElementById('btn-webcam-record-text');
  const recordIcon = document.getElementById('webcam-record-icon');

  if (statusBadge) statusBadge.classList.add('hidden');
  if (progressBar) progressBar.classList.add('hidden');
  if (recordBtnText) recordBtnText.textContent = 'Bắt đầu quay';
  if (recordIcon) {
    recordIcon.className = 'w-10 h-10 rounded-full bg-gradient-to-br from-rose-500 to-red-600 shadow-[0_0_20px_rgba(244,63,94,0.8)] transition-all duration-200';
  }
  const miniPhotoBtn = document.getElementById('btn-switch-to-photo-mini');
  if (miniPhotoBtn && webcamMode === 'video') miniPhotoBtn.classList.remove('hidden');

  if (mediaRecorder && mediaRecorder.state === 'recording') {
    if (!shouldSave) {
      mediaRecorder.ondataavailable = null;
      mediaRecorder.onstop = null;
    }
    mediaRecorder.stop();
  }
}

function handleRecordingFinished() {
  if (!recordedChunks.length) {
    showToast('Video không có dữ liệu, vui lòng thử lại.', 'error');
    return;
  }

  // Tắt tạm thời live microphone của webcamStream để tránh mic thu tiếng từ loa khi phát video xem lại
  if (webcamStream) {
    webcamStream.getAudioTracks().forEach(track => { track.enabled = false; });
  }

  const mime = (mediaRecorder && mediaRecorder.mimeType) ? mediaRecorder.mimeType : 'video/webm';
  const blob = new Blob(recordedChunks, { type: mime });
  recordedVideoBlob = blob;

  // Show in viewfinder preview overlay
  const previewOverlay = document.getElementById('webcam-recorded-preview-overlay');
  const previewVideo = document.getElementById('webcam-recorded-video');
  const liveControls = document.getElementById('webcam-live-controls');

  if (previewVideo) {
    previewVideo.muted = true;
    previewVideo.defaultMuted = true;
    previewVideo.src = URL.createObjectURL(blob);
    previewVideo.play().catch(() => {});
    const btnAudio = document.getElementById('btn-toggle-webcam-audio');
    if (btnAudio) {
      btnAudio.innerHTML = `<i data-lucide="volume-x" class="w-4 h-4 text-amber-400"></i>`;
      lucide.createIcons();
    }
  }
  if (previewOverlay) previewOverlay.classList.remove('hidden');
  if (liveControls) liveControls.classList.add('hidden');
  const transformBar = document.getElementById('webcam-transform-bar');
  if (transformBar) transformBar.classList.add('hidden');
  syncCameraGridAndTimerUI();

  confirmWebcamRecording(false);
}

function toggleWebcamRecordedAudio() {
  const vid = document.getElementById('webcam-recorded-video');
  const btn = document.getElementById('btn-toggle-webcam-audio');
  if (!vid) return;

  vid.muted = !vid.muted;
  if (btn) {
    btn.innerHTML = vid.muted 
      ? `<i data-lucide="volume-x" class="w-4 h-4 text-amber-400"></i>` 
      : `<i data-lucide="volume-2" class="w-4 h-4 text-amber-400"></i>`;
    lucide.createIcons();
  }
  showToast(vid.muted ? 'Đã tắt tiếng video xem lại' : 'Đã bật tiếng video xem lại', 'info');
}

function retakeWebcamRecording() {
  recordedVideoBlob = null;
  const previewOverlay = document.getElementById('webcam-recorded-preview-overlay');
  const previewVideo = document.getElementById('webcam-recorded-video');
  const liveControls = document.getElementById('webcam-live-controls');

  if (previewVideo) {
    previewVideo.pause();
    previewVideo.src = '';
  }
  if (previewOverlay) previewOverlay.classList.add('hidden');
  if (liveControls) liveControls.classList.remove('hidden');
  const transformBar = document.getElementById('webcam-transform-bar');
  if (transformBar) transformBar.classList.remove('hidden');
  syncCameraGridAndTimerUI();

  // Mở lại microphone khi người dùng muốn quay lại
  if (webcamStream) {
    webcamStream.getAudioTracks().forEach(track => { track.enabled = true; });
  }
}

function confirmWebcamRecording(showSuccessToast = true) {
  if (!recordedVideoBlob) return;

  const ext = recordedVideoBlob.type.includes('mp4') ? 'mp4' : 'webm';
  const file = new File([recordedVideoBlob], `webcam_moment_${Date.now()}.${ext}`, {
    type: recordedVideoBlob.type || 'video/webm'
  });

  selectedFile = file;
  window.capturedWebcamBase64 = null;

  // Cập nhật Live Preview
  const liveImg = document.getElementById('live-preview-img');
  const liveVideo = document.getElementById('live-preview-video');
  const defaultOverlay = document.getElementById('live-preview-default-overlay');

  if (defaultOverlay) defaultOverlay.classList.add('hidden');
  if (liveImg) liveImg.classList.add('hidden');
  if (liveVideo) {
    liveVideo.classList.remove('hidden');
    liveVideo.src = URL.createObjectURL(recordedVideoBlob);
    liveVideo.muted = true;
    liveVideo.play().catch(() => {});
  }

  const label = document.getElementById('selected-file-label');
  if (label) {
    label.textContent = `✓ Đã quay video từ Webcam (${recordingSeconds}s). Sẵn sàng đăng!`;
    label.classList.remove('hidden');
  }

  if (showSuccessToast) {
    showToast(`Đã chọn video webcam (${recordingSeconds}s)! Hãy chọn preset & bấm Đăng.`, 'success');
    scrollToPostComposer();
  }
}

// Audience & Specific Friends Selection
async function handleAudienceChange(value) {
  const box = document.getElementById('friends-selector-box');
  if (!box) return;
  if (value === 'select') {
    box.classList.remove('hidden');
    await loadFriendsForAudience();
  } else {
    box.classList.add('hidden');
  }
}

async function loadFriendsForAudience() {
  const listEl = document.getElementById('post-friends-list');
  if (!listEl) return;

  if (cachedAudienceFriends.length > 0) {
    renderAudienceFriendsList(cachedAudienceFriends);
    return;
  }

  listEl.innerHTML = `<div class="text-xs text-gray-500 py-3 text-center col-span-full">Đang tải danh sách bạn bè...</div>`;
  const res = await apiFetch('/api/locket/friends');
  if (res && res.success && res.data) {
    cachedAudienceFriends = res.data;
    renderAudienceFriendsList(cachedAudienceFriends);
  } else {
    listEl.innerHTML = `<div class="text-xs text-rose-400 py-3 text-center col-span-full">Không thể tải bạn bè để chọn.</div>`;
  }
}

function renderAudienceFriendsList(friends) {
  const listEl = document.getElementById('post-friends-list');
  if (!listEl) return;

  if (!friends || friends.length === 0) {
    listEl.innerHTML = `<div class="text-xs text-gray-500 py-3 text-center col-span-full">Bạn chưa có bạn bè Locket nào.</div>`;
    return;
  }

  listEl.innerHTML = friends.map(f => {
    const name = (f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : f.username) || 'Bạn bè';
    const uid = f.uid || f.id;
    const avatar = f.profile_picture_url || DEFAULT_AVATAR;
    return `
      <label class="p-2.5 rounded-xl bg-obsidian-900 border border-white/[0.08] hover:border-amber-500/40 flex items-center gap-2.5 cursor-pointer transition select-none">
        <input type="checkbox" name="post-recipient-friend" value="${uid}" onchange="updateSelectedFriendsCount()" class="rounded border-gray-600 text-amber-500 focus:ring-amber-400">
        <img src="${avatar}" class="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0">
        <div class="truncate">
          <p class="text-xs font-semibold text-gray-200 truncate leading-tight">${escapeHtml(name)}</p>
          <p class="text-[10px] text-amber-400 font-mono truncate leading-tight">@${f.username || 'user'}</p>
        </div>
      </label>
    `;
  }).join('');
  updateSelectedFriendsCount();
}

function updateSelectedFriendsCount() {
  const checked = document.querySelectorAll('input[name="post-recipient-friend"]:checked');
  const countEl = document.getElementById('selected-friends-count');
  if (countEl) countEl.textContent = checked.length;
}

function toggleSelectAllFriends() {
  const cbs = document.querySelectorAll('input[name="post-recipient-friend"]');
  const allChecked = Array.from(cbs).length > 0 && Array.from(cbs).every(cb => cb.checked);
  cbs.forEach(cb => cb.checked = !allChecked);
  const btn = document.getElementById('btn-toggle-all-friends');
  if (btn) btn.textContent = !allChecked ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
  updateSelectedFriendsCount();
}

async function submitMomentPost() {
  const isCustom = document.getElementById('custom-gradient-toggle').checked;
  const caption = document.getElementById('post-caption-input').value.trim();
  const audience = (document.querySelector('input[name="audience"]:checked') || {}).value || 'all';

  if (!selectedFile && !window.capturedWebcamBase64) {
    showToast('Vui lòng chọn file ảnh/video hoặc chụp ảnh từ webcam', 'error');
    return;
  }

  const btn = document.getElementById('btn-submit-post');
  btn.disabled = true;
  btn.innerHTML = `<div class="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"></div><span>ĐANG XỬ LÝ & ĐĂNG MEDIA LÊN LOCKET...</span>`;

  try {
    const formData = new FormData();
    if (selectedFile) {
      formData.append('file', selectedFile);
    } else if (window.capturedWebcamBase64) {
      formData.append('webcamImage', window.capturedWebcamBase64);
    }

    formData.append('caption', caption);
    formData.append('isPrivate', audience === 'self');

    if (audience === 'select') {
      const selectedUids = Array.from(document.querySelectorAll('input[name="post-recipient-friend"]:checked')).map(cb => cb.value);
      if (selectedUids.length === 0) {
        showToast('Vui lòng chọn ít nhất 1 người bạn để gửi khoảnh khắc!', 'error');
        btn.disabled = false;
        btn.innerHTML = `<i data-lucide="rocket" class="w-5 h-5"></i><span>ĐĂNG KHOẢNH KHẮC LÊN LOCKET NGAY</span>`;
        lucide.createIcons();
        return;
      }
      formData.append('recipients', JSON.stringify(selectedUids));
    }

    let finalCaption = caption;
    if (isCustom) {
      formData.append('noteType', 'standard');
      formData.append('colors', JSON.stringify([
        document.getElementById('custom-color-1').value,
        document.getElementById('custom-color-2').value
      ]));
      formData.append('textColor', document.getElementById('custom-text-color').value);
      formData.append('icon', document.getElementById('custom-emoji').value || '🚀');
    } else {
      const p = allPresets[selectedPresetKey] || {};
      formData.append('noteType', selectedPresetKey);
      if (p.colors && p.colors.length) formData.append('colors', JSON.stringify(p.colors));
      if (p.text_color) formData.append('textColor', p.text_color);
      if (p.icon) formData.append('icon', p.icon);
      if (!finalCaption && p.text) {
        finalCaption = p.text;
      }
    }
    formData.set('caption', finalCaption || '');

    if (selectedSpotifyTrack) {
      formData.append('spotifyTrack', JSON.stringify(selectedSpotifyTrack));
    }

    const token = localStorage.getItem('locket_jwt_token');
    const response = await fetch('/api/locket/moments/post', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });

    let res = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      res = await response.json();
    } else {
      const rawText = await response.text();
      if (response.status === 413) {
        throw new Error('Tệp video quá lớn (vượt quá dung lượng cho phép của máy chủ).');
      } else if (!response.ok) {
        throw new Error(`Máy chủ báo lỗi ${response.status}: ${response.statusText || 'Không xác định'}`);
      } else {
        try {
          res = JSON.parse(rawText);
        } catch (_) {
          throw new Error('Phản hồi từ máy chủ không hợp lệ.');
        }
      }
    }

    if (res && res.success) {
      showToast('Đã đăng khoảnh khắc lên Locket thành công! 🎉', 'success');
      selectedFile = null;
      window.capturedWebcamBase64 = null;
      lastAutoFilledCaption = null;
      document.getElementById('selected-file-label').classList.add('hidden');
      document.getElementById('post-caption-input').value = '';
      
      // Reset Live Preview về hero.jpeg và hiện lại overlay nhắc nhở
      const liveImg = document.getElementById('live-preview-img');
      const liveVideo = document.getElementById('live-preview-video');
      if (liveVideo) liveVideo.classList.add('hidden');
      if (liveImg) {
        liveImg.src = '/images/hero.jpeg';
        liveImg.classList.remove('hidden');
      }
      const defaultOverlay = document.getElementById('live-preview-default-overlay');
      if (defaultOverlay) defaultOverlay.classList.remove('hidden');

      if (selectedSpotifyTrack && typeof removeSpotifyTrack === 'function') {
        removeSpotifyTrack({ silent: true });
      }
      if (typeof retakeWebcamPhoto === 'function') {
        retakeWebcamPhoto();
      }
      if (typeof retakeWebcamRecording === 'function') {
        retakeWebcamRecording();
      }
      disableScreenFlash();
      if (isCameraTrueFullscreen) {
        toggleCameraFullscreen(false);
      }

      switchTab('feed');
    } else {
      showToast(res ? res.msg : 'Đăng khoảnh khắc thất bại', 'error');
    }
  } catch (err) {
    showToast('Lỗi khi đăng moment: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i data-lucide="rocket" class="w-5 h-5"></i><span>ĐĂNG KHOẢNH KHẮC LÊN LOCKET NGAY</span>`;
    lucide.createIcons();
  }
}

// ================= 6. TAB 3: BẠN BÈ & KẾT NỐI =================
async function loadFriends() {
  const container = document.getElementById('friends-grid-container');
  container.innerHTML = renderFriendsGridSkeleton(8);

  const res = await apiFetch('/api/locket/friends');
  if (!res || !res.success || !res.data) {
    container.innerHTML = `<div class="col-span-full py-12 text-center text-gray-500 text-xs">Không thể tải danh sách bạn bè.</div>`;
    return;
  }

  if (res.myInviteLink) {
    window.currentMyInviteLink = res.myInviteLink;
    const linkDisplay = document.getElementById('my-invite-link-display');
    if (linkDisplay) linkDisplay.textContent = res.myInviteLink;
  }

  const friends = res.data;
  document.getElementById('friends-count').textContent = friends.length;
  const camFriendsLabel = document.getElementById('camera-friends-count-label');
  if (camFriendsLabel) camFriendsLabel.textContent = `${friends.length} Bạn bè`;

  if (!friends.length) {
    container.innerHTML = `<div class="col-span-full py-12 text-center text-gray-500 text-xs">Chưa có bạn bè nào. Hãy gửi lời mời kết bạn ở ô phía trên!</div>`;
    return;
  }

  container.innerHTML = friends.map(f => `
    <div class="glass-panel p-4 rounded-3xl border border-white/[0.08] hover:border-amber-500/30 transition flex flex-col justify-between group">
      <div onclick="openUserProfile('${f.username || f.uid || f.id}')" class="flex items-center gap-3 mb-3 cursor-pointer" title="Nhấn để xem hồ sơ Discord">
        <img src="${f.profile_picture_url || '/images/locket.webp'}" class="w-12 h-12 rounded-full object-cover border border-amber-500/30 group-hover:scale-105 group-hover:border-amber-400 transition shrink-0" onerror="this.src=DEFAULT_AVATAR">
        <div class="truncate flex-1">
          <h4 class="text-xs font-bold text-white truncate group-hover:text-amber-400 transition">${f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : f.username}</h4>
          <p class="text-[11px] text-amber-400 font-mono truncate">@${f.username || 'user'}</p>
        </div>
        <button type="button" class="p-1 rounded-lg text-gray-500 group-hover:text-amber-400 transition" title="Xem hồ sơ">
          <i data-lucide="chevron-right" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/[0.06]">
        <button onclick="openUserProfile('${f.username || f.uid || f.id}')" class="px-2 py-1.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-amber-400 text-[10px] font-semibold text-gray-300 hover:text-white flex items-center justify-center gap-1 transition">
          <i data-lucide="user" class="w-3 h-3 text-amber-400"></i>
          <span>Hồ sơ</span>
        </button>
        <button onclick="viewFriendMoments('${f.uid || f.id}')" class="px-2 py-1.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-amber-400 text-[10px] font-semibold text-gray-300 hover:text-white flex items-center justify-center gap-1 transition">
          <i data-lucide="image" class="w-3 h-3 text-amber-400"></i>
          <span>Moments</span>
        </button>
        <button onclick="openChatWithAuthor('${f.uid || f.id}', '${f.first_name || f.username}', '${f.profile_picture_url || ''}', '${f.username || ''}')" class="px-2 py-1.5 rounded-xl bg-obsidian-850 border border-white/10 hover:border-amber-400 text-[10px] font-semibold text-gray-300 hover:text-white flex items-center justify-center gap-1 transition">
          <i data-lucide="message-circle" class="w-3 h-3 text-amber-400"></i>
          <span>Chat</span>
        </button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

async function sendFriendRequest() {
  const input = document.getElementById('add-friend-input');
  const btn = document.getElementById('btn-send-friend');
  const val = input.value.trim();
  if (!val) {
    showToast('Vui lòng nhập Username hoặc dán link locket.cam/...', 'error');
    return;
  }

  const originalHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<div class="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div><span>Đang kiểm tra...</span>`;
  }

  try {
    const res = await apiFetch('/api/locket/friends/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: val })
    });

    if (res && res.success) {
      if (res.requireInviteLink) {
        openFriendInviteModal(res);
      } else if (res.alreadyFriends) {
        showToast(res.msg || 'Hai bạn đã là bạn bè trên Locket!', 'info');
      } else if (res.accepted) {
        showToast(res.msg || 'Đã đồng ý kết bạn thành công!', 'success');
        loadFriends();
      } else {
        showToast(res.msg || 'Đã gửi lời mời kết bạn thành công!', 'success');
      }
      input.value = '';
    } else {
      showToast(res ? res.msg : 'Gửi lời mời thất bại', 'error');
    }
  } catch (err) {
    showToast('Lỗi khi gửi kết bạn: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
      lucide.createIcons();
    }
  }
}

function openFriendInviteModal(data) {
  const modal = document.getElementById('modal-friend-invite');
  if (!modal) return;

  const u = data.user || {};
  const avatarEl = document.getElementById('invite-friend-avatar');
  const nameEl = document.getElementById('invite-friend-name');
  const userEl = document.getElementById('invite-friend-username');
  const btnOpen = document.getElementById('btn-open-target-invite');
  const btnOpenLabel = document.getElementById('btn-open-target-invite-label');

  if (avatarEl) avatarEl.src = u.profile_picture_url || '/images/locket.webp';
  if (nameEl) nameEl.textContent = u.display_name || (u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : u.username) || 'Người dùng Locket';
  if (userEl) userEl.textContent = `@${u.username || 'user'}`;
  
  const targetLink = data.targetInviteLink || `https://locket.cam/${u.username}`;
  if (btnOpen) {
    btnOpen.href = targetLink;
    if (btnOpenLabel) btnOpenLabel.textContent = `Mở Locket để kết bạn (@${u.username || 'user'})`;
  }

  if (data.myInviteLink) {
    window.currentMyInviteLink = data.myInviteLink;
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  lucide.createIcons();
}

function closeFriendInviteModal() {
  const modal = document.getElementById('modal-friend-invite');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function copyMyInviteLinkFromCard() {
  const linkDisplay = document.getElementById('my-invite-link-display');
  const link = (linkDisplay && linkDisplay.textContent && !linkDisplay.textContent.includes('Đang tải')) ? linkDisplay.textContent : window.currentMyInviteLink;
  if (!link || link.includes('...')) {
    showToast('Đang tải link mời, vui lòng đợi giây lát...', 'info');
    return;
  }
  navigator.clipboard.writeText(link).then(() => {
    showToast('Đã sao chép link kết bạn Locket của bạn! 📋', 'success');
  }).catch(() => {
    showToast('Link mời của bạn: ' + link, 'info');
  });
}

function copyMyInviteLinkFromModal() {
  const link = window.currentMyInviteLink;
  if (!link) {
    showToast('Chưa có link mời của bạn.', 'error');
    return;
  }
  navigator.clipboard.writeText(link).then(() => {
    showToast('Đã sao chép link mời của bạn! Hãy gửi cho bạn bè để kết nối. 📋', 'success');
  }).catch(() => {
    showToast('Link mời của bạn: ' + link, 'info');
  });
}

async function checkFriendshipStatus() {
  showToast('Đang kiểm tra lại danh sách bạn bè...', 'info');
  await loadFriends();
  closeFriendInviteModal();
}

function applyFriendsSubtabVisual(tab, immediate = false) {
  const listGrid = document.getElementById('friends-grid-container');
  const reqGrid = document.getElementById('requests-grid-container');
  const tabList = document.getElementById('friends-subtab-list');
  const tabReq = document.getElementById('friends-subtab-requests');

  if (tab === 'list') {
    if (listGrid) listGrid.classList.remove('hidden');
    if (reqGrid) reqGrid.classList.add('hidden');
    if (tabList) {
      tabList.className = "px-4 py-2 rounded-full liquid-text-active flex items-center gap-1.5 transition";
      moveLiquidIndicator('friends-subtabs-bar', tabList, 'amber', immediate);
    }
    if (tabReq) tabReq.className = "px-4 py-2 rounded-full text-gray-300 hover:text-white flex items-center gap-1.5 transition";
  } else {
    if (listGrid) listGrid.classList.add('hidden');
    if (reqGrid) reqGrid.classList.remove('hidden');
    if (tabReq) {
      tabReq.className = "px-4 py-2 rounded-full liquid-text-active flex items-center gap-1.5 transition";
      moveLiquidIndicator('friends-subtabs-bar', tabReq, 'amber', immediate);
    }
    if (tabList) tabList.className = "px-4 py-2 rounded-full text-gray-300 hover:text-white flex items-center gap-1.5 transition";
  }
}

function switchFriendSubtab(tab, options = {}) {
  const { persist = true, immediateIndicator = false } = options;
  currentFriendsSubtab = tab;
  if (persist) saveState(LOCKET_STORAGE_KEYS.friendsSubtab, tab);
  applyFriendsSubtabVisual(tab, immediateIndicator);

  if (tab === 'list') {
    loadFriends();
  } else {
    loadFriendRequests();
  }
}

async function loadFriendRequests() {
  const container = document.getElementById('requests-grid-container');
  container.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${renderUserRowsSkeleton(4)}</div>`;

  const res = await apiFetch('/api/locket/friends/requests');
  if (!res || !res.success || !res.data) {
    container.innerHTML = `<div class="py-12 text-center text-gray-500 text-xs">Không có lời mời kết bạn nào.</div>`;
    return;
  }

  const incoming = res.data.incoming || [];
  const outgoing = res.data.outgoing || [];
  document.getElementById('requests-count').textContent = incoming.length;

  container.innerHTML = `
    <div class="space-y-4">
      <h4 class="text-xs font-bold text-amber-400">Lời mời kết bạn gửi đến (${incoming.length})</h4>
      ${incoming.length ? incoming.map(req => `
        <div class="glass-panel p-3.5 rounded-2xl flex items-center justify-between">
          <div class="flex items-center gap-3">
            <img src="${req.user_profile_pic || '/images/locket.webp'}" class="w-10 h-10 rounded-full object-cover">
            <div>
              <p class="text-xs font-bold text-white">${req.user_name || req.user_uid}</p>
              <p class="text-[10px] text-gray-400 font-mono">@${req.username || 'user'}</p>
            </div>
          </div>
          <button onclick="acceptFriendRequest('${req.user_uid}')" class="btn-locket px-4 py-1.5 rounded-xl text-xs font-bold">Đồng ý</button>
        </div>
      `).join('') : '<p class="text-xs text-gray-500">Không có lời mời kết bạn mới</p>'}
    </div>
  `;
}

async function acceptFriendRequest(userUid) {
  const res = await apiFetch('/api/locket/friends/accept', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userUid })
  });
  if (res && res.success) {
    showToast(res.msg, 'success');
    loadFriendRequests();
  }
}

// ================= 7. TAB 4: TRÒ CHUYỆN LOCKET =================
async function loadConversations() {
  const container = document.getElementById('conversations-list');
  container.innerHTML = renderConversationsSkeleton(6);

  const res = await apiFetch('/api/locket/chat/conversations');
  if (!res || !res.success || !res.data || !res.data.length) {
    allConversations = [];
    container.innerHTML = `<div class="py-8 text-center text-gray-500 text-xs">Chưa có cuộc trò chuyện nào.</div>`;
    return;
  }

  allConversations = res.data;
  renderConversationsList(allConversations);

  // Tự động chọn và nạp tin nhắn cho cuộc trò chuyện đầu tiên nếu chưa chọn ai, hoặc giữ peer hiện tại
  const target = activePeerUid 
    ? allConversations.find(c => c.peer_uid === activePeerUid) || allConversations[0]
    : allConversations[0];

  if (target) {
    selectConversation(
      target.peer_uid, 
      target.peer_name, 
      target.peer_avatar, 
      target.peer_username, 
      target.conversation_id
    );
  }
}

function renderConversationsList(list) {
  const container = document.getElementById('conversations-list');
  if (!container) return;
  if (!list || !list.length) {
    container.innerHTML = `<div class="py-8 text-center text-gray-500 text-xs">Không tìm thấy cuộc trò chuyện nào.</div>`;
    return;
  }

  container.innerHTML = list.map(c => {
    const isActive = activePeerUid === c.peer_uid;
    const name = escapeHtml(c.peer_name || c.peer_username || 'Bạn bè');
    const lastMsg = escapeHtml(c.last_message || 'Bắt đầu trò chuyện');
    const activeClasses = isActive ? 'bg-amber-500/10 border-l-4 border-amber-400 pl-2' : '';
    return `
      <div id="convo-item-${c.peer_uid}" onclick="selectConversation('${c.peer_uid}', '${escapeHtml(c.peer_name || 'Bạn bè')}', '${c.peer_avatar || ''}', '${c.peer_username || ''}', '${c.conversation_id || ''}')" 
           class="p-3 hover:bg-white/[0.04] cursor-pointer flex items-center justify-between gap-3 transition ${activeClasses}">
        <div class="flex items-center gap-2.5 truncate">
          <img src="${c.peer_avatar || DEFAULT_AVATAR}" class="w-10 h-10 rounded-full object-cover border border-amber-500/20 shrink-0 bg-white/5">
          <div class="truncate">
            <h4 class="text-xs font-bold text-white truncate">${name}</h4>
            <p class="text-[11px] text-gray-400 truncate">${lastMsg}</p>
          </div>
        </div>
        ${c.unread_count ? `<span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">${c.unread_count}</span>` : ''}
      </div>
    `;
  }).join('');
}

function highlightActiveConversation(peerUid) {
  document.querySelectorAll('#conversations-list > div').forEach(el => {
    el.classList.remove('bg-amber-500/10', 'border-l-4', 'border-amber-400', 'pl-2');
  });
  const activeEl = document.getElementById(`convo-item-${peerUid}`);
  if (activeEl) {
    activeEl.classList.add('bg-amber-500/10', 'border-l-4', 'border-amber-400', 'pl-2');
  }
}

function filterConversations() {
  const query = (document.getElementById('chat-search').value || '').trim().toLowerCase();
  if (!query) {
    renderConversationsList(allConversations);
    return;
  }
  const filtered = allConversations.filter(c => {
    const name = (c.peer_name || '').toLowerCase();
    const username = (c.peer_username || '').toLowerCase();
    const lastMsg = (c.last_message || '').toLowerCase();
    return name.includes(query) || username.includes(query) || lastMsg.includes(query);
  });
  renderConversationsList(filtered);
}

function openChatWithAuthor(peerUid, peerName, peerAvatar, peerUsername) {
  switchTab('chat');
  const existing = allConversations.find(c => c.peer_uid === peerUid);
  const cid = existing ? existing.conversation_id : null;
  selectConversation(peerUid, peerName, peerAvatar, peerUsername, cid);
}

async function selectConversation(peerUid, peerName, peerAvatar, peerUsername, conversationId = null) {
  activePeerUid = peerUid;
  saveState(LOCKET_STORAGE_KEYS.activeChatPeer, peerUid);
  activePeerDetails = { peerUid, peerName, peerAvatar, peerUsername, conversationId };

  highlightActiveConversation(peerUid);

  document.getElementById('chat-peer-name').textContent = peerName || 'Bạn bè Locket';
  document.getElementById('chat-peer-username').textContent = peerUsername ? `@${peerUsername}` : '';
  const avatarEl = document.getElementById('chat-peer-avatar');
  if (avatarEl) avatarEl.src = peerAvatar || DEFAULT_AVATAR;

  const container = document.getElementById('chat-messages-container');
  container.innerHTML = renderChatMessagesSkeleton();

  const url = conversationId 
    ? `/api/locket/chat/messages/${peerUid}?conversationId=${encodeURIComponent(conversationId)}` 
    : `/api/locket/chat/messages/${peerUid}`;

  try {
    const res = await apiFetch(url);
    if (!res || !res.success || !res.data || !res.data.length) {
      container.innerHTML = `<div class="m-auto text-center text-gray-500 text-xs">Chưa có tin nhắn nào trong cuộc trò chuyện này.<br><span class="text-amber-400 mt-1 inline-block">Hãy gửi tin nhắn đầu tiên!</span></div>`;
      return;
    }

    const messages = res.data;
    container.innerHTML = messages.map(m => renderChatMessage(m)).join('');
    lucide.createIcons();
    scrollChatToBottom();
  } catch (err) {
    console.error('Lỗi khi tải tin nhắn:', err);
    container.innerHTML = `<div class="m-auto text-center text-rose-400 text-xs">Không thể tải tin nhắn. Hãy bấm nút làm mới để thử lại.</div>`;
  }
}

function scrollChatToBottom(smooth = false) {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;
  const scrollAction = () => {
    container.scrollTop = container.scrollHeight;
    if (container.lastElementChild) {
      container.lastElementChild.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
    }
  };
  scrollAction();
  requestAnimationFrame(() => {
    scrollAction();
    setTimeout(scrollAction, 50);
    setTimeout(scrollAction, 150);
    setTimeout(scrollAction, 300);
  });
}

function renderChatMessage(msg) {
  const myLocketUid = (activeLocketAccount && (activeLocketAccount.locket_uid || activeLocketAccount.id)) || '';
  const isMe = msg.is_me === true || (myLocketUid && msg.sender_uid === myLocketUid);
  const text = msg.msg || msg.text || '';
  const time = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const msgId = msg.message_id || msg.id || ('temp_' + Math.random().toString(36).substring(2, 9));
  const convId = msg.conversation_id || (activePeerDetails && activePeerDetails.conversationId) || '';

  // Nhóm các reaction theo emoji
  let reactionCounts = msg.reaction_counts;
  if (!reactionCounts && msg.reactions && Array.isArray(msg.reactions)) {
    reactionCounts = {};
    for (const r of msg.reactions) {
      if (r && r.emoji) {
        reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
      }
    }
  }

  // Danh sách emoji đã thả bởi chính tôi
  const myReactions = msg.my_reactions || (msg.reactions && Array.isArray(msg.reactions) 
    ? msg.reactions.filter(r => r.is_me || (myLocketUid && r.sender === myLocketUid)).map(r => r.emoji) 
    : []);

  const hasRepliedMoment = Boolean(msg.reply_moment || msg.thumbnail_url);
  const quickEmojis = ['❤️', '💗', '🔥', '😍', '🥰', '😂', '💛', '🫶', '😭', '✨'];

  return `
    <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-full my-1.5 group/msg relative" data-msg-id="${escapeHtml(msgId)}">
      
      <div class="relative flex items-end gap-1.5 ${isMe ? 'flex-row-reverse' : 'flex-row'} max-w-[85%] sm:max-w-[75%]">
        
        <!-- Bubble Content -->
        <div class="relative w-full px-3.5 py-2.5 rounded-2xl text-xs ${isMe ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-medium rounded-br-sm shadow-md' : 'bg-obsidian-850 text-gray-100 rounded-bl-sm border border-white/10 shadow-sm'}">
          
          <!-- Replied Moment Card Preview -->
          ${hasRepliedMoment ? `
            <div onclick="openRepliedMomentImage('${escapeHtml(msg.thumbnail_url || '')}', '${escapeHtml(msg.reply_moment || '')}')" 
                 class="mb-2 p-1.5 rounded-xl ${isMe ? 'bg-black/15 hover:bg-black/25 text-black border-black/20' : 'bg-black/40 hover:bg-black/60 text-white border-white/10'} border flex items-center gap-2 cursor-pointer transition select-none group/quote"
                 title="Nhấn để xem khoảnh khắc được phản hồi">
              ${msg.thumbnail_url ? `
                <img src="${escapeHtml(msg.thumbnail_url)}" class="w-11 h-11 rounded-lg object-cover flex-shrink-0 border ${isMe ? 'border-black/30' : 'border-amber-400/40'} group-hover/quote:scale-105 transition" onerror="this.src=DEFAULT_AVATAR">
              ` : `
                <div class="w-11 h-11 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0 text-amber-400">
                  <i data-lucide="image" class="w-5 h-5"></i>
                </div>
              `}
              <div class="min-w-0 flex-1">
                <span class="text-[10px] font-bold ${isMe ? 'text-black' : 'text-amber-400'} flex items-center gap-1 leading-tight">
                  <i data-lucide="reply" class="w-3 h-3"></i>
                  <span>Đã phản hồi khoảnh khắc</span>
                </span>
                <span class="text-[9px] ${isMe ? 'text-black/70' : 'text-gray-400'} truncate block mt-0.5">Bấm để xem ảnh phóng to</span>
              </div>
            </div>
          ` : ''}

          <!-- Message Text -->
          ${text ? `<p class="whitespace-pre-wrap break-words leading-relaxed text-xs">${escapeHtml(text)}</p>` : ''}

          <!-- Timestamp -->
          <span class="text-[9px] ${isMe ? 'text-black/60' : 'text-gray-400'} block text-right mt-1 font-mono">${time}</span>

          <!-- Multiple Reactions Badges -->
          ${(reactionCounts && Object.keys(reactionCounts).length) ? `
            <div class="flex flex-wrap gap-1 mt-1.5 -mb-0.5 pt-1.5 border-t ${isMe ? 'border-black/10' : 'border-white/[0.08]'}">
              ${Object.entries(reactionCounts).map(([emo, count]) => {
                const reactedByMe = myReactions.includes(emo);
                return `
                  <button onclick="toggleChatMessageReaction('${escapeHtml(convId)}', '${escapeHtml(msgId)}', '${emo}')"
                    title="${reactedByMe ? 'Bấm để gỡ cảm xúc của bạn' : 'Bấm để thả cảm xúc này'}"
                    class="text-xs px-2 py-0.5 rounded-full border transition flex items-center gap-1 shadow-sm active:scale-95 ${reactedByMe ? (isMe ? 'bg-black/25 border-black/40 text-black font-bold' : 'bg-amber-500/30 border-amber-400/70 text-amber-200 font-bold') : (isMe ? 'bg-black/10 border-black/15 text-black/80 hover:bg-black/20' : 'bg-obsidian-900 border-white/10 text-gray-300 hover:border-white/30')}">
                    <span>${emo}</span>
                    ${count > 1 ? `<span class="text-[9px] font-bold">${count}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          ` : ''}

        </div>

        <!-- Quick Reaction Trigger Button (Hover / Click) -->
        <div class="opacity-0 group-hover/msg:opacity-100 transition-opacity flex items-center gap-1 flex-shrink-0 mb-1">
          <button onclick="toggleChatReactionPicker('${escapeHtml(msgId)}')" 
                  class="w-6 h-6 rounded-full bg-obsidian-850 hover:bg-obsidian-800 border border-white/10 text-gray-400 hover:text-amber-400 flex items-center justify-center transition shadow-md" 
                  title="Thả cảm xúc">
            <i data-lucide="smile-plus" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <!-- Quick Reaction Floating Popup Picker -->
        <div id="reaction-picker-${escapeHtml(msgId)}" 
             class="hidden absolute ${isMe ? 'right-8' : 'left-8'} -top-8 z-30 bg-obsidian-900/95 backdrop-blur-md border border-white/15 px-2 py-1 rounded-full shadow-2xl flex items-center gap-1.5 text-base animate-in fade-in zoom-in duration-150">
          ${quickEmojis.map(emo => `
            <button onclick="pickChatMessageReaction('${escapeHtml(convId)}', '${escapeHtml(msgId)}', '${emo}')" 
                    class="hover:scale-130 transition px-0.5 active:scale-95 text-base" title="Thả ${emo}">${emo}</button>
          `).join('')}
        </div>

      </div>
    </div>
  `;
}

function appendMessageBubble(msg) {
  const container = document.getElementById('chat-messages-container');
  if (!container) return;
  if (container.querySelector('.m-auto.text-center')) {
    container.innerHTML = '';
  }
  container.insertAdjacentHTML('beforeend', renderChatMessage(msg));
  lucide.createIcons();
  scrollChatToBottom(true);
}

// Thả cảm xúc từ bảng picker
async function pickChatMessageReaction(convId, msgId, emoji) {
  closeAllReactionPickers();
  const cId = convId || (activePeerDetails && activePeerDetails.conversationId);
  if (!cId || !msgId) {
    showToast('Không xác định được cuộc trò chuyện để thả cảm xúc', 'error');
    return;
  }
  try {
    const res = await apiFetch('/api/locket/chat/react', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: cId, messageId: msgId, emoji })
    });
    if (res && res.success) {
      showToast(`Đã thả ${emoji} vào tin nhắn!`, 'success');
      refreshCurrentChat();
    } else {
      showToast(res ? res.msg : 'Không thể thả cảm xúc', 'error');
    }
  } catch (e) {
    showToast('Lỗi thả cảm xúc: ' + e.message, 'error');
  }
}

// Bấm vào badge reaction để thả tiếp hoặc gỡ
async function toggleChatMessageReaction(convId, msgId, emoji) {
  const cId = convId || (activePeerDetails && activePeerDetails.conversationId);
  if (!cId || !msgId) return;

  try {
    const res = await apiFetch('/api/locket/chat/react', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: cId, messageId: msgId, emoji })
    });
    if (res && res.success) {
      refreshCurrentChat();
    }
  } catch (e) {
    console.error('Lỗi khi chuyển đổi cảm xúc tin nhắn:', e);
  }
}

function toggleChatReactionPicker(msgId) {
  const el = document.getElementById(`reaction-picker-${msgId}`);
  if (!el) return;
  const isHidden = el.classList.contains('hidden');
  closeAllReactionPickers();
  if (isHidden) {
    el.classList.remove('hidden');
  }
}

function closeAllReactionPickers() {
  document.querySelectorAll('[id^="reaction-picker-"]').forEach(el => el.classList.add('hidden'));
}

// Đóng picker khi click ra ngoài
document.addEventListener('click', (e) => {
  if (!e.target.closest('[id^="reaction-picker-"]') && !e.target.closest('button[onclick^="toggleChatReactionPicker"]')) {
    closeAllReactionPickers();
  }
});

// Xem ảnh khoảnh khắc được trích dẫn/reply
function openRepliedMomentImage(imageUrl, momentId) {
  if (momentId) {
    const found = friendMomentsState?.moments?.find(x => x.id === momentId || x.canonical_uid === momentId || x.moment_uid === momentId);
    if (found) {
      openMomentDetailLightbox(found.id || found.canonical_uid);
      return;
    }
  }

  if (!imageUrl) return;
  const modal = document.getElementById('modal-moment-detail');
  if (!modal) {
    window.open(imageUrl, '_blank');
    return;
  }

  currentDetailMoment = { id: momentId || '', image_url: imageUrl, thumbnail_url: imageUrl };
  const imgEl = document.getElementById('mdetail-image');
  const vidEl = document.getElementById('mdetail-video');
  const pillEl = document.getElementById('mdetail-pill');
  const avatarEl = document.getElementById('mdetail-avatar');
  const authorEl = document.getElementById('mdetail-author');
  const userEl = document.getElementById('mdetail-username');
  const timeEl = document.getElementById('mdetail-time');
  const capEl = document.getElementById('mdetail-caption');
  const typeEl = document.getElementById('mdetail-type');

  if (vidEl) { vidEl.pause(); vidEl.classList.add('hidden'); }
  if (imgEl) {
    imgEl.src = imageUrl;
    imgEl.classList.remove('hidden');
  }
  if (pillEl) pillEl.classList.add('hidden');
  if (avatarEl) avatarEl.src = activePeerDetails?.peerAvatar || DEFAULT_AVATAR;
  if (authorEl) authorEl.textContent = activePeerDetails?.peerName || 'Khoảnh khắc Locket';
  if (userEl) userEl.textContent = activePeerDetails?.peerUsername ? `@${activePeerDetails.peerUsername}` : '';
  if (timeEl) timeEl.textContent = 'Khoảnh khắc được trích dẫn';
  if (capEl) capEl.textContent = 'Hình ảnh được trích dẫn từ cuộc trò chuyện Locket.';
  if (typeEl) typeEl.textContent = 'Ảnh Locket (WebP)';

  const btnViews = document.getElementById('btn-mdetail-views');
  if (btnViews) {
    btnViews.classList.toggle('hidden', !momentId);
    btnViews.onclick = momentId ? () => viewMomentViews(momentId, activePeerUid || '') : null;
  }
  const btnDelete = document.getElementById('btn-mdetail-delete');
  if (btnDelete) {
    btnDelete.classList.add('hidden');
    btnDelete.onclick = null;
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  lucide.createIcons();
}

async function sendChatMessage() {
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text || !activePeerUid) return;

  input.value = '';
  // Hiển thị ngay tin nhắn gửi
  appendMessageBubble({ is_me: true, text, timestamp: new Date().toISOString() });

  const res = await apiFetch('/api/locket/chat/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      receiverUid: activePeerUid, 
      text,
      conversationId: activePeerDetails ? activePeerDetails.conversationId : null
    })
  });

  if (!res || !res.success) {
    showToast(res ? res.msg : 'Không thể gửi tin nhắn', 'error');
  } else {
    setTimeout(() => {
      refreshCurrentChatSilent();
    }, 800);
  }
}

function refreshCurrentChat() {
  if (activePeerUid && activePeerDetails) {
    selectConversation(activePeerUid, activePeerDetails.peerName, activePeerDetails.peerAvatar, activePeerDetails.peerUsername, activePeerDetails.conversationId);
  }
}

async function refreshCurrentChatSilent() {
  if (isSilentRefreshing || !activePeerUid || !activePeerDetails) return;
  const container = document.getElementById('chat-messages-container');
  if (!container) return;

  const url = activePeerDetails.conversationId 
    ? `/api/locket/chat/messages/${activePeerUid}?conversationId=${encodeURIComponent(activePeerDetails.conversationId)}` 
    : `/api/locket/chat/messages/${activePeerUid}`;

  isSilentRefreshing = true;
  try {
    const res = await apiFetch(url);
    if (res && res.success && res.data) {
      const messages = res.data;
      const currentCount = container.querySelectorAll('.flex.flex-col').length;
      if (messages.length !== currentCount) {
        container.innerHTML = messages.map(m => renderChatMessage(m)).join('');
        scrollChatToBottom();
      }
    }
  } catch (_) {
  } finally {
    isSilentRefreshing = false;
  }
}

function startChatPolling() {
  stopChatPolling();
  chatPollInterval = setInterval(() => {
    if (activeTab === 'chat' && activePeerUid) {
      refreshCurrentChatSilent();
    }
  }, 4000);
}

function stopChatPolling() {
  if (chatPollInterval) {
    clearInterval(chatPollInterval);
    chatPollInterval = null;
  }
}

// ================= 8. TAB 5: HỒ SƠ & THIẾT BỊ =================
async function updateProfileName() {
  const firstName = document.getElementById('profile-input-firstname').value.trim();
  const lastName = document.getElementById('profile-input-lastname').value.trim();

  const res = await apiFetch('/api/locket/user/name', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName, lastName })
  });

  if (res && res.success) {
    showToast(res.msg, 'success');
    await loadActiveAccount();
  } else {
    showToast(res ? res.msg : 'Cập nhật tên thất bại', 'error');
  }
}

async function updateProfileBirthdate() {
  const birthdate = document.getElementById('profile-input-birthdate').value;
  if (!birthdate) return;

  const res = await apiFetch('/api/locket/user/birthdate', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ birthdate })
  });

  if (res && res.success) {
    showToast(res.msg, 'success');
  } else {
    showToast(res ? res.msg : 'Cập nhật ngày sinh thất bại', 'error');
  }
}

async function uploadNewAvatar(files) {
  if (!files || !files.length) return;
  const file = files[0];
  const formData = new FormData();
  formData.append('avatar', file);

  showToast('Đang tải lên avatar mới...', 'info');
  const token = localStorage.getItem('locket_jwt_token');
  const response = await fetch('/api/locket/user/avatar', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: formData
  });

  let res = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    res = await response.json();
  } else {
    const rawText = await response.text();
    try {
      res = JSON.parse(rawText);
    } catch (_) {
      res = { success: false, msg: `Lỗi máy chủ (${response.status})` };
    }
  }

  if (res && res.success) {
    showToast('Đã đổi avatar Locket thành công!', 'success');
    await loadActiveAccount();
  } else {
    showToast(res ? res.msg : 'Đổi avatar thất bại', 'error');
  }
}

async function saveDeviceConfig() {
  const model = document.getElementById('device-select-model').value;
  const osVersion = document.getElementById('device-input-ios').value.trim();

  const res = await apiFetch('/api/locket/user/device', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, osVersion })
  });

  if (res && res.success) {
    showToast(res.msg, 'success');
    await loadActiveAccount();
  } else {
    showToast(res ? res.msg : 'Cập nhật thiết bị thất bại', 'error');
  }
}

async function syncClientData() {
  showToast('Đang đồng bộ Client Data & Push Notification Token...', 'info');
  const res = await apiFetch('/api/locket/user/sync', { method: 'POST' });
  if (res && res.success) {
    showToast(res.msg, 'success');
  } else {
    showToast(res ? res.msg : 'Đồng bộ thất bại', 'error');
  }
}

async function updatePrivacySettings() {
  const togFullProfile = document.getElementById('privacy-toggle-full-profile');
  const togInteractions = document.getElementById('privacy-toggle-interactions');
  if (!togFullProfile || !togInteractions) return;

  const allow_view_full_profile = togFullProfile.checked;
  const allow_view_interactions = togInteractions.checked;

  try {
    const res = await apiFetch('/api/locket/user/privacy', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allow_view_full_profile, allow_view_interactions })
    });
    if (res && res.success) {
      showToast('Đã lưu cài đặt quyền riêng tư thành công!', 'success');
      if (activeLocketAccount) {
        activeLocketAccount.allow_view_full_profile = allow_view_full_profile;
        activeLocketAccount.allow_view_interactions = allow_view_interactions;
      }
    } else {
      showToast((res && res.msg) || 'Không thể lưu cài đặt quyền riêng tư', 'error');
    }
  } catch (err) {
    showToast('Lỗi lưu quyền riêng tư: ' + err.message, 'error');
  }
}

// ================= SPOTIFY MUSIC SEARCH & ATTACH =================
function openSpotifyModal() {
  const modal = document.getElementById('modal-spotify');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    const input = document.getElementById('spotify-search-input');
    if (input) {
      input.focus();
      if (!input.value.trim()) {
        input.value = 'Shape of You';
        searchSpotifyTracks();
      }
    }
    lucide.createIcons();
  }
}

function closeSpotifyModal() {
  const modal = document.getElementById('modal-spotify');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  if (currentAudioPreview) {
    currentAudioPreview.pause();
    currentAudioPreview = null;
  }
}

function quickSpotifySearch(query) {
  const input = document.getElementById('spotify-search-input');
  if (input) {
    input.value = query;
    searchSpotifyTracks();
  }
}

async function searchSpotifyTracks() {
  const input = document.getElementById('spotify-search-input');
  const q = input ? input.value.trim() : '';
  const listEl = document.getElementById('spotify-results-list');
  if (!listEl) return;

  if (!q) {
    listEl.innerHTML = `<div class="py-8 text-center text-gray-500 text-xs">Vui lòng nhập tên bài hát hoặc ca sĩ...</div>`;
    return;
  }

  listEl.innerHTML = `
    <div class="py-8 text-center text-gray-400 text-xs flex items-center justify-center gap-2">
      <div class="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
      <span>Đang tìm kiếm bài hát trên Spotify...</span>
    </div>
  `;

  try {
    const res = await apiFetch(`/api/spotify/search?q=${encodeURIComponent(q)}&limit=10`);
    if (!res || !res.success || !res.data || !res.data.length) {
      listEl.innerHTML = `<div class="py-8 text-center text-gray-500 text-xs">Không tìm thấy bài hát nào cho "${escapeHtml(q)}".</div>`;
      return;
    }

    listEl.innerHTML = res.data.map(track => {
      const trackJson = JSON.stringify(track).replace(/'/g, '&#39;').replace(/"/g, '&quot;');
      return `
        <div class="p-2.5 rounded-2xl hover:bg-white/[0.04] transition flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <img src="${track.thumbnail || track.image || '/images/locket.webp'}" class="w-12 h-12 rounded-xl object-cover border border-white/10 flex-shrink-0">
            <div class="min-w-0">
              <h5 class="text-xs font-bold text-white truncate">${escapeHtml(track.name)}</h5>
              <p class="text-[11px] text-gray-400 truncate">${escapeHtml(track.artists)}</p>
              <p class="text-[9px] text-gray-500 truncate">${escapeHtml(track.album)}</p>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            ${track.preview_url ? `
              <button type="button" onclick="playAudioPreview('${track.preview_url}')" class="p-2 rounded-xl bg-obsidian-850 text-gray-400 hover:text-emerald-400 border border-white/10 transition" title="Nghe thử 30s">
                <i data-lucide="play" class="w-3.5 h-3.5"></i>
              </button>
            ` : ''}
            <button type="button" onclick='selectSpotifyTrack(${trackJson})' 
                    class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold transition flex items-center gap-1 shadow-md">
              <span>Gắn bài này</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
    lucide.createIcons();
  } catch (err) {
    listEl.innerHTML = `<div class="py-8 text-center text-rose-400 text-xs">Lỗi khi tìm kiếm: ${err.message}</div>`;
  }
}

let currentAudioPreview = null;
function playAudioPreview(url) {
  if (currentAudioPreview) {
    currentAudioPreview.pause();
    currentAudioPreview = null;
  }
  if (url) {
    currentAudioPreview = new Audio(url);
    currentAudioPreview.play().catch(e => console.warn('Audio play blocked:', e));
  }
}

function selectSpotifyTrack(track) {
  selectedSpotifyTrack = track;

  // Cập nhật banner Spotify
  const box = document.getElementById('spotify-attached-box');
  const thumb = document.getElementById('spotify-track-thumb');
  const nameEl = document.getElementById('spotify-track-name');
  const artistEl = document.getElementById('spotify-track-artist');
  const linkEl = document.getElementById('spotify-track-link');
  const btnLabel = document.getElementById('spotify-btn-label');

  if (box) box.classList.remove('hidden');
  if (thumb) thumb.src = track.thumbnail || track.image || '/images/locket.webp';
  if (nameEl) nameEl.textContent = track.name;
  if (artistEl) artistEl.textContent = track.artists;
  if (linkEl) linkEl.href = track.url || '#';
  if (btnLabel) btnLabel.textContent = `Đổi: ${track.name.substring(0, 15)}...`;

  // Tắt Custom Gradient nếu đang bật để Spotify preset hiển thị đúng
  const customToggle = document.getElementById('custom-gradient-toggle');
  if (customToggle && customToggle.checked) {
    customToggle.checked = false;
    const customBox = document.getElementById('custom-gradient-box');
    if (customBox) customBox.classList.add('hidden');
  }

  // Gán caption
  setAutoFilledCaption(`${track.name} - ${track.artists}`);

  // Tự động chuyển preset sang spotify_music
  selectedPresetKey = 'spotify_music';
  if (allPresets['spotify_music']) {
    allPresets['spotify_music'].text = `${track.name} - ${track.artists}`;
  }
  renderPresets();
  updateLivePreview();

  closeSpotifyModal();
  showToast(`Đã gắn nhạc Spotify: ${track.name} 🎵`, 'success');
}

function removeSpotifyTrack(options = {}) {
  const { silent = false } = options || {};
  selectedSpotifyTrack = null;
  const box = document.getElementById('spotify-attached-box');
  const btnLabel = document.getElementById('spotify-btn-label');
  if (box) box.classList.add('hidden');
  if (btnLabel) btnLabel.textContent = 'Gắn nhạc Spotify';

  const captionInput = document.getElementById('post-caption-input');
  if (captionInput && (captionInput.value.startsWith('🎵') || (lastAutoFilledCaption && captionInput.value.trim() === lastAutoFilledCaption))) {
    captionInput.value = '';
    lastAutoFilledCaption = null;
  }

  selectedPresetKey = 'standard';
  renderPresets();
  updateLivePreview();
  if (!silent) {
    showToast('Đã gỡ bài hát Spotify', 'info');
  }
}

// ================= VIEW FRIEND MOMENTS MODAL =================
// ================= FRIEND MOMENTS WITH PAGINATION & DETAILED VIEW =================
let friendMomentsState = {
  friendUid: null,
  friendName: '',
  friendAvatar: '',
  friendUsername: '',
  page: 1,
  limit: 12,
  hasMore: false,
  viewMode: 'grid', // 'grid' | 'cards'
  activeFilter: 'all', // 'all' | 'video' | 'photo' | 'music'
  moments: [],
  isLoading: false
};

let currentDetailMoment = null;

async function viewFriendMoments(friendUid, reset = true) {
  if (!friendUid) return;
  const modal = document.getElementById('modal-friend-moments');
  const content = document.getElementById('friend-moments-content');
  const title = document.getElementById('friend-moments-name');
  const countEl = document.getElementById('friend-moments-count');
  const avatar = document.getElementById('friend-moments-avatar');
  const footerInfo = document.getElementById('friend-moments-footer-info');
  const btnLoadMore = document.getElementById('btn-fm-load-more');
  const statusLoaded = document.getElementById('fm-status-loaded');

  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  if (reset) {
    friendMomentsState.friendUid = friendUid;
    friendMomentsState.page = 1;
    friendMomentsState.moments = [];
    friendMomentsState.hasMore = false;
    friendMomentsState.activeFilter = 'all';

    content.innerHTML = renderFriendMomentsSkeleton(friendMomentsState.viewMode, 8);
    if (btnLoadMore) btnLoadMore.classList.add('hidden');
    requestAnimationFrame(() => {
      const activeModeBtn = document.getElementById(friendMomentsState.viewMode === 'cards' ? 'btn-fm-view-cards' : 'btn-fm-view-grid');
      if (activeModeBtn) moveLiquidIndicator('fm-viewmode-bar', activeModeBtn, 'amber', true);
    });
  } else {
    if (btnLoadMore) {
      btnLoadMore.disabled = true;
      btnLoadMore.innerHTML = `<div class="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div><span>Đang tải thêm...</span>`;
    }
  }

  friendMomentsState.isLoading = true;

  try {
    const res = await apiFetch(`/api/locket/moments/user/${friendUid}?page=${friendMomentsState.page}&limit=${friendMomentsState.limit}`);
    
    if (!res || !res.success || !res.data) {
      throw new Error((res && res.msg) || 'Không thể tải khoảnh khắc');
    }

    const fetchedMoments = res.data || [];
    const pagination = res.pagination || { hasMore: false, page: friendMomentsState.page, limit: friendMomentsState.limit };

    friendMomentsState.hasMore = Boolean(pagination.hasMore);

    if (reset) {
      friendMomentsState.moments = fetchedMoments;
    } else {
      // Append non-duplicate moments
      const existingIds = new Set(friendMomentsState.moments.map(m => m.id || m.canonical_uid));
      for (const m of fetchedMoments) {
        const mid = m.id || m.canonical_uid;
        if (!existingIds.has(mid)) {
          friendMomentsState.moments.push(m);
          existingIds.add(mid);
        }
      }
    }

    if (friendMomentsState.moments.length === 0) {
      content.innerHTML = `
        <div class="col-span-full py-16 text-center text-gray-500 space-y-2">
          <i data-lucide="image-off" class="w-10 h-10 mx-auto text-gray-600"></i>
          <p class="text-xs font-semibold">Người bạn này chưa chia sẻ khoảnh khắc nào với bạn.</p>
        </div>
      `;
      if (btnLoadMore) btnLoadMore.classList.add('hidden');
      if (statusLoaded) statusLoaded.textContent = '0 khoảnh khắc';
      lucide.createIcons();
      return;
    }

    const first = friendMomentsState.moments[0];
    friendMomentsState.friendName = first.author_name || 'Khoảnh khắc bạn bè';
    friendMomentsState.friendAvatar = first.profile_picture_url || DEFAULT_AVATAR;
    friendMomentsState.friendUsername = first.username || '';

    if (title) title.textContent = friendMomentsState.friendName;
    if (avatar) avatar.src = friendMomentsState.friendAvatar;
    if (countEl) countEl.textContent = `@${friendMomentsState.friendUsername || 'user'} • ${friendMomentsState.moments.length} khoảnh khắc đã tải`;

    if (statusLoaded) {
      statusLoaded.textContent = `Đã nạp ${friendMomentsState.moments.length} mục`;
    }

    if (footerInfo) {
      footerInfo.textContent = `Trang ${friendMomentsState.page} • Hiển thị ${friendMomentsState.moments.length} khoảnh khắc${friendMomentsState.hasMore ? ' (Còn tiếp)' : ' (Đã hết)'}`;
    }

    if (btnLoadMore) {
      btnLoadMore.disabled = false;
      btnLoadMore.innerHTML = `<i data-lucide="chevron-down" class="w-4 h-4"></i><span>Tải thêm khoảnh khắc</span>`;
      if (friendMomentsState.hasMore) {
        btnLoadMore.classList.remove('hidden');
      } else {
        btnLoadMore.classList.add('hidden');
      }
    }

    renderFriendMomentsContent();

  } catch (err) {
    console.error('Lỗi nạp moments bạn bè:', err);
    showToast(err.message || 'Không thể tải khoảnh khắc bạn bè', 'error');
    if (reset) {
      content.innerHTML = `<div class="col-span-full py-12 text-center text-rose-400 text-xs">${escapeHtml(err.message)}</div>`;
    }
  } finally {
    friendMomentsState.isLoading = false;
  }
}

function renderFriendMomentsContent() {
  const content = document.getElementById('friend-moments-content');
  if (!content) return;

  let filtered = friendMomentsState.moments;
  if (friendMomentsState.activeFilter === 'video') {
    filtered = filtered.filter(m => Boolean(m.video_url));
  } else if (friendMomentsState.activeFilter === 'photo') {
    filtered = filtered.filter(m => !m.video_url);
  } else if (friendMomentsState.activeFilter === 'music') {
    filtered = filtered.filter(m => Boolean(m.pill_info?.text || m.caption?.includes('🎵')));
  }

  if (filtered.length === 0) {
    content.innerHTML = `
      <div class="col-span-full py-12 text-center text-gray-500 text-xs">
        Không có khoảnh khắc nào phù hợp với bộ lọc này.
      </div>
    `;
    lucide.createIcons();
    return;
  }

  if (friendMomentsState.viewMode === 'grid') {
    content.className = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3";
    content.innerHTML = filtered.map(m => {
      const mid = m.id || m.canonical_uid || m.moment_uid;
      const isVideo = Boolean(m.video_url);
      const cap = m.caption || m.pill_info?.text || '';
      const dateStr = formatExactDateTime(m.date);
      return `
        <div onclick="openMomentDetailLightbox('${mid}')" class="group relative aspect-square rounded-2xl overflow-hidden bg-black border border-white/10 hover:border-amber-400/60 cursor-pointer shadow-md transition-all duration-200">
          <img src="${m.thumbnail_url || m.image_url}" alt="Moment" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
          
          <!-- Top Badges -->
          <div class="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none">
            ${isVideo ? '<span class="p-1 rounded-lg bg-black/60 text-amber-300 backdrop-blur-md border border-white/10"><i data-lucide="video" class="w-3 h-3"></i></span>' : '<span></span>'}
            ${m.pill_info?.icon ? `<span class="px-1.5 py-0.5 rounded-lg bg-black/60 text-[10px] text-white backdrop-blur-md border border-white/10">${escapeHtml(m.pill_info.icon)}</span>` : ''}
          </div>

          <!-- Bottom Caption & Date Overlay on Hover -->
          <div class="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-col justify-end">
            ${cap ? `<p class="text-[11px] font-semibold text-white truncate leading-tight drop-shadow">${escapeHtml(cap)}</p>` : ''}
            <p class="text-[9px] text-gray-400 font-mono leading-tight">${dateStr}</p>
          </div>
        </div>
      `;
    }).join('');
  } else {
    // Cards Mode: 1 hoặc 2 cột thẻ lớn
    content.className = "grid grid-cols-1 sm:grid-cols-2 gap-4";
    content.innerHTML = filtered.map(m => renderMomentCard(m)).join('');
  }

  lucide.createIcons();
}

function setFriendMomentsViewMode(mode) {
  friendMomentsState.viewMode = mode;
  const btnGrid = document.getElementById('btn-fm-view-grid');
  const btnCards = document.getElementById('btn-fm-view-cards');
  if (btnGrid && btnCards) {
    if (mode === 'grid') {
      btnGrid.className = "px-3 py-1 rounded-full text-xs font-bold liquid-text-active flex items-center gap-1 transition";
      btnCards.className = "px-3 py-1 rounded-full text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-1 transition";
      moveLiquidIndicator('fm-viewmode-bar', btnGrid, 'amber', false);
    } else {
      btnCards.className = "px-3 py-1 rounded-full text-xs font-bold liquid-text-active flex items-center gap-1 transition";
      btnGrid.className = "px-3 py-1 rounded-full text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-1 transition";
      moveLiquidIndicator('fm-viewmode-bar', btnCards, 'amber', false);
    }
  }
  renderFriendMomentsContent();
}

function setFriendMomentsFilter(filter) {
  friendMomentsState.activeFilter = filter;
  document.querySelectorAll('.fm-filter-pill').forEach(btn => {
    if (btn.dataset.filter === filter) {
      btn.className = "fm-filter-pill px-3 py-1 rounded-full text-[11px] font-bold liquid-pill-active transition whitespace-nowrap";
    } else {
      btn.className = "fm-filter-pill px-3 py-1 rounded-full text-[11px] font-semibold text-gray-300 hover:text-white liquid-btn transition whitespace-nowrap";
    }
  });
  renderFriendMomentsContent();
}

function loadMoreFriendMoments() {
  if (friendMomentsState.isLoading || !friendMomentsState.hasMore) return;
  friendMomentsState.page++;
  viewFriendMoments(friendMomentsState.friendUid, false);
}

function formatExactDateTime(dateVal) {
  if (!dateVal) return '';
  let d;
  if (typeof dateVal === 'object' && dateVal._seconds) {
    d = new Date(dateVal._seconds * 1000);
  } else {
    d = new Date(dateVal);
  }
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// Lightbox Inspector
function openMomentDetailLightbox(momentId) {
  const m = friendMomentsState.moments.find(x => (x.id === momentId || x.canonical_uid === momentId || x.moment_uid === momentId));
  if (!m) return;
  currentDetailMoment = m;

  const modal = document.getElementById('modal-moment-detail');
  if (!modal) return;

  const imgEl = document.getElementById('mdetail-image');
  const vidEl = document.getElementById('mdetail-video');
  const pillEl = document.getElementById('mdetail-pill');
  const pillIcon = document.getElementById('mdetail-pill-icon');
  const pillText = document.getElementById('mdetail-pill-text');
  const avatarEl = document.getElementById('mdetail-avatar');
  const authorEl = document.getElementById('mdetail-author');
  const userEl = document.getElementById('mdetail-username');
  const timeEl = document.getElementById('mdetail-time');
  const capEl = document.getElementById('mdetail-caption');
  const typeEl = document.getElementById('mdetail-type');
  const btnViews = document.getElementById('btn-mdetail-views');

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const isVideo = Boolean(m.video_url);
  if (isVideo) {
    imgEl.classList.add('hidden');
    vidEl.classList.remove('hidden');
    vidEl.src = m.video_url;
    vidEl.poster = m.thumbnail_url || '';
    if (typeEl) typeEl.textContent = 'Video chuẩn HEVC/H.264 (MP4)';
  } else {
    vidEl.classList.add('hidden');
    vidEl.pause();
    imgEl.classList.remove('hidden');
    imgEl.src = m.image_url || m.thumbnail_url;
    if (typeEl) typeEl.textContent = 'Hình ảnh độ nét cao (WebP)';
  }

  // Pill
  const pillMeta = extractMomentPillInfo(m);
  if (pillMeta.text) {
    pillEl.classList.remove('hidden');
    const bgStyle = buildPillBackgroundStyle(pillMeta.colors);
    pillEl.style = `${bgStyle} color: ${pillMeta.textColor || '#FFFFFF'};`;
    pillIcon.textContent = pillMeta.icon || '';
    pillIcon.classList.toggle('hidden', !pillMeta.icon);
    pillText.textContent = pillMeta.text;
  } else {
    pillEl.classList.add('hidden');
  }

  // Info
  if (avatarEl) avatarEl.src = m.profile_picture_url || DEFAULT_AVATAR;
  if (authorEl) authorEl.textContent = m.author_name || 'Bạn bè Locket';
  if (userEl) userEl.textContent = m.username ? `@${m.username}` : (m.user ? `@${m.user.substring(0, 10)}...` : '');
  if (timeEl) timeEl.textContent = formatExactDateTime(m.date);
  if (capEl) capEl.textContent = m.caption || 'Không có chú thích';
  if (btnViews) {
    btnViews.classList.remove('hidden');
    btnViews.onclick = () => viewMomentViews(m.id || m.canonical_uid || m.moment_uid, m.user || m.user_uid || m.author_uid);
  }

  const myLocketUid = (activeLocketAccount && (activeLocketAccount.locket_uid || activeLocketAccount.id)) || '';
  const isMe = Boolean(myLocketUid && (m.user === myLocketUid || m.user_uid === myLocketUid || m.author_uid === myLocketUid));
  const btnDelete = document.getElementById('btn-mdetail-delete');
  if (btnDelete) {
    if (isMe) {
      btnDelete.classList.remove('hidden');
      btnDelete.onclick = () => deleteMyMoment(m.id || m.canonical_uid || m.moment_uid);
    } else {
      btnDelete.classList.add('hidden');
    }
  }

  lucide.createIcons();
}

async function reactToCurrentDetailMoment(emoji) {
  if (!currentDetailMoment) return;
  const mid = currentDetailMoment.id || currentDetailMoment.canonical_uid || currentDetailMoment.moment_uid;
  if (!mid) return;
  await sendMomentReaction(mid, emoji);
}

function closeMomentDetailModal() {
  const modal = document.getElementById('modal-moment-detail');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  const vidEl = document.getElementById('mdetail-video');
  if (vidEl) {
    vidEl.pause();
    vidEl.src = '';
  }
  currentDetailMoment = null;
}

function downloadCurrentMomentMedia() {
  if (!currentDetailMoment) return;
  const url = currentDetailMoment.video_url || currentDetailMoment.image_url || currentDetailMoment.thumbnail_url;
  if (!url) {
    showToast('Không tìm thấy link media', 'error');
    return;
  }
  const isVideo = Boolean(currentDetailMoment.video_url);
  const ext = isVideo ? 'mp4' : 'webp';
  const author = currentDetailMoment.username || currentDetailMoment.user || 'locket';
  const filename = `locket_${author}_${Date.now()}.${ext}`;

  // Download trigger
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('Đang tải file xuống...', 'success');
}

function closeFriendMomentsModal() {
  const modal = document.getElementById('modal-friend-moments');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

// ================= DISCORD-STYLE FULL USER PROFILE =================
let currentProfileData = null;
let profileHistory = [];

function searchUserProfile() {
  const input = document.getElementById('add-friend-input');
  if (!input) return;
  let val = input.value.trim();
  if (!val) {
    showToast('Vui lòng nhập Username hoặc link Locket để xem hồ sơ', 'warning');
    return;
  }
  openUserProfile(val);
}

async function openUserProfile(identifier, pushHistory = true) {
  if (!identifier) return;
  const modal = document.getElementById('modal-user-profile');
  if (!modal) return;

  // Clean identifier
  identifier = String(identifier).trim().replace(/^@/, '');
  if (identifier.includes('locket.cam/')) {
    const m = identifier.match(/locket\.cam\/([a-zA-Z0-9_.-]+)/);
    if (m) identifier = m[1];
  }

  // Push to history if navigating from an already opened profile
  if (pushHistory && currentProfileData && currentProfileData.profile) {
    const curUid = currentProfileData.profile.uid;
    const curUsername = currentProfileData.profile.username;
    if (curUid !== identifier && curUsername !== identifier) {
      profileHistory.push(currentProfileData);
    }
  }

  // Update back button
  updateProfileHistoryBackBtn();

  // Show modal
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  // Loading skeleton / placeholder
  const displayNameEl = document.getElementById('uprofile-display-name');
  const usernameEl = document.getElementById('uprofile-username');
  const uidEl = document.getElementById('uprofile-uid');
  const emailEl = document.getElementById('uprofile-email');
  const phoneEl = document.getElementById('uprofile-phone');
  const linkEl = document.getElementById('uprofile-link');
  const friendsCountEl = document.getElementById('uprofile-friends-count');
  const friendsListEl = document.getElementById('uprofile-friends-list');
  const momentsGridEl = document.getElementById('uprofile-moments-grid');

  if (displayNameEl) displayNameEl.textContent = 'Đang tải hồ sơ...';
  if (usernameEl) usernameEl.textContent = `@${identifier}`;
  if (uidEl) uidEl.textContent = '...';
  if (emailEl) emailEl.textContent = '...';
  if (phoneEl) phoneEl.textContent = '...';
  if (linkEl) {
    linkEl.textContent = '...';
    linkEl.href = '#';
  }
  if (friendsCountEl) friendsCountEl.textContent = '...';
  if (friendsListEl) {
    friendsListEl.innerHTML = Array.from({ length: 4 }).map(() => `
      <div class="p-2 rounded-xl skeleton-glass-card flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-full skeleton-loading shrink-0"></div>
        <div class="space-y-1.5 flex-1">
          <div class="h-2.5 w-20 rounded-full skeleton-loading"></div>
          <div class="h-2 w-14 rounded-full skeleton-loading"></div>
        </div>
      </div>
    `).join('');
  }
  if (momentsGridEl) {
    momentsGridEl.innerHTML = Array.from({ length: 4 }).map(() => `
      <div class="aspect-square rounded-xl skeleton-loading"></div>
    `).join('');
  }

  try {
    const res = await apiFetch(`/api/locket/friends/profile/${encodeURIComponent(identifier)}`);
    if (!res || !res.success || !res.data) {
      throw new Error((res && res.msg) || 'Không thể tìm thấy thông tin người dùng này trên Locket.');
    }

    const { profile, friends, friendsCount, mutualFriends, recentMoments } = res.data;
    currentProfileData = res.data;

    // 1. Header & Avatar
    const avatarEl = document.getElementById('uprofile-avatar');
    if (avatarEl) avatarEl.src = profile.profile_picture_url || DEFAULT_AVATAR;

    // 2. Names
    if (displayNameEl) displayNameEl.textContent = profile.display_name || profile.username || 'Người dùng Locket';
    if (usernameEl) usernameEl.textContent = profile.username ? `@${profile.username}` : (profile.uid ? `@${profile.uid.substring(0, 8)}...` : '');

    // 3. Status text
    const statusTextEl = document.getElementById('uprofile-status-text');
    if (statusTextEl) {
      if (profile.relationship === 'self') {
        statusTextEl.textContent = 'Tài khoản của bạn (Đang hoạt động)';
      } else if (profile.relationship === 'friend') {
        statusTextEl.textContent = 'Bạn bè trên Locket';
      } else {
        statusTextEl.textContent = 'Người dùng Locket (Chưa kết bạn)';
      }
    }

    // 4. Badges
    const badgeContainer = document.getElementById('uprofile-badges');
    if (badgeContainer) {
      let badgesHtml = '';
      if (profile.celebrity || profile.badge === 'celebrity') {
        badgesHtml += `<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1">⭐ Celebrity</span>`;
      }
      if (profile.is_local_account) {
        badgesHtml += `<span class="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold flex items-center gap-1">🛡️ Tài khoản Pro</span>`;
      }
      if (profile.relationship === 'self') {
        badgesHtml += `<span class="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold">Bạn</span>`;
      } else if (profile.relationship === 'friend') {
        badgesHtml += `<span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">✓ Bạn bè</span>`;
      }
      badgeContainer.innerHTML = badgesHtml;
    }

    // 5. Action Buttons
    const btnChat = document.getElementById('btn-uprofile-chat');
    const btnMoments = document.getElementById('btn-uprofile-view-moments');
    const btnAdd = document.getElementById('btn-uprofile-add');
    const btnUnfriend = document.getElementById('btn-uprofile-unfriend');

    if (btnChat) {
      if (profile.relationship === 'self') {
        btnChat.classList.add('hidden');
      } else {
        btnChat.classList.remove('hidden');
        btnChat.onclick = () => openChatFromProfile(profile.uid, profile.username, profile.display_name, profile.profile_picture_url);
      }
    }

    if (btnMoments) {
      if (profile.relationship === 'friend' || profile.relationship === 'self') {
        btnMoments.classList.remove('hidden');
        btnMoments.onclick = () => {
          closeUserProfileModal();
          viewFriendMoments(profile.uid);
        };
      } else {
        btnMoments.classList.add('hidden');
      }
    }

    if (btnAdd) {
      if (profile.relationship === 'none') {
        btnAdd.classList.remove('hidden');
        btnAdd.onclick = () => sendFriendRequestFromProfile(profile.username || profile.uid);
      } else {
        btnAdd.classList.add('hidden');
      }
    }

    if (btnUnfriend) {
      if (profile.relationship === 'friend') {
        btnUnfriend.classList.remove('hidden');
        btnUnfriend.onclick = () => unfriendFromProfile(profile.uid, profile.display_name || profile.username);
      } else {
        btnUnfriend.classList.add('hidden');
      }
    }

    // 6. Detailed Fields
    if (uidEl) uidEl.textContent = profile.uid || '-';
    if (emailEl) emailEl.textContent = profile.email || 'Ẩn theo chính sách bảo mật Locket';
    if (phoneEl) phoneEl.textContent = profile.phone_number || 'Chưa công khai';

    if (linkEl) {
      linkEl.textContent = profile.invite_link || '-';
      linkEl.href = profile.invite_link || '#';
    }

    const tokenRow = document.getElementById('uprofile-token-row');
    const tokenEl = document.getElementById('uprofile-token');
    if (tokenRow && tokenEl) {
      if (profile.invite_token) {
        tokenRow.classList.remove('hidden');
        tokenEl.textContent = profile.invite_token;
      } else {
        tokenRow.classList.add('hidden');
      }
    }

    const deviceRow = document.getElementById('uprofile-device-row');
    const deviceEl = document.getElementById('uprofile-device');
    if (deviceRow && deviceEl) {
      if (profile.device_model || profile.ios_version) {
        deviceRow.classList.remove('hidden');
        deviceEl.textContent = `${profile.device_model || 'Thiết bị Apple'} (${profile.ios_version || 'iOS'})`;
      } else {
        deviceEl.textContent = 'Ứng dụng Locket Camera';
      }
    }

    // Celebrity Preview Images
    const celebSection = document.getElementById('uprofile-celebrity-previews');
    const celebGrid = document.getElementById('uprofile-celebrity-images-grid');
    if (celebSection && celebGrid) {
      if (profile.celebrity_invite_image_urls && profile.celebrity_invite_image_urls.length > 0) {
        celebSection.classList.remove('hidden');
        celebGrid.innerHTML = profile.celebrity_invite_image_urls.map(url => `
          <div class="aspect-square rounded-xl overflow-hidden border border-amber-400/30 bg-black">
            <img src="${url}" alt="Preview" class="w-full h-full object-cover hover:scale-105 transition">
          </div>
        `).join('');
      } else {
        celebSection.classList.add('hidden');
      }
    }

    // 7. Friends List
    if (profile.privacy_restricted) {
      if (emailEl) emailEl.textContent = '🔒 Đã ẩn theo cài đặt riêng tư';
      if (phoneEl) phoneEl.textContent = '🔒 Đã ẩn theo cài đặt riêng tư';
      if (deviceRow) deviceRow.classList.add('hidden');
      if (friendsCountEl) friendsCountEl.textContent = 'Đã ẩn';
      if (friendsListEl) {
        friendsListEl.innerHTML = `
          <div class="col-span-full py-8 text-center text-gray-500 text-xs flex flex-col items-center justify-center gap-2">
            <i data-lucide="shield-alert" class="w-7 h-7 text-amber-400/80"></i>
            <span class="text-gray-300 font-semibold">Thông tin chi tiết & bạn bè đã được ẩn</span>
            <span class="text-[11px] text-gray-500">Chủ tài khoản đã tắt quyền xem thông tin cá nhân.</span>
          </div>
        `;
      }
    } else {
      if (friendsCountEl) friendsCountEl.textContent = friendsCount || 0;

      if (friendsListEl) {
        if (friends && friends.length > 0) {
          friendsListEl.innerHTML = friends.map(f => {
            const friendName = (f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : (f.username || f.uid));
            const friendSub = f.username ? `@${f.username}` : (f.uid ? `${f.uid.substring(0, 10)}...` : '');
            const friendAvatar = f.profile_picture_url || DEFAULT_AVATAR;
            const friendId = f.username || f.uid;
            return `
              <div onclick="openUserProfile('${friendId}')" class="p-2 rounded-xl bg-black/40 hover:bg-white/10 border border-white/5 hover:border-amber-400/40 cursor-pointer flex items-center justify-between gap-2.5 transition group" title="Nhấn để xem hồ sơ @${f.username || f.uid}">
                <div class="flex items-center gap-2.5 min-w-0">
                  <img src="${friendAvatar}" alt="${escapeHtml(friendName)}" class="w-8 h-8 rounded-full object-cover border border-white/10 group-hover:border-amber-400/50 transition shrink-0" onerror="this.src=DEFAULT_AVATAR">
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-white group-hover:text-amber-400 truncate transition">${escapeHtml(friendName)}</p>
                    <p class="text-[10px] text-gray-400 font-mono truncate">${escapeHtml(friendSub)}</p>
                  </div>
                </div>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-gray-500 group-hover:text-amber-400 group-hover:translate-x-0.5 transition shrink-0"></i>
              </div>
            `;
          }).join('');
        } else if (mutualFriends && mutualFriends.length > 0) {
        friendsListEl.innerHTML = `
          <div class="col-span-full mb-1 text-[11px] text-amber-400 font-bold flex items-center gap-1.5">
            <i data-lucide="sparkles" class="w-3 h-3"></i>
            <span>Bạn bè kết nối trên hệ thống (${mutualFriends.length}):</span>
          </div>
          ${mutualFriends.map(f => {
            const friendName = (f.first_name ? `${f.first_name} ${f.last_name || ''}`.trim() : (f.username || f.uid));
            const friendSub = f.username ? `@${f.username}` : (f.uid ? `${f.uid.substring(0, 10)}...` : '');
            const friendAvatar = f.profile_picture_url || DEFAULT_AVATAR;
            const friendId = f.username || f.uid;
            return `
              <div onclick="openUserProfile('${friendId}')" class="p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-400 cursor-pointer flex items-center justify-between gap-2.5 transition group" title="Nhấn để xem hồ sơ @${f.username || f.uid}">
                <div class="flex items-center gap-2.5 min-w-0">
                  <img src="${friendAvatar}" alt="${escapeHtml(friendName)}" class="w-8 h-8 rounded-full object-cover border border-amber-500/40 shrink-0" onerror="this.src=DEFAULT_AVATAR">
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-white group-hover:text-amber-400 truncate transition">${escapeHtml(friendName)}</p>
                    <p class="text-[10px] text-amber-300 font-mono truncate">${escapeHtml(friendSub)}</p>
                  </div>
                </div>
                <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-amber-400 shrink-0"></i>
              </div>
            `;
          }).join('')}
        `;
      } else {
        friendsListEl.innerHTML = `
          <div class="col-span-full py-4 text-center text-gray-500 text-xs">
            ${profile.celebrity ? `Tài khoản nổi tiếng có ${friendsCount || 3000} bạn bè trên Locket.` : 'Danh sách bạn bè riêng tư (Locket chỉ cho phép chính chủ xem danh sách bạn bè qua bảo mật Firebase).'}
          </div>
        `;
      }
    }
  }

    // 8. Recent Moments
    const momentsCountEl = document.getElementById('uprofile-moments-count');
    if (momentsCountEl) momentsCountEl.textContent = recentMoments ? recentMoments.length : 0;

    const viewAllMomentsBtn = document.getElementById('btn-uprofile-view-all-moments');

    if (momentsGridEl) {
      if (recentMoments && recentMoments.length > 0) {
        if (viewAllMomentsBtn) {
          viewAllMomentsBtn.classList.remove('hidden');
          viewAllMomentsBtn.onclick = () => {
            closeUserProfileModal();
            viewFriendMoments(profile.uid);
          };
        }
        momentsGridEl.innerHTML = recentMoments.map(m => `
          <div class="relative aspect-square rounded-xl overflow-hidden group border border-white/10 bg-black cursor-pointer hover:border-amber-400/50 transition" onclick="closeUserProfileModal(); viewFriendMoments('${profile.uid}')">
            <img src="${m.thumbnail_url}" alt="Moment" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
            ${m.video_url ? '<div class="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/60 text-white"><i data-lucide="play" class="w-2.5 h-2.5 fill-white"></i></div>' : ''}
            ${m.caption ? `<div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-[10px] text-white truncate font-medium">${escapeHtml(m.caption)}</div>` : ''}
          </div>
        `).join('');
      } else {
        if (viewAllMomentsBtn) viewAllMomentsBtn.classList.add('hidden');
        momentsGridEl.innerHTML = `
          <div class="col-span-full py-4 text-center text-gray-500 text-xs">
            ${profile.relationship === 'friend' || profile.relationship === 'self' ? 'Chưa có khoảnh khắc nào gần đây' : 'Chỉ bạn bè mới có thể xem khoảnh khắc'}
          </div>
        `;
      }
    }

    lucide.createIcons();
  } catch (err) {
    console.error('Lỗi nạp profile:', err);
    showToast(err.message || 'Không thể tải hồ sơ người dùng', 'error');
    if (displayNameEl) displayNameEl.textContent = 'Không tìm thấy hồ sơ';
    if (usernameEl) usernameEl.textContent = `@${identifier}`;
    if (friendsListEl) {
      friendsListEl.innerHTML = `<div class="col-span-full py-4 text-center text-rose-400 text-xs">${escapeHtml(err.message || 'Lỗi khi tải hồ sơ')}</div>`;
    }
  }
}

function updateProfileHistoryBackBtn() {
  const btnBack = document.getElementById('btn-profile-history-back');
  const countSpan = document.getElementById('uprofile-history-count');
  if (!btnBack) return;
  if (profileHistory.length > 0) {
    btnBack.classList.remove('hidden');
    if (countSpan) countSpan.textContent = profileHistory.length;
  } else {
    btnBack.classList.add('hidden');
  }
}

function historyBackUserProfile() {
  if (profileHistory.length === 0) return;
  const prev = profileHistory.pop();
  if (prev && prev.profile) {
    openUserProfile(prev.profile.uid || prev.profile.username, false);
  }
}

function closeUserProfileModal() {
  const modal = document.getElementById('modal-user-profile');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  profileHistory = [];
  currentProfileData = null;
  updateProfileHistoryBackBtn();
}

function copyUserProfileUsername() {
  if (!currentProfileData || !currentProfileData.profile) return;
  const username = currentProfileData.profile.username || currentProfileData.profile.uid;
  navigator.clipboard.writeText(username).then(() => {
    showToast(`Đã sao chép: @${username} 📋`, 'success');
  });
}

function copyUserProfileUid() {
  if (!currentProfileData || !currentProfileData.profile) return;
  const uid = currentProfileData.profile.uid;
  navigator.clipboard.writeText(uid).then(() => {
    showToast(`Đã sao chép UID: ${uid} 📋`, 'success');
  });
}

function copyUserProfileLink() {
  if (!currentProfileData || !currentProfileData.profile) return;
  const link = currentProfileData.profile.invite_link;
  if (!link) {
    showToast('Người dùng chưa có link Locket công khai', 'info');
    return;
  }
  navigator.clipboard.writeText(link).then(() => {
    showToast(`Đã sao chép link Locket: ${link} 📋`, 'success');
  });
}

function copyUserProfileToken() {
  if (!currentProfileData || !currentProfileData.profile || !currentProfileData.profile.invite_token) {
    showToast('Người dùng chưa có Invite Token', 'info');
    return;
  }
  const token = currentProfileData.profile.invite_token;
  navigator.clipboard.writeText(token).then(() => {
    showToast(`Đã sao chép Invite Token: ${token} 📋`, 'success');
  });
}

function openChatFromProfile(peerUid, username, displayName, avatar) {
  closeUserProfileModal();
  openChatWithAuthor(peerUid, displayName, avatar, username);
}

async function sendFriendRequestFromProfile(usernameOrUid) {
  showToast('Đang gửi lời mời kết bạn...', 'info');
  try {
    const res = await apiFetch('/api/locket/friends/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameOrUid })
    });
    if (res && res.success) {
      showToast('Đã gửi lời mời kết bạn thành công! 🎉', 'success');
      openUserProfile(usernameOrUid, false);
    } else {
      showToast(res.msg || 'Không thể gửi kết bạn', 'error');
    }
  } catch (e) {
    showToast(e.message || 'Lỗi gửi kết bạn', 'error');
  }
}

async function unfriendFromProfile(targetUid, name) {
  if (!confirm(`Bạn có chắc muốn hủy kết bạn với ${name}?`)) return;
  try {
    const res = await apiFetch('/api/locket/friends/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userUid: targetUid })
    });
    if (res && res.success) {
      showToast(`Đã hủy kết bạn với ${name}`, 'success');
      await loadFriends();
      openUserProfile(targetUid, false);
    } else {
      showToast(res.msg || 'Không thể hủy kết bạn', 'error');
    }
  } catch (e) {
    showToast(e.message || 'Lỗi hủy kết bạn', 'error');
  }
}
