import { sound } from './audio.js';
import { OPTION_LABELS, t } from './i18n.js';
import { downloadStoryCard } from './story-card.js';
import {
  BOX_COLORS,
  GLAZE_COLORS,
  RIBBON_COLORS,
  createGennaScene
} from './three-scene.js';

const GLAZE_KEYS = Object.keys(GLAZE_COLORS);
const TOPPER_KEYS = ['none', 'star', 'diamond', 'heart', 'moon', 'clover'];
const LIGHT_KEYS = ['warm', 'colorful', 'tibeb', 'pastel', 'off'];
const LIGHT_PATTERN_KEYS = ['mixed', 'twinkle', 'fade', 'chase', 'steady'];

// Shown on the opening page: a fully dressed tree with gifts resting around it.
const SAMPLE_TREE_STYLE = {
  glaze: 'ivory', topper: 'star', lights: 'colorful', lightPattern: 'mixed',
  ornaments: 'glass', snow: true, candy: true
};
const SAMPLE_GIFTS = [
  ['square', 'crimson', 'solid', 'cream'], ['tall', 'forest', 'dots', 'gold'],
  ['wide', 'navy', 'stripes', 'cream'], ['round', 'gold', 'tibeb', 'crimson'],
  ['square', 'plum', 'dots', 'gold'], ['tall', 'ivory', 'stripes', 'crimson'],
  ['wide', 'midnight', 'solid', 'blush'], ['square', 'turquoise', 'dots', 'cream']
].map(([boxShape, boxColor, pattern, ribbonColor], i) => ({
  id: `sample-${i}`, senderName: 'Friend', boxShape, boxColor, pattern, ribbonColor,
  slotIndex: i, locked: true, message: null, openDate: null, createdAt: new Date().toISOString()
}));
const ORNAMENT_KEYS = ['glass', 'vintage', 'ceramic', 'none'];

const BOX_SHAPE_KEYS = ['square', 'tall', 'wide', 'round'];
const BOX_COLOR_KEYS = Object.keys(BOX_COLORS);
const PATTERN_KEYS = ['solid', 'dots', 'stripes', 'tibeb'];
const RIBBON_KEYS = Object.keys(RIBBON_COLORS);

const state = {
  lang: localStorage.getItem('genna_lang') === 'am' ? 'am' : 'en',
  config: null,
  currentTree: null,
  editingTreeMode: false,
  // Owner PINs exist only in this page session after explicit entry.
  // Never restore owner access from localStorage when a tree link is opened.
  ownerPasscodes: {},
  treeDraft: {
    glaze: 'ivory',
    topper: 'none',
    lights: 'off',
    lightPattern: 'mixed',
    ornaments: 'none',
    snow: false,
    candy: false,
    unlockPreset: 'genna'
  },
  giftDraft: {
    boxShape: 'square',
    boxColor: 'crimson',
    pattern: 'solid',
    ribbonColor: 'cream'
  },
  activeGift: null,
  pendingCreatedSlug: '',
  slugManuallyEdited: false
};

// Remove PINs persisted by older versions; a shared link must always open as a visitor.
try { localStorage.removeItem('genna_owner_codes'); } catch { /* ignore storage errors */ }

function getMySlug() {
  try { return localStorage.getItem('genna_my_slug') || ''; } catch { return ''; }
}

function saveOwnerPasscode(slug, code) {
  if (!slug || !code) return;
  try { localStorage.setItem('genna_my_slug', slug); } catch { /* ignore */ }
  state.ownerPasscodes[slug] = code;
}

function loadMyGifts(slug) {
  try {
    const all = JSON.parse(localStorage.getItem('genna_my_gifts') || '{}');
    return Array.isArray(all[slug]) ? all[slug] : [];
  } catch {
    return [];
  }
}

