/* ============================================
   ЭКОСЕМЬЯ — ОТСЛЕЖИВАНИЕ И ИСТОРИЯ ЗАКАЗОВ (РИЦА)
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  const Cart = window.EkoCart;
  if (!Store || !Cart) return;

  const root = document.getElementById('order-root');
  let pollTimer = null;

  function esc(str) {
    return Store.escapeHtml(str);
  }

  function getOrderIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return (params.get('id') || '').trim();
  }

  function hydrateSettings() {
    const settings = Store.loadSettings();
    document.querySelectorAll('[data-setting="name"]').forEach((el) => {
      el.textContent = settings.name || 'ЭкоСемьЯ';
    });
  }

  function renderTrackerSteps(status) {
    if (status === 'CANCELED') return '';
    const currentIdx = Store.ORDER_STATUS_FLOW.indexOf(status);
    const steps = [
      { code: 'CREATED', label: 'Создан' },
      { code: 'CONFIRMED', label: 'Подтверждён' },
      { code: 'PREPARING', label: 'Собирается' },
      { code: 'ON_THE_WAY', label: 'В пути' },
      { code: 'DELIVERED', label: 'Выполнен' }
    ];
    return `
      <div class="tracker-steps" aria-label="Этапы заказа">
        ${steps.map((st, idx) => {
          const cls = idx < currentIdx ? 'is-done' : (idx === currentIdx ? 'is-current' : '');
          return `
            <div class="tracker-step ${cls}">
              <div class="tracker-step__bar"></div>
              <span class="tracker-step__label">${st.label}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderOrderDetail(order) {
    const meta = Store.getOrderStatusMeta(order.status, order.deliveryType);
    const pillCls = `order-status-pill order-status-pill--${meta.tone}`;
    const settings = Store.loadSettings();
    const isCanceled = order.status === 'CANCELED';
    const itemsCount = (order.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
    const hasPerKg = (order.items || []).some((it) => it.pricePerKg);
    const deliveryText = order.deliveryType === 'PICKUP'
      ? `Самовывоз: ${settings.address || 'мкр Мамайка, ул. Крымская, Сочи'}`
      : (Store.formatOrderAddress(order) || 'Доставка по Сочи');

    const itemsHtml = (order.items || []).map((it) => {
      const sub = [it.variantName, it.unit].filter(Boolean).join(' · ');
      const sum = it.lineTotal != null ? it.lineTotal : (Number(it.unitPrice) || 0) * (Number(it.quantity) || 0);
      return `
        <div class="checkout-item-row">
          <span class="checkout-item-row__name">
            ${it.quantity} × ${esc(it.title)}${sub ? ` (${esc(sub)})` : ''}
          </span>
          <span class="checkout-item-row__price">
            ${it.pricePerKg ? '<span class="cart-line__per-kg">/кг</span>' : ''}
            ${Store.formatPrice(sum)} ₽
          </span>
        </div>
      `;
    }).join('');

    root.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-bottom: 1rem;">
        <a href="order.html" class="checkout-back" style="margin-bottom:0;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          К моим заказам
        </a>
        <a href="index.html#catalog" class="checkout-back" style="margin-bottom:0;">В каталог</a>
      </div>

      <div class="checkout-col">
        <!-- Статус и трекер -->
        <section class="checkout-card">
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem;">
            <div>
              <h1 class="checkout-title" style="margin-bottom: 0.2rem;">Заказ #${esc(order.publicNumber)}</h1>
              <p style="font-size:0.8125rem; color:var(--color-muted);">Оформлен: ${esc(Store.formatOrderDate(order.createdAt))}</p>
            </div>
            <span class="${pillCls}">${esc(meta.label)}</span>
          </div>

          <div class="tracker-banner${isCanceled ? ' tracker-banner--danger' : ''}">
            <span class="tracker-banner__icon" aria-hidden="true">${Store.renderOrderStatusIcon(order.status)}</span>
            <div>
              <p class="tracker-banner__label">${esc(meta.label)}</p>
              <p class="tracker-banner__desc">${esc(order.statusNote || meta.description)}</p>
            </div>
          </div>

          ${renderTrackerSteps(order.status)}
        </section>

        <!-- Детали получения -->
        <section class="checkout-card">
          <h2 class="checkout-card__title">Получение и контакты</h2>
          <div class="order-detail-meta">
            <div>
              <p class="order-detail-meta__label">Получатель</p>
              <p class="order-detail-meta__val">${esc(order.name)}</p>
            </div>
            <div>
              <p class="order-detail-meta__label">Телефон</p>
              <p class="order-detail-meta__val"><a href="tel:${esc((order.phone || '').replace(/[^\d+]/g, ''))}" style="color:var(--color-primary);">${esc(order.phone)}</a></p>
            </div>
            <div>
              <p class="order-detail-meta__label">${order.deliveryType === 'PICKUP' ? 'Способ получения' : 'Адрес доставки'}</p>
              <p class="order-detail-meta__val">${esc(deliveryText)}</p>
            </div>
            <div>
              <p class="order-detail-meta__label">Оплата</p>
              <p class="order-detail-meta__val">${esc(Store.getPaymentMethodLabel(order.paymentMethod))}</p>
            </div>
          </div>
          ${order.comment ? `
            <div style="padding:0.75rem 1rem; border-radius:var(--radius-xl); background:var(--color-canvas); border:1px solid var(--color-line); font-size:0.84375rem;">
              <span style="font-weight:700; color:var(--color-ink);">Комментарий:</span>
              <span style="color:var(--color-muted);"> ${esc(order.comment)}</span>
            </div>
          ` : ''}
        </section>

        <!-- Состав заказа -->
        <section class="checkout-card">
          <h2 class="checkout-card__title">Состав заказа (${itemsCount})</h2>
          <div class="checkout-items">${itemsHtml}</div>
          <div class="checkout-summary-rows">
            <div class="cart-drawer__row">
              <span class="cart-drawer__row-label">Товары</span>
              <span class="cart-drawer__row-val">${Store.formatPrice(order.itemsTotal)} ₽</span>
            </div>
            <div class="cart-drawer__row">
              <span class="cart-drawer__row-label">${order.deliveryType === 'PICKUP' ? 'Самовывоз' : 'Доставка'}</span>
              <span class="cart-drawer__row-val">${Number(order.deliveryCost) > 0 ? `${Store.formatPrice(order.deliveryCost)} ₽` : 'Бесплатно'}</span>
            </div>
          </div>
          ${hasPerKg ? '<p class="cart-drawer__hint">* Цена указана за килограмм</p>' : ''}
          <div class="cart-drawer__total-row">
            <span class="cart-drawer__total-label">Итого</span>
            <span class="cart-drawer__total-val">${Store.formatPrice(order.total)} ₽</span>
          </div>
        </section>
      </div>
    `;
  }

  async function renderOrderNotFound() {
    root.innerHTML = `
      <div class="checkout-empty">
        <span class="cart-drawer__empty-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
        </span>
        <h1 style="font-size:1.25rem; font-weight:800;">Заказ не найден</h1>
        <p style="font-size:0.875rem; color:var(--color-muted);">Проверьте ссылку или посмотрите историю своих заказов.</p>
        <a href="order.html" class="btn-primary" style="height:2.625rem; padding:0 1.25rem;">К моим заказам</a>
      </div>
    `;
  }

  async function renderOrderList() {
    const myIds = Store.getMyOrderIds();
    let orders = [];
    if (myIds.length > 0) {
      orders = await Store.fetchOrders({ ids: myIds });
    }

    if (!orders.length) {
      root.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-bottom: 1rem;">
          <h1 class="checkout-title" style="margin-bottom:0;">Мои заказы</h1>
        </div>
        <div class="checkout-empty" style="margin-top:0;">
          <span class="cart-drawer__empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
          </span>
          <h2 style="font-size:1.125rem; font-weight:800;">Заказов пока нет</h2>
          <p style="font-size:0.875rem; color:var(--color-muted); max-width:20rem;">
            Выберите продукты в каталоге и оформите заказ прямо на сайте — здесь появится его статус.
          </p>
          <a href="index.html#catalog" class="btn-primary" style="height:2.625rem; padding:0 1.5rem;">Перейти в каталог</a>
        </div>
      `;
      return;
    }

    const listHtml = orders.map((o) => {
      const meta = Store.getOrderStatusMeta(o.status, o.deliveryType);
      const pillCls = `order-status-pill order-status-pill--${meta.tone}`;
      const count = (o.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      const word = Store.pluralize(count, ['товар', 'товара', 'товаров']);
      const where = o.deliveryType === 'PICKUP' ? 'Самовывоз' : (Store.formatOrderAddress(o) || 'Доставка');
      return `
        <a href="order.html?id=${encodeURIComponent(o.id)}" class="order-card-item">
          <div class="order-card-item__top">
            <div>
              <p class="order-card-item__num">Заказ #${esc(o.publicNumber)}</p>
              <p class="order-card-item__date">${esc(Store.formatOrderDate(o.createdAt))}</p>
            </div>
            <span class="${pillCls}">${esc(meta.label)}</span>
          </div>
          <div class="order-card-item__meta">
            <span>${count} ${word} · ${esc(where)}</span>
            <span class="order-card-item__sum">${Store.formatPrice(o.total)} ₽</span>
          </div>
        </a>
      `;
    }).join('');

    root.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-bottom: 1.25rem;">
        <h1 class="checkout-title" style="margin-bottom:0;">Мои заказы</h1>
        <a href="index.html#catalog" class="checkout-back" style="margin-bottom:0;">В каталог</a>
      </div>
      <div class="order-list">${listHtml}</div>
    `;
  }

  async function loadView() {
    if (pollTimer) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    const orderId = getOrderIdFromUrl();
    if (orderId) {
      const order = await Store.fetchOrderById(orderId);
      if (!order) {
        renderOrderNotFound();
        return;
      }
      renderOrderDetail(order);
      // Polling статуса в реальном времени (как useOrderStatusPolling в Рице)
      if (order.status !== 'DELIVERED' && order.status !== 'CANCELED') {
        pollTimer = window.setInterval(async () => {
          const fresh = await Store.fetchOrderById(orderId);
          if (fresh) renderOrderDetail(fresh);
        }, 10000);
      }
    } else {
      await renderOrderList();
    }
  }

  hydrateSettings();
  loadView();
})();
