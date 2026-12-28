/* ============================================
   ЭКОСЕМЬЯ — КОРЗИНА И ПРАВАЯ ШТОРКА (КАК В РИЦЕ)
   ============================================ */

(function(global) {
  'use strict';

  const Store = global.EkoStore;
  const CART_KEY = 'eko-semya-cart';

  let lines = loadLines();
  let drawerOpen = false;
  let drawerCloseTimer = null;
  let drawerClosing = false;
  let toastTimer = null;
  const listeners = new Set();

  function makeUid() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {
      // fallback below
    }
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function normalizeLine(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const qty = Math.max(1, Math.min(999, parseInt(raw.quantity, 10) || 1));
    const unitPrice = Math.max(0, Number(raw.unitPrice) || 0);
    return {
      uid: String(raw.uid || makeUid()),
      productId: String(raw.productId || ''),
      slug: String(raw.slug || raw.productId || ''),
      title: String(raw.title || 'Товар'),
      subtitle: String(raw.subtitle || ''),
      variantName: String(raw.variantName || ''),
      unit: String(raw.unit || ''),
      unitPrice,
      pricePerKg: Boolean(raw.pricePerKg),
      icon: String(raw.icon || 'leaf'),
      imageData: typeof raw.imageData === 'string' && raw.imageData.startsWith('data:image/') ? raw.imageData : '',
      quantity: qty
    };
  }

  function loadLines() {
    try {
      const raw = global.localStorage.getItem(CART_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeLine).filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function saveLines() {
    try {
      global.localStorage.setItem(CART_KEY, JSON.stringify(lines));
    } catch (e) {
      console.error('Failed to save cart:', e);
    }
  }

  function lineKey(productId, variantName, unit) {
    return `${String(productId || '')}::${String(variantName || '')}::${String(unit || '')}`;
  }

  function lineTotal(l) {
    return Math.round((Number(l.unitPrice) || 0) * (Number(l.quantity) || 0) * 100) / 100;
  }

  function totalCount() {
    return lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  }

  function totalPrice() {
    return Math.round(lines.reduce((sum, l) => sum + lineTotal(l), 0) * 100) / 100;
  }

  function getDeliveryCost(deliveryType, settingsOverride) {
    if (deliveryType === 'PICKUP') return 0;
    const subtotal = totalPrice();
    if (subtotal <= 0) return 0;
    const cfg = settingsOverride || (Store ? Store.loadSettings() : {});
    const fee = Math.max(0, Number(cfg.deliveryFee) || 0);
    const freeFrom = Math.max(0, Number(cfg.freeFrom) || 0);
    if (fee <= 0) return 0;
    if (freeFrom > 0 && subtotal >= freeFrom) return 0;
    return fee;
  }

  function notify() {
    syncBadges();
    syncMobileBar();
    if (drawerOpen) renderDrawerContents();
    listeners.forEach((fn) => {
      try {
        fn(lines);
      } catch (e) {
        console.error('Cart listener error:', e);
      }
    });
  }

  function addItem(item, qty) {
    const count = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    const key = lineKey(item.productId, item.variantName, item.unit);
    const idx = lines.findIndex((l) => lineKey(l.productId, l.variantName, l.unit) === key);
    if (idx >= 0) {
      lines = lines.map((l, i) => (
        i === idx
          ? Object.assign({}, l, {
              unitPrice: Math.max(0, Number(item.unitPrice) || l.unitPrice),
              title: item.title || l.title,
              subtitle: item.subtitle || l.subtitle,
              unit: item.unit || l.unit,
              pricePerKg: Boolean(item.pricePerKg),
              icon: item.icon || l.icon,
              imageData: item.imageData || l.imageData,
              quantity: Math.min(999, l.quantity + count)
            })
          : l
      ));
    } else {
      const next = normalizeLine(Object.assign({}, item, { quantity: count }));
      if (next) lines = lines.concat([next]);
    }
    saveLines();
    notify();
  }

  function increment(uid) {
    lines = lines.map((l) => (l.uid === uid ? Object.assign({}, l, { quantity: Math.min(999, l.quantity + 1) }) : l));
    saveLines();
    notify();
  }

  function decrement(uid) {
    lines = lines
      .map((l) => (l.uid === uid ? Object.assign({}, l, { quantity: l.quantity - 1 }) : l))
      .filter((l) => l.quantity > 0);
    saveLines();
    notify();
  }

  function setQuantity(uid, qty) {
    const nextQty = parseInt(qty, 10) || 0;
    if (nextQty <= 0) {
      lines = lines.filter((l) => l.uid !== uid);
    } else {
      lines = lines.map((l) => (l.uid === uid ? Object.assign({}, l, { quantity: Math.min(999, nextQty) }) : l));
    }
    saveLines();
    notify();
  }

  function remove(uid) {
    lines = lines.filter((l) => l.uid !== uid);
    saveLines();
    notify();
  }

  function clear() {
    lines = [];
    saveLines();
    notify();
  }

  function getProductQty(productId) {
    if (!productId) return 0;
    return lines
      .filter((l) => l.productId === productId)
      .reduce((sum, l) => sum + l.quantity, 0);
  }

  function getLineQty(productId, variantName, unit) {
    const key = lineKey(productId, variantName, unit);
    const found = lines.find((l) => lineKey(l.productId, l.variantName, l.unit) === key);
    return found ? found.quantity : 0;
  }

  function decrementProduct(productId, preferredVariantName, preferredUnit) {
    if (!productId) return;
    const key = lineKey(productId, preferredVariantName, preferredUnit);
    let target = lines.find((l) => lineKey(l.productId, l.variantName, l.unit) === key);
    if (!target) {
      // Последняя добавленная строка этого товара
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        if (lines[i].productId === productId) {
          target = lines[i];
          break;
        }
      }
    }
    if (target) decrement(target.uid);
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // --- Storefront Toast ---
  function ensureToastEl() {
    let el = document.getElementById('storefront-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'storefront-toast';
      el.id = 'storefront-toast';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(message, tone) {
    const el = ensureToastEl();
    if (!el) return;
    el.textContent = String(message || '');
    el.classList.remove('storefront-toast--success', 'storefront-toast--error');
    if (tone === 'error') el.classList.add('storefront-toast--error');
    else if (tone === 'success') el.classList.add('storefront-toast--success');
    el.classList.add('is-visible');
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(() => {
      el.classList.remove('is-visible');
      toastTimer = null;
    }, 2400);
  }

  // --- Ritsa QuantityStepper markup helper ---
  function renderStepperHtml(opts) {
    const value = Math.max(1, parseInt(opts.value, 10) || 1);
    const size = opts.size === 'sm' ? 'sm' : 'md';
    const suffix = opts.suffix ? `<span class="qty-stepper__suffix">${Store ? Store.escapeHtml(opts.suffix) : opts.suffix}</span>` : '';
    const minusAttr = opts.minusAttr || 'data-qty-minus';
    const plusAttr = opts.plusAttr || 'data-qty-plus';
    const valueAttr = opts.valueAttr || 'data-qty-val';
    const minusDisabled = opts.disableMinusAtOne && value <= 1 ? ' disabled' : '';
    const plusDisabled = opts.max && value >= opts.max ? ' disabled' : '';
    const displayVal = opts.displayValue != null ? opts.displayValue : String(value);
    return `
      <div class="qty-stepper qty-stepper--${size}" aria-label="Количество">
        <button type="button" class="qty-stepper__btn" ${minusAttr} aria-label="Уменьшить"${minusDisabled}>
          <svg width="${size === 'sm' ? 12 : 15}" height="${size === 'sm' ? 12 : 15}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <span class="qty-stepper__value" ${valueAttr}>${Store ? Store.escapeHtml(displayVal) : displayVal}${suffix}</span>
        <button type="button" class="qty-stepper__btn" ${plusAttr} aria-label="Увеличить"${plusDisabled}>
          <svg width="${size === 'sm' ? 12 : 15}" height="${size === 'sm' ? 12 : 15}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
      </div>
    `;
  }

  // --- Ritsa Right-Side Cart Drawer (Sheet side="right") ---
  let drawerRoot = null;
  let drawerBackdrop = null;
  let drawerPanel = null;
  let drawerBody = null;
  let drawerTitleCount = null;
  let drawerClearBtn = null;

  function formatRub(val) {
    return Store ? Store.formatPrice(val) : String(Math.round(val));
  }

  function renderThumbHtml(line) {
    if (line.imageData) {
      const alt = Store ? Store.escapeHtml(line.title) : line.title;
      const src = Store ? Store.escapeHtml(line.imageData) : line.imageData;
      return `<img class="cart-line__photo" src="${src}" alt="${alt}" loading="lazy">`;
    }
    const iconKey = line.icon || 'leaf';
    if (Store && typeof Store.renderIcon === 'function') {
      return Store.renderIcon(iconKey, 26);
    }
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 5c-6.5 0-12 3.5-13 11 5.5 1 11.5-2 13-11Z"/><path d="M6 16c3-3 6.5-5.5 10-7.5"/></svg>';
  }

  function renderDrawerContents() {
    if (!drawerBody) return;
    const title = drawerRoot && drawerRoot.querySelector('.cart-drawer__title');
    const count = totalCount();

    if (drawerTitleCount) {
      drawerTitleCount.textContent = count > 0 ? String(count) : '';
      drawerTitleCount.style.display = count > 0 ? 'inline-flex' : 'none';
    }
    if (drawerClearBtn) {
      drawerClearBtn.style.display = lines.length > 0 ? 'inline-flex' : 'none';
    }
    if (title && count > 0) {
      title.textContent = 'Корзина';
    }

    if (lines.length === 0) {
      drawerBody.innerHTML = `
        <div class="cart-drawer__empty">
          <span class="cart-drawer__empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
          </span>
          <h3 class="cart-drawer__empty-title">Корзина пуста</h3>
          <p class="cart-drawer__empty-text">Добавьте свежие экопродукты из каталога, чтобы оформить заказ на сайте.</p>
          <button type="button" class="btn-primary cart-drawer__empty-btn" data-cart-go-catalog>
            Перейти в каталог
          </button>
        </div>
      `;
      drawerBody.querySelector('[data-cart-go-catalog]')?.addEventListener('click', () => {
        closeDrawer();
        const cat = document.getElementById('catalog');
        if (cat) {
          cat.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          global.location.href = 'index.html#catalog';
        }
      });
      return;
    }

    const settings = Store ? Store.loadSettings() : {};
    const itemsSum = totalPrice();
    const deliveryCost = getDeliveryCost('DELIVERY', settings);
    const freeFrom = Math.max(0, Number(settings.freeFrom) || 0);
    const grandTotal = Math.round((itemsSum + deliveryCost) * 100) / 100;
    const hasPerKg = lines.some((l) => l.pricePerKg);

    const deliveryLabel = deliveryCost === 0
      ? 'Бесплатно'
      : `${formatRub(deliveryCost)} ₽`;

    const remainingHint = freeFrom > 0 && deliveryCost > 0 && itemsSum < freeFrom
      ? `<p class="cart-drawer__hint">До бесплатной доставки осталось ${formatRub(freeFrom - itemsSum)} ₽</p>`
      : '';

    const itemsHtml = lines.map((l) => {
      const subParts = [l.variantName, l.unit].filter(Boolean);
      const subtitle = subParts.join(' · ') || l.subtitle || '';
      const sum = lineTotal(l);
      const stepperHtml = renderStepperHtml({
        value: l.quantity,
        size: 'sm',
        suffix: l.pricePerKg ? 'кг' : '',
        minusAttr: `data-cart-dec="${l.uid}"`,
        plusAttr: `data-cart-inc="${l.uid}"`,
        valueAttr: ''
      });

      return `
        <div class="cart-line" data-cart-line="${l.uid}">
          <div class="cart-line__thumb">
            ${renderThumbHtml(l)}
          </div>
          <div class="cart-line__body">
            <div class="cart-line__top">
              <div class="cart-line__info">
                <p class="cart-line__title">${escape(l.title)}</p>
                ${subtitle ? `<p class="cart-line__sub">${escape(subtitle)}</p>` : ''}
              </div>
              <button type="button" class="cart-line__remove" data-cart-remove="${l.uid}" aria-label="Удалить ${escape(l.title)}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            </div>
            <div class="cart-line__bottom">
              ${stepperHtml}
              <span class="cart-line__price">
                ${l.pricePerKg ? '<span class="cart-line__per-kg">/кг</span>' : ''}
                ${formatRub(sum)} ₽
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    drawerBody.innerHTML = `
      <div class="cart-drawer__content">
        <div class="cart-drawer__list">
          ${itemsHtml}
        </div>
        <div class="cart-drawer__summary">
          <div class="cart-drawer__row">
            <span class="cart-drawer__row-label">Товары</span>
            <span class="cart-drawer__row-val">${formatRub(itemsSum)} ₽</span>
          </div>
          <div class="cart-drawer__row">
            <span class="cart-drawer__row-label">Доставка</span>
            <span class="cart-drawer__row-val">${deliveryLabel}</span>
          </div>
          ${remainingHint}
          <p class="cart-drawer__hint">Самовывоз — бесплатно</p>
          ${hasPerKg ? '<p class="cart-drawer__hint">* Цена указана за килограмм</p>' : ''}
          <div class="cart-drawer__total-row">
            <span class="cart-drawer__total-label">Итого</span>
            <span class="cart-drawer__total-val">${formatRub(grandTotal)} ₽</span>
          </div>
          <button type="button" class="btn-primary cart-drawer__checkout-btn" data-cart-checkout>
            Оформить заказ
          </button>
        </div>
      </div>
    `;

    // Wire item controls
    drawerBody.querySelectorAll('[data-cart-inc]').forEach((btn) => {
      btn.addEventListener('click', () => increment(btn.dataset.cartInc));
    });
    drawerBody.querySelectorAll('[data-cart-dec]').forEach((btn) => {
      btn.addEventListener('click', () => decrement(btn.dataset.cartDec));
    });
    drawerBody.querySelectorAll('[data-cart-remove]').forEach((btn) => {
      btn.addEventListener('click', () => remove(btn.dataset.cartRemove));
    });
    drawerBody.querySelector('[data-cart-checkout]')?.addEventListener('click', () => {
      closeDrawer({ immediate: true });
      global.location.href = 'checkout.html';
    });
  }

  function escape(str) {
    return Store ? Store.escapeHtml(str) : String(str || '');
  }

  function ensureDrawerMounted() {
    if (drawerRoot) return;
    drawerRoot = document.getElementById('cart-drawer');
    if (!drawerRoot) {
      drawerRoot = document.createElement('div');
      drawerRoot.className = 'cart-drawer';
      drawerRoot.id = 'cart-drawer';
      drawerRoot.setAttribute('role', 'dialog');
      drawerRoot.setAttribute('aria-modal', 'true');
      drawerRoot.setAttribute('aria-labelledby', 'cart-drawer-title');
      drawerRoot.setAttribute('aria-hidden', 'true');
      drawerRoot.innerHTML = `
        <div class="cart-drawer__backdrop" id="cart-drawer-backdrop"></div>
        <div class="cart-drawer__panel" id="cart-drawer-panel">
          <div class="cart-drawer__head">
            <div class="cart-drawer__head-left">
              <h2 class="cart-drawer__title" id="cart-drawer-title">Корзина</h2>
              <span class="cart-drawer__count" id="cart-drawer-count" style="display: none;">0</span>
            </div>
            <div class="cart-drawer__head-right">
              <button type="button" class="cart-drawer__clear" id="cart-drawer-clear" style="display: none;">Очистить</button>
              <button type="button" class="cart-drawer__close" id="cart-drawer-close" aria-label="Закрыть корзину">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="cart-drawer__body" id="cart-drawer-body"></div>
        </div>
      `;
      document.body.appendChild(drawerRoot);
    }

    drawerBackdrop = drawerRoot.querySelector('#cart-drawer-backdrop');
    drawerPanel = drawerRoot.querySelector('#cart-drawer-panel');
    drawerBody = drawerRoot.querySelector('#cart-drawer-body');
    drawerTitleCount = drawerRoot.querySelector('#cart-drawer-count');
    drawerClearBtn = drawerRoot.querySelector('#cart-drawer-clear');

    drawerClearBtn?.addEventListener('click', () => {
      clear();
      showToast('Корзина очищена');
    });
    drawerRoot.querySelector('#cart-drawer-close')?.addEventListener('click', () => closeDrawer());
    drawerBackdrop?.addEventListener('click', () => closeDrawer());

    drawerPanel?.addEventListener('transitionend', (e) => {
      if (e.target === drawerPanel && e.propertyName === 'transform' && drawerClosing && !drawerOpen) {
        finalizeDrawerClose();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerOpen) {
        closeDrawer();
      }
    });
  }

  function finalizeDrawerClose() {
    if (drawerCloseTimer) {
      global.clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }
    if (!drawerOpen && drawerRoot) {
      drawerRoot.classList.remove('is-open', 'is-closing');
    }
    drawerClosing = false;
  }

  function openDrawer() {
    ensureDrawerMounted();
    if (drawerCloseTimer) {
      global.clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }
    drawerClosing = false;
    drawerOpen = true;

    renderDrawerContents();
    drawerRoot.classList.remove('is-closing');
    drawerRoot.classList.add('is-open');
    drawerRoot.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cart-open');
    void drawerRoot.offsetWidth;
    drawerRoot.classList.add('is-visible');
  }

  function closeDrawer(options) {
    const immediate = Boolean(options && options.immediate);
    if (!drawerRoot) return;
    if (!drawerOpen && !drawerRoot.classList.contains('is-open')) return;
    drawerOpen = false;
    drawerClosing = true;
    drawerRoot.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cart-open');

    if (drawerCloseTimer) {
      global.clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }

    if (immediate) {
      drawerRoot.classList.remove('is-visible', 'is-closing', 'is-open');
      drawerClosing = false;
      return;
    }

    drawerRoot.classList.remove('is-visible');
    drawerRoot.classList.add('is-closing');
    drawerCloseTimer = global.setTimeout(finalizeDrawerClose, 340);
  }

  function toggleDrawer() {
    if (drawerOpen) closeDrawer();
    else openDrawer();
  }

  // --- Header Badges & Mobile Floating Bar ---
  function syncBadges() {
    const count = totalCount();
    document.querySelectorAll('[data-cart-badge]').forEach((badge) => {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.style.display = count > 0 ? 'flex' : 'none';
      badge.classList.remove('is-pop');
      if (count > 0) {
        void badge.offsetWidth;
        badge.classList.add('is-pop');
      }
    });
  }

  function syncMobileBar() {
    const bar = document.getElementById('mobile-cart-bar');
    if (!bar) return;
    const count = totalCount();
    const sum = totalPrice();
    if (count > 0) {
      const word = Store ? Store.pluralize(count, ['товар', 'товара', 'товаров']) : 'товаров';
      const countEl = bar.querySelector('[data-mobile-cart-count]');
      const totalEl = bar.querySelector('[data-mobile-cart-total]');
      if (countEl) countEl.textContent = `${count} ${word}`;
      if (totalEl) totalEl.textContent = `${formatRub(sum)} ₽`;
      bar.classList.add('is-visible');
      bar.setAttribute('aria-hidden', 'false');
      document.body.classList.add('has-mobile-cart-bar');
    } else {
      bar.classList.remove('is-visible');
      bar.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('has-mobile-cart-bar');
    }
  }

  function bindTriggers() {
    document.querySelectorAll('[data-cart-open]').forEach((btn) => {
      if (btn.dataset.cartBound === '1') return;
      btn.dataset.cartBound = '1';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openDrawer();
      });
    });

    const mobileBar = document.getElementById('mobile-cart-bar');
    if (mobileBar && mobileBar.dataset.cartBound !== '1') {
      mobileBar.dataset.cartBound = '1';
      mobileBar.addEventListener('click', () => {
        if (totalCount() > 0) openDrawer();
      });
    }
  }

  // Cross-tab sync
  global.addEventListener('storage', (e) => {
    if (e.key === CART_KEY) {
      lines = loadLines();
      notify();
    }
  });

  function init() {
    ensureDrawerMounted();
    bindTriggers();
    syncBadges();
    syncMobileBar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  global.EkoCart = {
    CART_KEY,
    getLines: () => lines.slice(),
    totalCount,
    totalPrice,
    lineTotal,
    getDeliveryCost,
    addItem,
    increment,
    decrement,
    setQuantity,
    remove,
    clear,
    getProductQty,
    getLineQty,
    decrementProduct,
    subscribe,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    renderStepperHtml,
    showToast
  };
})(window);
