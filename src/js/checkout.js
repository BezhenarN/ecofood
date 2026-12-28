/* ============================================
   ЭКОСЕМЬЯ — ОФОРМЛЕНИЕ ЗАКАЗА (КАК В РИЦЕ)
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  const Cart = window.EkoCart;
  if (!Store || !Cart) return;

  const root = document.getElementById('checkout-root');
  let settings = Store.loadSettings();
  let profile = Store.loadCheckoutProfile();
  let deliveryType = profile.deliveryType === 'PICKUP' ? 'PICKUP' : 'DELIVERY';
  let paymentMethod = profile.paymentMethod === 'CARD_ON_DELIVERY' ? 'CARD_ON_DELIVERY' : 'CASH';
  let consent = false;
  let submitting = false;
  let successOrder = null;

  function esc(str) {
    return Store.escapeHtml(str);
  }

  function hydrateSettings() {
    settings = Store.loadSettings();
    document.querySelectorAll('[data-setting="name"]').forEach((el) => {
      el.textContent = settings.name || 'ЭкоСемьЯ';
    });
  }

  // Privacy modal bindings
  const privacyModal = document.getElementById('privacy-modal');
  const privacyClose = document.getElementById('privacy-close');
  function setPrivacyOpen(open) {
    if (!privacyModal) return;
    privacyModal.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }
  privacyClose?.addEventListener('click', () => setPrivacyOpen(false));
  privacyModal?.addEventListener('click', (e) => {
    if (e.target === privacyModal) setPrivacyOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && privacyModal && privacyModal.classList.contains('is-open')) {
      setPrivacyOpen(false);
    }
  });

  function calcTotals() {
    const itemsSum = Cart.totalPrice();
    const deliveryCost = Cart.getDeliveryCost(deliveryType, settings);
    const total = Math.round((itemsSum + deliveryCost) * 100) / 100;
    return { itemsSum, deliveryCost, total };
  }

  function renderEmptyCart() {
    root.innerHTML = `
      <a href="index.html#catalog" class="checkout-back">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        Вернуться в каталог
      </a>
      <div class="checkout-empty">
        <span class="cart-drawer__empty-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
        </span>
        <h1 style="font-size: 1.375rem; font-weight: 800;">Корзина пуста</h1>
        <p style="font-size: 0.9375rem; color: var(--color-muted);">
          Добавьте экопродукты из каталога, чтобы оформить заказ на сайте.
        </p>
        <a href="index.html#catalog" class="btn-primary" style="margin-top: 0.5rem; height: 2.75rem; padding: 0 1.5rem;">
          Перейти в каталог
        </a>
      </div>
    `;
  }

  function renderSuccess(order) {
    const count = (order.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
    root.innerHTML = `
      <div class="checkout-success">
        <div class="checkout-success__icon" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="9 12 11.2 14.2 15.5 9.8"/>
          </svg>
        </div>
        <h1 class="checkout-title" style="margin-bottom: 0;">Заказ оформлен!</h1>
        <span class="checkout-success__num">Заказ #${esc(order.publicNumber)}</span>
        <p style="max-width: 24rem; font-size: 0.9375rem; color: var(--color-muted); line-height: 1.55;">
          Мы свяжемся с вами по телефону <strong>${esc(order.phone)}</strong> для подтверждения.
          Вы можете отслеживать статус заказа в реальном времени.
        </p>
        <div style="width: 100%; max-width: 24rem; padding: 0.875rem 1rem; border-radius: var(--radius-xl); background: var(--color-canvas); border: 1px solid var(--color-line); font-size: 0.84375rem; color: var(--color-muted); text-align: left;">
          <div style="display:flex; justify-content:space-between; margin-bottom: 0.35rem;">
            <span>Позиций</span>
            <strong style="color: var(--color-ink);">${count}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom: 0.35rem;">
            <span>Получение</span>
            <strong style="color: var(--color-ink);">${order.deliveryType === 'PICKUP' ? 'Самовывоз' : 'Доставка'}</strong>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <span>Сумма</span>
            <strong style="color: var(--color-ink);">${Store.formatPrice(order.total)} ₽</strong>
          </div>
        </div>
        <div class="checkout-success__actions">
          <a href="order.html?id=${encodeURIComponent(order.id)}" class="btn-primary" style="height: 2.75rem; padding: 0 1.5rem;">
            Отследить заказ
          </a>
          <a href="index.html#catalog" class="btn-outline" style="height: 2.75rem; padding: 0 1.5rem;">
            Вернуться в каталог
          </a>
        </div>
      </div>
    `;
  }

  function renderForm() {
    const lines = Cart.getLines();
    if (!lines.length) {
      renderEmptyCart();
      return;
    }

    const { itemsSum, deliveryCost, total } = calcTotals();
    const freeFrom = Math.max(0, Number(settings.freeFrom) || 0);
    const hasPerKg = lines.some((l) => l.pricePerKg);
    const deliverySub = deliveryCost === 0
      ? (settings.hours || 'Бесплатно')
      : (freeFrom > 0 ? `Бесплатно от ${Store.formatPrice(freeFrom)} ₽` : `${Store.formatPrice(deliveryCost)} ₽`);

    const itemsHtml = lines.map((l) => {
      const sub = [l.variantName, l.unit].filter(Boolean).join(' · ');
      const sum = Cart.lineTotal(l);
      return `
        <div class="checkout-item-row">
          <span class="checkout-item-row__name">
            ${l.quantity} × ${esc(l.title)}${sub ? ` (${esc(sub)})` : ''}
          </span>
          <span class="checkout-item-row__price">
            ${l.pricePerKg ? '<span class="cart-line__per-kg">/кг</span>' : ''}
            ${Store.formatPrice(sum)} ₽
          </span>
        </div>
      `;
    }).join('');

    let deliveryHintHtml = '';
    if (deliveryType === 'DELIVERY') {
      if (freeFrom > 0 && deliveryCost > 0 && itemsSum < freeFrom) {
        deliveryHintHtml = `<p class="cart-drawer__hint">До бесплатной доставки осталось ${Store.formatPrice(freeFrom - itemsSum)} ₽</p>`;
      } else if (freeFrom > 0 && itemsSum >= freeFrom) {
        deliveryHintHtml = '<p class="cart-drawer__hint">У вас бесплатная доставка</p>';
      }
    }

    root.innerHTML = `
      <a href="index.html#catalog" class="checkout-back" id="checkout-back-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        Назад в магазин
      </a>

      <h1 class="checkout-title">Оформление заказа</h1>

      <form id="checkout-form" class="checkout-grid" novalidate>
        <div class="checkout-col">
          <!-- Контакты -->
          <section class="checkout-card">
            <h2 class="checkout-card__title">Контакты</h2>
            <div class="checkout-fields-2">
              <label class="checkout-field">
                <span class="checkout-field__label">Имя *</span>
                <input type="text" class="checkout-field__input" id="co-name" name="name" autocomplete="name" placeholder="Как к вам обращаться" value="${esc(profile.name || '')}" required>
                <span class="checkout-field__error" id="err-name"></span>
              </label>
              <label class="checkout-field">
                <span class="checkout-field__label">Телефон *</span>
                <input type="tel" class="checkout-field__input" id="co-phone" name="phone" autocomplete="tel" placeholder="+7 (966) 777-88-80" value="${esc(profile.phone || '')}" required>
                <span class="checkout-field__error" id="err-phone"></span>
              </label>
            </div>
            <label class="checkout-field">
              <span class="checkout-field__label">Email (необязательно)</span>
              <input type="email" class="checkout-field__input" id="co-email" name="email" autocomplete="email" placeholder="name@example.com" value="${esc(profile.email || '')}">
              <span class="checkout-field__error" id="err-email"></span>
            </label>
          </section>

          <!-- Способ получения -->
          <section class="checkout-card">
            <h2 class="checkout-card__title">Как получите заказ?</h2>
            <div class="radio-cards">
              <label class="radio-card${deliveryType === 'DELIVERY' ? ' is-active' : ''}" data-delivery-card="DELIVERY">
                <input type="radio" name="deliveryType" value="DELIVERY"${deliveryType === 'DELIVERY' ? ' checked' : ''}>
                <span class="radio-card__icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="1" y="3" width="15" height="13" rx="2"/>
                    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                    <circle cx="5.5" cy="18.5" r="2.5"/>
                    <circle cx="18.5" cy="18.5" r="2.5"/>
                  </svg>
                </span>
                <span>
                  <span class="radio-card__title" style="display:block;">Доставка</span>
                  <span class="radio-card__sub" style="display:block;">${esc(deliverySub)}</span>
                </span>
              </label>

              <label class="radio-card${deliveryType === 'PICKUP' ? ' is-active' : ''}" data-delivery-card="PICKUP">
                <input type="radio" name="deliveryType" value="PICKUP"${deliveryType === 'PICKUP' ? ' checked' : ''}>
                <span class="radio-card__icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <path d="M16 10a4 4 0 0 1-8 0"/>
                  </svg>
                </span>
                <span>
                  <span class="radio-card__title" style="display:block;">Самовывоз</span>
                  <span class="radio-card__sub" style="display:block;">Бесплатно</span>
                </span>
              </label>
            </div>
          </section>

          <!-- Адрес доставки (только при доставке) -->
          <section class="checkout-card" id="delivery-address-card" style="display: ${deliveryType === 'DELIVERY' ? 'flex' : 'none'};">
            <h2 class="checkout-card__title">Адрес доставки</h2>
            <label class="checkout-field">
              <span class="checkout-field__label">Улица *</span>
              <input type="text" class="checkout-field__input" id="co-street" name="street" autocomplete="street-address" placeholder="Например: ул. Крымская" value="${esc(profile.street || '')}">
              <span class="checkout-field__error" id="err-street"></span>
            </label>
            <div class="checkout-fields-addr">
              <label class="checkout-field">
                <span class="checkout-field__label">Дом *</span>
                <input type="text" class="checkout-field__input" id="co-building" name="building" placeholder="12" value="${esc(profile.building || '')}">
                <span class="checkout-field__error" id="err-building"></span>
              </label>
              <label class="checkout-field">
                <span class="checkout-field__label">Квартира</span>
                <input type="text" class="checkout-field__input" id="co-apt" name="apt" placeholder="45" value="${esc(profile.apt || '')}">
              </label>
              <label class="checkout-field">
                <span class="checkout-field__label">Подъезд</span>
                <input type="text" class="checkout-field__input" id="co-entrance" name="entrance" placeholder="2" value="${esc(profile.entrance || '')}">
              </label>
              <label class="checkout-field">
                <span class="checkout-field__label">Этаж</span>
                <input type="text" class="checkout-field__input" id="co-floor" name="floor" placeholder="5" value="${esc(profile.floor || '')}">
              </label>
            </div>
          </section>

          <!-- Самовывоз (только при самовывозе) -->
          <section class="checkout-card checkout-card--pickup" id="pickup-info-card" style="display: ${deliveryType === 'PICKUP' ? 'flex' : 'none'};">
            <h2 class="checkout-card__title">Самовывоз от ${esc(settings.name || 'ЭкоСемьЯ')}</h2>
            <p style="font-size: 0.875rem; color: var(--color-muted); line-height: 1.55;">
              Оформите заказ на сайте — мы соберём свежие продукты к вашему приезду без очереди.
              Мы перезвоним, когда заказ будет готов к выдаче.
            </p>
            <div class="pickup-info-box">
              <strong>${esc(settings.name || 'ЭкоСемьЯ')}</strong>
              <p>${esc(settings.address || 'мкр Мамайка, ул. Крымская, Сочи')}</p>
              <p>${esc(settings.hours || 'Доставка по средам')}</p>
            </div>
          </section>

          <!-- Способ оплаты -->
          <section class="checkout-card">
            <h2 class="checkout-card__title">Способ оплаты</h2>
            <div class="radio-cards">
              <label class="radio-card${paymentMethod === 'CASH' ? ' is-active' : ''}" data-payment-card="CASH">
                <input type="radio" name="paymentMethod" value="CASH"${paymentMethod === 'CASH' ? ' checked' : ''}>
                <span class="radio-card__title">Наличными при получении</span>
              </label>
              <label class="radio-card${paymentMethod === 'CARD_ON_DELIVERY' ? ' is-active' : ''}" data-payment-card="CARD_ON_DELIVERY">
                <input type="radio" name="paymentMethod" value="CARD_ON_DELIVERY"${paymentMethod === 'CARD_ON_DELIVERY' ? ' checked' : ''}>
                <span class="radio-card__title">Картой при получении</span>
              </label>
            </div>
          </section>

          <!-- Комментарий -->
          <section class="checkout-card">
            <h2 class="checkout-card__title">Комментарий к заказу</h2>
            <label class="checkout-field">
              <span class="checkout-field__label">Любые пожелания к заказу (необязательно)</span>
              <textarea class="checkout-field__textarea" id="co-comment" name="comment" placeholder="Например: код домофона, удобное время, пожелания к упаковке…"></textarea>
            </label>
          </section>
        </div>

        <!-- Липкая сводка заказа (как в Рице) -->
        <aside class="checkout-aside">
          <div class="checkout-card">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem;">
              <h2 class="checkout-card__title">Ваш заказ</h2>
              <button type="button" id="checkout-edit-cart" style="font-size:0.8125rem; font-weight:600; color:var(--color-primary);">Изменить</button>
            </div>
            <div class="checkout-items">${itemsHtml}</div>

            <div class="checkout-summary-rows">
              <div class="cart-drawer__row">
                <span class="cart-drawer__row-label">Товары</span>
                <span class="cart-drawer__row-val" id="sum-items">${Store.formatPrice(itemsSum)} ₽</span>
              </div>
              <div class="cart-drawer__row">
                <span class="cart-drawer__row-label" id="sum-delivery-label">${deliveryType === 'PICKUP' ? 'Самовывоз' : 'Доставка'}</span>
                <span class="cart-drawer__row-val" id="sum-delivery">${deliveryCost === 0 ? 'Бесплатно' : `${Store.formatPrice(deliveryCost)} ₽`}</span>
              </div>
              <div id="sum-delivery-hint">${deliveryHintHtml}</div>
            </div>

            ${hasPerKg ? '<p class="cart-drawer__hint">* Цена указана за килограмм</p>' : ''}

            <div class="cart-drawer__total-row">
              <span class="cart-drawer__total-label">Итого</span>
              <span class="cart-drawer__total-val" id="sum-total">${Store.formatPrice(total)} ₽</span>
            </div>

            <label class="consent-box">
              <input type="checkbox" id="co-consent"${consent ? ' checked' : ''}>
              <span>
                Согласен на обработку персональных данных в соответствии с
                <button type="button" id="checkout-privacy-btn">политикой конфиденциальности</button>
              </span>
            </label>
            <span class="checkout-field__error" id="err-consent" style="display:none;"></span>

            <button type="submit" class="btn-primary checkout-submit-btn" id="co-submit"${consent ? '' : ' disabled'}>
              Подтвердить заказ · ${Store.formatPrice(total)} ₽
            </button>
          </div>
        </aside>
      </form>
    `;

    bindFormEvents();
  }

  function updateSummaryBlock() {
    const { itemsSum, deliveryCost, total } = calcTotals();
    const freeFrom = Math.max(0, Number(settings.freeFrom) || 0);

    const sumItemsEl = document.getElementById('sum-items');
    const sumDelLabelEl = document.getElementById('sum-delivery-label');
    const sumDelEl = document.getElementById('sum-delivery');
    const sumDelHintEl = document.getElementById('sum-delivery-hint');
    const sumTotalEl = document.getElementById('sum-total');
    const submitBtn = document.getElementById('co-submit');

    if (sumItemsEl) sumItemsEl.textContent = `${Store.formatPrice(itemsSum)} ₽`;
    if (sumDelLabelEl) sumDelLabelEl.textContent = deliveryType === 'PICKUP' ? 'Самовывоз' : 'Доставка';
    if (sumDelEl) sumDelEl.textContent = deliveryCost === 0 ? 'Бесплатно' : `${Store.formatPrice(deliveryCost)} ₽`;
    if (sumDelHintEl) {
      if (deliveryType === 'DELIVERY' && freeFrom > 0 && deliveryCost > 0 && itemsSum < freeFrom) {
        sumDelHintEl.innerHTML = `<p class="cart-drawer__hint">До бесплатной доставки осталось ${Store.formatPrice(freeFrom - itemsSum)} ₽</p>`;
      } else if (deliveryType === 'DELIVERY' && freeFrom > 0 && itemsSum >= freeFrom) {
        sumDelHintEl.innerHTML = '<p class="cart-drawer__hint">У вас бесплатная доставка</p>';
      } else {
        sumDelHintEl.innerHTML = '';
      }
    }
    if (sumTotalEl) sumTotalEl.textContent = `${Store.formatPrice(total)} ₽`;
    if (submitBtn && !submitting) {
      submitBtn.textContent = `Подтвердить заказ · ${Store.formatPrice(total)} ₽`;
    }
  }

  function clearFieldError(inputId, errId) {
    const inp = inputId ? document.getElementById(inputId) : null;
    const err = errId ? document.getElementById(errId) : null;
    if (inp) inp.classList.remove('is-invalid');
    if (err) {
      err.textContent = '';
      err.style.display = 'none';
    }
  }

  function setFieldError(inputId, errId, msg) {
    const inp = inputId ? document.getElementById(inputId) : null;
    const err = errId ? document.getElementById(errId) : null;
    if (inp) inp.classList.add('is-invalid');
    if (err) {
      err.textContent = msg;
      err.style.display = 'block';
    }
  }

  function bindFormEvents() {
    const form = document.getElementById('checkout-form');
    if (!form) return;

    document.getElementById('checkout-back-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      Cart.openDrawer();
    });

    document.getElementById('checkout-edit-cart')?.addEventListener('click', () => {
      Cart.openDrawer();
    });

    document.getElementById('checkout-privacy-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setPrivacyOpen(true);
    });

    form.querySelectorAll('input[name="deliveryType"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        deliveryType = radio.value === 'PICKUP' ? 'PICKUP' : 'DELIVERY';
        form.querySelectorAll('[data-delivery-card]').forEach((card) => {
          card.classList.toggle('is-active', card.dataset.deliveryCard === deliveryType);
        });
        const addrCard = document.getElementById('delivery-address-card');
        const pickupCard = document.getElementById('pickup-info-card');
        if (addrCard) addrCard.style.display = deliveryType === 'DELIVERY' ? 'flex' : 'none';
        if (pickupCard) pickupCard.style.display = deliveryType === 'PICKUP' ? 'flex' : 'none';
        updateSummaryBlock();
      });
    });

    form.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        paymentMethod = radio.value === 'CARD_ON_DELIVERY' ? 'CARD_ON_DELIVERY' : 'CASH';
        form.querySelectorAll('[data-payment-card]').forEach((card) => {
          card.classList.toggle('is-active', card.dataset.paymentCard === paymentMethod);
        });
      });
    });

    const consentBox = document.getElementById('co-consent');
    const submitBtn = document.getElementById('co-submit');
    consentBox?.addEventListener('change', () => {
      consent = Boolean(consentBox.checked);
      if (submitBtn) submitBtn.disabled = !consent || submitting;
      if (consent) clearFieldError(null, 'err-consent');
    });

    ['co-name', 'co-phone', 'co-email', 'co-street', 'co-building'].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => clearFieldError(id, id.replace('co-', 'err-')));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitting) return;

      const lines = Cart.getLines();
      if (!lines.length) {
        Cart.showToast('Корзина пуста', 'error');
        renderEmptyCart();
        return;
      }

      const name = (document.getElementById('co-name')?.value || '').trim();
      const phone = (document.getElementById('co-phone')?.value || '').trim();
      const email = (document.getElementById('co-email')?.value || '').trim();
      const street = (document.getElementById('co-street')?.value || '').trim();
      const building = (document.getElementById('co-building')?.value || '').trim();
      const apt = (document.getElementById('co-apt')?.value || '').trim();
      const entrance = (document.getElementById('co-entrance')?.value || '').trim();
      const floor = (document.getElementById('co-floor')?.value || '').trim();
      const comment = (document.getElementById('co-comment')?.value || '').trim();

      let hasErr = false;
      if (name.length < 2) {
        setFieldError('co-name', 'err-name', 'Введите имя (минимум 2 символа)');
        hasErr = true;
      }
      if (phone.length < 6) {
        setFieldError('co-phone', 'err-phone', 'Введите корректный номер телефона');
        hasErr = true;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError('co-email', 'err-email', 'Некорректный email');
        hasErr = true;
      }
      if (deliveryType === 'DELIVERY') {
        if (!street) {
          setFieldError('co-street', 'err-street', 'Укажите улицу доставки');
          hasErr = true;
        }
        if (!building) {
          setFieldError('co-building', 'err-building', 'Укажите номер дома');
          hasErr = true;
        }
      }
      if (!consent) {
        setFieldError(null, 'err-consent', 'Подтвердите согласие на обработку персональных данных');
        hasErr = true;
      }
      if (hasErr) {
        Cart.showToast('Проверьте обязательные поля формы', 'error');
        return;
      }

      submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Оформляем…';
      }

      const { deliveryCost } = calcTotals();
      const payload = {
        name,
        phone,
        email,
        deliveryType,
        street,
        building,
        apt,
        entrance,
        floor,
        paymentMethod,
        comment,
        consent: true,
        deliveryCost,
        items: lines.map((l) => ({
          productId: l.productId,
          slug: l.slug,
          title: l.title,
          variantName: l.variantName,
          unit: l.unit,
          unitPrice: l.unitPrice,
          pricePerKg: l.pricePerKg,
          quantity: l.quantity,
          icon: l.icon,
          imageData: l.imageData
        }))
      };

      try {
        const created = await Store.createOrder(payload);
        Store.saveCheckoutProfile({
          name,
          phone,
          email,
          deliveryType,
          street,
          building,
          apt,
          entrance,
          floor,
          paymentMethod
        });
        successOrder = created;
        Cart.clear();
        Cart.showToast('Заказ оформлен!', 'success');
        renderSuccess(created);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        submitting = false;
        if (submitBtn) submitBtn.disabled = !consent;
        updateSummaryBlock();
        Cart.showToast((err && err.message) || 'Не удалось оформить заказ', 'error');
      }
    });
  }

  // Re-render when cart changes (e.g. user edits cart inside right-side CartDrawer)
  Cart.subscribe(() => {
    if (successOrder) return;
    renderForm();
  });

  hydrateSettings();
  renderForm();
})();
