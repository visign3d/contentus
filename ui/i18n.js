export const DEFAULT_LANGUAGE = 'eng';
export const LANGUAGE_STORAGE_KEY = 'contentus_app_lang_v1';

const LANG_ALIASES = new Map([
  ['ru', 'ru'],
  ['rus', 'ru'],
  ['russian', 'ru'],
  ['рус', 'ru'],
  ['русский', 'ru'],
  ['eng', 'eng'],
  ['en', 'eng'],
  ['english', 'eng'],
  ['default', 'eng'],
  ['анг', 'eng'],
  ['английский', 'eng'],
]);

export function normalizeLanguage(raw) {
  const key = String(raw ?? '').trim().toLowerCase();
  return LANG_ALIASES.get(key) || null;
}

export function getHtmlLang(lang) {
  return lang === 'ru' ? 'ru' : 'en';
}

export function localizeDomain(domain, lang = currentLanguage) {
  if (!domain || typeof domain !== 'object') return domain;
  const tr = lang === 'ru' ? domain.i18n?.ru : null;
  if (!tr || typeof tr !== 'object') return domain;
  const out = { ...domain, _rawName: domain.name };
  for (const key of ['name', 'tagline', 'audience', 'voice', 'pillars', 'keywords', 'constraints']) {
    if (tr[key] !== undefined && tr[key] !== null && tr[key] !== '') {
      out[key] = tr[key];
    }
  }
  return out;
}

export function localizeContent(content, lang = currentLanguage) {
  if (!content || typeof content !== 'object') return content;
  const tr = lang === 'ru' ? content.payload?.i18n?.ru : null;
  if (!tr || typeof tr !== 'object') return content;
  const out = { ...content, _rawTitle: content.title };
  if (typeof tr.title === 'string' && tr.title.trim()) out.title = tr.title;
  if (typeof tr.summary === 'string' && tr.summary.trim()) out.summary = tr.summary;
  if (tr.payload && typeof tr.payload === 'object') {
    const nextPayload = { ...(content.payload || {}) };
    for (const [k, v] of Object.entries(tr.payload)) {
      if (v !== undefined && v !== null && v !== '') {
        nextPayload[k] = v;
      }
    }
    out.payload = nextPayload;
  }
  return out;
}

export function localizeState(rawState, lang = currentLanguage) {
  if (!rawState || typeof rawState !== 'object') return rawState;
  if (lang !== 'ru') return rawState;
  return {
    ...rawState,
    domains: Array.isArray(rawState.domains) ? rawState.domains.map((d) => localizeDomain(d, lang)) : rawState.domains,
    contents: Array.isArray(rawState.contents) ? rawState.contents.map((c) => localizeContent(c, lang)) : rawState.contents,
  };
}