function saveMyGift(slug, entry) {
  try {
    const all = JSON.parse(localStorage.getItem('genna_my_gifts') || '{}');
    const list = Array.isArray(all[slug]) ? all[slug] : [];
    list.push(entry);
    all[slug] = list;
    localStorage.setItem('genna_my_gifts', JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}

function removeMyGiftLocal(slug, giftId) {
  try {
    const all = JSON.parse(localStorage.getItem('genna_my_gifts') || '{}');
    const list = Array.isArray(all[slug]) ? all[slug] : [];
    all[slug] = list.filter((g) => g.giftId !== giftId);
    localStorage.setItem('genna_my_gifts', JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
}

const els = {
  homeHeader: document.getElementById('homeHeader'),
  homeActions: document.getElementById('homeActions'),
  stageSection: document.getElementById('stageSection'),
  canvasStage: document.getElementById('canvasStage'),
  treeDetails: document.getElementById('treeDetails'),
  notFoundView: document.getElementById('notFoundView'),
  langToggle: document.getElementById('langToggle'),
  muteToggleBtn: document.getElementById('muteToggleBtn'),
  openHelpBtn: document.getElementById('openHelpBtn'),
  openSupportHomeBtn: document.getElementById('openSupportHomeBtn'),
  openMakeSheetBtn: document.getElementById('openMakeSheetBtn'),
  openByCodeBtn: document.getElementById('openByCodeBtn'),
  treeOwnerTitle: document.getElementById('treeOwnerTitle'),
  treeMadeDate: document.getElementById('treeMadeDate'),
  treeGiftCounter: document.getElementById('treeGiftCounter'),
  treeOpenLine: document.getElementById('treeOpenLine'),
  treeNoteLine: document.getElementById('treeNoteLine'),
  openGiftSheetBtn: document.getElementById('openGiftSheetBtn'),
  copyTreeLinkBtn: document.getElementById('copyTreeLinkBtn'),
  telegramShareLink: document.getElementById('telegramShareLink'),
  storyCardBtn: document.getElementById('storyCardBtn'),
  editTreeLookBtn: document.getElementById('editTreeLookBtn'),
  deleteMyGiftTrigger: document.getElementById('deleteMyGiftTrigger'),
  unlockOwnerTrigger: document.getElementById('unlockOwnerTrigger'),
  giftNotificationsBtn: document.getElementById('giftNotificationsBtn'),

  // Tree sheet
  treeSheetBackdrop: document.getElementById('treeSheetBackdrop'),
  closeTreeSheetBtn: document.getElementById('closeTreeSheetBtn'),
  treeSheetTitle: document.getElementById('treeSheetTitle'),
  treeForm: document.getElementById('treeForm'),
  treeCreateIdentityFields: document.getElementById('treeCreateIdentityFields'),
  treeNameInput: document.getElementById('treeNameInput'),
  treeSlugInput: document.getElementById('treeSlugInput'),
  slugHintText: document.getElementById('slugHintText'),
  glazePicker: document.getElementById('glazePicker'),
  glazeSelectedLabel: document.getElementById('glazeSelectedLabel'),
  topperPicker: document.getElementById('topperPicker'),
  topperSelectedLabel: document.getElementById('topperSelectedLabel'),
  lightsPicker: document.getElementById('lightsPicker'),
  lightPatternPicker: document.getElementById('lightPatternPicker'),
  lightPatternSelectedLabel: document.getElementById('lightPatternSelectedLabel'),
  candyPicker: document.getElementById('candyPicker'),
  candySelectedLabel: document.getElementById('candySelectedLabel'),
  snowPicker: document.getElementById('snowPicker'),
  snowSelectedLabel: document.getElementById('snowSelectedLabel'),
  copyMyTreeLinkBtn: document.getElementById('copyMyTreeLinkBtn'),
  savedLinkValue: document.getElementById('savedLinkValue'),
  copySavedLinkBtn: document.getElementById('copySavedLinkBtn'),
  lightsSelectedLabel: document.getElementById('lightsSelectedLabel'),
  ornamentsPicker: document.getElementById('ornamentsPicker'),
  ornamentsSelectedLabel: document.getElementById('ornamentsSelectedLabel'),
  treeUnlockField: document.getElementById('treeUnlockField'),
  unlockPresetPicker: document.getElementById('unlockPresetPicker'),
  treeGreetingInput: document.getElementById('treeGreetingInput'),
  treePasscodeField: document.getElementById('treePasscodeField'),
  treeAccessCodeInput: document.getElementById('treeAccessCodeInput'),
  treeFormError: document.getElementById('treeFormError'),
  treeFormSubmitBtn: document.getElementById('treeFormSubmitBtn'),

  // Gift sheet
  giftSheetBackdrop: document.getElementById('giftSheetBackdrop'),
  closeGiftSheetBtn: document.getElementById('closeGiftSheetBtn'),
  giftForm: document.getElementById('giftForm'),
  boxShapePicker: document.getElementById('boxShapePicker'),
  boxShapeSelectedLabel: document.getElementById('boxShapeSelectedLabel'),
  boxColorPicker: document.getElementById('boxColorPicker'),
  boxColorSelectedLabel: document.getElementById('boxColorSelectedLabel'),
  patternPicker: document.getElementById('patternPicker'),
  patternSelectedLabel: document.getElementById('patternSelectedLabel'),
  ribbonColorPicker: document.getElementById('ribbonColorPicker'),
  ribbonSelectedLabel: document.getElementById('ribbonSelectedLabel'),
  giftSenderInput: document.getElementById('giftSenderInput'),
  giftMessageInput: document.getElementById('giftMessageInput'),
  giftOpenDateInput: document.getElementById('giftOpenDateInput'),
  giftFormError: document.getElementById('giftFormError'),
  giftSubmitBtn: document.getElementById('giftSubmitBtn'),

  // Dialogs
  giftReadModal: document.getElementById('giftReadModal'),
  giftReadTitle: document.getElementById('giftReadTitle'),
  giftReadBody: document.getElementById('giftReadBody'),
  giftReadDate: document.getElementById('giftReadDate'),
  giftReadOwnerDeleteWrap: document.getElementById('giftReadOwnerDeleteWrap'),
  giftReadDeleteBtn: document.getElementById('giftReadDeleteBtn'),

  codeSavedModal: document.getElementById('codeSavedModal'),
  savedCodeValue: document.getElementById('savedCodeValue'),
  copySavedCodeBtn: document.getElementById('copySavedCodeBtn'),
  continueToTreeBtn: document.getElementById('continueToTreeBtn'),

  openCodeModal: document.getElementById('openCodeModal'),
  openCodeForm: document.getElementById('openCodeForm'),
  openCodeSlugField: document.getElementById('openCodeSlugField'),
  openCodeSlugInput: document.getElementById('openCodeSlugInput'),
  openCodePassInput: document.getElementById('openCodePassInput'),
  openCodeError: document.getElementById('openCodeError'),

  deleteMyGiftModal: document.getElementById('deleteMyGiftModal'),
  myGiftsList: document.getElementById('myGiftsList'),

  helpModal: document.getElementById('helpModal'),
  supportModal: document.getElementById('supportModal'),
  supportCreatorName: document.getElementById('supportCreatorName'),
  supportCreatorRole: document.getElementById('supportCreatorRole'),
  supportBio: document.getElementById('supportBio'),
  supportPlaceholderAlert: document.getElementById('supportPlaceholderAlert'),
  telebirrPanel: document.getElementById('telebirrPanel'),
  bankPanel: document.getElementById('bankPanel'),
  supportExtraLinks: document.getElementById('supportExtraLinks'),
  toastEl: document.getElementById('toastEl')
};

let toastTimer = null;
let slugCheckTimer = null;

function showToast(msg) {
  els.toastEl.textContent = msg;
  els.toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toastEl.classList.add('hidden'), 3000);
}

async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand('copy');
    tmp.remove();
  }
  showToast(msg || t(state.lang, 'copiedToast'));
}

let scene3d = {
  setMode: () => {},
  setTreeStyle: () => {},
  setGifts: () => {},
  setGiftPreview: () => {},
  setViewportOffset: () => {},
  setAutoRotate: () => {},
  playIntro: () => {}
};

function initSceneSafely() {
  try {
    scene3d = createGennaScene(els.canvasStage, {
      onGiftSelect: (gift) => {
        sound.playOpen();
        openGiftReadModal(gift);
      }
    });
  } catch (err) {
    console.warn('3D scene fallback:', err);
    els.canvasStage.innerHTML =
      '<div style="height:100%;display:grid;place-items:center;color:#5a635d;font-size:0.95rem;padding:20px;">🎄 3D preview requires WebGL enabled in your browser.</div>';
  }
}

function optionLabel(group, key) {
  return OPTION_LABELS[group]?.[key]?.[state.lang] || key;
}

function formatCelebrationDate(tree) {
  if (tree.unlockPreset === 'christmas') {
    return state.lang === 'am' ? 'December 25' : 'December 25';
  }
  if (tree.unlockPreset === 'instant') {
    return state.lang === 'am' ? 'አሁን' : 'today';
  }
  return state.lang === 'am' ? 'ገና (ታኅሣሥ 29 / Jan 7)' : 'Genna (Jan 7)';
}

function renderTreeCustomizers() {
  // Glaze swatches
  els.glazeSelectedLabel.textContent = optionLabel('glaze', state.treeDraft.glaze);
  els.glazePicker.textContent = '';
  for (const key of GLAZE_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${state.treeDraft.glaze === key ? ' active' : ''}`;
    btn.style.backgroundColor = GLAZE_COLORS[key];
    btn.title = optionLabel('glaze', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.glaze = key;
      scene3d.setTreeStyle(state.treeDraft);
      renderTreeCustomizers();
    });
    els.glazePicker.appendChild(btn);
  }

  // Topper chips
  els.topperSelectedLabel.textContent = optionLabel('topper', state.treeDraft.topper);
  els.topperPicker.textContent = '';
  for (const key of TOPPER_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.treeDraft.topper === key ? ' active' : ''}`;
    btn.textContent = optionLabel('topper', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.topper = key;
      scene3d.setTreeStyle(state.treeDraft);
      renderTreeCustomizers();
    });
    els.topperPicker.appendChild(btn);
  }

  // Lights chips
  els.lightsSelectedLabel.textContent = optionLabel('lights', state.treeDraft.lights);
  els.lightsPicker.textContent = '';
  for (const key of LIGHT_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.treeDraft.lights === key ? ' active' : ''}`;
    btn.textContent = optionLabel('lights', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.lights = key;
      scene3d.setTreeStyle(state.treeDraft);
      renderTreeCustomizers();
    });
    els.lightsPicker.appendChild(btn);
  }

  // Ornaments chips
  els.ornamentsSelectedLabel.textContent = optionLabel('ornaments', state.treeDraft.ornaments);
  els.ornamentsPicker.textContent = '';
  for (const key of ORNAMENT_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.treeDraft.ornaments === key ? ' active' : ''}`;
    btn.textContent = optionLabel('ornaments', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.ornaments = key;
      scene3d.setTreeStyle(state.treeDraft);
      renderTreeCustomizers();
    });
    els.ornamentsPicker.appendChild(btn);
  }

  // Light pattern chips
  els.lightPatternSelectedLabel.textContent = optionLabel('lightPattern', state.treeDraft.lightPattern);
  els.lightPatternPicker.textContent = '';
  for (const key of LIGHT_PATTERN_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.treeDraft.lightPattern === key ? ' active' : ''}`;
    btn.textContent = optionLabel('lightPattern', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.lightPattern = key;
      if (state.treeDraft.lights === 'off') state.treeDraft.lights = 'warm';
      scene3d.setTreeStyle(state.treeDraft);
      renderTreeCustomizers();
    });
    els.lightPatternPicker.appendChild(btn);
  }

  // Candy canes and snow: independent on/off layers
  for (const [field, picker, label] of [
    ['candy', els.candyPicker, els.candySelectedLabel],
    ['snow', els.snowPicker, els.snowSelectedLabel]
  ]) {
    label.textContent = optionLabel('toggle', state.treeDraft[field] ? 'on' : 'off');
    picker.textContent = '';
    for (const value of [false, true]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-chip${state.treeDraft[field] === value ? ' active' : ''}`;
      btn.textContent = optionLabel('toggle', value ? 'on' : 'off');
      btn.addEventListener('click', () => {
        sound.playTap();
        state.treeDraft[field] = value;
        scene3d.setTreeStyle(state.treeDraft);
        renderTreeCustomizers();
      });
      picker.appendChild(btn);
    }
  }
}

