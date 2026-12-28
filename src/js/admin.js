/* ============================================
   ЭКОСЕМЬЯ — АДМИНКА РАЗДЕЛА «КАФЕ» (ПО МОТИВАМ РИЦЫ)
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  if (!Store) {
    console.error('EkoStore is not loaded');
    return;
  }

  let menuData = Store.loadData();
  let settings = Store.loadSettings();
  let ordersList = [];
  let orderStatusFilter = 'ALL';
  let orderSearchQuery = '';
  let activeTab = 'catalog';

  // UI state (зеркало ProductsAdmin из Рицы)
  let categoryFilter = null; // null = все
  let searchQuery = '';
  let stopSearchQuery = '';
  let showDeleted = false;
  let editingProductId = null;
  let creatingProduct = false;
  let editingGroupId = null;
  let editingGroupIcon = 'basket';
  const expandedMobileActions = new Set();
  const dirtyForms = new Map(); // formKey -> boolean

  // --- Toast Notifications ---
  function showToast(message, variant) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const toast = document.createElement('div');
    toast.className = `admin-toast${variant ? ` admin-toast--${variant}` : ''}`;
    toast.textContent = message;
    stack.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3400);
  }

  // --- Confirm Modal ---
  const confirmModal = document.getElementById('confirm-modal');
  const confirmTitle = document.getElementById('confirm-modal-title');
  const confirmText = document.getElementById('confirm-modal-text');
  const confirmOkBtn = document.getElementById('confirm-ok');
  const confirmCancelBtn = document.getElementById('confirm-cancel');
  let pendingConfirm = null;

  function openConfirm(title, text, onConfirm, okLabel) {
    if (!confirmModal) return;
    confirmTitle.textContent = title;
    confirmText.textContent = text;
    confirmOkBtn.textContent = okLabel || 'Подтвердить';
    pendingConfirm = onConfirm;
    confirmModal.classList.add('active');
  }

  function closeConfirm() {
    if (!confirmModal) return;
    confirmModal.classList.remove('active');
    pendingConfirm = null;
  }

  if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', closeConfirm);
  if (confirmOkBtn) {
    confirmOkBtn.addEventListener('click', () => {
      const fn = pendingConfirm;
      closeConfirm();
      if (typeof fn === 'function') fn();
    });
  }
  if (confirmModal) {
    confirmModal.addEventListener('click', (e) => {
      if (e.target === confirmModal) closeConfirm();
    });
  }

  function guardUnsavedAndRun(formKey, proceed) {
    if (!dirtyForms.get(formKey)) {
      proceed();
      return;
    }
    openConfirm(
      'Есть несохранённые изменения',
      'Закрыть форму без сохранения внесённых правок?',
      () => {
        dirtyForms.delete(formKey);
        proceed();
      },
      'Закрыть без сохранения'
    );
  }

  function persistData(successMessage) {
    const ok = Store.saveData(menuData);
    if (!ok) {
      showToast('Не удалось сохранить в хранилище браузера (возможно, фото слишком большое)', 'error');
      return false;
    }
    if (successMessage) showToast(successMessage, 'success');
    return true;
  }

  // --- Helpers ---
  function getSortedCategories() {
    return [...menuData.categories].sort(
      (a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name, 'ru')
    );
  }

  function getActiveProducts() {
    return menuData.products.filter((p) => !p.deletedAt);
  }

  function getDeletedProducts() {
    return menuData.products.filter((p) => Boolean(p.deletedAt));
  }

  function getStopListedProducts() {
    return getActiveProducts().filter((p) => p.stopListed || !p.available);
  }

  function getCategoryById(id) {
    return menuData.categories.find((c) => c.id === id) || null;
  }

  function renderStats() {
    const el = document.getElementById('admin-stats');
    if (!el) return;
    const totalCats = menuData.categories.length;
    const enabledCats = menuData.categories.filter((c) => c.enabled).length;
    const activeProds = getActiveProducts();
    const availProds = activeProds.filter((p) => p.available && !p.stopListed).length;
    const stopCount = getStopListedProducts().length;
    el.textContent = `Групп: ${enabledCats}/${totalCats} · Товаров в продаже: ${availProds}/${activeProds.length}` +
      (stopCount > 0 ? ` · Стоп: ${stopCount}` : '');
  }

  function renderIconSelectOptions(selectedKey) {
    return Object.entries(Store.ICON_LIBRARY)
      .map(([key, item]) => `<option value="${Store.escapeHtml(key)}" ${key === selectedKey ? 'selected' : ''}>${Store.escapeHtml(item.label)}</option>`)
      .join('');
  }

  // --- InfoDot Popovers (Рица) ---
  function initInfoDots() {
    document.querySelectorAll('[data-infodot]').forEach((dot) => {
      const btn = dot.querySelector('.info-dot__btn');
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !dot.classList.contains('is-open');
        document.querySelectorAll('[data-infodot].is-open').forEach((d) => d.classList.remove('is-open'));
        if (willOpen) dot.classList.add('is-open');
      });
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('[data-infodot].is-open').forEach((d) => d.classList.remove('is-open'));
    });
  }

  // --- Accordions ---
  function initAccordions() {
    document.querySelectorAll('[data-accordion-toggle]').forEach((head) => {
      const toggle = () => {
        const id = head.dataset.accordionToggle;
        const card = document.getElementById(id);
        if (!card) return;
        const next = !card.classList.contains('is-open');
        card.classList.toggle('is-open', next);
        head.setAttribute('aria-expanded', String(next));
      };

      head.addEventListener('click', (e) => {
        if (e.target.closest('[data-infodot]')) return;
        toggle();
      });

      head.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });
    });
  }

  // --- Stop-list ---
  function renderStopListBannerAndAccordion() {
    const stopped = getStopListedProducts();
    const banner = document.getElementById('stoplist-banner');
    const bannerTitle = document.getElementById('stoplist-banner-title');
    const bannerList = document.getElementById('stoplist-banner-list');
    const countEl = document.getElementById('stoplist-count');
    const listEl = document.getElementById('stoplist-items');

    if (countEl) countEl.textContent = String(stopped.length);

    if (banner && bannerTitle && bannerList) {
      if (stopped.length > 0) {
        banner.classList.add('is-visible');
        bannerTitle.textContent = `В стоп-листе сейчас: ${stopped.length}`;
        bannerList.textContent = stopped.map((p) => p.name).join(' · ');
      } else {
        banner.classList.remove('is-visible');
      }
    }

    if (!listEl) return;
    const q = stopSearchQuery.trim().toLowerCase();
    const filtered = stopped.filter((p) => {
      if (!q) return true;
      const cat = getCategoryById(p.category);
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (cat && cat.name.toLowerCase().includes(q))
      );
    });

    if (!filtered.length) {
      listEl.innerHTML = stopped.length === 0
        ? '<div class="admin-empty" style="padding: 1.25rem;">Стоп-лист пуст — все активные позиции доступны покупателям.</div>'
        : '<div class="admin-empty" style="padding: 1.25rem;">По запросу в стоп-листе ничего не найдено.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((p) => {
      const cat = getCategoryById(p.category);
      return `
        <div class="stop-item">
          <div class="stop-item__info">
            <div class="stop-item__name">${Store.escapeHtml(p.name)}</div>
            <div class="stop-item__meta">${Store.escapeHtml(cat ? cat.name : 'Без группы')} · ${Store.formatPrice(p.price)} ₽${p.unit ? ` / ${Store.escapeHtml(p.unit)}` : ''}</div>
          </div>
          <button type="button" class="btn-outline btn-sm" data-unstop-product="${Store.escapeHtml(p.id)}">Снять со стопа</button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-unstop-product]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = menuData.products.find((x) => x.id === btn.dataset.unstopProduct);
        if (!prod) return;
        prod.stopListed = false;
        prod.available = true;
        if (persistData(`«${prod.name}» снят со стоп-листа`)) {
          renderAll();
        }
      });
    });
  }

  // --- Groups Accordion (Рица «Группы товаров» + редактирование описания и иконки) ---
  function moveGroup(catId, dir) {
    const sorted = getSortedCategories();
    const idx = sorted.findIndex((c) => c.id === catId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return;
    const arr = [...sorted];
    const tmp = arr[idx];
    arr[idx] = arr[targetIdx];
    arr[targetIdx] = tmp;
    arr.forEach((cat, i) => {
      cat.order = (i + 1) * 10;
    });
    if (persistData()) {
      renderGroups();
      renderCategoryFilter();
      renderProducts();
    }
  }

  function renderGroups() {
    const listEl = document.getElementById('groups-list');
    const countEl = document.getElementById('groups-count');
    if (!listEl) return;

    const sorted = getSortedCategories();
    if (countEl) countEl.textContent = String(sorted.length);

    if (!sorted.length) {
      listEl.innerHTML = '<div class="admin-empty" style="border: none; border-radius: 0;">Групп пока нет — добавьте первую группу выше.</div>';
      return;
    }

    listEl.innerHTML = sorted.map((cat, idx) => {
      const count = getActiveProducts().filter((p) => p.category === cat.id).length;
      const iconKey = Store.inferIconKey(cat, null);

      if (editingGroupId === cat.id) {
        const iconsHtml = Object.entries(Store.ICON_LIBRARY)
          .map(([key, item]) => `
            <button type="button" class="mini-icon-chip ${key === editingGroupIcon ? 'is-selected' : ''}" data-pick-group-icon="${Store.escapeHtml(key)}">
              ${Store.renderIcon(key, 15)}
              <span>${Store.escapeHtml(item.label)}</span>
            </button>
          `).join('');

        return `
          <div class="group-row is-editing" data-group-row="${Store.escapeHtml(cat.id)}">
            <form class="group-edit-box" data-group-edit-form="${Store.escapeHtml(cat.id)}">
              <div class="group-edit-box__grid">
                <label class="field">
                  <span class="field__label">Название группы</span>
                  <input type="text" class="field__input" data-edit-group-name value="${Store.escapeHtml(cat.name)}" required>
                </label>
                <label class="field">
                  <span class="field__label">Описание группы (на витрине)</span>
                  <input type="text" class="field__input" data-edit-group-desc value="${Store.escapeHtml(cat.description || '')}" placeholder="Короткое описание группы для витрины">
                </label>
              </div>
              <div class="field">
                <span class="field__label">Иконка группы</span>
                <div class="group-edit-box__icons">${iconsHtml}</div>
              </div>
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <button type="submit" class="btn-primary btn-sm">Сохранить</button>
                <button type="button" class="btn-outline btn-sm" data-cancel-group-edit>Отмена</button>
              </div>
            </form>
          </div>
        `;
      }

      return `
        <div class="group-row" data-group-row="${Store.escapeHtml(cat.id)}">
          <div class="group-row__line">
            <span class="group-row__icon">${Store.renderIcon(iconKey, 19)}</span>
            <div class="group-row__info">
              <div class="group-row__top">
                <span class="group-row__name">${Store.escapeHtml(cat.name)}</span>
                <span class="group-row__meta">/${Store.escapeHtml(cat.slug || cat.id)} · товаров: ${count}</span>
                ${!cat.enabled ? '<span class="badge badge--neutral">Скрыта</span>' : ''}
              </div>
              ${cat.description ? `<p class="group-row__desc">${Store.escapeHtml(cat.description)}</p>` : ''}
            </div>
            <div class="group-row__actions">
              <div class="group-row__arrows">
                <button type="button" class="btn-outline btn-icon" data-move-group="${Store.escapeHtml(cat.id)}" data-dir="-1" ${idx === 0 ? 'disabled style="opacity:0.35;pointer-events:none;"' : ''} title="Переместить выше" aria-label="Переместить группу ${Store.escapeHtml(cat.name)} выше">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
                </button>
                <button type="button" class="btn-outline btn-icon" data-move-group="${Store.escapeHtml(cat.id)}" data-dir="1" ${idx === sorted.length - 1 ? 'disabled style="opacity:0.35;pointer-events:none;"' : ''} title="Переместить ниже" aria-label="Переместить группу ${Store.escapeHtml(cat.name)} ниже">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
                </button>
              </div>
              <button type="button" class="btn-outline btn-icon" data-edit-group="${Store.escapeHtml(cat.id)}" title="Редактировать группу и описание" aria-label="Редактировать группу ${Store.escapeHtml(cat.name)}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
              <button type="button" class="${cat.enabled ? 'btn-outline text-danger' : 'btn-primary'} btn-sm" data-toggle-group="${Store.escapeHtml(cat.id)}">
                ${cat.enabled ? 'Выключить' : 'Включить'}
              </button>
              <button type="button" class="btn-outline btn-icon text-danger" data-delete-group="${Store.escapeHtml(cat.id)}" title="Удалить группу" aria-label="Удалить группу ${Store.escapeHtml(cat.name)}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Wire group actions
    listEl.querySelectorAll('[data-move-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        moveGroup(btn.dataset.moveGroup, Number(btn.dataset.dir));
      });
    });

    listEl.querySelectorAll('[data-edit-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = getCategoryById(btn.dataset.editGroup);
        if (!cat) return;
        editingGroupId = cat.id;
        editingGroupIcon = Store.inferIconKey(cat, null);
        renderGroups();
        const nameInput = listEl.querySelector('[data-edit-group-name]');
        if (nameInput) nameInput.focus();
      });
    });

    listEl.querySelectorAll('[data-cancel-group-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingGroupId = null;
        renderGroups();
      });
    });

    listEl.querySelectorAll('[data-pick-group-icon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingGroupIcon = btn.dataset.pickGroupIcon;
        listEl.querySelectorAll('[data-pick-group-icon]').forEach((b) => {
          b.classList.toggle('is-selected', b === btn);
        });
      });
    });

    listEl.querySelectorAll('[data-group-edit-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const cat = getCategoryById(form.dataset.groupEditForm);
        if (!cat) return;
        const nextName = form.querySelector('[data-edit-group-name]').value.trim();
        const nextDesc = form.querySelector('[data-edit-group-desc]').value.trim();
        if (!nextName) {
          showToast('Введите название группы', 'error');
          return;
        }
        cat.name = nextName;
        cat.description = nextDesc;
        cat.icon = editingGroupIcon;
        editingGroupId = null;
        if (persistData(`Группа «${cat.name}» обновлена`)) {
          renderAll();
        }
      });
    });

    listEl.querySelectorAll('[data-toggle-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = getCategoryById(btn.dataset.toggleGroup);
        if (!cat) return;
        cat.enabled = !cat.enabled;
        if (persistData(cat.enabled ? `Группа «${cat.name}» включена` : `Группа «${cat.name}» скрыта с сайта`)) {
          renderAll();
        }
      });
    });

    listEl.querySelectorAll('[data-delete-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const catId = btn.dataset.deleteGroup;
        const cat = getCategoryById(catId);
        if (!cat) return;
        const count = menuData.products.filter((p) => p.category === catId).length;
        const note = count > 0
          ? `Вместе с группой будут удалены все товары внутри (${count}).`
          : 'Группа будет удалена из каталога.';
        openConfirm(`Удалить группу «${cat.name}»?`, note, () => {
          menuData.categories = menuData.categories.filter((c) => c.id !== catId);
          menuData.products = menuData.products.filter((p) => p.category !== catId);
          if (categoryFilter === catId) categoryFilter = null;
          if (editingGroupId === catId) editingGroupId = null;
          if (persistData(`Группа «${cat.name}» удалена`)) {
            renderAll();
          }
        }, 'Удалить');
      });
    });
  }

  // --- Category Filter Dropdown (Рица) ---
  function renderCategoryFilter() {
    const labelEl = document.getElementById('cat-filter-label');
    const menuEl = document.getElementById('cat-filter-menu');
    if (!labelEl || !menuEl) return;

    const sorted = getSortedCategories();
    const activeCat = sorted.find((c) => c.id === categoryFilter) || null;
    labelEl.textContent = activeCat ? activeCat.name : 'Все';

    const activeProds = getActiveProducts();
    const chipsHtml = [
      `<button type="button" class="chip ${categoryFilter === null ? 'chip-active' : ''}" data-cat-chip="">Все <span class="chip__count">${activeProds.length}</span></button>`
    ].concat(
      sorted.map((c) => {
        const cnt = activeProds.filter((p) => p.category === c.id).length;
        return `<button type="button" class="chip ${categoryFilter === c.id ? 'chip-active' : ''}" data-cat-chip="${Store.escapeHtml(c.id)}">${Store.escapeHtml(c.name)} <span class="chip__count">${cnt}</span></button>`;
      })
    ).join('');

    menuEl.innerHTML = chipsHtml;
    menuEl.querySelectorAll('[data-cat-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = chip.dataset.catChip;
        categoryFilter = val || null;
        closeCategoryFilterMenu();
        renderCategoryFilter();
        renderProducts();
      });
    });
  }

  function closeCategoryFilterMenu() {
    const wrap = document.getElementById('cat-filter');
    const trigger = document.getElementById('cat-filter-trigger');
    if (wrap) wrap.classList.remove('is-open');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  // --- Embedded ProductForm (точный перенос ProductForm из Рицы) ---
  function buildProductFormHtml(product, presetCategoryId, formKey) {
    const isEdit = Boolean(product);
    const sortedCats = getSortedCategories();
    const selectedCatId = isEdit
      ? product.category
      : (presetCategoryId || sortedCats[0]?.id || '');
    const cat = getCategoryById(selectedCatId);
    const iconKey = isEdit ? Store.inferIconKey(product, cat) : Store.inferIconKey(null, cat);
    const slugVal = isEdit ? (product.slug || product.id) : '';
    const nameVal = isEdit ? product.name : '';
    const descVal = isEdit ? (product.description || '') : '';
    const sostavVal = isEdit ? (product.sostav || '') : '';
    const showSostav = isEdit ? Boolean(product.showSostav) : false;
    const priceVal = isEdit && product.price != null ? String(product.price) : '';
    const unitVal = isEdit ? (product.unit || '') : '';
    const pricePerKg = isEdit ? Boolean(product.pricePerKg) : false;
    const portionFrom = isEdit && product.portionFrom != null ? String(product.portionFrom) : '';
    const portionEnabled = Boolean(portionFrom);
    const weightVal = isEdit && product.weight != null ? String(product.weight) : '';
    const kcalVal = isEdit && product.kcal != null ? String(product.kcal) : '';
    const proteinsVal = isEdit && product.proteins != null ? String(product.proteins) : '';
    const fatsVal = isEdit && product.fats != null ? String(product.fats) : '';
    const carbsVal = isEdit && product.carbs != null ? String(product.carbs) : '';
    const isVegan = isEdit ? Boolean(product.isVegan) : false;
    const isFeatured = isEdit ? Boolean(product.featured) : false;
    const isAvailable = isEdit ? (product.available !== false && !product.stopListed) : true;
    const imageData = isEdit ? (product.imageData || '') : '';
    const variants = isEdit && Array.isArray(product.variants)
      ? product.variants.map((v) => ({
          name: v.name || '',
          price: v.price != null ? String(v.price) : '',
          unit: v.unit || ''
        }))
      : [];

    const catOptions = sortedCats
      .map((c) => `<option value="${Store.escapeHtml(c.id)}" ${c.id === selectedCatId ? 'selected' : ''}>${Store.escapeHtml(c.name)}</option>`)
      .join('');

    const variantsHtml = variants.map((v, idx) => `
      <div class="variant-item" data-variant-row="${idx}">
        <div class="variant-item__row">
          <input type="text" class="field__input" style="flex: 1 1 160px;" data-v-field="name" placeholder="Название (напр. 0,5 л или 10 шт)" value="${Store.escapeHtml(v.name)}">
          <input type="number" class="field__input" style="width: 110px;" min="0" step="1" data-v-field="price" placeholder="Цена ₽" value="${Store.escapeHtml(v.price)}">
          <input type="text" class="field__input" style="width: 110px;" data-v-field="unit" placeholder="Ед. изм." value="${Store.escapeHtml(v.unit)}">
          <button type="button" class="btn-outline btn-icon" data-remove-variant="${idx}" aria-label="Удалить вариант">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
    `).join('');

    const previewHtml = imageData
      ? `<img src="${Store.escapeHtml(imageData)}" alt="Фото товара">`
      : Store.renderIcon(iconKey, 34);

    return `
      <div class="product-form-wrap ${isEdit ? 'product-form-wrap--embedded' : 'product-form-wrap--standalone'}" data-pform-key="${Store.escapeHtml(formKey)}">
        <div class="pform__head">
          <h2 class="pform__title">${isEdit ? 'Редактировать товар' : 'Добавить товар'}</h2>
          <button type="button" class="btn-outline btn-icon" data-pform-close title="Закрыть" aria-label="Закрыть форму">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form class="pform" data-pform novalidate>
          <!-- Фото и иконка -->
          <div class="pform__media-row">
            <div class="pform__preview" data-pform-preview>${previewHtml}</div>
            <div class="pform__media-controls">
              <div class="pform__media-actions">
                <label class="btn-outline btn-sm" style="cursor: pointer;">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                  Выбрать фото
                  <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-pform-file>
                </label>
                <select class="field__select" style="width: auto; padding: 0.42rem 0.75rem; font-size: 0.8125rem;" data-pform-icon aria-label="Иконка товара">
                  ${renderIconSelectOptions(iconKey)}
                </select>
              </div>
              <p class="field__hint">JPG, PNG или WebP. Сжимается автоматически; если фото не выбрано, показывается иконка.</p>
              <button type="button" class="btn-outline btn-sm text-danger" data-pform-clear-photo style="align-self: flex-start; ${imageData ? '' : 'display:none;'}">Убрать фото</button>
            </div>
          </div>

          <!-- Slug + Название -->
          <div class="pform__grid-2">
            <label class="field">
              <span class="field__label">Название</span>
              <input type="text" class="field__input" data-pform-name value="${Store.escapeHtml(nameVal)}" placeholder="Например: Яйца пастбищные" required>
            </label>
            <label class="field">
              <span class="field__label">Slug (адрес)</span>
              <input type="text" class="field__input" data-pform-slug value="${Store.escapeHtml(slugVal)}" placeholder="Сгенерируется из названия">
              <span class="field__hint">Адрес: <code data-pform-slug-preview>/catalog/${Store.escapeHtml(slugVal || '…')}</code></span>
            </label>
          </div>

          <!-- Описание -->
          <label class="field">
            <span class="field__label">Описание</span>
            <textarea class="field__textarea" data-pform-desc placeholder="Короткое описание продукта для карточки на сайте">${Store.escapeHtml(descVal)}</textarea>
          </label>

          <!-- Состав (Рица) -->
          <div class="pform__box">
            <div class="pform__box-head">
              <span class="pform__box-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                  <path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>
                </svg>
              </span>
              <label class="pform__check">
                <input type="checkbox" data-pform-show-sostav ${showSostav ? 'checked' : ''}>
                <span>Состав — показывать на карточке</span>
              </label>
            </div>
            <textarea class="field__textarea" data-pform-sostav style="${showSostav ? '' : 'display:none;'}" placeholder="Напр.: филе курицы, фермерские сливки, соль, специи">${Store.escapeHtml(sostavVal)}</textarea>
          </div>

          <!-- Фасовка / порция / цена за кг (Рица) -->
          <div class="pform__portion-row">
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="field__label" style="white-space: nowrap;">Ед. изм.</span>
              <input type="text" class="field__input" style="width: 120px; padding: 0.45rem 0.7rem;" data-pform-unit value="${Store.escapeHtml(unitVal)}" placeholder="десяток, кг, 0,25 л">
            </div>
            <label class="pform__check">
              <input type="checkbox" data-pform-portion-enabled ${portionEnabled ? 'checked' : ''}>
              <span>Порция от … г</span>
            </label>
            <span style="display: ${portionEnabled ? 'inline-flex' : 'none'}; align-items: center; gap: 0.35rem;" data-pform-portion-wrap>
              <span class="field__hint">от</span>
              <input type="number" class="field__input" style="width: 84px; padding: 0.4rem 0.6rem;" min="1" data-pform-portion-from value="${Store.escapeHtml(portionFrom)}" placeholder="250">
              <span class="field__hint">г</span>
            </span>
            <label class="pform__check">
              <input type="checkbox" data-pform-per-kg ${pricePerKg ? 'checked' : ''}>
              <span>Цена за килограмм</span>
            </label>
          </div>

          <!-- Группа + Цена -->
          <div class="pform__grid-2">
            <label class="field">
              <span class="field__label">Группа</span>
              <select class="field__select" data-pform-category required>${catOptions}</select>
            </label>
            <label class="field">
              <span class="field__label">Цена (₽)</span>
              <input type="number" class="field__input" min="0" step="1" data-pform-price value="${Store.escapeHtml(priceVal)}" placeholder="390" required>
            </label>
          </div>

          <!-- Пищевая ценность (Рица — необязательный блок) -->
          <div class="pform__box">
            <div class="pform__box-head">
              <span class="pform__box-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
                </svg>
              </span>
              <div>
                <div style="font-size: 0.875rem; font-weight: 700;">Пищевая ценность</div>
                <div class="field__hint">Необязательно — можно заполнить частично</div>
              </div>
            </div>
            <div class="pform__grid-5">
              <label class="field">
                <span class="field__label">Ккал</span>
                <input type="number" class="field__input" min="0" data-pform-kcal value="${Store.escapeHtml(kcalVal)}" placeholder="—">
              </label>
              <label class="field">
                <span class="field__label">Белки (г)</span>
                <input type="number" class="field__input" min="0" step="0.1" data-pform-proteins value="${Store.escapeHtml(proteinsVal)}" placeholder="—">
              </label>
              <label class="field">
                <span class="field__label">Жиры (г)</span>
                <input type="number" class="field__input" min="0" step="0.1" data-pform-fats value="${Store.escapeHtml(fatsVal)}" placeholder="—">
              </label>
              <label class="field">
                <span class="field__label">Углеводы (г)</span>
                <input type="number" class="field__input" min="0" step="0.1" data-pform-carbs value="${Store.escapeHtml(carbsVal)}" placeholder="—">
              </label>
              <label class="field">
                <span class="field__label">Вес (г)</span>
                <input type="number" class="field__input" min="0" data-pform-weight value="${Store.escapeHtml(weightVal)}" placeholder="—">
              </label>
            </div>
          </div>

          <!-- Флаги (Рица) -->
          <div class="pform__checks">
            <label class="pform__check">
              <input type="checkbox" data-pform-vegan ${isVegan ? 'checked' : ''}>
              <span>Веган</span>
            </label>
            <label class="pform__check">
              <input type="checkbox" data-pform-featured ${isFeatured ? 'checked' : ''}>
              <span>Хит</span>
            </label>
          </div>

          <!-- Варианты (аккордеон Рицы) -->
          <div class="pform__box">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;">
              <button type="button" class="accordion-card__head" style="padding: 0; width: auto; border-radius: 0;" data-pform-variants-toggle>
                <span class="pform__box-icon" style="background: var(--color-canvas); color: var(--color-muted);" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                  </svg>
                </span>
                <span style="font-size: 0.875rem; font-weight: 700;">Варианты</span>
                <span class="badge badge--success" data-pform-variants-count>${variants.length}</span>
                <svg class="accordion-card__chevron" style="${variants.length ? 'transform: rotate(180deg);' : ''}" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              <button type="button" class="btn-outline btn-sm" data-pform-add-variant>+ Вариант</button>
            </div>
            <div data-pform-variants-body style="display: ${variants.length ? 'flex' : 'none'}; flex-direction: column; gap: 0.5rem;">
              <div data-pform-variants-list style="display: flex; flex-direction: column; gap: 0.5rem;">
                ${variantsHtml || '<p class="field__hint" data-variants-empty>Варианты не заданы — клиент заказывает товар по базовой цене. Нажмите «+ Вариант», чтобы добавить выбор (напр. 0,25 л / 0,5 л).</p>'}
              </div>
            </div>
          </div>

          <!-- Кнопки -->
          <div class="pform__footer">
            <label class="pform__check">
              <input type="checkbox" data-pform-available ${isAvailable ? 'checked' : ''}>
              <span>Доступен на витрине</span>
            </label>
            <div style="display: flex; gap: 0.5rem; margin-left: auto;">
              <button type="button" class="btn-outline" data-pform-cancel>Отмена</button>
              <button type="submit" class="btn-primary">${isEdit ? 'Сохранить' : 'Создать'}</button>
            </div>
          </div>
        </form>
      </div>
    `;
  }

  function createVariantRowElement(variantsList, basePrice) {
    const emptyHint = variantsList.querySelector('[data-variants-empty]');
    if (emptyHint) emptyHint.remove();

    const row = document.createElement('div');
    row.className = 'variant-item';
    row.innerHTML = `
      <div class="variant-item__row">
        <input type="text" class="field__input" style="flex: 1 1 160px;" data-v-field="name" placeholder="Название (напр. 0,5 л или 10 шт)">
        <input type="number" class="field__input" style="width: 110px;" min="0" step="1" data-v-field="price" placeholder="Цена ₽" value="${Store.escapeHtml(basePrice || '')}">
        <input type="text" class="field__input" style="width: 110px;" data-v-field="unit" placeholder="Ед. изм.">
        <button type="button" class="btn-outline btn-icon" data-remove-variant aria-label="Удалить вариант">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `;
    row.querySelector('[data-remove-variant]').addEventListener('click', () => {
      row.remove();
      updateVariantsCount(variantsList);
    });
    variantsList.appendChild(row);
    updateVariantsCount(variantsList);
    const nameInput = row.querySelector('[data-v-field="name"]');
    if (nameInput) nameInput.focus();
  }

  function updateVariantsCount(variantsList) {
    const box = variantsList.closest('.pform__box');
    if (!box) return;
    const count = variantsList.querySelectorAll('.variant-item').length;
    const badge = box.querySelector('[data-pform-variants-count]');
    if (badge) badge.textContent = String(count);
    if (count === 0 && !variantsList.querySelector('[data-variants-empty]')) {
      const p = document.createElement('p');
      p.className = 'field__hint';
      p.setAttribute('data-variants-empty', '');
      p.textContent = 'Варианты не заданы — клиент заказывает товар по базовой цене. Нажмите «+ Вариант», чтобы добавить выбор.';
      variantsList.appendChild(p);
    }
  }

  function wireProductForm(container, product, formKey, onDone) {
    const isEdit = Boolean(product);
    const root = container.querySelector(`[data-pform-key="${formKey}"]`);
    if (!root) return;

    dirtyForms.set(formKey, false);
    let currentImageData = isEdit ? (product.imageData || '') : '';
    let slugTouched = isEdit;

    const form = root.querySelector('[data-pform]');
    const nameInput = root.querySelector('[data-pform-name]');
    const slugInput = root.querySelector('[data-pform-slug]');
    const slugPreview = root.querySelector('[data-pform-slug-preview]');
    const showSostavCb = root.querySelector('[data-pform-show-sostav]');
    const sostavArea = root.querySelector('[data-pform-sostav]');
    const portionCb = root.querySelector('[data-pform-portion-enabled]');
    const portionWrap = root.querySelector('[data-pform-portion-wrap]');
    const portionInput = root.querySelector('[data-pform-portion-from]');
    const fileInput = root.querySelector('[data-pform-file]');
    const iconSelect = root.querySelector('[data-pform-icon]');
    const previewBox = root.querySelector('[data-pform-preview]');
    const clearPhotoBtn = root.querySelector('[data-pform-clear-photo]');
    const priceInput = root.querySelector('[data-pform-price]');
    const variantsToggle = root.querySelector('[data-pform-variants-toggle]');
    const variantsBody = root.querySelector('[data-pform-variants-body]');
    const variantsList = root.querySelector('[data-pform-variants-list]');
    const addVariantBtn = root.querySelector('[data-pform-add-variant]');

    function updatePreview() {
      if (currentImageData) {
        previewBox.innerHTML = `<img src="${Store.escapeHtml(currentImageData)}" alt="Фото товара">`;
        if (clearPhotoBtn) clearPhotoBtn.style.display = 'inline-flex';
      } else {
        previewBox.innerHTML = Store.renderIcon(iconSelect.value, 34);
        if (clearPhotoBtn) clearPhotoBtn.style.display = 'none';
      }
    }

    form.addEventListener('input', (e) => {
      if (e.target === nameInput && !slugTouched) {
        const autoSlug = Store.slugify(nameInput.value);
        slugInput.value = autoSlug;
        if (slugPreview) slugPreview.textContent = `/catalog/${autoSlug || '…'}`;
      } else if (e.target === slugInput) {
        slugTouched = true;
        if (slugPreview) slugPreview.textContent = `/catalog/${slugInput.value.trim() || '…'}`;
      }
      dirtyForms.set(formKey, true);
    });

    form.addEventListener('change', (e) => {
      if (e.target !== fileInput) {
        dirtyForms.set(formKey, true);
      }
    });

    iconSelect.addEventListener('change', () => {
      if (!currentImageData) updatePreview();
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      try {
        currentImageData = await Store.compressImageFile(file);
        dirtyForms.set(formKey, true);
        updatePreview();
        showToast('Фото подготовлено к сохранению', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Ошибка загрузки фото', 'error');
      }
    });

    clearPhotoBtn.addEventListener('click', () => {
      currentImageData = '';
      dirtyForms.set(formKey, true);
      updatePreview();
    });

    showSostavCb.addEventListener('change', () => {
      sostavArea.style.display = showSostavCb.checked ? 'block' : 'none';
      if (showSostavCb.checked) sostavArea.focus();
    });

    portionCb.addEventListener('change', () => {
      portionWrap.style.display = portionCb.checked ? 'inline-flex' : 'none';
      if (portionCb.checked) portionInput.focus();
    });

    variantsToggle.addEventListener('click', () => {
      const open = variantsBody.style.display === 'none';
      variantsBody.style.display = open ? 'flex' : 'none';
      const chev = variantsToggle.querySelector('.accordion-card__chevron');
      if (chev) chev.style.transform = open ? 'rotate(180deg)' : '';
    });

    addVariantBtn.addEventListener('click', () => {
      variantsBody.style.display = 'flex';
      const chev = variantsToggle.querySelector('.accordion-card__chevron');
      if (chev) chev.style.transform = 'rotate(180deg)';
      createVariantRowElement(variantsList, priceInput.value);
      dirtyForms.set(formKey, true);
    });

    variantsList.querySelectorAll('[data-remove-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.variant-item');
        if (row) row.remove();
        updateVariantsCount(variantsList);
        dirtyForms.set(formKey, true);
      });
    });

    function requestClose() {
      guardUnsavedAndRun(formKey, () => {
        onDone();
      });
    }

    root.querySelectorAll('[data-pform-close], [data-pform-cancel]').forEach((btn) => {
      btn.addEventListener('click', requestClose);
    });

    form.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        requestClose();
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const name = nameInput.value.trim();
      const category = root.querySelector('[data-pform-category]').value;
      const price = parseFloat(priceInput.value);

      if (!name) {
        showToast('Название обязательно', 'error');
        nameInput.focus();
        return;
      }
      if (!category) {
        showToast('Выберите группу', 'error');
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        showToast('Цена должна быть положительным числом', 'error');
        priceInput.focus();
        return;
      }

      const rawSlug = slugInput.value.trim();
      const slug = rawSlug || Store.slugify(name);
      const description = root.querySelector('[data-pform-desc]').value.trim();
      const showSostav = showSostavCb.checked;
      const sostav = sostavArea.value.trim();
      const unit = root.querySelector('[data-pform-unit]').value.trim();
      const pricePerKg = root.querySelector('[data-pform-per-kg]').checked;
      const portionFrom = portionCb.checked ? Store.optionalNumber(portionInput.value) : null;
      const kcal = Store.optionalNumber(root.querySelector('[data-pform-kcal]').value);
      const proteins = Store.optionalNumber(root.querySelector('[data-pform-proteins]').value);
      const fats = Store.optionalNumber(root.querySelector('[data-pform-fats]').value);
      const carbs = Store.optionalNumber(root.querySelector('[data-pform-carbs]').value);
      const weight = Store.optionalNumber(root.querySelector('[data-pform-weight]').value);
      const isVegan = root.querySelector('[data-pform-vegan]').checked;
      const featured = root.querySelector('[data-pform-featured]').checked;
      const available = root.querySelector('[data-pform-available]').checked;
      const icon = iconSelect.value || 'basket';

      const variants = [...variantsList.querySelectorAll('.variant-item')]
        .map((row) => ({
          name: row.querySelector('[data-v-field="name"]').value.trim(),
          price: Store.optionalNumber(row.querySelector('[data-v-field="price"]').value),
          unit: row.querySelector('[data-v-field="unit"]').value.trim()
        }))
        .filter((v) => v.name);

      if (isEdit && product) {
        product.name = name;
        product.slug = slug;
        product.description = description;
        product.showSostav = showSostav;
        product.sostav = sostav;
        product.price = price;
        product.pricePerKg = pricePerKg;
        product.unit = unit;
        product.portionFrom = portionFrom;
        product.kcal = kcal;
        product.proteins = proteins;
        product.fats = fats;
        product.carbs = carbs;
        product.weight = weight;
        product.category = category;
        product.icon = icon;
        product.imageData = currentImageData;
        product.variants = variants;
        product.isVegan = isVegan;
        product.featured = featured;
        product.available = available;
        product.stopListed = !available;
      } else {
        const existingIds = menuData.products.map((p) => p.id);
        const id = Store.slugify(name, existingIds);
        menuData.products.unshift({
          id,
          slug,
          name,
          description,
          sostav,
          showSostav,
          price,
          pricePerKg,
          unit,
          portionFrom,
          weight,
          kcal,
          proteins,
          fats,
          carbs,
          category,
          icon,
          imageData: currentImageData,
          variants,
          available,
          stopListed: !available,
          featured,
          isVegan,
          deletedAt: null
        });
      }

      dirtyForms.delete(formKey);
      if (persistData(isEdit ? 'Товар обновлён' : 'Товар создан')) {
        onDone(true);
      }
    });
  }

  function renderCreateSlot() {
    const slot = document.getElementById('create-product-slot');
    if (!slot) return;

    if (!creatingProduct) {
      slot.style.display = 'none';
      slot.innerHTML = '';
      return;
    }

    const presetCat = categoryFilter || getSortedCategories()[0]?.id || '';
    slot.style.display = 'block';
    slot.innerHTML = buildProductFormHtml(null, presetCat, 'create');
    wireProductForm(slot, null, 'create', (saved) => {
      creatingProduct = false;
      renderCreateSlot();
      if (saved) renderAll();
    });

    const nameInput = slot.querySelector('[data-pform-name]');
    if (nameInput) nameInput.focus();
  }

  // --- Active Products List (инлайн-редактирование как в Рице) ---
  function renderProducts() {
    const listEl = document.getElementById('products-list');
    const deletedToggleBtn = document.getElementById('deleted-toggle-btn');
    const deletedCountEl = document.getElementById('deleted-count');
    const deletedView = document.getElementById('deleted-view');
    const activeView = document.getElementById('active-products-view');
    if (!listEl) return;

    const activeProds = getActiveProducts();
    const deletedProds = getDeletedProducts();

    if (deletedToggleBtn && deletedCountEl) {
      if (deletedProds.length > 0) {
        deletedToggleBtn.style.display = 'inline-flex';
        deletedToggleBtn.classList.toggle('chip-active', showDeleted);
        deletedCountEl.textContent = String(deletedProds.length);
      } else {
        deletedToggleBtn.style.display = 'none';
        if (showDeleted) showDeleted = false;
      }
    }

    if (deletedView && activeView) {
      deletedView.style.display = showDeleted ? 'block' : 'none';
      activeView.style.display = showDeleted ? 'none' : 'block';
    }

    if (showDeleted) {
      renderDeletedProducts();
      return;
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = activeProds.filter((p) => {
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (!q) return true;
      const cat = getCategoryById(p.category);
      return (
        p.name.toLowerCase().includes(q) ||
        (p.slug || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.sostav || '').toLowerCase().includes(q) ||
        (cat && cat.name.toLowerCase().includes(q))
      );
    });

    if (!filtered.length) {
      listEl.innerHTML = activeProds.length === 0
        ? '<div class="admin-empty">Товаров пока нет — нажмите «+ Добавить товар».</div>'
        : '<div class="admin-empty">По вашему запросу ничего не найдено.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((p) => {
      const cat = getCategoryById(p.category);
      const catName = cat ? cat.name : 'Без группы';
      const isStopped = Boolean(p.stopListed || !p.available);
      const isEditing = editingProductId === p.id;
      const iconKey = Store.inferIconKey(p, cat);
      const priceSuffix = p.pricePerKg ? '/кг' : (p.unit ? `/${p.unit}` : '');
      const badges = [
        isStopped ? '<span class="badge badge--danger">Стоп-лист</span>' : '',
        p.featured ? '<span class="badge badge--success">Хит</span>' : '',
        p.isVegan ? '<span class="badge badge--success">Веган</span>' : '',
        p.showSostav && p.sostav ? '<span class="badge badge--neutral">Состав</span>' : '',
        p.variants && p.variants.length ? `<span class="badge badge--neutral">${p.variants.length} вар.</span>` : ''
      ].join('');

      const thumbHtml = p.imageData
        ? `<img src="${Store.escapeHtml(p.imageData)}" alt="${Store.escapeHtml(p.name)}">`
        : Store.renderIcon(iconKey, 26);

      const actionsMarkup = `
        <button type="button" class="btn-outline btn-icon ${isEditing ? 'is-active' : ''}" data-edit-product="${Store.escapeHtml(p.id)}" title="Редактировать" aria-label="Редактировать ${Store.escapeHtml(p.name)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button type="button" class="btn-outline btn-icon ${p.featured ? 'is-active' : ''}" data-toggle-hit="${Store.escapeHtml(p.id)}" title="${p.featured ? 'Убрать из хитов' : 'Отметить как хит'}" aria-label="Хит">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${p.featured ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
        </button>
        <button type="button" class="btn-outline btn-icon ${isStopped ? 'is-stop' : ''}" data-toggle-stop="${Store.escapeHtml(p.id)}" title="${isStopped ? 'Убрать из стоп-листа' : 'В стоп-лист'}" aria-label="Стоп-лист">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
        </button>
        <button type="button" class="btn-outline btn-icon text-danger" data-delete-product="${Store.escapeHtml(p.id)}" title="Удалить товар" aria-label="Удалить ${Store.escapeHtml(p.name)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      `;

      const mobileOpen = expandedMobileActions.has(p.id);
      const embeddedForm = isEditing
        ? buildProductFormHtml(p, p.category, `edit-${p.id}`)
        : '';

      return `
        <div class="product-row-card ${isEditing ? 'is-editing' : ''}" data-product-card="${Store.escapeHtml(p.id)}">
          <div class="product-row" data-product-row="${Store.escapeHtml(p.id)}">
            <div class="product-row__thumb">${thumbHtml}</div>
            <div class="product-row__info">
              <div class="product-row__title-line">
                <span class="product-row__name">${Store.escapeHtml(p.name)}</span>
                ${badges}
              </div>
              <div class="product-row__meta">${Store.escapeHtml(catName)} · ${Store.formatPrice(p.price)} ₽${Store.escapeHtml(priceSuffix)} · slug: ${Store.escapeHtml(p.slug || p.id)}</div>
              ${p.description ? `<div class="product-row__desc">${Store.escapeHtml(p.description)}</div>` : ''}
            </div>
            <div class="product-row__actions" data-stop-row-click>
              <button type="button" class="btn-outline btn-icon product-row__mobile-trigger" data-mobile-actions="${Store.escapeHtml(p.id)}" aria-label="Действия с товаром" aria-expanded="${mobileOpen}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
              </button>
              <div class="product-row__desktop-actions">${actionsMarkup}</div>
            </div>
            ${mobileOpen ? `<div class="product-row__mobile-overlay" data-close-overlay="${Store.escapeHtml(p.id)}"><div class="product-row__mobile-overlay-inner" data-stop-row-click>${actionsMarkup}</div></div>` : ''}
          </div>
          ${embeddedForm}
        </div>
      `;
    }).join('');

    // Wire product row events
    listEl.querySelectorAll('[data-product-row]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-stop-row-click]') || e.target.closest('[data-close-overlay]')) return;
        const prodId = row.dataset.productRow;
        toggleInlineProductEdit(prodId);
      });
    });

    listEl.querySelectorAll('[data-close-overlay]').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target.closest('[data-stop-row-click]')) {
          e.stopPropagation();
          return;
        }
        expandedMobileActions.delete(overlay.dataset.closeOverlay);
        renderProducts();
      });
    });

    listEl.querySelectorAll('[data-mobile-actions]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.mobileActions;
        if (expandedMobileActions.has(id)) expandedMobileActions.delete(id);
        else expandedMobileActions.add(id);
        renderProducts();
      });
    });

    listEl.querySelectorAll('[data-edit-product]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        expandedMobileActions.clear();
        toggleInlineProductEdit(btn.dataset.editProduct);
      });
    });

    listEl.querySelectorAll('[data-toggle-hit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prod = menuData.products.find((x) => x.id === btn.dataset.toggleHit);
        if (!prod) return;
        prod.featured = !prod.featured;
        if (persistData(prod.featured ? 'Отмечен как хит' : 'Убран из хитов')) {
          renderProducts();
        }
      });
    });

    listEl.querySelectorAll('[data-toggle-stop]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prod = menuData.products.find((x) => x.id === btn.dataset.toggleStop);
        if (!prod) return;
        const nextStop = !(prod.stopListed || !prod.available);
        prod.stopListed = nextStop;
        prod.available = !nextStop;
        if (persistData(nextStop ? `«${prod.name}» добавлен в стоп-лист` : `«${prod.name}» снят со стоп-листа`)) {
          renderAll();
        }
      });
    });

    listEl.querySelectorAll('[data-delete-product]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const prod = menuData.products.find((x) => x.id === btn.dataset.deleteProduct);
        if (!prod) return;
        openConfirm(
          `Удалить товар «${prod.name}»?`,
          'Товар попадёт в раздел «Удалённые» — его можно будет восстановить.',
          () => {
            prod.deletedAt = new Date().toISOString();
            if (editingProductId === prod.id) {
              dirtyForms.delete(`edit-${prod.id}`);
              editingProductId = null;
            }
            if (persistData('Товар удалён — восстановить можно в разделе «Удалённые»')) {
              renderAll();
            }
          },
          'Удалить'
        );
      });
    });

    // Wire inline embedded ProductForm if open
    if (editingProductId) {
      const prod = menuData.products.find((x) => x.id === editingProductId && !x.deletedAt);
      if (prod) {
        const card = listEl.querySelector(`[data-product-card="${editingProductId}"]`);
        if (card) {
          wireProductForm(card, prod, `edit-${prod.id}`, (saved) => {
            editingProductId = null;
            if (saved) renderAll();
            else renderProducts();
          });
        }
      }
    }
  }

  function toggleInlineProductEdit(prodId) {
    const formKey = `edit-${prodId}`;
    if (editingProductId === prodId) {
      guardUnsavedAndRun(formKey, () => {
        editingProductId = null;
        renderProducts();
      });
      return;
    }

    const openNext = () => {
      if (creatingProduct) {
        guardUnsavedAndRun('create', () => {
          creatingProduct = false;
          renderCreateSlot();
          editingProductId = prodId;
          renderProducts();
        });
      } else {
        editingProductId = prodId;
        renderProducts();
      }
    };

    if (editingProductId) {
      guardUnsavedAndRun(`edit-${editingProductId}`, () => {
        editingProductId = null;
        openNext();
      });
    } else {
      openNext();
    }
  }

  // --- Soft-Deleted Products View (Рица «Удалённые») ---
  function renderDeletedProducts() {
    const titleEl = document.getElementById('deleted-view-title');
    const listEl = document.getElementById('deleted-list');
    if (!listEl) return;

    const deleted = getDeletedProducts().sort(
      (a, b) => String(b.deletedAt || '').localeCompare(String(a.deletedAt || ''))
    );
    if (titleEl) titleEl.textContent = `Удалённые товары (${deleted.length})`;

    if (!deleted.length) {
      listEl.innerHTML = '<div class="admin-empty">Удалённых товаров нет.</div>';
      return;
    }

    listEl.innerHTML = deleted.map((p) => {
      const cat = getCategoryById(p.category);
      const iconKey = Store.inferIconKey(p, cat);
      const thumb = p.imageData
        ? `<img src="${Store.escapeHtml(p.imageData)}" alt="${Store.escapeHtml(p.name)}" style="opacity: 0.75;">`
        : Store.renderIcon(iconKey, 24);
      const deletedLabel = p.deletedAt
        ? ` · удалён ${new Date(p.deletedAt).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
        : '';

      return `
        <div class="stop-item">
          <div style="display: flex; align-items: center; gap: 0.875rem; flex: 1; min-width: 0;">
            <div class="product-row__thumb">${thumb}</div>
            <div class="stop-item__info">
              <div class="stop-item__name">${Store.escapeHtml(p.name)}</div>
              <div class="stop-item__meta">${Store.escapeHtml(cat ? cat.name : 'Без группы')} · ${Store.formatPrice(p.price)} ₽${Store.escapeHtml(deletedLabel)}</div>
            </div>
          </div>
          <div class="deleted-actions">
            <button type="button" class="btn-primary btn-sm" data-restore-product="${Store.escapeHtml(p.id)}">Восстановить</button>
            <button type="button" class="btn-outline btn-icon text-danger" data-purge-product="${Store.escapeHtml(p.id)}" title="Удалить навсегда" aria-label="Удалить навсегда ${Store.escapeHtml(p.name)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-restore-product]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = menuData.products.find((x) => x.id === btn.dataset.restoreProduct);
        if (!prod) return;
        prod.deletedAt = null;
        if (persistData('Товар восстановлен')) {
          renderAll();
        }
      });
    });

    listEl.querySelectorAll('[data-purge-product]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = menuData.products.find((x) => x.id === btn.dataset.purgeProduct);
        if (!prod) return;
        openConfirm(
          `Удалить «${prod.name}» навсегда?`,
          'Это действие необратимо — товар будет полностью удалён.',
          () => {
            menuData.products = menuData.products.filter((x) => x.id !== prod.id);
            if (persistData('Товар удалён навсегда')) {
              renderAll();
            }
          },
          'Удалить навсегда'
        );
      });
    });
  }

  // --- Orders (заказы, оформленные на сайте) ---
  function renderOrders() {
    const badge = document.getElementById('orders-tab-badge');
    const newCount = ordersList.filter((o) => o.status === 'CREATED').length;
    if (badge) {
      badge.textContent = newCount > 99 ? '99+' : String(newCount);
      badge.style.display = newCount > 0 ? 'inline-flex' : 'none';
    }

    const listEl = document.getElementById('orders-list');
    if (!listEl) return;

    const q = orderSearchQuery.trim().toLowerCase();
    const filtered = ordersList.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      const hay = [
        `#${o.publicNumber}`,
        String(o.publicNumber),
        o.name,
        o.phone,
        o.email,
        o.street,
        o.building,
        o.comment
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="orders-empty">
          <p style="font-size: 1rem; font-weight: 700; color: var(--color-ink);">Заказов пока нет</p>
          <p style="font-size: 0.875rem; margin-top: 0.35rem;">
            Когда покупатели оформят заказ на сайте, он сразу появится здесь.
          </p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map((o) => {
      const meta = Store.getOrderStatusMeta(o.status, o.deliveryType);
      const pillCls = `order-status-pill order-status-pill--${meta.tone}`;
      const addr = Store.formatOrderAddress(o);
      const phoneDigits = (o.phone || '').replace(/[^\d+]/g, '');
      const isPickup = o.deliveryType === 'PICKUP';

      const itemsHtml = (o.items || []).map((it) => {
        const sub = [it.variantName, it.unit].filter(Boolean).join(' · ');
        const sum = it.lineTotal != null ? it.lineTotal : (Number(it.unitPrice) || 0) * (Number(it.quantity) || 0);
        return `
          <div class="order-admin-card__item-row">
            <span>${it.quantity} × ${Store.escapeHtml(it.title)}${sub ? ` (${Store.escapeHtml(sub)})` : ''}</span>
            <strong>${Store.formatPrice(sum)} ₽</strong>
          </div>
        `;
      }).join('');

      const nextActions = [];
      if (o.status === 'CREATED') {
        nextActions.push({ status: 'CONFIRMED', label: 'Подтвердить', cls: 'btn-primary btn-sm' });
      } else if (o.status === 'CONFIRMED') {
        nextActions.push({ status: 'PREPARING', label: 'В сборку', cls: 'btn-primary btn-sm' });
      } else if (o.status === 'PREPARING') {
        nextActions.push({ status: 'ON_THE_WAY', label: isPickup ? 'Готов к выдаче' : 'В пути', cls: 'btn-primary btn-sm' });
      } else if (o.status === 'ON_THE_WAY') {
        nextActions.push({ status: 'DELIVERED', label: isPickup ? 'Выдан' : 'Доставлен', cls: 'btn-primary btn-sm' });
      } else if (o.status === 'CANCELED') {
        nextActions.push({ status: 'CREATED', label: 'Восстановить', cls: 'btn-outline btn-sm' });
      }

      const actionsHtml = `
        ${nextActions.map((a) => `<button type="button" class="${a.cls}" data-order-status="${Store.escapeHtml(o.id)}" data-next-status="${a.status}">${a.label}</button>`).join('')}
        ${o.status !== 'DELIVERED' && o.status !== 'CANCELED' ? `<button type="button" class="btn-outline btn-sm text-danger" data-order-status="${Store.escapeHtml(o.id)}" data-next-status="CANCELED">Отменить</button>` : ''}
        <a href="order.html?id=${encodeURIComponent(o.id)}" target="_blank" rel="noopener" class="btn-outline btn-sm">Страница заказа</a>
      `;

      return `
        <article class="order-admin-card${o.status === 'CREATED' ? ' order-admin-card--new' : ''}">
          <div class="order-admin-card__head">
            <div>
              <p class="order-admin-card__num">Заказ #${Store.escapeHtml(o.publicNumber)}</p>
              <p class="order-admin-card__date">${Store.escapeHtml(Store.formatOrderDate(o.createdAt))}</p>
            </div>
            <span class="${pillCls}">${Store.escapeHtml(meta.label)}</span>
          </div>

          <div class="order-admin-card__grid">
            <div class="order-admin-card__meta">
              <div class="order-admin-card__meta-row">
                <span class="order-admin-card__meta-label">Клиент:</span>
                <span class="order-admin-card__meta-val">${Store.escapeHtml(o.name)}</span>
              </div>
              <div class="order-admin-card__meta-row">
                <span class="order-admin-card__meta-label">Телефон:</span>
                <span class="order-admin-card__meta-val"><a href="tel:${Store.escapeHtml(phoneDigits)}">${Store.escapeHtml(o.phone)}</a></span>
              </div>
              ${o.email ? `
                <div class="order-admin-card__meta-row">
                  <span class="order-admin-card__meta-label">Email:</span>
                  <span class="order-admin-card__meta-val">${Store.escapeHtml(o.email)}</span>
                </div>
              ` : ''}
              <div class="order-admin-card__meta-row">
                <span class="order-admin-card__meta-label">${isPickup ? 'Самовывоз:' : 'Адрес:'}</span>
                <span class="order-admin-card__meta-val">${Store.escapeHtml(isPickup ? (settings.address || 'Самовывоз') : addr)}</span>
              </div>
              <div class="order-admin-card__meta-row">
                <span class="order-admin-card__meta-label">Оплата:</span>
                <span class="order-admin-card__meta-val">${Store.escapeHtml(Store.getPaymentMethodLabel(o.paymentMethod))}</span>
              </div>
            </div>

            <div class="order-admin-card__items">
              ${itemsHtml}
              ${o.comment ? `<div class="order-admin-card__comment"><strong>Комментарий:</strong> ${Store.escapeHtml(o.comment)}</div>` : ''}
            </div>
          </div>

          <div class="order-admin-card__footer">
            <div class="order-admin-card__totals">
              <span>Товары: ${Store.formatPrice(o.itemsTotal)} ₽</span>
              <span>${isPickup ? 'Самовывоз' : 'Доставка'}: ${Number(o.deliveryCost) > 0 ? `${Store.formatPrice(o.deliveryCost)} ₽` : 'Бесплатно'}</span>
              <strong>Итого: ${Store.formatPrice(o.total)} ₽</strong>
            </div>
            <div class="order-admin-card__actions">
              ${actionsHtml}
            </div>
          </div>
        </article>
      `;
    }).join('');

    listEl.querySelectorAll('[data-order-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.orderStatus;
        const nextStatus = btn.dataset.nextStatus;
        btn.disabled = true;
        try {
          const updated = await Store.updateOrderStatus(id, nextStatus);
          ordersList = ordersList.map((x) => (x.id === id ? updated : x));
          const meta = Store.getOrderStatusMeta(updated.status, updated.deliveryType);
          renderOrders();
          showToast(`Заказ #${updated.publicNumber}: ${meta.label}`, 'success');
        } catch (err) {
          btn.disabled = false;
          showToast((err && err.message) || 'Не удалось обновить статус', 'error');
        }
      });
    });
  }

  async function refreshOrders() {
    ordersList = await Store.fetchOrders();
    renderOrders();
  }

  // --- Settings ---
  function loadSettingsToForm() {
    document.getElementById('settings-name').value = settings.name || '';
    document.getElementById('settings-phone').value = settings.phone || '';
    document.getElementById('settings-address').value = settings.address || '';
    document.getElementById('settings-hours').value = settings.hours || '';
    const feeEl = document.getElementById('settings-delivery-fee');
    const freeEl = document.getElementById('settings-free-from');
    if (feeEl) feeEl.value = String(Number(settings.deliveryFee) || 0);
    if (freeEl) freeEl.value = String(Number(settings.freeFrom) || 0);
    document.getElementById('settings-description').value = settings.description || '';

    document.querySelectorAll('[data-admin-setting="name"]').forEach((el) => {
      el.textContent = settings.name || 'ЭкоСемьЯ';
    });
  }

  function switchTab(tabId) {
    activeTab = tabId || 'catalog';
    const tabs = document.querySelectorAll('.admin-tab');
    const sections = document.querySelectorAll('.admin-section');
    tabs.forEach((t) => {
      const active = t.dataset.tab === activeTab;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    sections.forEach((s) => s.classList.toggle('active', s.id === `tab-${activeTab}`));
    if (activeTab === 'orders') {
      refreshOrders();
    }
  }

  function renderAll() {
    renderStats();
    renderStopListBannerAndAccordion();
    renderGroups();
    renderCategoryFilter();
    renderProducts();
    renderCreateSlot();
    loadSettingsToForm();
    renderOrders();
  }

  // --- Wire Top-Level Controls ---
  function init() {
    initInfoDots();
    initAccordions();

    // Tabs
    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    // Orders filters & search & refresh
    document.querySelectorAll('[data-order-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        orderStatusFilter = chip.dataset.orderFilter || 'ALL';
        document.querySelectorAll('[data-order-filter]').forEach((c) => {
          c.classList.toggle('active', c === chip);
        });
        renderOrders();
      });
    });

    const ordersSearchEl = document.getElementById('orders-search');
    if (ordersSearchEl) {
      ordersSearchEl.addEventListener('input', () => {
        orderSearchQuery = ordersSearchEl.value;
        renderOrders();
      });
    }

    document.getElementById('orders-refresh-btn')?.addEventListener('click', () => {
      refreshOrders();
      showToast('Список заказов обновлён');
    });

    // Auto-poll new orders every 15s
    window.setInterval(() => {
      refreshOrders();
    }, 15000);

    // Add group form
    const addGroupForm = document.getElementById('add-group-form');
    if (addGroupForm) {
      addGroupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('new-group-name');
        const descInput = document.getElementById('new-group-desc');
        const name = nameInput.value.trim();
        const description = descInput.value.trim();
        if (!name) {
          showToast('Введите название группы', 'error');
          return;
        }
        const dup = menuData.categories.some((c) => c.name.trim().toLowerCase() === name.toLowerCase());
        if (dup) {
          showToast('Группа с таким названием уже существует', 'error');
          return;
        }
        const slug = Store.slugify(name, menuData.categories.map((c) => c.id));
        const icon = Store.inferIconKey({ name }, null);
        menuData.categories.push({
          id: slug,
          slug,
          name,
          description,
          icon,
          order: (menuData.categories.length + 1) * 10,
          enabled: true
        });
        nameInput.value = '';
        descInput.value = '';
        if (persistData(`Группа «${name}» добавлена`)) {
          renderAll();
        }
      });
    }

    // Category filter dropdown toggle
    const catFilterWrap = document.getElementById('cat-filter');
    const catFilterTrigger = document.getElementById('cat-filter-trigger');
    if (catFilterTrigger && catFilterWrap) {
      catFilterTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = !catFilterWrap.classList.contains('is-open');
        catFilterWrap.classList.toggle('is-open', next);
        catFilterTrigger.setAttribute('aria-expanded', String(next));
      });
      document.addEventListener('click', (e) => {
        if (!catFilterWrap.contains(e.target)) closeCategoryFilterMenu();
      });
      window.addEventListener('scroll', closeCategoryFilterMenu, { passive: true });
    }

    // Search inputs
    const productSearch = document.getElementById('product-search');
    if (productSearch) {
      productSearch.addEventListener('input', () => {
        searchQuery = productSearch.value;
        renderProducts();
      });
    }

    const stopSearch = document.getElementById('stoplist-search');
    if (stopSearch) {
      stopSearch.addEventListener('input', () => {
        stopSearchQuery = stopSearch.value;
        renderStopListBannerAndAccordion();
      });
    }

    // Add product button
    const addProductBtn = document.getElementById('add-product-btn');
    if (addProductBtn) {
      addProductBtn.addEventListener('click', () => {
        if (showDeleted) showDeleted = false;
        if (creatingProduct) {
          guardUnsavedAndRun('create', () => {
            creatingProduct = false;
            renderCreateSlot();
          });
          return;
        }
        const openCreate = () => {
          editingProductId = null;
          creatingProduct = true;
          renderProducts();
          renderCreateSlot();
        };
        if (editingProductId) {
          guardUnsavedAndRun(`edit-${editingProductId}`, openCreate);
        } else {
          openCreate();
        }
      });
    }

    // Deleted toggle
    const deletedToggleBtn = document.getElementById('deleted-toggle-btn');
    const backToActiveBtn = document.getElementById('back-to-active-btn');
    if (deletedToggleBtn) {
      deletedToggleBtn.addEventListener('click', () => {
        showDeleted = !showDeleted;
        renderProducts();
      });
    }
    if (backToActiveBtn) {
      backToActiveBtn.addEventListener('click', () => {
        showDeleted = false;
        renderProducts();
      });
    }

    // Settings form
    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
      settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        settings = Store.saveSettings({
          name: document.getElementById('settings-name').value.trim() || Store.DEFAULT_SETTINGS.name,
          phone: document.getElementById('settings-phone').value.trim(),
          address: document.getElementById('settings-address').value.trim(),
          hours: document.getElementById('settings-hours').value.trim(),
          deliveryFee: Math.max(0, Number(document.getElementById('settings-delivery-fee')?.value) || 0),
          freeFrom: Math.max(0, Number(document.getElementById('settings-free-from')?.value) || 0),
          description: document.getElementById('settings-description').value.trim()
        });
        loadSettingsToForm();
        showToast('Настройки сохранены и применены на сайте', 'success');
      });
    }

    // Reset defaults
    const resetBtn = document.getElementById('reset-defaults-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        openConfirm(
          'Сбросить каталог и настройки?',
          'Будут восстановлены исходные 7 групп, 10 продуктов и стандартные настройки ЭкоСемьЯ.',
          () => {
            menuData = Store.resetData();
            settings = Store.saveSettings(Store.DEFAULT_SETTINGS);
            categoryFilter = null;
            searchQuery = '';
            stopSearchQuery = '';
            showDeleted = false;
            editingProductId = null;
            creatingProduct = false;
            editingGroupId = null;
            dirtyForms.clear();
            if (productSearch) productSearch.value = '';
            if (stopSearch) stopSearch.value = '';
            renderAll();
            showToast('Каталог и настройки сброшены к базовым', 'success');
          },
          'Сбросить'
        );
      });
    }

    // Escape closes dropdown / inline group edit
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCategoryFilterMenu();
        if (editingGroupId) {
          editingGroupId = null;
          renderGroups();
        }
        closeConfirm();
      }
    });

    const initParams = new URLSearchParams(window.location.search);
    const initialTab = initParams.get('tab');
    if (initialTab && document.getElementById(`tab-${initialTab}`)) {
      switchTab(initialTab);
    } else {
      refreshOrders();
    }

    renderAll();
  }

  // Хуки для отдельных модулей админки (баннер на главной — admin-hero.js)
  window.EkoAdmin = { showToast, openConfirm };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