const MESSAGES = {
  eng: {
    'lang.name.ru': 'Russian (ru)',
    'lang.name.eng': 'English (eng)',
    'lang.switched.ru': 'Language → Russian (ru)',
    'lang.switched.eng': 'Language → English (eng)',
    'lang.usage': 'Usage: language ru (Russian) | language eng (English, default)',
    'lang.current': 'Current language: {lang}. Usage: language ru | language eng',
    'app.offline': 'OFFLINE · CACHED',
    'app.helpTitle': 'Help & Architecture',
    'app.refreshTitle': 'Refresh from Supabase',
    'app.signIn': 'Sign in',
    'app.signOut': 'Sign Out',
    'app.saveAvatar': 'Save Avatar',
    'app.avatarUrl': 'Saved Avatar Image URL',
    'app.avatarUpload': 'Or Upload Avatar Image',
    'toolbar.view': 'View',
    'toolbar.edit': 'Edit',
    'toolbar.add': 'Add',
    'toolbar.eraser': 'Eraser',
    'toolbar.autoCompose': 'Auto-Compose',
    'toolbar.clearCanvas': 'Clear Canvas',
    'toolbar.undo': '↶ Undo',
    'toolbar.toolStatus': 'SELECT · DRAG · RESIZE',
    'toolbar.cmdPlaceholder': 'Command... (show, hide domain, open, map, language)',
    'toolbar.cmdFoot': '<kbd>Tab</kbd> complete · <kbd>↑</kbd><kbd>↓</kbd> select · <kbd>↵</kbd> run',
    'toolbar.cmdHint': 'Ctrl+K or /',
    'toolbar.guidesOn': 'Guides: ON',
    'toolbar.guidesOff': 'Guides: OFF',
    'toolbar.saveCloud': 'Save to Cloud',
    'toolbar.gapXs': 'Gap: XS (4px)',
    'toolbar.gapS': 'Gap: S (8px)',
    'toolbar.gapM': 'Gap: M (12px)',
    'toolbar.gapL': 'Gap: L (16px)',
    'filters.title': 'Content Filters',
    'filters.allItems': 'All content items',
    'filters.on': 'Filters: ON',
    'filters.off': 'Filters: OFF',
    'filters.searchPlaceholder': 'Search titles, tags, notes...',
    'filters.sortRecommended': '★ For You',
    'filters.sortNewest': 'Newest',
    'filters.sortQuality': 'Top Quality',
    'filters.sortPopular': 'Most Popular',
    'filters.sortRandom': '🔀 Randomized',
    'filters.domains': 'Domains',
    'filters.categories': 'Item Categories',
    'filters.types': 'Content Types',
    'filters.multiSelect': '(multi-select)',
    'filters.savedOnly': 'Saved items only',
    'filters.resetAll': 'Reset All',
    'filters.saveFilters': 'Save Filters',
    'dims.columns': 'Columns',
    'dims.rows': 'Rows',
    'editor.title': 'Add Element Editor',
    'editor.tabGraphic': '✦ Editorial & Media Block',
    'editor.tabContent': '◈ Contentus Library Item',
    'editor.elementKind': 'Element Kind',
    'editor.kind.typography': 'Aa Text',
    'editor.kind.image': '◩ Image + Alpha',
    'editor.kind.procedural_svg': '∿ Procedural SVG',
    'editor.kind.video': '▶ Video + Alpha',
    'editor.kind.clock': '◷ Graphic Clock',
    'editor.kind.shape': '◐ Shape / Motif',
    'editor.kind.pills': '▤ Pill Stack',
    'editor.kind.ticker': '✳ Ticker Strip',
    'editor.kind.pattern': '▦ Pattern Tile',
    'editor.searchLibrary': 'Search Contentus Library',
    'editor.searchLibraryPlaceholder': 'Filter by title, domain, or type...',
    'editor.tileFrameStyle': 'Tile Frame Style',
    'editor.style.editorial': 'Editorial Card (Clean + Accent Header)',
    'editor.style.poster': 'Bold Poster Block (Color Fill)',
    'editor.style.bleed': 'Media Bleed (Image-First)',
    'editor.style.minimal': 'Minimal Blueprint',
    'editor.colorPalette': 'Color Palette',
    'editor.crispStroke': 'Crisp Ink Stroke',
    'editor.speckle': 'Speckle Texture',
    'editor.displayMode': 'Widget Display Mode',
    'editor.mode.inherit': 'Inherit Global (Default)',
    'editor.mode.thumbnail': 'Show as Thumbnail',
    'editor.mode.compact': 'Show Compact',
    'editor.mode.full': 'Show Full Widget',
    'editor.sizePresets': 'Quick Size Presets (Cols × Rows)',
    'editor.col': 'Column',
    'editor.row': 'Row',
    'editor.width': 'Width (Cols)',
    'editor.height': 'Height (Rows)',
    'editor.preview': 'LIVE ELEMENT PREVIEW',
    'editor.erase': 'Erase Element',
    'editor.cancel': 'Cancel',
    'editor.addToGrid': '+ Add to Grid',
    'auth.signIn': 'Sign In',
    'auth.register': 'Register',
    'auth.switch': 'Switch',
    'auth.cancel': 'Cancel',
    'auth.createAccount': 'Create Account',
    'auth.email': 'Email *',
    'auth.password': 'Password *',
    'auth.passwordPlaceholder': 'Enter your password',
    'auth.displayName': 'Display Name *',
    'auth.username': 'Username *',
    'auth.passwordMin': 'Password (min 8) *',
    'auth.confirmPassword': 'Confirm Password *',
    'auth.bio': 'Bio (optional)',
    'auth.bioPlaceholder': 'Your domains of interest...',
    'map.title': 'City Map',
    'map.street': 'Street',
    'map.city': 'City',
    'map.region': 'Region',
    'infographic.title': 'Interactive Infographic',
    'infographic.sub': 'Interactive Simulator',
  },
  ru: {
    'lang.name.ru': 'Русский (ru)',
    'lang.name.eng': 'Английский (eng)',
    'lang.switched.ru': 'Язык интерфейса → Русский (ru)',
    'lang.switched.eng': 'Language → English (eng)',
    'lang.usage': 'Использование: language ru (Русский) | language eng (Английский, по умолчанию)',
    'lang.current': 'Текущий язык: {lang}. Использование: language ru | language eng',
    'app.offline': 'ОФЛАЙН · КЭШ',
    'app.helpTitle': 'Справка и архитектура',
    'app.refreshTitle': 'Обновить из Supabase',
    'app.signIn': 'Войти',
    'app.signOut': 'Выйти',
    'app.saveAvatar': 'Сохранить аватар',
    'app.avatarUrl': 'URL изображения аватара',
    'app.avatarUpload': 'Или загрузить файл аватара',
    'toolbar.view': 'Просмотр',
    'toolbar.edit': 'Редактор',
    'toolbar.add': 'Добавить',
    'toolbar.eraser': 'Ластик',
    'toolbar.autoCompose': 'Авто-композиция',
    'toolbar.clearCanvas': 'Очистить холст',
    'toolbar.undo': '↶ Отменить',
    'toolbar.toolStatus': 'ВЫБОР · ПЕРЕНОС · РАЗМЕР',
    'toolbar.cmdPlaceholder': 'Команда... (show, hide domain, open, map, language)',
    'toolbar.cmdFoot': '<kbd>Tab</kbd> дополнить · <kbd>↑</kbd><kbd>↓</kbd> выбор · <kbd>↵</kbd> выполнить',
    'toolbar.cmdHint': 'Ctrl+K или /',
    'toolbar.guidesOn': 'Направляющие: ВКЛ',
    'toolbar.guidesOff': 'Направляющие: ВЫКЛ',
    'toolbar.saveCloud': 'Сохранить в облако',
    'toolbar.gapXs': 'Отступ: XS (4px)',
    'toolbar.gapS': 'Отступ: S (8px)',
    'toolbar.gapM': 'Отступ: M (12px)',
    'toolbar.gapL': 'Отступ: L (16px)',
    'filters.title': 'Фильтры контента',
    'filters.allItems': 'Весь контент',
    'filters.on': 'Фильтры: ВКЛ',
    'filters.off': 'Фильтры: ВЫКЛ',
    'filters.searchPlaceholder': 'Поиск по названию, тегам, заметкам...',
    'filters.sortRecommended': '★ Для вас',
    'filters.sortNewest': 'Новые',
    'filters.sortQuality': 'По качеству',
    'filters.sortPopular': 'Популярные',
    'filters.sortRandom': '🔀 Случайно',
    'filters.domains': 'Домены',
    'filters.categories': 'Категории',
    'filters.types': 'Типы контента',
    'filters.multiSelect': '(несколько)',
    'filters.savedOnly': 'Только сохранённые',
    'filters.resetAll': 'Сбросить все',
    'filters.saveFilters': 'Сохранить фильтры',
    'dims.columns': 'Колонки',
    'dims.rows': 'Строки',
    'editor.title': 'Редактор элементов',
    'editor.tabGraphic': '✦ Графика и медиаблок',
    'editor.tabContent': '◈ Элемент библиотеки Contentus',
    'editor.elementKind': 'Тип элемента',
    'editor.kind.typography': 'Aa Текст',
    'editor.kind.image': '◩ Изображение + Alpha',
    'editor.kind.procedural_svg': '∿ Процедурный SVG',
    'editor.kind.video': '▶ Видео + Alpha',
    'editor.kind.clock': '◷ Графические часы',
    'editor.kind.shape': '◐ Фигура / Мотив',
    'editor.kind.pills': '▤ Стек тегов',
    'editor.kind.ticker': '✳ Бегущая строка',
    'editor.kind.pattern': '▦ Паттерн',
    'editor.searchLibrary': 'Поиск по библиотеке Contentus',
    'editor.searchLibraryPlaceholder': 'Фильтр по названию, домену или типу...',
    'editor.tileFrameStyle': 'Стиль рамки плитки',
    'editor.style.editorial': 'Редакционная карточка (акцентный заголовок)',
    'editor.style.poster': 'Плакатный блок (цветная заливка)',
    'editor.style.bleed': 'Медиа в край (фокус на изображении)',
    'editor.style.minimal': 'Минимальный чертёж',
    'editor.colorPalette': 'Цветовая палитра',
    'editor.crispStroke': 'Чёткий контур',
    'editor.speckle': 'Текстура зерна',
    'editor.displayMode': 'Режим отображения виджета',
    'editor.mode.inherit': 'Как в глобальных настройках',
    'editor.mode.thumbnail': 'Миниатюра',
    'editor.mode.compact': 'Компактный',
    'editor.mode.full': 'Полный виджет',
    'editor.sizePresets': 'Быстрые размеры (Колонки × Строки)',
    'editor.col': 'Колонка',
    'editor.row': 'Строка',
    'editor.width': 'Ширина (кол.)',
    'editor.height': 'Высота (стр.)',
    'editor.preview': 'ПРЕДПРОСМОТР ЭЛЕМЕНТА',
    'editor.erase': 'Удалить элемент',
    'editor.cancel': 'Отмена',
    'editor.addToGrid': '+ Добавить на сетку',
    'auth.signIn': 'Войти',
    'auth.register': 'Регистрация',
    'auth.switch': 'Сменить',
    'auth.cancel': 'Отмена',
    'auth.createAccount': 'Создать аккаунт',
    'auth.email': 'Email *',
    'auth.password': 'Пароль *',
    'auth.passwordPlaceholder': 'Введите пароль',
    'auth.displayName': 'Отображаемое имя *',
    'auth.username': 'Имя пользователя *',
    'auth.passwordMin': 'Пароль (мин. 8) *',
    'auth.confirmPassword': 'Подтвердите пароль *',
    'auth.bio': 'О себе (необязательно)',
    'auth.bioPlaceholder': 'Ваши интересы и домены...',
    'map.title': 'Карта города',
    'map.street': 'Улица',
    'map.city': 'Город',
    'map.region': 'Регион',
    'infographic.title': 'Интерактивная инфографика',
    'infographic.sub': 'Интерактивный симулятор',
  },
};