function renderGiftCustomizers() {
  els.boxShapeSelectedLabel.textContent = optionLabel('boxShape', state.giftDraft.boxShape);
  els.boxShapePicker.textContent = '';
  for (const key of BOX_SHAPE_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.giftDraft.boxShape === key ? ' active' : ''}`;
    btn.textContent = optionLabel('boxShape', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.giftDraft.boxShape = key;
      scene3d.setGiftPreview(state.giftDraft);
      renderGiftCustomizers();
    });
    els.boxShapePicker.appendChild(btn);
  }

  els.boxColorSelectedLabel.textContent = optionLabel('boxColor', state.giftDraft.boxColor);
  els.boxColorPicker.textContent = '';
  for (const key of BOX_COLOR_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${state.giftDraft.boxColor === key ? ' active' : ''}`;
    btn.style.backgroundColor = BOX_COLORS[key];
    btn.title = optionLabel('boxColor', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.giftDraft.boxColor = key;
      scene3d.setGiftPreview(state.giftDraft);
      renderGiftCustomizers();
    });
    els.boxColorPicker.appendChild(btn);
  }

  els.patternSelectedLabel.textContent = optionLabel('pattern', state.giftDraft.pattern);
  els.patternPicker.textContent = '';
  for (const key of PATTERN_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-chip${state.giftDraft.pattern === key ? ' active' : ''}`;
    btn.textContent = optionLabel('pattern', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.giftDraft.pattern = key;
      scene3d.setGiftPreview(state.giftDraft);
      renderGiftCustomizers();
    });
    els.patternPicker.appendChild(btn);
  }

  els.ribbonSelectedLabel.textContent = optionLabel('ribbonColor', state.giftDraft.ribbonColor);
  els.ribbonColorPicker.textContent = '';
  for (const key of RIBBON_KEYS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${state.giftDraft.ribbonColor === key ? ' active' : ''}`;
    btn.style.backgroundColor = RIBBON_COLORS[key];
    btn.title = optionLabel('ribbonColor', key);
    btn.addEventListener('click', () => {
      sound.playTap();
      state.giftDraft.ribbonColor = key;
      scene3d.setGiftPreview(state.giftDraft);
      renderGiftCustomizers();
    });
    els.ribbonColorPicker.appendChild(btn);
  }
}

