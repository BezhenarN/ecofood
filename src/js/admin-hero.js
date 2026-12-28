/* ============================================
   ЭКОСЕМЬЯ — АДМИНКА: БАННЕР НА ГЛАВНОЙ (СЛАЙДЕР)
   Слайды хранятся на сервере (/api/hero) и видны всем посетителям сайта.
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  const Admin = window.EkoAdmin;
  if (!Store || !Admin) {
    console.error('EkoStore or EkoAdmin is not loaded');
    return;
  }

  const MAX_SLIDES = Store.HERO_MAX_SLIDES || 6;
  const DEFAULT_COLOR = '#2E7D32';

  let listEl = null;
  let formEl = null;
  let addBtn = null;
  let resetBtn = null;
  let saveBtn = null;
  let tokenRow = null;
  let tokenInput = null;
  let noticeEl = null;

  let slides = [];
  const openIds = new Set(); // раскрытые аккордеоны слайдов
  let loading = true;
  let saving = false;
  let dirty = false;
  let noticeText = '';
  let noticeIsError = false;

  // --- State ---
  let idCounter = 0;

  // Id слайда в редакторе: метка времени + счётчик (на сервере дубликаты заменяются своими id)
  function newSlideId() {
    idCounter += 1;
    return 'hs_' + Date.now().toString(36) + idCounter.toString(36);
  }

  function blankSlide() {
    return {
      id: newSlideId(),
      enabled: true,
      image: '',
      color: DEFAULT_COLOR,
      badge: '',
      title: 'Новый слайд',
      text: '',
      ctaText: 'Смотреть каталог',
      ctaHref: '#catalog'
    };
  }

  function findSlide(id) {
    return slides.find((s) => s.id === id) || null;
  }

  function getRowEl(id) {
    return Array.prototype.find.call(listEl.children, (el) => el.dataset.heroSlide === id) || null;
  }

  function setNotice(text, isError) {
    noticeText = text || '';
    noticeIsError = Boolean(isError);
    paintNotice();
  }

  function paintNotice() {
    if (!noticeEl) return;
    noticeEl.textContent = loading ? 'Загружаем слайды…' : noticeText;
    noticeEl.classList.toggle('hero-editor__notice--error', !loading && noticeIsError);
  }

  function markDirty() {
    dirty = true;
    setNotice('Есть несохранённые изменения');
  }

  // --- Rendering ---
  // Картинка ложится поверх градиента — так же, как в hero на сайте (main.js)
  function backgroundValue(slide) {
    const gradient = `linear-gradient(135deg, ${Store.shadeColor(slide.color, 0.65)} 0%, ${slide.color} 100%)`;
    return slide.image ? `url("${slide.image}"), ${gradient}` : gradient;
  }

  function renderRow(slide, index) {
    const isOpen = openIds.has(slide.id);
    const isFirst = index === 0;
    const isLast = index === slides.length - 1;
    return `
      <div class="hero-slide${isOpen ? ' is-open' : ''}${slide.enabled ? '' : ' is-off'}" data-hero-slide="${Store.escapeHtml(slide.id)}">
        <div class="hero-slide__head" role="button" tabindex="0" aria-expanded="${isOpen}">
          <input type="checkbox" class="hero-slide__check" data-hero-enabled aria-label="Показывать слайд на сайте" ${slide.enabled ? 'checked' : ''}>
          <span class="hero-slide__num">${index + 1}</span>
          <span class="hero-slide__title" data-hero-row-title>${Store.escapeHtml(slide.title.trim() || 'Без заголовка')}</span>
          <span class="badge badge--neutral hero-slide__off">Скрыт</span>
          <span class="hero-slide__right">
            <button type="button" class="btn-outline btn-icon" data-hero-up title="Выше" aria-label="Передвинуть выше" ${isFirst ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="18 15 12 9 6 15"/>
              </svg>
            </button>
            <button type="button" class="btn-outline btn-icon" data-hero-down title="Ниже" aria-label="Передвинуть ниже" ${isLast ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            <svg class="hero-slide__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </span>
        </div>

        <div class="hero-slide__body">
          <div class="hero-preview" data-hero-preview aria-hidden="true">
            <span class="hero-preview__badge" data-hero-pv="badge"></span>
            <span class="hero-preview__title" data-hero-pv="title"></span>
            <span class="hero-preview__text" data-hero-pv="text"></span>
            <span class="hero-preview__cta" data-hero-pv="cta"></span>
          </div>

          <div class="pform__media-row">
            <div class="pform__media-controls">
              <div class="pform__media-actions">
                <label class="btn-outline btn-sm" style="cursor: pointer;">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                  Выбрать картинку
                  <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-hero-file>
                </label>
                <button type="button" class="btn-outline btn-sm text-danger" data-hero-clear-image style="${slide.image ? '' : 'display:none;'}">Убрать картинку</button>
              </div>
              <p class="field__hint">JPG, PNG или WebP, лучше от 1600 × 600 px. Сжимается автоматически. Без картинки — фон из цвета ниже.</p>
            </div>
          </div>

          <div class="pform__grid-2">
            <label class="field">
              <span class="field__label">Цвет фона</span>
              <input type="color" class="field__input hero-slide__color" data-hero-field="color" value="${Store.escapeHtml(slide.color)}">
            </label>
            <label class="field">
              <span class="field__label">Бейдж (плашка над заголовком)</span>
              <input type="text" class="field__input" data-hero-field="badge" maxlength="40" value="${Store.escapeHtml(slide.badge)}" placeholder="Например: Акция">
            </label>
          </div>

          <label class="field">
            <span class="field__label">Заголовок</span>
            <input type="text" class="field__input" data-hero-field="title" maxlength="120" value="${Store.escapeHtml(slide.title)}" placeholder="О чём этот слайд">
          </label>

          <label class="field">
            <span class="field__label">Текст</span>
            <textarea class="field__textarea" data-hero-field="text" maxlength="240" placeholder="Пояснение под заголовком">${Store.escapeHtml(slide.text)}</textarea>
          </label>

          <div class="pform__grid-2">
            <label class="field">
              <span class="field__label">Кнопка — текст</span>
              <input type="text" class="field__input" data-hero-field="ctaText" maxlength="40" value="${Store.escapeHtml(slide.ctaText)}" placeholder="Смотреть каталог">
              <span class="field__hint">Оставьте пустым, чтобы кнопки не было.</span>
            </label>
            <label class="field">
              <span class="field__label">Кнопка — ссылка</span>
              <input type="text" class="field__input" data-hero-field="ctaHref" maxlength="300" value="${Store.escapeHtml(slide.ctaHref)}" placeholder="#catalog">
              <span class="field__hint">#catalog, #about, #contacts — раздел сайта; checkout.html — страница; или https://…</span>
            </label>
          </div>

          <div>
            <button type="button" class="btn-outline btn-sm text-danger" data-hero-delete>Удалить слайд</button>
          </div>
        </div>
      </div>
    `;
  }

  function updateRow(rowEl, slide) {
    const preview = rowEl.querySelector('[data-hero-preview]');
    if (preview) preview.style.backgroundImage = backgroundValue(slide);

    const badge = slide.badge.trim();
    const title = slide.title.trim();
    const text = slide.text.trim();
    const ctaText = slide.ctaText.trim();
    const parts = [
      ['badge', badge],
      ['title', title],
      ['text', text],
      ['cta', ctaText]
    ];
    parts.forEach(([name, value]) => {
      const el = rowEl.querySelector(`[data-hero-pv="${name}"]`);
      if (!el) return;
      el.textContent = value;
      el.hidden = !value;
    });

    const rowTitle = rowEl.querySelector('[data-hero-row-title]');
    if (rowTitle) rowTitle.textContent = title || 'Без заголовка';

    const clearBtn = rowEl.querySelector('[data-hero-clear-image]');
    if (clearBtn) clearBtn.style.display = slide.image ? '' : 'none';
  }

  function render() {
    listEl.innerHTML = slides.length
      ? slides.map(renderRow).join('')
      : '<p class="field__hint" style="padding: 0.5rem 0 0;">Слайдов нет — на сайте показываются исходные. Нажмите «Добавить слайд».</p>';
    Array.prototype.forEach.call(listEl.children, (rowEl, index) => {
      updateRow(rowEl, slides[index]);
    });
    if (addBtn) addBtn.disabled = slides.length >= MAX_SLIDES;
  }

  // --- Actions ---
  function toggleOpen(id) {
    if (openIds.has(id)) {
      openIds.delete(id);
    } else {
      openIds.add(id);
    }
    const rowEl = getRowEl(id);
    const head = rowEl && rowEl.querySelector('.hero-slide__head');
    if (rowEl && head) {
      const isOpen = openIds.has(id);
      rowEl.classList.toggle('is-open', isOpen);
      head.setAttribute('aria-expanded', String(isOpen));
    }
  }

  function moveSlide(id, delta) {
    const index = slides.findIndex((s) => s.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= slides.length) return;
    const [slide] = slides.splice(index, 1);
    slides.splice(target, 0, slide);
    markDirty();
    render();
  }

  function deleteSlide(id) {
    slides = slides.filter((s) => s.id !== id);
    openIds.delete(id);
    markDirty();
    render();
  }

  function addSlide() {
    if (slides.length >= MAX_SLIDES) {
      Admin.showToast(`Можно не больше ${MAX_SLIDES} слайдов`, 'error');
      return;
    }
    const slide = blankSlide();
    slides.push(slide);
    openIds.add(slide.id);
    markDirty();
    render();
    const rowEl = getRowEl(slide.id);
    if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetSlides() {
    Admin.openConfirm(
      'Вернуть исходные слайды?',
      'Настройки слайдов в редакторе будут заменены стандартными. На сайте ничего не изменится, пока вы не нажмёте «Сохранить баннер».',
      () => {
        slides = Store.defaultHeroSlides(Store.loadSettings());
        openIds.clear();
        if (slides[0]) openIds.add(slides[0].id);
        markDirty();
        render();
      },
      'Вернуть'
    );
  }

  async function handleFile(slide, input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
      slide.image = await Store.compressImageFile(file, { maxSide: 1920, quality: 0.8 });
      markDirty();
      const rowEl = getRowEl(slide.id);
      if (rowEl) updateRow(rowEl, slide);
      Admin.showToast('Картинка подготовлена к сохранению', 'success');
    } catch (err) {
      Admin.showToast(err instanceof Error ? err.message : 'Ошибка загрузки картинки', 'error');
    }
  }

  function validate() {
    for (let i = 0; i < slides.length; i += 1) {
      const slide = slides[i];
      slide.title = slide.title.trim();
      slide.ctaHref = slide.ctaHref.trim();
      // Кнопка без ссылки ведёт в каталог — так же, как на сайте
      if (slide.ctaText.trim() && !slide.ctaHref) slide.ctaHref = '#catalog';
      const titleMissing = slide.enabled && !slide.title;
      const hrefInvalid = slide.ctaText.trim() && !Store.HERO_HREF_RE.test(slide.ctaHref);
      if (!titleMissing && !hrefInvalid) continue;

      // Раскрываем слайд с ошибкой и показываем, какое поле поправить
      openIds.add(slide.id);
      render();
      const rowEl = getRowEl(slide.id);
      const field = rowEl && rowEl.querySelector(`[data-hero-field="${titleMissing ? 'title' : 'ctaHref'}"]`);
      if (field) field.focus();
      Admin.showToast(
        titleMissing
          ? `У слайда ${i + 1} нет заголовка`
          : `У слайда ${i + 1} некорректная ссылка у кнопки`,
        'error'
      );
      return false;
    }
    return true;
  }

  // --- Server ---
  async function load() {
    let serverSlides = [];
    let unavailable = false;
    try {
      serverSlides = await Store.fetchHeroSlides();
    } catch (e) {
      unavailable = true;
    }
    slides = serverSlides.length > 0
      ? serverSlides
      : Store.defaultHeroSlides(Store.loadSettings());
    openIds.clear();
    if (slides[0]) openIds.add(slides[0].id);
    loading = false;
    render();
    if (unavailable) {
      setNotice('Сервер недоступен — показаны исходные слайды. Для сохранения перезапустите server.py.', true);
    } else {
      setNotice('');
    }
  }

  async function save() {
    if (saving || loading) return;
    if (!validate()) return;
    // Пароль вводится только если сервер ответил 401; запоминаем и больше не спрашиваем
    const token = tokenInput ? tokenInput.value.trim() : '';
    if (token) Store.setAdminToken(token);

    saving = true;
    const saveLabel = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Сохраняем…';
    }
    try {
      slides = await Store.saveHeroSlides(slides);
      dirty = false;
      render();
      if (tokenRow) tokenRow.style.display = 'none';
      setNotice('Сохранено — изменения уже на сайте');
      Admin.showToast('Баннер сохранён', 'success');
    } catch (err) {
      if (err && err.status === 401) {
        if (tokenRow) tokenRow.style.display = '';
        if (tokenInput) tokenInput.focus();
        setNotice('', true);
        Admin.showToast('Нужен пароль администратора', 'error');
      } else {
        setNotice((err && err.message) || 'Не удалось сохранить баннер', true);
      }
    } finally {
      saving = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = saveLabel;
      }
    }
  }

  // --- Wire ---
  function init() {
    listEl = document.getElementById('hero-slides');
    formEl = document.getElementById('hero-form');
    if (!listEl || !formEl) return;
    addBtn = document.getElementById('hero-add-slide');
    resetBtn = document.getElementById('hero-reset');
    saveBtn = document.getElementById('hero-save');
    tokenRow = document.getElementById('hero-token-row');
    tokenInput = document.getElementById('hero-admin-token');
    noticeEl = document.getElementById('hero-notice');
    paintNotice();

    listEl.addEventListener('click', (e) => {
      const rowEl = e.target.closest('[data-hero-slide]');
      if (!rowEl) return;
      const slide = findSlide(rowEl.dataset.heroSlide);
      if (!slide) return;

      if (e.target.closest('[data-hero-up]')) {
        moveSlide(slide.id, -1);
        return;
      }
      if (e.target.closest('[data-hero-down]')) {
        moveSlide(slide.id, 1);
        return;
      }
      if (e.target.closest('[data-hero-clear-image]')) {
        slide.image = '';
        markDirty();
        updateRow(rowEl, slide);
        return;
      }
      if (e.target.closest('[data-hero-delete]')) {
        deleteSlide(slide.id);
        return;
      }
      // Галочка и стрелки обрабатываются отдельно — клик по ним не раскрывает слайд
      if (e.target.closest('[data-hero-enabled], .hero-slide__right')) return;
      if (e.target.closest('.hero-slide__head')) toggleOpen(slide.id);
    });

    listEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const head = e.target.closest('.hero-slide__head');
      if (!head || e.target !== head) return;
      e.preventDefault();
      toggleOpen(head.closest('[data-hero-slide]').dataset.heroSlide);
    });

    listEl.addEventListener('change', (e) => {
      const rowEl = e.target.closest('[data-hero-slide]');
      if (!rowEl) return;
      const slide = findSlide(rowEl.dataset.heroSlide);
      if (!slide) return;
      if (e.target.matches('[data-hero-enabled]')) {
        slide.enabled = e.target.checked;
        rowEl.classList.toggle('is-off', !slide.enabled);
        markDirty();
        return;
      }
      if (e.target.matches('[data-hero-file]')) {
        handleFile(slide, e.target);
      }
    });

    // Текст, цвет и прочие поля — без перерисовки, чтобы не терять фокус
    listEl.addEventListener('input', (e) => {
      const field = e.target.closest('[data-hero-field]');
      if (!field) return;
      const rowEl = e.target.closest('[data-hero-slide]');
      const slide = rowEl ? findSlide(rowEl.dataset.heroSlide) : null;
      if (!slide) return;
      slide[field.dataset.heroField] = field.value;
      markDirty();
      updateRow(rowEl, slide);
    });

    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      save();
    });

    if (addBtn) addBtn.addEventListener('click', addSlide);
    if (resetBtn) resetBtn.addEventListener('click', resetSlides);

    // Не даём случайно уйти со страницы с несохранёнными правками
    window.addEventListener('beforeunload', (e) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '';
    });

    load();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
