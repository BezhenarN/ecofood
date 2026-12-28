/* ============================================
   ЭКОСЕМЬЯ — ЭКОПРОДУКТЫ СОЧИ — DATA & UI
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  const Cart = window.EkoCart;
  if (!Store || !Cart) {
    console.error('EkoStore or EkoCart is not loaded');
    return;
  }

  let menuData = Store.loadData();
  let settings = Store.loadSettings();
  let currentCategory = null;

  // --- Hero Slider ---
  // Слайды задаёт админка (хранятся на сервере, /api/hero). До ответа сервера
  // показываем последний сохранённый вариант из кэша либо исходные слайды.
  const hero = document.querySelector('.hero');
  const heroSlidesWrap = document.querySelector('.hero__slides');
  const heroContentWrap = document.getElementById('hero-content');
  const heroDotsWrap = document.querySelector('.hero__dots');
  const heroPrev = document.getElementById('hero-prev');
  const heroNext = document.getElementById('hero-next');

  const cachedHeroSlides = Store.loadCachedHeroSlides();
  let heroFromServer = cachedHeroSlides.length > 0;
  let heroSlides = heroFromServer ? cachedHeroSlides : Store.defaultHeroSlides(settings);
  let visibleSlides = [];
  let currentSlide = 0;
  let autoplayInterval = null;
  let heroInView = true;
  let heroHovered = false;
  const AUTOPLAY_MS = 6000;

  // Картинка ложится поверх градиента: градиент виден, пока картинка грузится
  function heroBackgroundValue(slide) {
    const gradient = `linear-gradient(135deg, ${Store.shadeColor(slide.color, 0.65)} 0%, ${slide.color} 100%)`;
    return slide.image ? `url("${slide.image}"), ${gradient}` : gradient;
  }

  // Выключенные слайды не показываем; если выключены все — показываем первый
  function heroVisibleSlides() {
    const enabled = heroSlides.filter((slide) => slide.enabled);
    return enabled.length ? enabled : heroSlides.slice(0, 1);
  }

  // Текст одного слайда. Блоки всех слайдов лежат друг на друге (CSS: .hero__content-wrap),
  // поэтому высота баннера равна самому высокому слайду и не меняется при переключении
  function buildHeroContent(slide, index) {
    const contentEl = document.createElement('div');
    contentEl.className = 'hero__content';

    const badge = document.createElement('span');
    badge.className = 'hero__badge';
    badge.textContent = slide.badge || '';
    badge.hidden = !slide.badge;
    contentEl.appendChild(badge);

    // Заголовок первого слайда — h1, у остальных — h2: на странице один h1
    const title = document.createElement(index === 0 ? 'h1' : 'h2');
    title.className = 'hero__title';
    title.textContent = slide.title || '';
    title.hidden = !slide.title;
    contentEl.appendChild(title);

    const text = document.createElement('p');
    text.className = 'hero__text';
    text.textContent = slide.text || '';
    text.hidden = !slide.text;
    contentEl.appendChild(text);

    if (slide.ctaText) {
      const cta = document.createElement('a');
      cta.className = 'hero__cta';
      cta.textContent = slide.ctaText;
      cta.setAttribute('href', slide.ctaHref || '#catalog');
      cta.addEventListener('click', onAnchorClick);
      contentEl.appendChild(cta);
    }
    return contentEl;
  }

  function renderHeroSlides() {
    visibleSlides = heroVisibleSlides();

    if (heroSlidesWrap) {
      heroSlidesWrap.innerHTML = '';
      visibleSlides.forEach((slide) => {
        const slideEl = document.createElement('div');
        slideEl.className = 'hero__slide';
        const bgEl = document.createElement('div');
        bgEl.className = 'hero__bg';
        bgEl.style.backgroundImage = heroBackgroundValue(slide);
        slideEl.appendChild(bgEl);
        heroSlidesWrap.appendChild(slideEl);
      });
    }

    if (heroContentWrap) {
      heroContentWrap.innerHTML = '';
      visibleSlides.forEach((slide, index) => {
        heroContentWrap.appendChild(buildHeroContent(slide, index));
      });
    }

    if (heroDotsWrap) {
      heroDotsWrap.innerHTML = '';
      visibleSlides.forEach((_, index) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'hero__dot';
        dot.dataset.slide = String(index);
        dot.setAttribute('aria-label', `Слайд ${index + 1}`);
        heroDotsWrap.appendChild(dot);
      });
    }

    // Один слайд — без точек и стрелок (CSS: .hero--single .hero__controls)
    if (hero) hero.classList.toggle('hero--single', visibleSlides.length <= 1);

    const wasPlaying = Boolean(autoplayInterval);
    stopAutoplay();
    showSlide(Math.min(currentSlide, visibleSlides.length - 1));
    if (wasPlaying) startAutoplay();
  }

  function applyHeroSlides(slides, fromServer) {
    // Сервер прислал то же, что уже показано из кэша, — ничего не перерисовываем
    if (fromServer && heroFromServer && JSON.stringify(slides) === JSON.stringify(heroSlides)) return;
    if (Array.isArray(slides) && slides.length > 0) {
      heroSlides = slides;
      heroFromServer = fromServer;
    } else {
      heroSlides = Store.defaultHeroSlides(settings);
      heroFromServer = false;
    }
    renderHeroSlides();
    startAutoplay();
  }

  function showSlide(index) {
    if (!visibleSlides.length) return;
    const target = (index + visibleSlides.length) % visibleSlides.length;
    const slideEls = heroSlidesWrap ? heroSlidesWrap.children : [];
    Array.prototype.forEach.call(slideEls, (slideEl, i) => {
      slideEl.classList.toggle('active', i === target);
    });
    const dotEls = heroDotsWrap ? heroDotsWrap.children : [];
    Array.prototype.forEach.call(dotEls, (dot, i) => {
      const isActive = i === target;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-selected', String(isActive));
    });
    const contentEls = heroContentWrap ? heroContentWrap.children : [];
    Array.prototype.forEach.call(contentEls, (contentEl, i) => {
      const isActive = i === target;
      contentEl.classList.toggle('active', isActive);
      // Неактивный слайд скрыт целиком: не читается скринридером и не получает фокус
      contentEl.setAttribute('aria-hidden', String(!isActive));
    });
    currentSlide = target;
  }

  function nextSlide() {
    showSlide(currentSlide + 1);
  }

  function prevSlide() {
    showSlide(currentSlide - 1);
  }

  function startAutoplay() {
    if (autoplayInterval || visibleSlides.length <= 1) return;
    if (!heroInView || heroHovered || document.hidden) return;
    autoplayInterval = window.setInterval(nextSlide, AUTOPLAY_MS);
  }

  function stopAutoplay() {
    if (autoplayInterval) {
      window.clearInterval(autoplayInterval);
      autoplayInterval = null;
    }
  }

  function resetAutoplay() {
    stopAutoplay();
    startAutoplay();
  }

  // Точки пересоздаются при смене слайдов, поэтому слушаем общий контейнер
  if (heroDotsWrap) {
    heroDotsWrap.addEventListener('click', (e) => {
      const dot = e.target.closest('.hero__dot');
      if (!dot) return;
      showSlide(Number(dot.dataset.slide) || 0);
      resetAutoplay();
    });
  }

  if (heroPrev) {
    heroPrev.addEventListener('click', () => {
      prevSlide();
      resetAutoplay();
    });
  }

  if (heroNext) {
    heroNext.addEventListener('click', () => {
      nextSlide();
      resetAutoplay();
    });
  }

  // Touch swipe for hero
  let touchStartX = 0;
  let touchEndX = 0;
  const MIN_SWIPE = 50;

  if (hero) {
    hero.addEventListener('mouseenter', () => {
      heroHovered = true;
      stopAutoplay();
    });

    hero.addEventListener('mouseleave', () => {
      heroHovered = false;
      startAutoplay();
    });

    hero.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchEndX = touchStartX;
    }, { passive: true });

    hero.addEventListener('touchmove', (e) => {
      touchEndX = e.touches[0].clientX;
    }, { passive: true });

    hero.addEventListener('touchend', () => {
      const diff = touchEndX - touchStartX;
      if (Math.abs(diff) >= MIN_SWIPE) {
        if (diff > 0) {
          prevSlide();
        } else {
          nextSlide();
        }
        resetAutoplay();
      }
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAutoplay();
      } else {
        startAutoplay();
      }
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          heroInView = entry.isIntersecting;
          if (heroInView) {
            startAutoplay();
          } else {
            stopAutoplay();
          }
        },
        { rootMargin: '80px' }
      );
      observer.observe(hero);
    }

    renderHeroSlides();
    startAutoplay();

    // Берём слайды с сервера; если он недоступен — остаются кэш или исходные
    Store.fetchHeroSlides()
      .then((serverSlides) => applyHeroSlides(serverSlides, true))
      .catch(() => {});
  }

  // --- Раздел «О нас» (данные хранятся на сервере, /api/about) ---
  const aboutContentEl = document.querySelector('.about-section__content');

  function renderAboutSection(about) {
    if (!aboutContentEl) return;
    aboutContentEl.innerHTML = '';

    const title = document.createElement('h2');
    title.className = 'about-section__title';
    title.textContent = (about && about.title) || 'О нас';
    aboutContentEl.appendChild(title);

    const paragraphs = (about && Array.isArray(about.paragraphs)) ? about.paragraphs : [];
    paragraphs.forEach((text) => {
      const p = document.createElement('p');
      p.className = 'about-section__text';
      p.textContent = text;
      aboutContentEl.appendChild(p);
    });
  }

  if (aboutContentEl) {
    // Сначала показываем кэш или исходный текст, затем подтягиваем свежие данные с сервера
    const cachedAbout = Store.loadCachedAbout();
    const initialAbout = (cachedAbout && Array.isArray(cachedAbout.paragraphs) && cachedAbout.paragraphs.length > 0)
      ? cachedAbout
      : Store.DEFAULT_ABOUT;
    renderAboutSection(initialAbout);

    Store.fetchAbout()
      .then((serverAbout) => {
        if (serverAbout && Array.isArray(serverAbout.paragraphs) && serverAbout.paragraphs.length > 0) {
          renderAboutSection(serverAbout);
        }
      })
      .catch(() => {});
  }

  // --- Mobile Navigation ---
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  function setMobileNavOpen(open) {
    if (!mobileNav || !menuToggle) return;
    mobileNav.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mobileNav.classList.contains('is-open');
      setMobileNavOpen(!isOpen);
    });

    mobileNav.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => setMobileNavOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
      }
    });
  }

  // --- Settings Hydration ---
  function applySettings() {
    document.querySelectorAll('[data-setting="name"]').forEach((el) => {
      el.textContent = settings.name || 'ЭкоСемьЯ';
    });

    document.querySelectorAll('[data-setting="phone"]').forEach((el) => {
      el.textContent = settings.phone || '';
    });

    document.querySelectorAll('[data-phone-link]').forEach((el) => {
      const digits = (settings.phone || '').replace(/[^\d+]/g, '');
      if (digits) {
        el.setAttribute('href', `tel:${digits}`);
      }
    });

    document.querySelectorAll('[data-setting="hours"]').forEach((el) => {
      el.textContent = settings.hours || '';
    });

    document.querySelectorAll('[data-setting="address"]').forEach((el) => {
      el.textContent = settings.address || '';
    });

    document.querySelectorAll('[data-setting="description"]').forEach((el) => {
      el.textContent = settings.description || '';
    });
  }

  // --- Active Navigation Scroll Spy ---
  function initScrollSpy() {
    const navLinks = document.querySelectorAll('[data-nav]');
    const sectionIds = ['catalog', 'about', 'contacts'];
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!sections.length || !navLinks.length) return;

    function setActive(id) {
      navLinks.forEach((link) => {
        link.classList.toggle('active', link.dataset.nav === id);
      });
    }

    if ('IntersectionObserver' in window) {
      const spy = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible.length) {
            setActive(visible[0].target.id);
          }
        },
        { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
      );
      sections.forEach((sec) => spy.observe(sec));
    }
  }

  // --- Catalog Rendering ---
  function getSortedEnabledCategories() {
    return menuData.categories
      .filter((c) => c.enabled)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  function getAvailableProducts(categoryId) {
    const enabledIds = new Set(getSortedEnabledCategories().map((c) => c.id));
    return menuData.products.filter((p) => {
      if (p.deletedAt) return false;
      if (!p.available || p.stopListed) return false;
      if (!enabledIds.has(p.category)) return false;
      return categoryId ? p.category === categoryId : true;
    });
  }

  function renderFooterCategories() {
    const list = document.getElementById('footer-categories');
    if (!list) return;

    const categories = getSortedEnabledCategories();
    list.innerHTML = categories.map((cat) => `
      <li>
        <button type="button" data-footer-category="${Store.escapeHtml(cat.id)}">
          ${Store.escapeHtml(cat.name)}
        </button>
      </li>
    `).join('');

    list.querySelectorAll('[data-footer-category]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showProducts(btn.dataset.footerCategory);
      });
    });
  }

  let unsubscribeCardCart = null;

  function scrollToElement(el) {
    if (!el) return;
    void el.offsetWidth;
    const header = document.querySelector('.header');
    const headerH = header ? header.getBoundingClientRect().height : 0;
    const top = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - headerH - 12));
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo({ top, behavior: 'instant' });
    if (Math.abs(window.scrollY - top) > 2) {
      window.scrollTo(0, top);
    }
    html.style.scrollBehavior = prevBehavior;
  }

  function renderCategories() {
    const grid = document.getElementById('category-grid');
    if (!grid) return;

    const enabledCategories = getSortedEnabledCategories();

    if (!enabledCategories.length) {
      grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-muted); padding: 2rem;">Категории пока не добавлены</p>';
      return;
    }

    grid.innerHTML = enabledCategories.map((cat) => {
      const count = getAvailableProducts(cat.id).length;
      const countLabel = `${count} ${Store.pluralize(count, ['товар', 'товара', 'товаров'])}`;
      const iconKey = Store.inferIconKey(cat, null);
      return `
        <button type="button" class="category-tile" data-category="${Store.escapeHtml(cat.id)}">
          <span class="category-tile__top">
            <span class="category-tile__icon">${Store.renderIcon(iconKey, 24)}</span>
            <span class="category-tile__count">${Store.escapeHtml(countLabel)}</span>
          </span>
          <span class="category-tile__label">${Store.escapeHtml(cat.name)}</span>
        </button>
      `;
    }).join('');

    if (grid.dataset.delegated !== '1') {
      grid.dataset.delegated = '1';
      grid.addEventListener('click', (e) => {
        const tile = e.target instanceof Element ? e.target.closest('.category-tile') : null;
        if (tile && tile.dataset.category) {
          showProducts(tile.dataset.category);
        }
      });
    }
  }

  function showProducts(categoryId, options) {
    const categoryGrid = document.getElementById('category-grid');
    const productsSection = document.getElementById('products-section');
    const categoryTitle = document.getElementById('current-category-title');
    const categoryDesc = document.getElementById('current-category-desc');
    const productsGrid = document.getElementById('products-grid');
    const showAllBtn = document.getElementById('show-all-btn');
    const catalogSection = document.getElementById('catalog');
    const skipScroll = Boolean(options && options.skipScroll);

    if (!categoryGrid || !productsSection || !categoryTitle || !productsGrid) return;

    currentCategory = categoryId || '__all__';

    let title = 'Все продукты';
    let descText = '';
    let products = [];

    if (categoryId === '__all__') {
      products = getAvailableProducts(null);
    } else {
      const category = menuData.categories.find((c) => c.id === categoryId);
      if (!category) return;
      title = category.name;
      descText = (category.description || '').trim();
      products = getAvailableProducts(categoryId);
    }

    categoryTitle.textContent = title;
    if (categoryDesc) {
      categoryDesc.textContent = descText;
      categoryDesc.style.display = descText ? 'block' : 'none';
    }
    if (showAllBtn) {
      showAllBtn.style.display = categoryId === '__all__' ? 'none' : 'inline-flex';
    }
    categoryGrid.style.display = 'none';
    productsSection.style.display = 'block';

    if (!products.length) {
      productsGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--color-muted); padding: 2rem; background: var(--color-surface); border: 1px solid var(--color-line); border-radius: var(--radius-2xl);">В этой категории пока нет доступных продуктов</p>';
    } else {
      productsGrid.innerHTML = products.map((product) => {
        const category = menuData.categories.find((c) => c.id === product.category);
        const iconKey = Store.inferIconKey(product, category);
        const variants = Array.isArray(product.variants) ? product.variants : [];
        const activeVariant = variants.length ? variants[0] : null;
        const displayPrice = activeVariant && activeVariant.price != null
          ? activeVariant.price
          : product.price;
        const displayUnit = product.pricePerKg
          ? 'кг'
          : ((activeVariant && activeVariant.unit) || product.unit || '');

        const priceFormatted = Store.formatPrice(displayPrice);
        const unitHtml = displayUnit
          ? `<span class="product-card__unit"> / ${Store.escapeHtml(displayUnit)}</span>`
          : '';

        const badges = [];
        if (product.featured) {
          badges.push('<span class="product-card__badge">Хит</span>');
        }
        if (product.isVegan) {
          badges.push('<span class="product-card__badge">Веган</span>');
        }
        if (product.portionFrom) {
          badges.push(`<span class="product-card__badge product-card__badge--portion">от ${Store.escapeHtml(product.portionFrom)} г</span>`);
        }
        const badgesHtml = badges.length
          ? `<div class="product-card__badges">${badges.join('')}</div>`
          : '';

        const mediaHtml = product.imageData
          ? `<img class="product-card__photo" src="${Store.escapeHtml(product.imageData)}" alt="${Store.escapeHtml(product.name)}" loading="lazy">`
          : `<div class="product-card__placeholder">${Store.renderIcon(iconKey, 48)}</div>`;

        const sostavHtml = product.showSostav && product.sostav && product.sostav.trim()
          ? `<div class="product-card__sostav"><strong>Состав:</strong> ${Store.escapeHtml(product.sostav.trim())}</div>`
          : '';

        const variantsHtml = variants.length > 1
          ? `<div class="product-card__variants" role="group" aria-label="Варианты">${variants.map((v, idx) => `
              <button type="button" class="product-card__variant${idx === 0 ? ' active' : ''}" data-variant-idx="${idx}">
                ${Store.escapeHtml(v.name)}
              </button>
            `).join('')}</div>`
          : '';

        return `
          <article class="product-card" data-product="${Store.escapeHtml(product.id)}">
            <div class="product-card__image">
              ${badgesHtml}
              ${mediaHtml}
            </div>
            <div class="product-card__content">
              <h3 class="product-card__title">${Store.escapeHtml(product.name)}</h3>
              ${product.description ? `<p class="product-card__desc">${Store.escapeHtml(product.description)}</p>` : ''}
              ${sostavHtml}
              ${variantsHtml}
              <div class="product-card__footer">
                <span class="product-card__price">${priceFormatted} ₽${unitHtml}</span>
                <div class="product-card__cart-controls">
                  <button type="button" class="product-card__cart-minus" data-card-cart-minus aria-label="Убрать из корзины: ${Store.escapeHtml(product.name)}" style="display: none;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                      <line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                  </button>
                  <button type="button" class="product-card__cart-add" data-card-cart-add aria-label="Добавить в корзину: ${Store.escapeHtml(product.name)}">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                      <line x1="12" y1="5" x2="12" y2="19"/>
                      <line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('');

      const plusSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';

      function getSelectedVariant(prod, card) {
        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        if (!variants.length) return null;
        const activeBtn = card.querySelector('.product-card__variant.active');
        const idx = activeBtn ? Number(activeBtn.dataset.variantIdx) : 0;
        return variants[idx] || variants[0];
      }

      function buildCartPayload(prod, card) {
        const category = menuData.categories.find((c) => c.id === prod.category);
        const iconKey = Store.inferIconKey(prod, category);
        const v = getSelectedVariant(prod, card);
        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        const unitPrice = v && v.price != null ? Number(v.price) : Number(prod.price);
        const variantName = variants.length > 1 && v ? v.name : '';
        const unit = prod.pricePerKg ? 'кг' : ((v && v.unit) || prod.unit || '');
        const subtitle = [variantName, unit].filter(Boolean).join(' · ');
        return {
          productId: prod.id,
          slug: prod.slug || prod.id,
          title: prod.name,
          subtitle,
          variantName,
          unit,
          unitPrice,
          pricePerKg: Boolean(prod.pricePerKg),
          icon: iconKey,
          imageData: prod.imageData || ''
        };
      }

      function syncCardCartState(card, prod) {
        const minusBtn = card.querySelector('[data-card-cart-minus]');
        const addBtn = card.querySelector('[data-card-cart-add]');
        if (!addBtn) return;

        const v = getSelectedVariant(prod, card);
        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        const variantName = variants.length > 1 && v ? v.name : '';
        const unit = prod.pricePerKg ? 'кг' : ((v && v.unit) || prod.unit || '');

        const lineQty = Cart.getLineQty(prod.id, variantName, unit);
        const totalProdQty = Cart.getProductQty(prod.id);

        if (minusBtn) {
          minusBtn.style.display = lineQty > 0 ? 'inline-flex' : 'none';
        }
        if (lineQty > 0) {
          addBtn.innerHTML = String(lineQty);
          addBtn.classList.add('has-items');
          addBtn.setAttribute('aria-label', `В корзине: ${lineQty} — добавить ещё`);
        } else if (totalProdQty > 0 && variants.length > 1) {
          addBtn.innerHTML = plusSvg;
          addBtn.classList.remove('has-items');
          addBtn.setAttribute('aria-label', `Добавить вариант в корзину (всего в корзине: ${totalProdQty})`);
        } else {
          addBtn.innerHTML = plusSvg;
          addBtn.classList.remove('has-items');
          addBtn.setAttribute('aria-label', `Добавить в корзину: ${prod.name}`);
        }
      }

      function syncAllVisibleCards() {
        productsGrid.querySelectorAll('.product-card').forEach((card) => {
          const prod = products.find((p) => p.id === card.dataset.product);
          if (prod) syncCardCartState(card, prod);
        });
      }

      // Wire card mobile popup + variant switching + Ritsa cart buttons
      productsGrid.querySelectorAll('.product-card').forEach((card) => {
        const prod = products.find((p) => p.id === card.dataset.product);
        if (!prod) return;

        // Открытие мобильной нижней шторки по тапу на карточку (<1024px, как в Рице)
        card.querySelectorAll('.product-card__image, .product-card__title, .product-card__desc, .product-card__sostav').forEach((zone) => {
          zone.addEventListener('click', () => {
            if (window.innerWidth < 1024) {
              openProductSheet(prod);
            }
          });
        });

        card.querySelector('[data-card-cart-add]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const payload = buildCartPayload(prod, card);
          Cart.addItem(payload, 1);
          Cart.showToast(`Добавлено: ${prod.name}`, 'success');
        });

        card.querySelector('[data-card-cart-minus]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const v = getSelectedVariant(prod, card);
          const variants = Array.isArray(prod.variants) ? prod.variants : [];
          const variantName = variants.length > 1 && v ? v.name : '';
          const unit = prod.pricePerKg ? 'кг' : ((v && v.unit) || prod.unit || '');
          Cart.decrementProduct(prod.id, variantName, unit);
        });

        if (Array.isArray(prod.variants) && prod.variants.length > 1) {
          const priceEl = card.querySelector('.product-card__price');
          const btns = card.querySelectorAll('.product-card__variant');

          btns.forEach((btn) => {
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const idx = Number(btn.dataset.variantIdx);
              const v = prod.variants[idx];
              if (!v) return;
              btns.forEach((b) => b.classList.toggle('active', b === btn));
              const pVal = v.price != null ? v.price : prod.price;
              const unit = prod.pricePerKg ? 'кг' : (v.unit || prod.unit || '');
              if (priceEl) {
                priceEl.innerHTML = `${Store.formatPrice(pVal)} ₽${unit ? `<span class="product-card__unit"> / ${Store.escapeHtml(unit)}</span>` : ''}`;
              }
              syncCardCartState(card, prod);
            });
          });
        }
      });

      syncAllVisibleCards();
      if (unsubscribeCardCart) {
        unsubscribeCardCart();
        unsubscribeCardCart = null;
      }
      unsubscribeCardCart = Cart.subscribe(syncAllVisibleCards);
    }

    if (!skipScroll) {
      scrollToElement(productsSection || catalogSection);
    }
  }

  function hideProducts(options) {
    const skipScroll = Boolean(options && options.skipScroll);
    currentCategory = null;
    const categoryGrid = document.getElementById('category-grid');
    const productsSection = document.getElementById('products-section');
    const showAllBtn = document.getElementById('show-all-btn');
    const catalogSection = document.getElementById('catalog');

    if (categoryGrid && productsSection) {
      productsSection.style.display = 'none';
      categoryGrid.style.display = 'grid';
    }
    if (showAllBtn) {
      showAllBtn.style.display = 'inline-flex';
    }
    if (!skipScroll) {
      scrollToElement(catalogSection);
    }
  }

  // Back / Show all buttons
  const backBtn = document.getElementById('back-to-categories');
  if (backBtn) {
    backBtn.addEventListener('click', hideProducts);
  }

  const showAllBtn = document.getElementById('show-all-btn');
  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => showProducts('__all__'));
  }

  // --- Privacy Policy Modal ---
  const privacyModal = document.getElementById('privacy-modal');
  const privacyOpen = document.getElementById('privacy-open');
  const privacyClose = document.getElementById('privacy-close');

  function setPrivacyOpen(open) {
    if (!privacyModal) return;
    privacyModal.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (privacyOpen) {
    privacyOpen.addEventListener('click', () => setPrivacyOpen(true));
  }
  if (privacyClose) {
    privacyClose.addEventListener('click', () => setPrivacyOpen(false));
  }
  if (privacyModal) {
    privacyModal.addEventListener('click', (e) => {
      if (e.target === privacyModal) setPrivacyOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && privacyModal.classList.contains('is-open')) {
        setPrivacyOpen(false);
      }
    });
  }

  // --- Mobile Product Bottom Sheet (vaul/Instagram-механика из Рицы) ---
  const sheetRoot = document.getElementById('product-sheet');
  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const sheetPanel = document.getElementById('sheet-panel');
  const sheetScroll = document.getElementById('sheet-scroll');
  const sheetMedia = document.getElementById('sheet-media');
  const sheetBadges = document.getElementById('sheet-badges');
  const sheetBody = document.getElementById('sheet-body');
  const sheetFooter = document.getElementById('sheet-footer');
  const sheetCloseBtn = document.getElementById('sheet-close');

  let sheetProduct = null;
  let sheetClosing = false;
  let sheetCloseTimer = null;

  function showStorefrontToast(message, tone) {
    Cart.showToast(message, tone);
  }

  function getProductShareUrl(product) {
    const base = window.location.href.split('#')[0];
    return `${base}#product=${encodeURIComponent(product.slug || product.id)}`;
  }

  function renderSheetFooter() {
    if (!sheetFooter || !sheetProduct) return;
    const prod = sheetProduct;
    const variants = Array.isArray(prod.variants) ? prod.variants : [];
    const activeIdx = Number(sheetFooter.dataset.variantIdx || 0);
    const qty = Math.max(1, parseInt(sheetFooter.dataset.qty || '1', 10) || 1);
    const activeVariant = variants.length > 1 ? (variants[activeIdx] || variants[0]) : null;
    const unitPrice = activeVariant && activeVariant.price != null ? Number(activeVariant.price) : Number(prod.price);
    const total = unitPrice * qty;
    const suffix = prod.pricePerKg ? ' кг' : '';

    const qtyValEl = sheetFooter.querySelector('[data-sheet-qty-val]');
    const minusBtn = sheetFooter.querySelector('[data-sheet-qty-minus]');
    const ctaEl = sheetFooter.querySelector('[data-sheet-cta]');
    if (qtyValEl) qtyValEl.textContent = `${qty}${suffix}`;
    if (minusBtn) minusBtn.disabled = qty <= 1;
    if (ctaEl) {
      ctaEl.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        В корзину · ${Store.formatPrice(total)} ₽
      `;
    }
  }

  function populateProductSheet(product) {
    if (!sheetMedia || !sheetBadges || !sheetBody || !sheetFooter) return;
    const cat = menuData.categories.find((c) => c.id === product.category) || null;
    const iconKey = Store.inferIconKey(product, cat);
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const defaultIdx = 0;
    const activeVariant = variants.length > 1 ? variants[defaultIdx] : null;
    const unitPrice = activeVariant && activeVariant.price != null ? Number(activeVariant.price) : Number(product.price);

    sheetMedia.innerHTML = product.imageData
      ? `<img class="product-sheet__photo" src="${Store.escapeHtml(product.imageData)}" alt="${Store.escapeHtml(product.name)}">`
      : Store.renderIcon(iconKey, 68);

    const badges = [];
    if (product.featured) badges.push('<span class="product-card__badge">Хит</span>');
    if (product.isVegan) badges.push('<span class="product-card__badge">Веган</span>');
    sheetBadges.innerHTML = badges.join('');

    const portionBadge = product.portionFrom
      ? `<span class="product-card__badge product-card__badge--portion">от ${Store.escapeHtml(product.portionFrom)} г</span>`
      : '';

    const sostavBlock = product.showSostav && product.sostav && product.sostav.trim()
      ? `
        <div class="product-sheet__sostav">
          <div class="product-sheet__sostav-label">Состав</div>
          <p class="product-sheet__sostav-text">${Store.escapeHtml(product.sostav.trim())}</p>
        </div>
      `
      : '';

    const kbjuCells = [
      { label: 'Белки', value: product.proteins != null ? String(product.proteins) : '—' },
      { label: 'Жиры', value: product.fats != null ? String(product.fats) : '—' },
      { label: 'Углеводы', value: product.carbs != null ? String(product.carbs) : '—' },
      { label: 'Ккал', value: product.kcal != null ? String(product.kcal) : '—' },
      { label: 'Вес', value: product.weight != null ? `${product.weight} г` : '—' }
    ].map((cell) => `
      <div class="product-sheet__kbju-cell">
        <span class="product-sheet__kbju-label">${cell.label}</span>
        <span class="product-sheet__kbju-val">${Store.escapeHtml(cell.value)}</span>
      </div>
    `).join('');

    const variantsBlock = variants.length > 1
      ? `
        <div>
          <div class="product-sheet__variants-title">Размер / вариант</div>
          <div class="product-sheet__variants-list" role="radiogroup" aria-label="Выбор варианта">
            ${variants.map((v, idx) => {
              const vPrice = v.price != null ? v.price : product.price;
              return `
                <button type="button" class="product-sheet__variant${idx === defaultIdx ? ' active' : ''}" data-sheet-variant="${idx}" aria-checked="${idx === defaultIdx}" role="radio">
                  <span class="product-sheet__variant-name">${Store.escapeHtml(v.name)}</span>
                  <span class="product-sheet__variant-price">${Store.formatPrice(vPrice)} ₽</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    sheetBody.innerHTML = `
      <div>
        <div class="product-sheet__title-row">
          <h2 class="product-sheet__title" id="sheet-title">${Store.escapeHtml(product.name)}</h2>
          ${portionBadge}
        </div>
        ${product.description ? `<p class="product-sheet__desc">${Store.escapeHtml(product.description)}</p>` : ''}
        ${sostavBlock}
      </div>
      <div class="product-sheet__kbju">${kbjuCells}</div>
      ${variantsBlock}
    `;

    sheetFooter.dataset.variantIdx = String(defaultIdx);
    sheetFooter.dataset.qty = '1';
    const qtySuffix = product.pricePerKg ? ' кг' : '';

    sheetFooter.innerHTML = `
      <div class="product-sheet__order-row">
        <div class="qty-stepper" aria-label="Количество">
          <button type="button" class="qty-stepper__btn" data-sheet-qty-minus aria-label="Уменьшить количество" disabled>−</button>
          <span class="qty-stepper__value" data-sheet-qty-val>1${qtySuffix}</span>
          <button type="button" class="qty-stepper__btn" data-sheet-qty-plus aria-label="Увеличить количество">+</button>
        </div>
        <button type="button" class="product-sheet__cta" data-sheet-cta>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          В корзину · ${Store.formatPrice(unitPrice)} ₽
        </button>
      </div>
      ${product.pricePerKg ? '<p class="product-sheet__per-kg">* Цена указана за килограмм</p>' : ''}
      <div class="product-sheet__secondary">
        <button type="button" class="product-sheet__share-btn" data-sheet-share>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
          </svg>
          Поделиться товаром
        </button>
      </div>
    `;

    // Wire Add to Cart CTA (как в Рице product-popover.tsx)
    sheetFooter.querySelector('[data-sheet-cta]')?.addEventListener('click', () => {
      if (!sheetProduct) return;
      const variantsArr = Array.isArray(sheetProduct.variants) ? sheetProduct.variants : [];
      const vIdx = Number(sheetFooter.dataset.variantIdx || 0);
      const v = variantsArr.length > 1 ? (variantsArr[vIdx] || variantsArr[0]) : null;
      const qty = Math.max(1, parseInt(sheetFooter.dataset.qty || '1', 10) || 1);
      const uPrice = v && v.price != null ? Number(v.price) : Number(sheetProduct.price);
      const vName = variantsArr.length > 1 && v ? v.name : '';
      const uStr = sheetProduct.pricePerKg ? 'кг' : ((v && v.unit) || sheetProduct.unit || '');
      Cart.addItem({
        productId: sheetProduct.id,
        slug: sheetProduct.slug || sheetProduct.id,
        title: sheetProduct.name,
        subtitle: [vName, uStr].filter(Boolean).join(' · '),
        variantName: vName,
        unit: uStr,
        unitPrice: uPrice,
        pricePerKg: Boolean(sheetProduct.pricePerKg),
        icon: iconKey,
        imageData: sheetProduct.imageData || ''
      }, qty);
      showStorefrontToast(`В корзине: ${sheetProduct.name}`, 'success');
      closeProductSheet();
    });

    // Wire sheet variant buttons
    sheetBody.querySelectorAll('[data-sheet-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sheetFooter.dataset.variantIdx = btn.dataset.sheetVariant;
        sheetBody.querySelectorAll('[data-sheet-variant]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-checked', String(active));
        });
        renderSheetFooter();
      });
    });

    // Wire quantity stepper
    sheetFooter.querySelector('[data-sheet-qty-minus]')?.addEventListener('click', () => {
      const cur = parseInt(sheetFooter.dataset.qty || '1', 10) || 1;
      if (cur > 1) {
        sheetFooter.dataset.qty = String(cur - 1);
        renderSheetFooter();
      }
    });

    sheetFooter.querySelector('[data-sheet-qty-plus]')?.addEventListener('click', () => {
      const cur = parseInt(sheetFooter.dataset.qty || '1', 10) || 1;
      if (cur < 99) {
        sheetFooter.dataset.qty = String(cur + 1);
        renderSheetFooter();
      }
    });

    // Wire Share button (Web Share API -> Clipboard API)
    sheetFooter.querySelector('[data-sheet-share]')?.addEventListener('click', async () => {
      const url = getProductShareUrl(product);
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({ title: product.name, text: product.name, url });
          return;
        }
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(url);
          showStorefrontToast('Ссылка на товар скопирована');
          return;
        }
        showStorefrontToast('Ссылка доступна в адресной строке');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        showStorefrontToast('Не удалось скопировать ссылку');
      }
    });
  }

  function clearSheetDragStyles() {
    if (!sheetRoot || !sheetPanel || !sheetBackdrop) return;
    sheetRoot.classList.remove('is-dragging');
    sheetPanel.style.transform = '';
    sheetBackdrop.style.opacity = '';
  }

  function finalizeSheetClose() {
    if (sheetCloseTimer) {
      window.clearTimeout(sheetCloseTimer);
      sheetCloseTimer = null;
    }
    if (!sheetProduct && sheetRoot) {
      sheetRoot.classList.remove('is-open', 'is-closing');
    }
    sheetClosing = false;
  }

  function closeProductSheet(options) {
    const immediate = Boolean(options && options.immediate);
    if (!sheetRoot || !sheetProduct || sheetClosing) return;
    sheetClosing = true;
    sheetProduct = null;
    clearSheetDragStyles();

    // Снимаем нашу запись истории, если закрывает пользователь (крестик/фон/свайп/Esc)
    if (window.history.state && window.history.state.ekoProductSheet) {
      window.history.back();
    }

    sheetRoot.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-open');

    if (sheetCloseTimer) {
      window.clearTimeout(sheetCloseTimer);
      sheetCloseTimer = null;
    }

    if (immediate) {
      sheetRoot.classList.remove('is-visible', 'is-closing', 'is-open');
      sheetClosing = false;
      return;
    }

    sheetRoot.classList.remove('is-visible');
    sheetRoot.classList.add('is-closing');
    sheetCloseTimer = window.setTimeout(finalizeSheetClose, 380);
  }

  function openProductSheet(product) {
    if (!sheetRoot || !product || window.innerWidth >= 1024) return;
    if (sheetCloseTimer) {
      window.clearTimeout(sheetCloseTimer);
      sheetCloseTimer = null;
    }
    sheetClosing = false;
    sheetProduct = product;

    populateProductSheet(product);
    clearSheetDragStyles();
    if (sheetScroll) sheetScroll.scrollTop = 0;

    const alreadyOpen = sheetRoot.classList.contains('is-open') && sheetRoot.classList.contains('is-visible');
    sheetRoot.classList.remove('is-closing');
    sheetRoot.classList.add('is-open');
    sheetRoot.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');

    if (!alreadyOpen) {
      sheetRoot.classList.remove('is-visible');
      // Force reflow so slide-up CSS transition runs reliably even under rAF throttling
      void sheetRoot.offsetWidth;
      sheetRoot.classList.add('is-visible');
      const histState = Object.assign({}, window.history.state || {}, { ekoProductSheet: true });
      window.history.pushState(histState, '');
    } else {
      sheetRoot.classList.add('is-visible');
    }
  }

  function initProductSheetGestures() {
    if (!sheetRoot || !sheetPanel || !sheetScroll || !sheetBackdrop) return;

    if (sheetCloseBtn) {
      sheetCloseBtn.addEventListener('click', () => closeProductSheet());
    }
    sheetBackdrop.addEventListener('click', () => closeProductSheet());

    sheetPanel.addEventListener('transitionend', (e) => {
      if (e.target === sheetPanel && e.propertyName === 'transform' && sheetClosing && !sheetProduct) {
        finalizeSheetClose();
      }
    });

    window.addEventListener('popstate', () => {
      if (sheetProduct) closeProductSheet();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheetProduct) closeProductSheet();
    });

    const handleDesktopBreakpoint = () => {
      if (sheetRoot.classList.contains('is-open') && window.innerWidth >= 1024) {
        sheetProduct = sheetProduct || null;
        if (sheetProduct) {
          closeProductSheet({ immediate: true });
        } else {
          finalizeSheetClose();
          sheetRoot.classList.remove('is-visible', 'is-closing', 'is-open');
          sheetRoot.setAttribute('aria-hidden', 'true');
          document.body.classList.remove('sheet-open');
        }
      }
    };

    window.addEventListener('resize', handleDesktopBreakpoint);
    const desktopMql = window.matchMedia('(min-width: 1024px)');
    if (desktopMql && typeof desktopMql.addEventListener === 'function') {
      desktopMql.addEventListener('change', (e) => {
        if (e.matches) handleDesktopBreakpoint();
      });
    }

    // ── Touch drag-to-close с hand-off после скролла до верха (как в Рице) ──
    let startY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let decided = false;
    let nativeScroll = false;
    let dragActive = false;
    let dragBase = 0;
    let dragOffset = 0;
    let prevUserSelect = '';

    const applyDrag = (offset) => {
      dragOffset = Math.min(window.innerHeight, Math.max(0, offset));
      sheetPanel.style.transform = `translate3d(0, ${dragOffset}px, 0)`;
      sheetBackdrop.style.opacity = String(Math.max(0, 1 - dragOffset / 320));
    };

    const engageDrag = (dy) => {
      dragActive = true;
      dragBase = dy;
      prevUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = 'none';
      velocity = 0;
      lastY = startY + dy;
      lastT = Date.now();
      sheetRoot.classList.add('is-dragging');
      applyDrag(0);
    };

    const cleanupTouch = () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      document.body.style.userSelect = prevUserSelect;
    };

    const onTouchMove = (ev) => {
      const t = ev.touches[0];
      if (!t) return;
      const dy = t.clientY - startY;
      const st = sheetScroll.scrollTop;

      if (!decided) {
        if (Math.abs(dy) < 6) return;
        decided = true;
        const onControl = Boolean(ev.target instanceof Element && ev.target.closest('button, a, input, textarea, select, [role="button"]'));
        if (dy < 0 || onControl || st > 0) {
          nativeScroll = true;
          return;
        }
        engageDrag(dy);
        ev.preventDefault();
        return;
      }

      if (dragActive) {
        const now = Date.now();
        const dt = now - lastT;
        if (dt > 0) velocity = (t.clientY - lastY) / dt;
        lastY = t.clientY;
        lastT = now;
        ev.preventDefault();
        applyDrag(dy - dragBase);
        return;
      }

      // Hand-off: контент доехал до верха, а палец продолжает тянуть вниз
      if (nativeScroll && dy > 0 && st <= 0) {
        engageDrag(dy);
        ev.preventDefault();
      }
    };

    const onTouchEnd = (ev) => {
      cleanupTouch();
      if (!dragActive) return;
      const cancelled = ev.type === 'touchcancel';
      const shouldClose = !cancelled && (dragOffset > 110 || velocity > 0.55);
      if (shouldClose) {
        closeProductSheet();
        if (!sheetClosing && !sheetProduct) clearSheetDragStyles();
      } else {
        clearSheetDragStyles();
      }
    };

    sheetPanel.addEventListener('touchstart', (ev) => {
      if (!sheetProduct || sheetClosing || ev.touches.length !== 1) return;
      const t = ev.touches[0];
      startY = t.clientY;
      lastY = t.clientY;
      lastT = Date.now();
      velocity = 0;
      decided = false;
      nativeScroll = false;
      dragActive = false;
      dragBase = 0;
      dragOffset = 0;
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onTouchEnd);
      window.addEventListener('touchcancel', onTouchEnd);
    }, { passive: true });

    // ── Mouse drag-to-close (для узкого окна на десктопе) ──
    sheetPanel.addEventListener('mousedown', (ev) => {
      if (!sheetProduct || sheetClosing || ev.button !== 0) return;
      const target = ev.target instanceof Element ? ev.target : null;
      if (target && target.closest('button, a, input, textarea, select, [role="button"]')) return;
      if (target && sheetScroll.contains(target) && sheetScroll.scrollTop > 0) return;

      const mStartY = ev.clientY;
      let mLastY = mStartY;
      let mLastT = Date.now();
      let mVel = 0;
      let mDecided = false;
      let mActive = false;
      let mOffset = 0;
      const mPrevSelect = document.body.style.userSelect;

      const onMove = (e2) => {
        const dy = e2.clientY - mStartY;
        if (!mDecided) {
          if (Math.abs(dy) < 8) return;
          mDecided = true;
          if (dy <= 0) {
            cleanupMouse();
            return;
          }
          mActive = true;
          document.body.style.userSelect = 'none';
          sheetRoot.classList.add('is-dragging');
        }
        const now = Date.now();
        const dt = now - mLastT;
        if (dt > 0) mVel = (e2.clientY - mLastY) / dt;
        mLastY = e2.clientY;
        mLastT = now;
        mOffset = Math.min(window.innerHeight, Math.max(0, dy));
        applyDrag(mOffset);
      };

      const onUp = () => {
        cleanupMouse();
        if (!mActive) return;
        if (mOffset > 110 || mVel > 0.55) {
          closeProductSheet();
          if (!sheetClosing && !sheetProduct) clearSheetDragStyles();
        } else {
          clearSheetDragStyles();
        }
      };

      const cleanupMouse = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        document.body.style.userSelect = mPrevSelect;
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // --- Sync with Admin edits in other tabs ---
  function refreshFromStorage() {
    menuData = Store.loadData();
    settings = Store.loadSettings();
    // Исходные слайды зависят от названия магазина и адреса — обновляем, пока баннер не задан на сервере
    if (!heroFromServer) {
      heroSlides = Store.defaultHeroSlides(settings);
      renderHeroSlides();
    }
    applySettings();
    renderCategories();
    renderFooterCategories();
    if (currentCategory) {
      if (currentCategory === '__all__' || menuData.categories.some((c) => c.id === currentCategory && c.enabled)) {
        showProducts(currentCategory, { skipScroll: true });
      } else {
        hideProducts({ skipScroll: true });
      }
    }
  }

  window.addEventListener('storage', (e) => {
    if (e.key === Store.STORAGE_KEY || e.key === Store.SETTINGS_KEY) {
      refreshFromStorage();
    }
  });

  // --- Smooth scroll for anchor links ---
  function onAnchorClick(e) {
    const href = this.getAttribute('href');
    if (!href || !href.startsWith('#') || href === '#') return;

    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      scrollToElement(target);
    }
  }

  // Кнопки баннера вешаются при отрисовке слайдов (buildHeroContent)
  document.querySelectorAll('a[href^="#"]:not(.hero__cta)').forEach((anchor) => {
    anchor.addEventListener('click', onAnchorClick);
  });

  let highlightClearTimer = null;

  function openProductFromHash() {
    const rawHash = window.location.hash || '';
    if (!rawHash.startsWith('#product=')) return;
    const targetSlug = decodeURIComponent(rawHash.slice('#product='.length));
    const prod = getAvailableProducts(null).find(
      (p) => p.slug === targetSlug || p.id === targetSlug
    );
    if (!prod) return;

    if (window.innerWidth < 1024) {
      openProductSheet(prod);
      return;
    }

    // На десктопе (>=1024px) показываем карточку в каталоге и прокручиваем к ней
    showProducts('__all__');
    const grid = document.getElementById('products-grid');
    const escapedId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
      ? CSS.escape(prod.id)
      : prod.id;
    const card = grid && grid.querySelector(`.product-card[data-product="${escapedId}"]`);
    if (card) {
      grid.querySelectorAll('.product-card.is-highlighted').forEach((el) => el.classList.remove('is-highlighted'));
      card.classList.add('is-highlighted');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (highlightClearTimer) window.clearTimeout(highlightClearTimer);
      highlightClearTimer = window.setTimeout(() => {
        card.classList.remove('is-highlighted');
        highlightClearTimer = null;
      }, 2400);
    }
  }

  window.addEventListener('hashchange', openProductFromHash);

  // --- Initialize ---
  function init() {
    const yearEl = document.getElementById('footer-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
    applySettings();
    renderCategories();
    renderFooterCategories();
    initScrollSpy();
    initProductSheetGestures();
    openProductFromHash();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