function renderSupportModal() {
  const sup = state.config?.creatorSupport;
  if (!sup) return;

  els.supportCreatorName.textContent = sup.creatorName;
  els.supportCreatorRole.textContent =
    state.lang === 'am' ? t('am', 'supportRoleFallback') : sup.creatorRole;
  els.supportBio.textContent =
    state.lang === 'am' ? t('am', 'supportBioFallback') : sup.bio || t('en', 'supportBioFallback');
  els.supportPlaceholderAlert.classList.toggle('hidden', !sup.isPlaceholder);

  function makeAccountRow(title, number, holder) {
    const row = document.createElement('div');
    row.className = 'account-row';
    const info = document.createElement('div');
    const titleEl = document.createElement('strong');
    titleEl.textContent = title;
    const numEl = document.createElement('div');
    numEl.className = 'account-num';
    numEl.textContent = number;
    info.append(titleEl, numEl);
    if (holder) {
      const h = document.createElement('span');
      h.className = 'account-holder';
      h.textContent = holder;
      info.appendChild(h);
    }
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'copy-mini-btn';
    copyBtn.textContent = t(state.lang, 'copyNumberBtn');
    copyBtn.setAttribute('aria-label', `${t(state.lang, 'copyNumberBtn')} ${title}`);
    copyBtn.addEventListener('click', () => {
      // Copy only the payment identifier so users can paste it directly
      // into the phone/account-number field in their payment app.
      copyText(String(number).trim(), t(state.lang, 'paymentNumberCopiedToast'));
    });
    row.append(info, copyBtn);
    return row;
  }

  els.telebirrPanel.textContent = '';
  if (sup.telebirr) {
    els.telebirrPanel.appendChild(
      makeAccountRow('Telebirr', sup.telebirr.number, sup.telebirr.holder)
    );
  }
  const telebirrHint = document.createElement('p');
  telebirrHint.className = 'payment-help-note';
  telebirrHint.textContent = t(state.lang, 'paymentHelpNote');
  els.telebirrPanel.appendChild(telebirrHint);

  els.bankPanel.textContent = '';
  for (const bank of sup.banks || []) {
    els.bankPanel.appendChild(makeAccountRow(bank.bank, bank.account, bank.holder));
  }
  const bankHint = document.createElement('p');
  bankHint.className = 'payment-help-note';
  bankHint.textContent = t(state.lang, 'paymentHelpNote');
  els.bankPanel.appendChild(bankHint);

  els.supportExtraLinks.textContent = '';
  if (sup.telegramHandle && sup.telegramHandle !== 'your_telegram_handle') {
    const tg = document.createElement('a');
    tg.href = `https://t.me/${encodeURIComponent(sup.telegramHandle)}`;
    tg.target = '_blank';
    tg.rel = 'noopener noreferrer';
    tg.className = 'inline-underline-link';
    tg.textContent = t(state.lang, 'telegramDmBtn');
    els.supportExtraLinks.appendChild(tg);
  }
  if (sup.yebunaUrl) {
    const yb = document.createElement('a');
    yb.href = sup.yebunaUrl;
    yb.target = '_blank';
    yb.rel = 'noopener noreferrer';
    yb.className = 'inline-underline-link';
    yb.textContent = t(state.lang, 'yebunaBtn');
    els.supportExtraLinks.appendChild(yb);
  }
}

function applyTranslations() {
  document.documentElement.lang = state.lang;
  els.langToggle.textContent = state.lang === 'am' ? 'አማ' : 'EN';
  els.muteToggleBtn.textContent = sound.isMuted() ? '🔇' : '🔊';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(state.lang, key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(state.lang, key));
  });

  renderTreeCustomizers();
  renderGiftCustomizers();
  renderSupportModal();

  if (state.currentTree) {
    renderTreeDetails(state.currentTree);
  }
}

function openGiftReadModal(gift) {
  if (!state.currentTree) return;
  state.activeGift = gift;
  els.giftReadTitle.textContent = t(state.lang, 'giftFromTitle', { name: gift.senderName });
  els.giftReadBody.textContent = gift.message == null && !state.currentTree.ownerRevealed
    ? (state.lang === 'am' ? 'የዚህን ዛፍ መልእክቶች ባለቤቱ ብቻ ማንበብ ይችላል። 🎁' : 'Only the tree owner can read the messages. 🎁')
    : gift.locked
    ? (gift.openDate ? `This letter is sealed until ${new Date(`${gift.openDate}T00:00:00`).toLocaleDateString(state.lang === 'am' ? 'am-ET' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}. Come back on that day to read it.` : t(state.lang, 'giftLockedBody', { date: formatCelebrationDate(state.currentTree) }))
    : gift.message;
  els.giftReadDate.textContent = new Date(gift.createdAt).toLocaleDateString(
    state.lang === 'am' ? 'am-ET' : 'en-US',
    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
  );

  els.giftReadOwnerDeleteWrap.classList.toggle('hidden', !state.currentTree.ownerRevealed);
  els.giftReadModal.classList.remove('hidden');
}