function readStoredLanguage() {
  try {
    const saved = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    return normalizeLanguage(saved) || DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

let currentLanguage = readStoredLanguage();

export function getLanguage() {
  return currentLanguage;
}

export function setLanguage(raw, { persist = true, applyDom = true } = {}) {
  const normalized = normalizeLanguage(raw);
  if (!normalized) return null;
  currentLanguage = normalized;
  if (persist) {
    try {
      globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  if (applyDom && typeof document !== 'undefined') {
    applyVisualizerTranslations(document);
  }
  return normalized;
}

export function t(key, vars = null, lang = currentLanguage) {
  const dict = MESSAGES[lang] || MESSAGES[DEFAULT_LANGUAGE];
  let out = dict[key] ?? MESSAGES[DEFAULT_LANGUAGE][key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v ?? ''));
    }
  }
  return out;
}

function setText(doc, selector, key) {
  const el = doc.querySelector(selector);
  if (el) el.textContent = t(key);
}

function setAttr(doc, selector, attr, key) {
  const el = doc.querySelector(selector);
  if (el) el.setAttribute(attr, t(key));
}

function setLabelText(doc, inputSelector, key) {
  const input = doc.querySelector(inputSelector);
  const label = input?.closest('label');
  if (!label) return;
  for (const node of label.childNodes) {
    if (node.nodeType === 3 && node.textContent.trim()) {
      node.textContent = `${t(key)}\n              `;
      return;
    }
  }
}

export function applyVisualizerTranslations(doc = globalThis.document) {
  if (!doc || typeof doc.querySelector !== 'function') return;
  if (doc.documentElement) {
    doc.documentElement.lang = getHtmlLang(currentLanguage);
    doc.documentElement.dataset.lang = currentLanguage;
  }

  // Top app bar
  setText(doc, '#offlineStatusPill', 'app.offline');
  setAttr(doc, '#btnHelpAppBar', 'title', 'app.helpTitle');
  setAttr(doc, '#btnRefreshAppBar', 'title', 'app.refreshTitle');
  setText(doc, '#userAvatarForm button[type="submit"]', 'app.saveAvatar');
  setText(doc, '#btnLogout', 'app.signOut');
  setLabelText(doc, '#upAvatarUrl', 'app.avatarUrl');
  setLabelText(doc, '#upAvatarFile', 'app.avatarUpload');

  // Toolbar
  setText(doc, '#btnWidgetView', 'toolbar.view');
  setText(doc, '#btnWidgetEdit', 'toolbar.edit');
  setText(doc, '#btnGridAdd > span:last-child', 'toolbar.add');
  setText(doc, '#btnGridEraser > span', 'toolbar.eraser');
  setText(doc, '#btnGridAutoCompose', 'toolbar.autoCompose');
  setText(doc, '#btnGridClear', 'toolbar.clearCanvas');
  setText(doc, '#btnGridUndo', 'toolbar.undo');
  setText(doc, '#gridToolStatus', 'toolbar.toolStatus');
  setAttr(doc, '#cmdInput', 'placeholder', 'toolbar.cmdPlaceholder');
  const cmdFootLeft = doc.querySelector('.cmd-foot-left');
  if (cmdFootLeft) cmdFootLeft.innerHTML = t('toolbar.cmdFoot');
  setText(doc, '#cmdHintRight', 'toolbar.cmdHint');
  setText(doc, '#btnGridSave', 'toolbar.saveCloud');

  const guidesBtn = doc.querySelector('#btnGridGuides');
  if (guidesBtn) {
    const isOn = guidesBtn.getAttribute('aria-pressed') === 'true' || guidesBtn.classList.contains('active');
    guidesBtn.textContent = t(isOn ? 'toolbar.guidesOn' : 'toolbar.guidesOff');
  }

  setText(doc, '#gridSpacingSelect option[value="xs"]', 'toolbar.gapXs');
  setText(doc, '#gridSpacingSelect option[value="s"]', 'toolbar.gapS');
  setText(doc, '#gridSpacingSelect option[value="m"]', 'toolbar.gapM');
  setText(doc, '#gridSpacingSelect option[value="l"]', 'toolbar.gapL');

  // Filters popover
  setText(doc, '#contentFiltersPopover .cf-head strong', 'filters.title');
  const cfKeepBtn = doc.querySelector('#btnCfKeepToggle');
  const cfKeepLabel = doc.querySelector('#cfKeepLabel');
  if (cfKeepBtn && cfKeepLabel) {
    const isOn = cfKeepBtn.getAttribute('aria-pressed') === 'true' || cfKeepBtn.classList.contains('active');
    cfKeepLabel.textContent = t(isOn ? 'filters.on' : 'filters.off');
  }
  setAttr(doc, '#cfSearchInput', 'placeholder', 'filters.searchPlaceholder');
  setText(doc, '#cfSortSelect option[value="recommended"]', 'filters.sortRecommended');
  setText(doc, '#cfSortSelect option[value="newest"]', 'filters.sortNewest');
  setText(doc, '#cfSortSelect option[value="quality"]', 'filters.sortQuality');
  setText(doc, '#cfSortSelect option[value="popular"]', 'filters.sortPopular');
  setText(doc, '#cfSortSelect option[value="random"]', 'filters.sortRandom');

  const cfSections = doc.querySelectorAll('#contentFiltersPopover .cf-section .cf-label');
  const cfSectionKeys = ['filters.domains', 'filters.categories', 'filters.types'];
  cfSections.forEach((el, idx) => {
    const key = cfSectionKeys[idx];
    if (key) el.innerHTML = `${t(key)} <span class="cf-hint">${t('filters.multiSelect')}</span>`;
  });
  setText(doc, '#cfSavedOnly + span', 'filters.savedOnly');
  setText(doc, '#btnCfReset', 'filters.resetAll');
  setText(doc, '#btnCfSave', 'filters.saveFilters');

  // Grid dimensions popover
  const dimRows = doc.querySelectorAll('#gridDimsPopover .sd-row > span');
  if (dimRows[0]) dimRows[0].textContent = t('dims.columns');
  if (dimRows[1]) dimRows[1].textContent = t('dims.rows');

  // Grid element editor modal
  setText(doc, '#gridEditorTitle', 'editor.title');
  setText(doc, '#geTabGraphic', 'editor.tabGraphic');
  setText(doc, '#geTabContent', 'editor.tabContent');
  setText(doc, '#gePanelGraphic .ge-field > span', 'editor.elementKind');
  for (const kind of ['typography', 'image', 'procedural_svg', 'video', 'clock', 'shape', 'pills', 'ticker', 'pattern']) {
    setText(doc, `#geGraphicKinds .ge-kind-btn[data-kind="${kind}"]`, `editor.kind.${kind}`);
  }
  setText(doc, '#gePanelContent label.ge-field > span', 'editor.searchLibrary');
  setAttr(doc, '#geContentSearch', 'placeholder', 'editor.searchLibraryPlaceholder');
  const frameStyleSpan = doc.querySelector('#geContentStyle')?.closest('label')?.querySelector('span');
  if (frameStyleSpan) frameStyleSpan.textContent = t('editor.tileFrameStyle');
  for (const style of ['editorial', 'poster', 'bleed', 'minimal']) {
    setText(doc, `#geContentStyle option[value="${style}"]`, `editor.style.${style}`);
  }
  const paletteSpan = doc.querySelector('#geColorSwatches')?.closest('.ge-field')?.querySelector('span');
  if (paletteSpan) paletteSpan.textContent = t('editor.colorPalette');
  setText(doc, '#geOptStroke + span', 'editor.crispStroke');
  setText(doc, '#geOptSpeckle + span', 'editor.speckle');
  const viewModeSpan = doc.querySelector('#geViewMode')?.closest('label')?.querySelector('span');
  if (viewModeSpan) viewModeSpan.textContent = t('editor.displayMode');
  for (const mode of ['inherit', 'thumbnail', 'compact', 'full']) {
    setText(doc, `#geViewMode option[value="${mode}"]`, `editor.mode.${mode}`);
  }
  const presetsSpan = doc.querySelector('#geSizePresets')?.closest('.ge-field')?.querySelector('span');
  if (presetsSpan) presetsSpan.textContent = t('editor.sizePresets');
  const coordLabels = [
    ['#geCol', 'editor.col'],
    ['#geRow', 'editor.row'],
    ['#geColSpan', 'editor.width'],
    ['#geRowSpan', 'editor.height'],
  ];
  for (const [sel, key] of coordLabels) {
    const span = doc.querySelector(sel)?.closest('label')?.querySelector('span');
    if (span) span.textContent = t(key);
  }
  setText(doc, '.ge-preview-label', 'editor.preview');
  setText(doc, '#btnGeDelete', 'editor.erase');
  setText(doc, '#btnGeCancel', 'editor.cancel');
  setText(doc, '#btnGeSubmit', 'editor.addToGrid');

  // Auth modal
  setText(doc, '#tabLogin', 'auth.signIn');
  setText(doc, '#tabRegister', 'auth.register');
  setText(doc, '#btnForgetLastUser', 'auth.switch');
  setText(doc, '#btnSubmitLogin', 'auth.signIn');
  setText(doc, '#btnSubmitRegister', 'auth.createAccount');
  doc.querySelectorAll('[data-close-auth]').forEach((el) => {
    el.textContent = t('auth.cancel');
  });
  setLabelText(doc, '#loginForm input[name="email"]', 'auth.email');
  setLabelText(doc, '#loginForm input[name="password"]', 'auth.password');
  setAttr(doc, '#loginForm input[name="password"]', 'placeholder', 'auth.passwordPlaceholder');
  setLabelText(doc, '#registerForm input[name="displayName"]', 'auth.displayName');
  setLabelText(doc, '#registerForm input[name="username"]', 'auth.username');
  setLabelText(doc, '#registerForm input[name="email"]', 'auth.email');
  setLabelText(doc, '#registerForm input[name="password"]', 'auth.passwordMin');
  setLabelText(doc, '#registerForm input[name="confirmPassword"]', 'auth.confirmPassword');
  setLabelText(doc, '#registerForm input[name="bio"]', 'auth.bio');
  setAttr(doc, '#registerForm input[name="bio"]', 'placeholder', 'auth.bioPlaceholder');

  // OSM & Infographic modals
  setText(doc, '#osmZoomSeg [data-osm-zoom="street"]', 'map.street');
  setText(doc, '#osmZoomSeg [data-osm-zoom="city"]', 'map.city');
  setText(doc, '#osmZoomSeg [data-osm-zoom="region"]', 'map.region');
  setText(doc, '#infographicModalSub', 'infographic.sub');
}