// `intro: true` is only for opening a tree link. Placing, deleting or restyling must NOT
// re-assemble the tree: the 3D scene updates in place and only a new gift drops in.
function renderTreeDetails(tree, { animateNewestId = null, intro = false } = {}) {
  state.currentTree = tree;
  scene3d.setMode('tree');
  if (intro) scene3d.setGifts([]); // fresh tree: clear the previous one's gifts
  scene3d.setTreeStyle({
    glaze: tree.glaze,
    topper: tree.topper,
    lights: tree.lights,
    lightPattern: tree.lightPattern,
    ornaments: tree.ornaments,
    snow: tree.snow,
    candy: tree.candy
  });
  if (intro) scene3d.playIntro(); // before setGifts so the gifts wait for the tree to finish
  scene3d.setGifts(tree.gifts, { animateNewestId });

  const titleText =
    state.lang === 'am' ? `የ${tree.ownerName} ዛፍ` : `${tree.ownerName}'s tree`;
  document.title = `${titleText} · Ye-Genna`;
  els.treeOwnerTitle.textContent = titleText;

  const madeFormatted = new Date(tree.createdAt).toLocaleDateString(
    state.lang === 'am' ? 'am-ET' : 'en-US',
    { month: 'long', day: 'numeric', year: 'numeric' }
  );
  els.treeMadeDate.textContent = t(state.lang, 'madeOnLabel', { date: madeFormatted });

  if (tree.giftCount === 0) {
    els.treeGiftCounter.textContent = t(state.lang, 'giftsUnderTreeZero');
  } else if (tree.giftCount === 1) {
    els.treeGiftCounter.textContent = t(state.lang, 'giftsUnderTreeOne');
  } else {
    els.treeGiftCounter.textContent = t(state.lang, 'giftsUnderTreeMany', {
      count: tree.giftCount
    });
  }

  if (tree.unlockPreset === 'instant') {
    els.treeOpenLine.textContent = t(state.lang, 'opensInstant');
  } else if (tree.isUnlocked) {
    els.treeOpenLine.textContent = t(state.lang, 'opensToday');
  } else {
    const diffMs = Math.max(0, Date.parse(tree.unlockAt) - Date.now());
    const days = Math.ceil(diffMs / 86_400_000);
    if (days <= 1) {
      const hours = Math.max(1, Math.ceil(diffMs / 3_600_000));
      els.treeOpenLine.textContent = t(state.lang, 'opensHours', {
        hours,
        date: formatCelebrationDate(tree)
      });
    } else {
      els.treeOpenLine.textContent = t(state.lang, 'opensInDays', {
        days,
        date: formatCelebrationDate(tree)
      });
    }
  }

  if (tree.greeting) {
    els.treeNoteLine.textContent = tree.greeting;
    els.treeNoteLine.classList.remove('hidden');
  } else {
    els.treeNoteLine.classList.add('hidden');
  }

  const shareUrl = `${window.location.origin}/t/${tree.slug}`;
  const tgMsg =
    state.lang === 'am'
      ? `የገና ዛፌን ተክያለሁ! ከታኅሣሥ 29 በፊት 3D ስጦታ ከዛፌ ስር ይተዉልኝ፡`
      : `Leave a 3D gift box under my Genna tree before Tahsas 29!`;
  els.telegramShareLink.href = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(tgMsg)}`;

  // Owner controls are shown only in the explicitly PIN-unlocked response.
  els.editTreeLookBtn.classList.toggle('hidden', !tree.ownerRevealed);
  els.deleteMyGiftTrigger.classList.add('hidden'); // sender delete removed: owner-only
  els.unlockOwnerTrigger.classList.toggle(
    'hidden',
    !tree.hasPasscode || tree.ownerRevealed
  );
  els.giftNotificationsBtn.classList.toggle('hidden', !tree.ownerRevealed || !state.config?.pushNotifications?.enabled);
  if (tree.ownerRevealed && state.config?.pushNotifications?.enabled) updateNotificationButtonLabel();
}

function showScreen(screen) {
  els.homeHeader.classList.toggle('hidden', screen !== 'home');
  els.homeActions.classList.toggle('hidden', screen !== 'home');
  els.stageSection.classList.toggle('hidden', screen === 'notFound');
  els.treeDetails.classList.toggle('hidden', screen !== 'tree');
  els.notFoundView.classList.toggle('hidden', screen !== 'notFound');

  if (screen === 'home') {
    document.title = 'Ye-Genna (የገና ዛፍ) — 3D Genna Tree';
    scene3d.setMode('tree');
    scene3d.setTreeStyle(SAMPLE_TREE_STYLE);
    scene3d.setGifts(SAMPLE_GIFTS);
    scene3d.playIntro();
    els.copyMyTreeLinkBtn.classList.toggle('hidden', !getMySlug());
  }
}

async function openTreeSheet(editMode = false) {
  state.editingTreeMode = editMode;
  els.treeFormError.classList.add('hidden');
  els.treeSheetTitle.textContent = t(
    state.lang,
    editMode ? 'sheetEditTitle' : 'sheetMakeTitle'
  );
  els.treeFormSubmitBtn.textContent = t(
    state.lang,
    editMode ? 'saveTreeStyleSubmit' : 'createTreeSubmit'
  );

  els.treeCreateIdentityFields.classList.toggle('hidden', editMode);
  els.treeUnlockField.classList.toggle('hidden', editMode);
  els.treePasscodeField.classList.toggle('hidden', editMode);
  els.treeNameInput.required = !editMode;

  if (editMode && state.currentTree) {
    state.treeDraft = {
      glaze: state.currentTree.glaze,
      topper: state.currentTree.topper,
      lights: state.currentTree.lights,
      lightPattern: state.currentTree.lightPattern || 'mixed',
      ornaments: state.currentTree.ornaments,
      snow: Boolean(state.currentTree.snow),
      candy: Boolean(state.currentTree.candy),
      unlockPreset: state.currentTree.unlockPreset
    };
    els.treeGreetingInput.value = state.currentTree.greeting || '';
  } else {
    state.treeDraft = {
      glaze: 'ivory',
      topper: 'none',
      lights: 'off',
      lightPattern: 'mixed',
      ornaments: 'none',
      snow: false,
      candy: false,
      unlockPreset: 'genna'
    };
    els.treeGreetingInput.value = '';
    els.treeAccessCodeInput.value = '';
  }

  scene3d.setMode('tree');
  scene3d.setTreeStyle(state.treeDraft);
  if (!editMode) scene3d.playIntro();
  scene3d.setSheetView(true);
  scene3d.setViewportOffset(0);
  if (!editMode) scene3d.setGifts([]);
  renderTreeCustomizers();
  els.treeSheetBackdrop.classList.remove('hidden');
}

function closeTreeSheet() {
  els.treeSheetBackdrop.classList.add('hidden');
  scene3d.setViewportOffset(0);
  scene3d.setSheetView(false);
  if (state.currentTree) {
    scene3d.setTreeStyle({
      glaze: state.currentTree.glaze,
      topper: state.currentTree.topper,
      lights: state.currentTree.lights,
      lightPattern: state.currentTree.lightPattern,
      ornaments: state.currentTree.ornaments,
      snow: state.currentTree.snow,
      candy: state.currentTree.candy
    });
  } else {
    scene3d.setTreeStyle(SAMPLE_TREE_STYLE);
    scene3d.setGifts(SAMPLE_GIFTS);
  }
}

function base64UrlToUint8Array(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

async function getActivePushSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration ? registration.pushManager.getSubscription() : null;
}

async function updateNotificationButtonLabel() {
  if (!els.giftNotificationsBtn || !state.currentTree?.ownerRevealed) return;
  try {
    const subscription = await getActivePushSubscription();
    if (!subscription) {
      els.giftNotificationsBtn.textContent = t(state.lang, 'enableGiftNotifications');
      return;
    }
    const response = await fetch(`/api/trees/${encodeURIComponent(state.currentTree.slug)}/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`, {
      headers: { 'X-Tree-Passcode': state.ownerPasscodes[state.currentTree.slug] || '' }
    });
    const data = response.ok ? await response.json() : { subscribed: false };
    els.giftNotificationsBtn.textContent = t(state.lang, data.subscribed ? 'disableGiftNotifications' : 'enableGiftNotifications');
  } catch {
    els.giftNotificationsBtn.textContent = t(state.lang, 'enableGiftNotifications');
  }
}

async function manageGiftNotifications() {
  const tree = state.currentTree;
  const passcode = tree && state.ownerPasscodes[tree.slug];
  if (!tree || !passcode) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    showToast(t(state.lang, 'notificationsUnsupported'));
    return;
  }
  if (!state.config?.pushNotifications?.enabled || !state.config.pushNotifications.publicKey) {
    showToast(t(state.lang, 'notificationsError'));
    return;
  }
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isIOS && !isStandalone) {
    showToast(t(state.lang, 'notificationsInstallFirst'));
    return;
  }
  try {
    // Request permission while the browser still recognizes this as a direct button gesture.
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        showToast(t(state.lang, 'notificationsPermission'));
        return;
      }
    }
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    let subscription = await registration.pushManager.getSubscription();
    let createdSubscription = false;
    if (subscription) {
      const statusResponse = await fetch(`/api/trees/${encodeURIComponent(tree.slug)}/push-subscriptions?endpoint=${encodeURIComponent(subscription.endpoint)}`, {
        headers: { 'X-Tree-Passcode': passcode }
      });
      const status = statusResponse.ok ? await statusResponse.json() : { subscribed: false };
      if (status.subscribed) {
        await fetch(`/api/trees/${encodeURIComponent(tree.slug)}/push-subscriptions`, {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode, endpoint: subscription.endpoint })
        });
        showToast(t(state.lang, 'notificationsDisabled'));
        await updateNotificationButtonLabel();
        return;
      }
    } else {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(state.config.pushNotifications.publicKey)
      });
      createdSubscription = true;
    }
    const response = await fetch(`/api/trees/${encodeURIComponent(tree.slug)}/push-subscriptions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode, subscription: subscription.toJSON() })
    });
    if (!response.ok) {
      if (createdSubscription) await subscription.unsubscribe();
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || 'Subscription could not be saved.');
    }
    showToast(t(state.lang, 'notificationsSaved'));
    await updateNotificationButtonLabel();
  } catch (err) {
    console.warn('Gift notification setup failed:', err);
    showToast(t(state.lang, 'notificationsError'));
  }
}

function openGiftSheet() {
  els.giftFormError.classList.add('hidden');
  if (els.giftOpenDateInput) { const today = new Date(); const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0,10); els.giftOpenDateInput.min = local; els.giftOpenDateInput.value = local; }
  scene3d.setMode('giftPreview');
  scene3d.setGiftPreview(state.giftDraft);
  scene3d.setViewportOffset(80);
  renderGiftCustomizers();
  els.giftSheetBackdrop.classList.remove('hidden');
}

function closeGiftSheet() {
  els.giftSheetBackdrop.classList.add('hidden');
  scene3d.setViewportOffset(0);
  scene3d.setMode('tree');
}

async function loadTree(slug) {
  // Every navigation to a shared tree URL starts in visitor mode, including
  // the owner's own device and revisits in the same browser session.
  const res = await fetch(`/api/trees/${encodeURIComponent(slug)}`);
  if (!res.ok) {
    state.currentTree = null;
    showScreen('notFound');
    return;
  }
  const treeData = await res.json();
  showScreen('tree');
  renderTreeDetails(treeData.tree, { intro: true });
}

async function navigate(pathname, push = true) {
  if (push) {
    history.pushState({}, '', pathname);
  }
  const match = pathname.match(/^\/t\/([a-zA-Z0-9-]+)\/?$/);
  if (match) {
    await loadTree(match[1].toLowerCase());
    return;
  }
  state.currentTree = null;
  showScreen('home');
}

function scheduleSlugCheck(slug) {
  clearTimeout(slugCheckTimer);
  if (!slug) {
    els.slugHintText.textContent = '';
    els.slugHintText.className = 'hint-text';
    return;
  }
  slugCheckTimer = setTimeout(async () => {
    const res = await fetch(`/api/trees/check?slug=${encodeURIComponent(slug)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data.valid) {
      els.slugHintText.textContent = t(state.lang, 'slugInvalid');
      els.slugHintText.className = 'hint-text bad';
    } else if (data.available) {
      els.slugHintText.textContent = t(state.lang, 'slugAvailable', { slug: data.slug });
      els.slugHintText.className = 'hint-text ok';
    } else {
      els.slugHintText.textContent = t(state.lang, 'slugTaken');
      els.slugHintText.className = 'hint-text bad';
    }
  }, 220);
}

function setupListeners() {
  els.langToggle.addEventListener('click', () => {
    sound.playTap();
    state.lang = state.lang === 'en' ? 'am' : 'en';
    localStorage.setItem('genna_lang', state.lang);
    applyTranslations();
  });

  els.muteToggleBtn.addEventListener('click', () => {
    sound.toggleMute();
    els.muteToggleBtn.textContent = sound.isMuted() ? '🔇' : '🔊';
  });

  els.openHelpBtn.addEventListener('click', () => {
    sound.playTap();
    els.helpModal.classList.remove('hidden');
  });

  els.openSupportHomeBtn.addEventListener('click', () => {
    sound.playTap();
    renderSupportModal();
    els.supportModal.classList.remove('hidden');
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.getAttribute('data-close-dialog'))?.classList.add('hidden');
    });
  });

  document.querySelectorAll('.dialog-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  document.querySelectorAll('.pay-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      sound.playTap();
      const target = tab.getAttribute('data-paytab');
      document.querySelectorAll('.pay-tab').forEach((b) => b.classList.remove('active'));
      tab.classList.add('active');
      els.telebirrPanel.classList.toggle('hidden', target !== 'telebirr');
      els.bankPanel.classList.toggle('hidden', target !== 'bank');
    });
  });

  els.openMakeSheetBtn.addEventListener('click', () => {
    sound.playTap();
    openTreeSheet(false);
  });

  els.editTreeLookBtn.addEventListener('click', () => {
    sound.playTap();
    openTreeSheet(true);
  });

  els.closeTreeSheetBtn.addEventListener('click', closeTreeSheet);
  els.treeSheetBackdrop.addEventListener('click', (e) => {
    if (e.target === els.treeSheetBackdrop) closeTreeSheet();
  });

  els.unlockPresetPicker.querySelectorAll('.choice-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playTap();
      state.treeDraft.unlockPreset = btn.getAttribute('data-unlock');
      els.unlockPresetPicker
        .querySelectorAll('.choice-chip')
        .forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  els.treeNameInput.addEventListener('input', () => {
    if (state.slugManuallyEdited) return;
    const auto = els.treeNameInput.value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    els.treeSlugInput.value = auto;
    scheduleSlugCheck(auto);
  });

  els.treeSlugInput.addEventListener('input', () => {
    state.slugManuallyEdited = els.treeSlugInput.value.trim().length > 0;
    const cleaned = els.treeSlugInput.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (cleaned !== els.treeSlugInput.value) els.treeSlugInput.value = cleaned;
    scheduleSlugCheck(cleaned);
  });

  els.treeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.treeFormError.classList.add('hidden');
    els.treeFormSubmitBtn.disabled = true;
    els.treeFormSubmitBtn.textContent = t(state.lang, 'savingBtn');

    try {
      if (state.editingTreeMode && state.currentTree) {
        const passcode = state.ownerPasscodes[state.currentTree.slug] || '';
        const res = await fetch(`/api/trees/${encodeURIComponent(state.currentTree.slug)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            passcode,
            glaze: state.treeDraft.glaze,
            topper: state.treeDraft.topper,
            lights: state.treeDraft.lights,
            lightPattern: state.treeDraft.lightPattern,
            ornaments: state.treeDraft.ornaments,
            snow: state.treeDraft.snow,
            candy: state.treeDraft.candy,
            greeting: els.treeGreetingInput.value.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) {
          els.treeFormError.textContent = data.error || 'Could not update tree.';
          els.treeFormError.classList.remove('hidden');
          return;
        }
        closeTreeSheet();
        renderTreeDetails(data.tree);
        showToast(t(state.lang, 'styleUpdatedToast'));
        return;
      }

      const res = await fetch('/api/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: els.treeNameInput.value.trim(),
          slug: els.treeSlugInput.value.trim(),
          glaze: state.treeDraft.glaze,
          topper: state.treeDraft.topper,
          lights: state.treeDraft.lights,
          lightPattern: state.treeDraft.lightPattern,
          ornaments: state.treeDraft.ornaments,
          snow: state.treeDraft.snow,
          candy: state.treeDraft.candy,
          unlockPreset: state.treeDraft.unlockPreset,
          greeting: els.treeGreetingInput.value.trim(),
          passcode: els.treeAccessCodeInput.value.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        els.treeFormError.textContent = data.error || 'Could not create tree.';
        els.treeFormError.classList.remove('hidden');
        return;
      }

      saveOwnerPasscode(data.tree.slug, data.accessCode);
      state.pendingCreatedSlug = data.tree.slug;
      els.treeForm.reset();
      state.slugManuallyEdited = false;
      els.slugHintText.textContent = '';
      closeTreeSheet();

      els.savedCodeValue.textContent = data.accessCode;
      els.savedLinkValue.textContent = `${window.location.origin}/t/${data.tree.slug}`;
      els.codeSavedModal.classList.remove('hidden');
      sound.playDrop();
    } catch {
      els.treeFormError.textContent = 'Network error. Please try again.';
      els.treeFormError.classList.remove('hidden');
    } finally {
      els.treeFormSubmitBtn.disabled = false;
      els.treeFormSubmitBtn.textContent = t(
        state.lang,
        state.editingTreeMode ? 'saveTreeStyleSubmit' : 'createTreeSubmit'
      );
    }
  });

  els.copySavedLinkBtn.addEventListener('click', () => {
    copyText(els.savedLinkValue.textContent, t(state.lang, 'linkCopiedToast'));
  });
  els.copyMyTreeLinkBtn.addEventListener('click', () => {
    const slug = getMySlug();
    if (slug) copyText(`${window.location.origin}/t/${slug}`, t(state.lang, 'linkCopiedToast'));
  });

  els.copySavedCodeBtn.addEventListener('click', () => {
    copyText(els.savedCodeValue.textContent);
  });

  els.continueToTreeBtn.addEventListener('click', async () => {
    els.codeSavedModal.classList.add('hidden');
    if (state.pendingCreatedSlug) {
      await navigate(`/t/${state.pendingCreatedSlug}`);
      state.pendingCreatedSlug = '';
    }
  });

  // Gift Sheet
  els.openGiftSheetBtn.addEventListener('click', () => {
    sound.playTap();
    openGiftSheet();
  });

  els.closeGiftSheetBtn.addEventListener('click', closeGiftSheet);
  els.giftSheetBackdrop.addEventListener('click', (e) => {
    if (e.target === els.giftSheetBackdrop) closeGiftSheet();
  });

  els.giftForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.currentTree) return;
    els.giftFormError.classList.add('hidden');
    els.giftSubmitBtn.disabled = true;
    els.giftSubmitBtn.textContent = t(state.lang, 'placingGiftBtn');

    try {
      const res = await fetch(`/api/trees/${encodeURIComponent(state.currentTree.slug)}/gifts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: els.giftSenderInput.value.trim(),
          message: els.giftMessageInput.value.trim(),
          boxShape: state.giftDraft.boxShape,
          boxColor: state.giftDraft.boxColor,
          pattern: state.giftDraft.pattern,
          ribbonColor: state.giftDraft.ribbonColor,
          openDate: els.giftOpenDateInput.value || null
        })
      });
      const data = await res.json();
      if (!res.ok) {
        els.giftFormError.textContent = data.error || 'Could not place gift.';
        els.giftFormError.classList.remove('hidden');
        return;
      }

      saveMyGift(state.currentTree.slug, {
        giftId: data.giftId,
        deleteToken: data.deleteToken,
        senderName: els.giftSenderInput.value.trim() || 'Secret Friend'
      });

      els.giftForm.reset();
      closeGiftSheet();
      renderTreeDetails(data.tree, { animateNewestId: data.giftId });
      sound.playDrop();
      showToast(t(state.lang, 'giftDroppedToast'));
    } catch {
      els.giftFormError.textContent = 'Network error. Please try again.';
      els.giftFormError.classList.remove('hidden');
    } finally {
      els.giftSubmitBtn.disabled = false;
      els.giftSubmitBtn.textContent = t(state.lang, 'placeGiftSubmit');
    }
  });

  // Gift Delete from Read Modal (Owner or Sender)
  els.giftReadDeleteBtn.addEventListener('click', async () => {
    if (!state.currentTree || !state.activeGift) return;
    const slug = state.currentTree.slug;
    const giftId = state.activeGift.id;
    const passcode = state.ownerPasscodes[slug] || '';

    const res = await fetch(
      `/api/trees/${encodeURIComponent(slug)}/gifts/${encodeURIComponent(giftId)}`,
      {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode })
      }
    );
    if (res.ok) {
      const data = await res.json();
      removeMyGiftLocal(slug, giftId);
      els.giftReadModal.classList.add('hidden');
      renderTreeDetails(data.tree);
      showToast(t(state.lang, 'giftDeletedToast'));
    }
  });

  // Delete My Gift modal (Screenshot 1)
  els.deleteMyGiftTrigger.addEventListener('click', () => {
    if (!state.currentTree) return;
    const slug = state.currentTree.slug;
    const myList = loadMyGifts(slug);
    els.myGiftsList.textContent = '';

    for (const item of myList) {
      const row = document.createElement('div');
      row.className = 'my-gift-row';
      const label = document.createElement('strong');
      label.textContent = item.senderName;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-danger-outline';
      btn.textContent = t(state.lang, 'deleteThisGiftBtn');
      btn.addEventListener('click', async () => {
        const res = await fetch(
          `/api/trees/${encodeURIComponent(slug)}/gifts/${encodeURIComponent(item.giftId)}`,
          {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deleteToken: item.deleteToken })
          }
        );
        if (res.ok) {
          const data = await res.json();
          removeMyGiftLocal(slug, item.giftId);
          els.deleteMyGiftModal.classList.add('hidden');
          renderTreeDetails(data.tree);
          showToast(t(state.lang, 'giftDeletedToast'));
        }
      });
      row.append(label, btn);
      els.myGiftsList.appendChild(row);
    }

    els.deleteMyGiftModal.classList.remove('hidden');
  });

  // Open With Access Code modal
  els.openByCodeBtn.addEventListener('click', () => {
    els.openCodeError.classList.add('hidden');
    els.openCodeSlugField.classList.remove('hidden');
    els.openCodeSlugInput.required = true;
    els.openCodeSlugInput.value = '';
    els.openCodePassInput.value = '';
    els.openCodeModal.classList.remove('hidden');
  });

  els.giftNotificationsBtn.addEventListener('click', manageGiftNotifications);

  els.unlockOwnerTrigger.addEventListener('click', () => {
    if (!state.currentTree) return;
    els.openCodeError.classList.add('hidden');
    els.openCodeSlugField.classList.add('hidden');
    els.openCodeSlugInput.required = false;
    els.openCodeSlugInput.value = state.currentTree.slug;
    els.openCodePassInput.value = '';
    els.openCodeModal.classList.remove('hidden');
  });

  els.openCodeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.openCodeError.classList.add('hidden');
    const slug = els.openCodeSlugInput.value.trim().toLowerCase();
    const passcode = els.openCodePassInput.value.trim();

    const res = await fetch(`/api/trees/${encodeURIComponent(slug)}/unlock-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode })
    });
    const data = await res.json();
    if (!res.ok) {
      els.openCodeError.textContent = data.error || 'Could not unlock tree.';
      els.openCodeError.classList.remove('hidden');
      return;
    }

    saveOwnerPasscode(slug, passcode);
    els.openCodeModal.classList.add('hidden');
    if (window.location.pathname !== `/t/${slug}`) {
      history.pushState({}, '', `/t/${slug}`);
    }
    showScreen('tree');
    renderTreeDetails(data.tree);
  });

  els.copyTreeLinkBtn.addEventListener('click', () => {
    if (!state.currentTree) return;
    copyText(
      `${window.location.origin}/t/${state.currentTree.slug}`,
      t(state.lang, 'linkCopiedToast')
    );
  });

  els.storyCardBtn.addEventListener('click', () => {
    if (!state.currentTree) return;
    downloadStoryCard(
      state.currentTree,
      `${window.location.origin}/t/${state.currentTree.slug}`,
      state.lang
    );
    showToast(t(state.lang, 'cardSavedToast'));
  });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || link.target === '_blank') return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    if (url.pathname === '/' || url.pathname.startsWith('/t/')) {
      e.preventDefault();
      navigate(url.pathname);
    }
  });

  window.addEventListener('popstate', () => {
    navigate(window.location.pathname, false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!els.treeSheetBackdrop.classList.contains('hidden')) closeTreeSheet();
    if (!els.giftSheetBackdrop.classList.contains('hidden')) closeGiftSheet();
    document.querySelectorAll('.dialog-backdrop').forEach((d) => d.classList.add('hidden'));
  });
}

async function init() {
  initSceneSafely();
  setupListeners();
  try {
    const res = await fetch('/api/config');
    if (res.ok) state.config = await res.json();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => console.warn('Service worker registration failed:', err));
  } catch {
    // Graceful fallback
  }
  applyTranslations();
  await navigate(window.location.pathname, false);
}

init();
