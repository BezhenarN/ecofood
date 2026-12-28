/* ============================================
   ЭКОСЕМЬЯ — ОБЩЕЕ ХРАНИЛИЩЕ, УТИЛИТЫ И SVG-ИКОНКИ
   ============================================ */

(function(global) {
  'use strict';

  const STORAGE_KEY = 'eko-semya-menu-data';
  const SETTINGS_KEY = 'eko-semya-settings';
  const ORDERS_KEY = 'eko-semya-orders';
  const MY_ORDERS_KEY = 'eko-semya-my-order-ids';
  const CHECKOUT_PROFILE_KEY = 'eko-semya-checkout-profile';
  const HERO_CACHE_KEY = 'eko-semya-hero-cache';
  const ABOUT_CACHE_KEY = 'eko-semya-about-cache';
  const ADMIN_TOKEN_KEY = 'eko-semya-admin-token';
  const SCHEMA_VERSION = 4;

  const DEFAULT_DATA = {
    categories: [
      {
        id: 'yaytsa',
        slug: 'yaytsa',
        name: 'Яйца',
        description: 'Свежие яйца от кур свободного выпаса без комбикорма и антибиотиков',
        icon: 'eggs',
        order: 1,
        enabled: true
      },
      {
        id: 'ptitsa',
        slug: 'ptitsa',
        name: 'Птица',
        description: 'Домашняя птица свободного выгула из частных хозяйств',
        icon: 'poultry',
        order: 2,
        enabled: true
      },
      {
        id: 'konservatsiya',
        slug: 'konservatsiya',
        name: 'Консервация',
        description: 'Домашние заготовки из сезонных овощей без консервантов',
        icon: 'jar',
        order: 3,
        enabled: true
      },
      {
        id: 'pashtety',
        slug: 'pashtety',
        name: 'Паштеты',
        description: 'Натуральные паштеты на фермерских сливках с чистым составом',
        icon: 'pate',
        order: 4,
        enabled: true
      },
      {
        id: 'ikra',
        slug: 'ikra',
        name: 'Икра',
        description: 'Отборная икра без консервантов, красителей и стабилизаторов',
        icon: 'caviar',
        order: 5,
        enabled: true
      },
      {
        id: 'ovoshi-frukty',
        slug: 'ovoshi-frukty',
        name: 'Овощи и фрукты',
        description: 'Сезонный урожай из нашего сада и частных хозяйств',
        icon: 'produce',
        order: 6,
        enabled: true
      },
      {
        id: 'deserty',
        slug: 'deserty',
        name: 'Десерты',
        description: 'Домашняя выпечка и десерты из натуральных ингредиентов',
        icon: 'dessert',
        order: 7,
        enabled: true
      }
    ],
    products: [
      {
        id: 'yaytsa-pastbishnye',
        slug: 'yaytsa-pastbishnye',
        name: 'Яйца пастбищные',
        description: 'От курочек свободного выпаса',
        sostav: 'Яйцо куриное столовое пастбищное, категория С0/С1',
        showSostav: true,
        price: 390,
        pricePerKg: false,
        unit: 'десяток',
        portionFrom: null,
        weight: null,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'yaytsa',
        icon: 'eggs',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: true,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'kurchnka-pastbishnaya',
        slug: 'kurochka-pastbishnaya',
        name: 'Курочка пастбищная',
        description: 'Свободный выгул, суповая',
        sostav: 'Домашняя курица свободного выпаса, без антибиотиков и гормонов роста',
        showSostav: true,
        price: 1700,
        pricePerKg: true,
        unit: 'кг',
        portionFrom: null,
        weight: null,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'ptitsa',
        icon: 'poultry',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: true,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'adjika',
        slug: 'adzhika-hrenovina',
        name: 'Аджика (хреновина)',
        description: 'Свежие помидоры, корень хрена, чеснок, соль',
        sostav: 'Спелые томаты, свежий корень хрена, чеснок, морская соль',
        showSostav: true,
        price: 390,
        pricePerKg: false,
        unit: '0,25 л',
        portionFrom: null,
        weight: 250,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'konservatsiya',
        icon: 'jar',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: true,
        deletedAt: null
      },
      {
        id: 'pashtet-kuriny',
        slug: 'pashtet-kuriny',
        name: 'Паштет куриный на сливках',
        description: 'Идеальный состав — решит проблему нехватки железа',
        sostav: 'Филе и печень пастбищной курицы, фермерские сливки, лук, морковь, сливочное масло, соль, специи',
        showSostav: true,
        price: 450,
        pricePerKg: false,
        unit: '0,25 л',
        portionFrom: null,
        weight: 250,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'pashtety',
        icon: 'pate',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'pashtet-bezlaktozny',
        slug: 'pashtet-bezlaktozny',
        name: 'Паштет безлактозный',
        description: 'Без лактозы, с идеальным составом',
        sostav: 'Печень и мясо птицы, оливковое масло, овощи, соль, специи (без лактозы)',
        showSostav: true,
        price: 900,
        pricePerKg: false,
        unit: '0,5 л',
        portionFrom: null,
        weight: 500,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'pashtety',
        icon: 'pate',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'ikra-premium',
        slug: 'ikra-premium',
        name: 'Икра премиальная',
        description: 'Без консервантов, стабилизаторов, красителей',
        sostav: 'Икра, соль (без добавок и консервантов)',
        showSostav: true,
        price: 6400,
        pricePerKg: false,
        unit: '0,25 кг',
        portionFrom: null,
        weight: 250,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'ikra',
        icon: 'caviar',
        imageData: '',
        variants: [
          { name: '0,1 кг', price: 2700, unit: '0,1 кг' },
          { name: '0,25 кг', price: 6400, unit: '0,25 кг' }
        ],
        available: true,
        stopListed: false,
        featured: true,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'kiwi',
        slug: 'kivi',
        name: 'Киви',
        description: 'С нашего сада. Сочный, сладкий, с лёгкой кислинкой',
        sostav: 'Садовый киви, выращен в Сочи без химической обработки',
        showSostav: false,
        price: 170,
        pricePerKg: false,
        unit: '0,5 кг',
        portionFrom: null,
        weight: 500,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'ovoshi-frukty',
        icon: 'produce',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: true,
        deletedAt: null
      },
      {
        id: 'mandariny',
        slug: 'mandariny',
        name: 'Мандарины',
        description: 'Селективно выведенный сорт, без лишней «воды»',
        sostav: 'Сочинские мандарины, без воска и обработки кожуры',
        showSostav: false,
        price: 170,
        pricePerKg: false,
        unit: '0,5 кг',
        portionFrom: null,
        weight: 500,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'ovoshi-frukty',
        icon: 'citrus',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: true,
        deletedAt: null
      },
      {
        id: 'ekler',
        slug: 'eklery',
        name: 'Эклеры',
        description: 'Нежная классика с шоколадной глазурью или без',
        sostav: 'Заварное тесто на сливочном масле, заварной крем, натуральный шоколад',
        showSostav: false,
        price: 240,
        pricePerKg: false,
        unit: '~100 г',
        portionFrom: null,
        weight: 100,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'deserty',
        icon: 'dessert',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: false,
        deletedAt: null
      },
      {
        id: 'napoleon',
        slug: 'napoleon',
        name: '«Наполеон»',
        description: 'Тончайшие коржи и воздушный крем',
        sostav: 'Слоёное тесто на сливочном масле, натуральный заварной крем',
        showSostav: false,
        price: 230,
        pricePerKg: false,
        unit: '100 г',
        portionFrom: null,
        weight: 100,
        kcal: null,
        proteins: null,
        fats: null,
        carbs: null,
        category: 'deserty',
        icon: 'cake',
        imageData: '',
        variants: [],
        available: true,
        stopListed: false,
        featured: false,
        isVegan: false,
        deletedAt: null
      }
    ]
  };

  const DEFAULT_SETTINGS = {
    name: 'ЭкоСемьЯ',
    phone: '+7 (966) 777-88-80',
    address: 'мкр Мамайка, ул. Крымская, Сочи',
    hours: 'Доставка по средам',
    deliveryFee: 0,
    freeFrom: 0,
    description: 'Онлайн-магазин, которому можно доверять: уникальные экопродукты с чистым составом.'
  };

  // Слайдер на главной: исходные слайды, пока админка не сохранила свои через /api/hero
  const DEFAULT_HERO_SLIDES = [
    {
      id: 'hero-1',
      enabled: true,
      image: '',
      color: '#388E3C',
      badge: 'ЭкоСемьЯ',
      title: 'Экопродукты с доставкой в Сочи',
      text: 'Онлайн-магазин, которому можно доверять: уникальные экопродукты с чистым составом',
      ctaText: 'Смотреть каталог',
      ctaHref: '#catalog'
    },
    {
      id: 'hero-2',
      enabled: true,
      image: '',
      color: '#D9820B',
      badge: 'Чистый состав',
      title: 'Без ядохимикатов и опасных удобрений',
      text: 'Из частных хозяйств Краснодарского края, Адыгеи и Абхазии',
      ctaText: 'Выбрать продукты',
      ctaHref: '#catalog'
    },
    {
      id: 'hero-3',
      enabled: true,
      image: '',
      color: '#2E7D32',
      badge: 'Доставка по средам',
      title: 'Бесплатно от Красной Поляны до Лазаревской',
      text: 'Или самовывоз — мкр Мамайка, ул. Крымская, Сочи',
      ctaText: 'Узнать больше',
      ctaHref: '#contacts'
    }
  ];
  const HERO_MAX_SLIDES = 6;
  const HERO_IMAGE_URL_RE = /^\/data\/hero-images\/[a-f0-9]{6,32}\.(jpg|png|webp)$/;
  // Ссылка кнопки: якорь, путь на сайте, страница .html или внешний http(s)-адрес
  const HERO_HREF_RE = /^(#[^\s]*|\/(?!\/)[^\s]*|https?:\/\/[^\s]+|[A-Za-z0-9][A-Za-z0-9._-]*\.html(?:\?[^\s]*)?(?:#[^\s]*)?)$/;

  const ABOUT_MAX_PARAGRAPHS = 10;
  const ABOUT_PARAGRAPH_MAX_CHARS = 2000;

  // Раздел «О нас»: исходные заголовок и текст, пока админка не сохранила свои через /api/about
  const DEFAULT_ABOUT = {
    title: 'О нас',
    paragraphs: [
      'ЭкоСемьЯ — это семейная ферма в Сочи. Мы растим животных без антибиотиков и гормонов роста, только свободный выпас, без клеточного содержания.',
      'Собираем для вас по крупицам, с любовью и заботой о вашем здоровье. Доставляем свежие экопродукты напрямую от частных хозяйств Краснодарского края, Адыгеи и Абхазии.'
    ]
  };

  const ORDER_STATUS_META = {
    CREATED: {
      code: 'CREATED',
      label: 'Заказ создан',
      shortLabel: 'Новый',
      description: 'Мы получили ваш заказ и ожидаем подтверждения.',
      tone: 'muted'
    },
    CONFIRMED: {
      code: 'CONFIRMED',
      label: 'Подтверждён',
      shortLabel: 'Подтверждён',
      description: 'Заказ подтверждён и передан на сборку.',
      tone: 'primary'
    },
    PREPARING: {
      code: 'PREPARING',
      label: 'Собирается',
      shortLabel: 'Собирается',
      description: 'Бережно собираем ваши свежие экопродукты.',
      tone: 'warning'
    },
    ON_THE_WAY: {
      code: 'ON_THE_WAY',
      label: 'В пути',
      pickupLabel: 'Готов к выдаче',
      shortLabel: 'В пути / Готов',
      description: 'Заказ уже едет к вам.',
      pickupDescription: 'Заказ собран и ждёт вас на самовывозе.',
      tone: 'primary'
    },
    DELIVERED: {
      code: 'DELIVERED',
      label: 'Доставлен',
      pickupLabel: 'Выдан',
      shortLabel: 'Выполнен',
      description: 'Заказ доставлен. Спасибо, что выбираете нас!',
      pickupDescription: 'Заказ выдан. Будем рады видеть вас снова!',
      tone: 'success'
    },
    CANCELED: {
      code: 'CANCELED',
      label: 'Отменён',
      shortLabel: 'Отменён',
      description: 'Заказ отменён. Свяжитесь с нами, если это ошибка.',
      tone: 'danger'
    }
  };

  const ORDER_STATUS_FLOW = ['CREATED', 'CONFIRMED', 'PREPARING', 'ON_THE_WAY', 'DELIVERED'];

  // --- Векторный набор иконок (monoline SVG 24x24) ---
  const ICON_LIBRARY = {
    eggs: {
      label: 'Яйца',
      body: '<path d="M9.5 4.5C7 4.5 5 8.8 5 12.8a4.5 4.5 0 0 0 9 0c0-4-2-8.3-4.5-8.3Z"/><path d="M16.2 8.5c-1.8 0-3.2 3-3.2 5.7a3.2 3.2 0 0 0 6.4 0c0-2.7-1.4-5.7-3.2-5.7Z"/><path d="M3.5 19.5c2.5 1.2 5.8 1.5 9.5 1.5s6.8-.3 9-1.5"/>'
    },
    poultry: {
      label: 'Птица',
      body: '<path d="M15.5 6.5a3 3 0 0 1 3 3c0 4.5-3.5 8.5-8.5 8.5H5.5l1.5-3.2A5.5 5.5 0 0 1 5 10.5c0-2.2 2-4 4.5-4h3.5"/><path d="M18.2 8.2 21 7.5l-1.8 2"/><path d="M16.5 17.5v3.5m-2.5 0h5"/><circle cx="15.5" cy="8.2" r="0.6" fill="currentColor" stroke="none"/>'
    },
    jar: {
      label: 'Консервация',
      body: '<rect x="6.5" y="3" width="11" height="3" rx="1"/><path d="M7.5 6h9l1 2.5V18a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3V8.5L7.5 6Z"/><path d="M6.5 11.5h11"/><path d="M6.5 15.5h11"/>'
    },
    pate: {
      label: 'Паштеты',
      body: '<path d="M5 10.5h14v4.5a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-4.5Z"/><path d="M4 10.5h16"/><path d="M8 7.5c0-1.5 1-2.5 1-4"/><path d="M12 7.5c0-1.5 1-2.5 1-4"/><path d="M16 7.5c0-1.5 1-2.5 1-4"/>'
    },
    caviar: {
      label: 'Икра',
      body: '<path d="M4 13h16a8 8 0 0 1-16 0Z"/><circle cx="8.5" cy="9.5" r="1.5"/><circle cx="12" cy="8.5" r="1.5"/><circle cx="15.5" cy="9.5" r="1.5"/><circle cx="10" cy="6.2" r="1.2"/><circle cx="14" cy="6.2" r="1.2"/>'
    },
    produce: {
      label: 'Овощи и фрукты',
      body: '<path d="M15.5 8.5c2.8 2.8 2.8 7.8-1 11.5-3.7 3.2-7.2 1.5-8.5.2s-2.8-4.8.5-8.5c3.7-3.8 8.2-3.5 9-3.2Z"/><path d="M15.5 8.5c.3-2.2 1.8-4 4-4.5-.2 2.2-1.5 3.8-4 4.5Z"/><path d="M15.5 8.5c-1.8-1-3.8-1-5 .2"/>'
    },
    citrus: {
      label: 'Фрукты',
      body: '<circle cx="12" cy="13.5" r="6.5"/><path d="M12 7c0-2 1.2-3.5 3.5-4-.3 2.2-1.5 3.6-3.5 4Z"/><path d="M9.5 13.5h.01M12 12h.01M14.5 13.5h.01M12 15.5h.01"/>'
    },
    dessert: {
      label: 'Десерты',
      body: '<rect x="3.5" y="9" width="17" height="7" rx="3.5"/><path d="M7 9c1.2-2 2.8-2 4 0"/><path d="M13 9c1.2-2 2.8-2 4 0"/><path d="M6 12.5h12"/>'
    },
    cake: {
      label: 'Выпечка',
      body: '<path d="M4 17h16l-1.5-9.5L4 12v5Z"/><path d="M4 14.5 18.5 10.5"/><path d="M7 19.5h12"/>'
    },
    dairy: {
      label: 'Молочное',
      body: '<path d="M9 3h6v2.5l2 3.5v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l2-3.5V3Z"/><path d="M8.5 6.5h7"/><path d="M7 13h10"/>'
    },
    honey: {
      label: 'Мёд и сладкое',
      body: '<path d="M8 7h8l1.5 3v8a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3v-8L8 7Z"/><path d="M7.5 4h9v3h-9z"/><path d="M9.5 14h5"/>'
    },
    leaf: {
      label: 'Эко / зелень',
      body: '<path d="M19 5c-6.5 0-12 3.5-13 11 5.5 1 11.5-2 13-11Z"/><path d="M6 16c-1 1.5-1.5 3-1.5 4"/><path d="M6 16c3-3 6.5-5.5 10-7.5"/>'
    },
    basket: {
      label: 'Другое',
      body: '<path d="M4 10h16l-1.5 8.5a2 2 0 0 1-2 1.5h-9a2 2 0 0 1-2-1.5L4 10Z"/><path d="M8 10 10.5 5"/><path d="M16 10 13.5 5"/><path d="M9.5 13.5v3M14.5 13.5v3"/>'
    }
  };

  const CYRILLIC_MAP = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e',
    'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
    'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
    'ф': 'f', 'х': 'kh', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch',
    'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(text, existingIds) {
    const lower = String(text || '').trim().toLowerCase();
    let transliterated = '';
    for (let i = 0; i < lower.length; i += 1) {
      const ch = lower[i];
      transliterated += Object.prototype.hasOwnProperty.call(CYRILLIC_MAP, ch)
        ? CYRILLIC_MAP[ch]
        : ch;
    }

    let base = transliterated
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/g, '');

    if (!base) {
      base = 'tovar';
    }

    if (!existingIds) {
      return base;
    }

    const used = new Set(existingIds);
    if (!used.has(base)) {
      return base;
    }

    let suffix = 2;
    while (used.has(`${base}-${suffix}`)) {
      suffix += 1;
    }
    return `${base}-${suffix}`;
  }

  function formatPrice(price) {
    const num = Number(price);
    if (!Number.isFinite(num)) return '0';
    return num.toLocaleString('ru-RU');
  }

  function pluralize(count, forms) {
    const n = Math.abs(Number(count)) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }

  function normalizeTelegramUsername(raw) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^https?:\/\/t\.me\//i, '')
      .replace(/^t\.me\//i, '')
      .replace(/^@+/, '')
      .replace(/\/+.*$/, '')
      .replace(/[^a-zA-Z0-9_]/g, '');
    return cleaned || DEFAULT_SETTINGS.telegram;
  }

  function getTelegramUrl(settings, text) {
    const merged = settings || DEFAULT_SETTINGS;
    const username = normalizeTelegramUsername(merged.telegram);
    const base = `https://t.me/${username}`;
    if (!text) return base;
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  function buildProductOrderUrl(product, settings, selectedVariant, qty) {
    const count = Math.max(1, parseInt(qty, 10) || 1);
    const variantLabel = selectedVariant && selectedVariant.name ? ` — ${selectedVariant.name}` : '';
    const unit = (selectedVariant && selectedVariant.unit) || product.unit || '';
    const unitPrice = selectedVariant && Number.isFinite(Number(selectedVariant.price))
      ? Number(selectedVariant.price)
      : Number(product.price);
    const totalPrice = unitPrice * count;
    const unitPart = product.pricePerKg ? ' (за кг)' : (unit ? ` (${unit})` : '');
    const qtyPart = count > 1 ? ` × ${count}` : '';
    const text = `Здравствуйте! Хочу заказать: ${product.name}${variantLabel}${unitPart}${qtyPart} — ${formatPrice(totalPrice)} ₽`;
    return getTelegramUrl(settings, text);
  }

  function inferIconKey(item, fallbackCategory) {
    const name = String((item && item.name) || '').toLowerCase();
    if (item && item.icon && Object.prototype.hasOwnProperty.call(ICON_LIBRARY, item.icon)) {
      // Guard against legacy mis-migrated pate icon
      if (!(item.icon === 'poultry' && name.includes('паштет'))) {
        return item.icon;
      }
    }
    if (name.includes('паштет')) return 'pate';
    if (name.includes('яйц')) return 'eggs';
    if (name.includes('икр')) return 'caviar';
    if (name.includes('аджик') || name.includes('консерв') || name.includes('варен') || name.includes('солен')) return 'jar';
    if (name.includes('кур') || name.includes('птиц') || name.includes('индей') || name.includes('утк')) return 'poultry';
    if (name.includes('мандарин') || name.includes('апельсин') || name.includes('лимон')) return 'citrus';
    if (name.includes('киви') || name.includes('овощ') || name.includes('фрукт') || name.includes('яблок') || name.includes('брокколи') || name.includes('капуст')) return 'produce';
    if (name.includes('наполеон') || name.includes('торт') || name.includes('пирог')) return 'cake';
    if (name.includes('эклер') || name.includes('десерт') || name.includes('пирож') || name.includes('слад')) return 'dessert';
    if (name.includes('мед') || name.includes('мёд')) return 'honey';
    if (name.includes('молок') || name.includes('сыр') || name.includes('творог') || name.includes('сметан') || name.includes('масло')) return 'dairy';

    if (fallbackCategory && fallbackCategory.icon && Object.prototype.hasOwnProperty.call(ICON_LIBRARY, fallbackCategory.icon)) {
      return fallbackCategory.icon;
    }
    return 'basket';
  }

  function renderIcon(iconKey, size, className) {
    const key = Object.prototype.hasOwnProperty.call(ICON_LIBRARY, iconKey) ? iconKey : 'basket';
    const icon = ICON_LIBRARY[key];
    const px = Number(size) || 24;
    const cls = className ? ` class="${escapeHtml(className)}"` : '';
    return `<svg${cls} width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon.body}</svg>`;
  }

  function optionalNumber(val) {
    if (val === '' || val == null) return null;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function normalizeVariants(rawVariants) {
    if (!Array.isArray(rawVariants)) return [];
    return rawVariants
      .map((v) => ({
        name: String((v && v.name) || '').trim(),
        price: optionalNumber(v && v.price),
        unit: String((v && v.unit) || '').trim()
      }))
      .filter((v) => v.name);
  }

  function normalizeData(raw) {
    if (!raw || !Array.isArray(raw.categories) || raw.categories.length === 0) {
      return clone(DEFAULT_DATA);
    }

    const oldVersion = Number(raw.__schemaVersion || 0);
    const needsFreshDefaultsFill = oldVersion < SCHEMA_VERSION;

    const defaultCatById = new Map(DEFAULT_DATA.categories.map((c) => [c.id, c]));
    const defaultProdById = new Map(DEFAULT_DATA.products.map((p) => [p.id, p]));

    const categories = raw.categories.map((cat, idx) => {
      const defCat = defaultCatById.get(cat.id);
      return {
        id: String(cat.id || slugify(cat.name || `cat-${idx + 1}`)),
        slug: String(cat.slug || cat.id || slugify(cat.name || `cat-${idx + 1}`)),
        name: String(cat.name || 'Группа'),
        description: typeof cat.description === 'string'
          ? cat.description
          : (needsFreshDefaultsFill && defCat ? defCat.description : ''),
        icon: inferIconKey(cat, null),
        order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : idx + 1,
        enabled: cat.enabled !== false
      };
    });

    const products = Array.isArray(raw.products)
      ? raw.products.map((prod, idx) => {
          const defProd = defaultProdById.get(prod.id);
          const cat = categories.find((c) => c.id === prod.category);
          const stopListed = Boolean(prod.stopListed);
          const available = stopListed ? false : (prod.available !== false);
          return {
            id: String(prod.id || slugify(prod.name || `product-${idx + 1}`)),
            slug: String(prod.slug || prod.id || slugify(prod.name || `product-${idx + 1}`)),
            name: String(prod.name || 'Продукт'),
            description: String(prod.description || ''),
            sostav: typeof prod.sostav === 'string'
              ? prod.sostav
              : (needsFreshDefaultsFill && defProd ? defProd.sostav : ''),
            showSostav: typeof prod.showSostav === 'boolean'
              ? prod.showSostav
              : (needsFreshDefaultsFill && defProd ? Boolean(defProd.showSostav) : false),
            price: Number.isFinite(Number(prod.price)) ? Number(prod.price) : 0,
            pricePerKg: typeof prod.pricePerKg === 'boolean'
              ? prod.pricePerKg
              : (needsFreshDefaultsFill && defProd ? Boolean(defProd.pricePerKg) : false),
            unit: prod.unit ? String(prod.unit) : '',
            portionFrom: optionalNumber(prod.portionFrom),
            weight: optionalNumber(prod.weight),
            kcal: optionalNumber(prod.kcal),
            proteins: optionalNumber(prod.proteins),
            fats: optionalNumber(prod.fats),
            carbs: optionalNumber(prod.carbs),
            category: String(prod.category || ''),
            icon: inferIconKey(prod, cat),
            imageData: typeof prod.imageData === 'string' && prod.imageData.startsWith('data:image/')
              ? prod.imageData
              : '',
            variants: Array.isArray(prod.variants) && prod.variants.length > 0
              ? normalizeVariants(prod.variants)
              : (needsFreshDefaultsFill && defProd && Array.isArray(defProd.variants)
                ? normalizeVariants(defProd.variants)
                : normalizeVariants(prod.variants)),
            available,
            stopListed,
            featured: Boolean(prod.featured),
            isVegan: Boolean(prod.isVegan),
            deletedAt: prod.deletedAt ? String(prod.deletedAt) : null
          };
        })
      : [];

    return { __schemaVersion: SCHEMA_VERSION, categories, products };
  }

  function saveData(data) {
    try {
      const payload = Object.assign({ __schemaVersion: SCHEMA_VERSION }, data);
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.error('Failed to save data:', e);
      return false;
    }
  }

  function loadData() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.categories) && parsed.categories.length > 0) {
          const normalized = normalizeData(parsed);
          if (Number(parsed.__schemaVersion || 0) < SCHEMA_VERSION) {
            saveData(normalized);
          }
          return normalized;
        }
      }
    } catch (e) {
      console.error('Failed to load data:', e);
    }
    const defaults = clone(DEFAULT_DATA);
    saveData(defaults);
    return defaults;
  }

  function resetData() {
    const defaults = clone(DEFAULT_DATA);
    saveData(defaults);
    return defaults;
  }

  function loadSettings() {
    try {
      const raw = global.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const merged = Object.assign({}, DEFAULT_SETTINGS, parsed);
          if (merged.address === 'Курортный просп., 92/5, Сочи') {
            merged.address = DEFAULT_SETTINGS.address;
          }
          merged.deliveryFee = Math.max(0, Number(merged.deliveryFee) || 0);
          merged.freeFrom = Math.max(0, Number(merged.freeFrom) || 0);
          return merged;
        }
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
    return clone(DEFAULT_SETTINGS);
  }

  function saveSettings(settings) {
    const merged = Object.assign({}, DEFAULT_SETTINGS, settings);
    merged.deliveryFee = Math.max(0, Number(merged.deliveryFee) || 0);
    merged.freeFrom = Math.max(0, Number(merged.freeFrom) || 0);
    try {
      global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
    return merged;
  }

  // --- Баннер на главной (слайдер; REST API /api/hero) ---
  // Исходные слайды с подстановкой названия магазина и адреса самовывоза
  function defaultHeroSlides(settings) {
    const merged = settings || DEFAULT_SETTINGS;
    return clone(DEFAULT_HERO_SLIDES).map((slide, index) => {
      if (index === 0) slide.badge = merged.name || 'ЭкоСемьЯ';
      if (index === 2 && merged.address) slide.text = `Или самовывоз — ${merged.address}`;
      return slide;
    });
  }

  function normalizeHeroSlides(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, HERO_MAX_SLIDES)
      .filter((s) => s && typeof s === 'object')
      .map((s, idx) => {
        const image = typeof s.image === 'string' ? s.image : '';
        const ctaHref = String(s.ctaHref || '').slice(0, 300);
        return {
          id: String(s.id || `hero-${idx + 1}`).slice(0, 40),
          enabled: s.enabled !== false,
          image: image.startsWith('data:image/') || HERO_IMAGE_URL_RE.test(image) ? image : '',
          color: /^#[0-9A-Fa-f]{6}$/.test(String(s.color || ''))
            ? String(s.color)
            : DEFAULT_HERO_SLIDES[idx % DEFAULT_HERO_SLIDES.length].color,
          badge: String(s.badge || '').slice(0, 40),
          title: String(s.title || '').slice(0, 120),
          text: String(s.text || '').slice(0, 240),
          ctaText: String(s.ctaText || '').slice(0, 40),
          ctaHref: HERO_HREF_RE.test(ctaHref) ? ctaHref : ''
        };
      });
  }

  // Последние слайды с сервера — чтобы баннер показывался сразу, до ответа /api/hero
  function loadCachedHeroSlides() {
    try {
      const raw = global.localStorage.getItem(HERO_CACHE_KEY);
      return raw ? normalizeHeroSlides(JSON.parse(raw)) : [];
    } catch (e) {
      return [];
    }
  }

  function cacheHeroSlides(slides) {
    try {
      global.localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(slides));
    } catch (e) {
      console.error('Failed to cache hero slides:', e);
    }
  }

  function clearCachedHeroSlides() {
    try {
      global.localStorage.removeItem(HERO_CACHE_KEY);
    } catch (e) {
      // ignore
    }
  }

  function getAdminToken() {
    try {
      return global.localStorage.getItem(ADMIN_TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setAdminToken(token) {
    try {
      if (token) {
        global.localStorage.setItem(ADMIN_TOKEN_KEY, token);
      } else {
        global.localStorage.removeItem(ADMIN_TOKEN_KEY);
      }
    } catch (e) {
      console.error('Failed to save admin token:', e);
    }
  }

  function parseJsonBody(res) {
    return res.json().catch(() => null);
  }

  async function fetchHeroSlides() {
    const res = await fetch('/api/hero', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await parseJsonBody(res);
    const slides = normalizeHeroSlides(data && data.slides);
    if (slides.length > 0) {
      cacheHeroSlides(slides);
    } else {
      clearCachedHeroSlides();
    }
    return slides;
  }

  // Сохраняет слайды на сервере: картинки уходят data-URL'ами и складываются файлами
  async function saveHeroSlides(slides) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getAdminToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch('/api/hero', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ slides: normalizeHeroSlides(slides) })
      });
    } catch (e) {
      const err = new Error('Сервер недоступен — проверьте, что запущен server.py');
      err.status = 0;
      throw err;
    }
    const data = await parseJsonBody(res);
    if (!res.ok) {
      const err = new Error((data && data.error) || `Не удалось сохранить баннер (HTTP ${res.status})`);
      err.status = res.status;
      throw err;
    }
    const saved = normalizeHeroSlides(data && data.slides);
    if (saved.length > 0) {
      cacheHeroSlides(saved);
    } else {
      clearCachedHeroSlides();
    }
    return saved;
  }

  // Более тёмный оттенок цвета для второй точки градиента
  function shadeColor(hex, factor) {
    const match = String(hex || '').match(/^#([0-9A-Fa-f]{6})$/);
    if (!match) return '#000000';
    const value = parseInt(match[1], 16);
    const channel = (shift) => Math.max(0, Math.min(255, Math.round(((value >> shift) & 255) * factor)));
    const darkened = (1 << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0);
    return `#${darkened.toString(16).slice(1)}`;
  }

  // --- Раздел «О нас» (заголовок + абзацы; REST API /api/about) ---
  function normalizeAbout(raw) {
    if (!raw || typeof raw !== 'object') return { title: '', paragraphs: [] };
    const title = String(raw.title || '').trim().slice(0, 120);
    let paragraphs = raw.paragraphs;
    if (typeof paragraphs === 'string') {
      paragraphs = paragraphs.split(/\n\s*\n/);
    }
    if (!Array.isArray(paragraphs)) paragraphs = [];
    paragraphs = paragraphs
      .map((p) => String(p || '').trim())
      .filter((p) => p.length > 0)
      .slice(0, ABOUT_MAX_PARAGRAPHS);
    return { title, paragraphs };
  }

  // Последние данные «О нас» с сервера — чтобы раздел показывался сразу, до ответа /api/about
  function loadCachedAbout() {
    try {
      const raw = global.localStorage.getItem(ABOUT_CACHE_KEY);
      return raw ? normalizeAbout(JSON.parse(raw)) : null;
    } catch (e) {
      return null;
    }
  }

  function cacheAbout(about) {
    try {
      global.localStorage.setItem(ABOUT_CACHE_KEY, JSON.stringify(about));
    } catch (e) {
      console.error('Failed to cache about:', e);
    }
  }

  function clearCachedAbout() {
    try {
      global.localStorage.removeItem(ABOUT_CACHE_KEY);
    } catch (e) {
      // ignore
    }
  }

  async function fetchAbout() {
    const res = await fetch('/api/about', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await parseJsonBody(res);
    const about = normalizeAbout(data);
    if (about.paragraphs.length > 0) {
      cacheAbout(about);
    } else {
      clearCachedAbout();
    }
    return about;
  }

  // Сохраняет раздел «О нас» на сервере (заголовок + абзацы)
  async function saveAbout(about) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getAdminToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch('/api/about', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ title: about.title, paragraphs: about.paragraphs })
      });
    } catch (e) {
      const err = new Error('Сервер недоступен — проверьте, что запущен server.py');
      err.status = 0;
      throw err;
    }
    const data = await parseJsonBody(res);
    if (!res.ok) {
      const err = new Error((data && data.error) || `Не удалось сохранить раздел (HTTP ${res.status})`);
      err.status = res.status;
      throw err;
    }
    const saved = normalizeAbout(data);
    if (saved.paragraphs.length > 0) {
      cacheAbout(saved);
    } else {
      clearCachedAbout();
    }
    return saved;
  }

  // --- Заказы (REST API /api/orders + localStorage fallback) ---
  function readLocalOrders() {
    try {
      const raw = global.localStorage.getItem(ORDERS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeLocalOrders(orders) {
    try {
      global.localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch (e) {
      console.error('Failed to save local orders:', e);
    }
  }

  function getMyOrderIds() {
    try {
      const raw = global.localStorage.getItem(MY_ORDERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch (e) {
      return [];
    }
  }

  function rememberMyOrder(orderId) {
    if (!orderId) return;
    const ids = getMyOrderIds().filter((x) => x !== orderId);
    ids.unshift(orderId);
    try {
      global.localStorage.setItem(MY_ORDERS_KEY, JSON.stringify(ids.slice(0, 50)));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function loadCheckoutProfile() {
    try {
      const raw = global.localStorage.getItem(CHECKOUT_PROFILE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveCheckoutProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    try {
      global.localStorage.setItem(CHECKOUT_PROFILE_KEY, JSON.stringify({
        name: String(profile.name || '').trim(),
        phone: String(profile.phone || '').trim(),
        email: String(profile.email || '').trim(),
        deliveryType: profile.deliveryType === 'PICKUP' ? 'PICKUP' : 'DELIVERY',
        street: String(profile.street || '').trim(),
        building: String(profile.building || '').trim(),
        apt: String(profile.apt || '').trim(),
        entrance: String(profile.entrance || '').trim(),
        floor: String(profile.floor || '').trim(),
        paymentMethod: profile.paymentMethod === 'CARD_ON_DELIVERY' ? 'CARD_ON_DELIVERY' : 'CASH'
      }));
    } catch (e) {
      // ignore
    }
  }

  function createLocalOrder(payload) {
    const orders = readLocalOrders();
    const maxNum = orders.reduce((m, o) => Math.max(m, Number(o.publicNumber) || 0), 1000);
    const items = (Array.isArray(payload.items) ? payload.items : []).map((it) => {
      const qty = Math.max(1, parseInt(it.quantity, 10) || 1);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      return {
        productId: String(it.productId || ''),
        slug: String(it.slug || ''),
        title: String(it.title || '').trim(),
        variantName: String(it.variantName || '').trim(),
        unit: String(it.unit || '').trim(),
        unitPrice,
        pricePerKg: Boolean(it.pricePerKg),
        quantity: qty,
        lineTotal: Math.round(unitPrice * qty * 100) / 100,
        icon: String(it.icon || 'leaf'),
        imageData: typeof it.imageData === 'string' && it.imageData.startsWith('data:image/') ? it.imageData : ''
      };
    });
    const itemsTotal = Math.round(items.reduce((s, it) => s + it.lineTotal, 0) * 100) / 100;
    const deliveryCost = payload.deliveryType === 'PICKUP' ? 0 : Math.max(0, Number(payload.deliveryCost) || 0);
    const now = new Date().toISOString();
    const rnd = Math.random().toString(16).slice(2, 8) + Date.now().toString(16).slice(-6);
    const order = {
      id: 'ord_' + rnd,
      publicNumber: maxNum + 1,
      status: 'CREATED',
      statusNote: '',
      createdAt: now,
      updatedAt: now,
      name: String(payload.name || '').trim(),
      phone: String(payload.phone || '').trim(),
      email: String(payload.email || '').trim(),
      deliveryType: payload.deliveryType === 'PICKUP' ? 'PICKUP' : 'DELIVERY',
      street: payload.deliveryType === 'PICKUP' ? '' : String(payload.street || '').trim(),
      building: payload.deliveryType === 'PICKUP' ? '' : String(payload.building || '').trim(),
      apt: payload.deliveryType === 'PICKUP' ? '' : String(payload.apt || '').trim(),
      entrance: payload.deliveryType === 'PICKUP' ? '' : String(payload.entrance || '').trim(),
      floor: payload.deliveryType === 'PICKUP' ? '' : String(payload.floor || '').trim(),
      paymentMethod: payload.paymentMethod === 'CARD_ON_DELIVERY' ? 'CARD_ON_DELIVERY' : 'CASH',
      comment: String(payload.comment || '').trim(),
      items,
      itemsTotal,
      deliveryCost,
      total: Math.round((itemsTotal + deliveryCost) * 100) / 100
    };
    orders.unshift(order);
    writeLocalOrders(orders);
    rememberMyOrder(order.id);
    return order;
  }

  async function fetchOrders(options) {
    const ids = options && Array.isArray(options.ids) ? options.ids.filter(Boolean) : null;
    const query = ids ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
    try {
      const res = await fetch(`/api/orders${query}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.orders)) {
          if (!ids) writeLocalOrders(data.orders);
          return data.orders;
        }
      }
    } catch (e) {
      // Fallback to localStorage below
    }
    const local = readLocalOrders().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    if (ids) {
      const set = new Set(ids);
      return local.filter((o) => set.has(o.id));
    }
    return local;
  }

  async function fetchOrderById(orderId) {
    if (!orderId) return null;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.order) return data.order;
      }
      if (res.status === 404) {
        const localHit = readLocalOrders().find((o) => o.id === orderId) || null;
        if (localHit) return localHit;
        return null;
      }
    } catch (e) {
      // Fallback below
    }
    return readLocalOrders().find((o) => o.id === orderId) || null;
  }

  async function createOrder(payload) {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.order) {
          rememberMyOrder(data.order.id);
          const cached = readLocalOrders().filter((o) => o.id !== data.order.id);
          cached.unshift(data.order);
          writeLocalOrders(cached);
          return data.order;
        }
      } else if (res.status === 400) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Проверьте заполненные поля заказа');
      }
    } catch (err) {
      if (err && err.message && !/Failed to fetch|NetworkError|Load failed/i.test(err.message)) {
        throw err;
      }
    }
    return createLocalOrder(payload);
  }

  async function updateOrderStatus(orderId, status, statusNote) {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          statusNote: statusNote !== undefined ? String(statusNote) : undefined
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.order) {
          const cached = readLocalOrders();
          const idx = cached.findIndex((o) => o.id === orderId);
          if (idx >= 0) cached[idx] = data.order;
          else cached.unshift(data.order);
          writeLocalOrders(cached);
          return data.order;
        }
      }
    } catch (e) {
      // Fallback below
    }
    const local = readLocalOrders();
    const idx = local.findIndex((o) => o.id === orderId);
    if (idx < 0) throw new Error('Заказ не найден');
    local[idx] = Object.assign({}, local[idx], {
      status: status || local[idx].status,
      statusNote: statusNote !== undefined ? String(statusNote) : local[idx].statusNote,
      updatedAt: new Date().toISOString()
    });
    writeLocalOrders(local);
    return local[idx];
  }

  function getOrderStatusMeta(status, deliveryType) {
    const base = ORDER_STATUS_META[status] || ORDER_STATUS_META.CREATED;
    const isPickup = deliveryType === 'PICKUP';
    return {
      code: base.code,
      label: (isPickup && base.pickupLabel) ? base.pickupLabel : base.label,
      shortLabel: base.shortLabel,
      description: (isPickup && base.pickupDescription) ? base.pickupDescription : base.description,
      tone: base.tone,
      stepIndex: ORDER_STATUS_FLOW.indexOf(base.code)
    };
  }

  function renderOrderStatusIcon(status) {
    const icons = {
      CREATED: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
      CONFIRMED: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      PREPARING: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
      ON_THE_WAY: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="3" width="15" height="13" rx="2"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
      DELIVERED: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="9 12 11.2 14.2 15.5 9.8"/></svg>',
      CANCELED: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
    };
    return icons[status] || icons.CREATED;
  }

  function getPaymentMethodLabel(method) {
    if (method === 'CARD_ON_DELIVERY') return 'Картой при получении';
    return 'Наличными при получении';
  }

  function formatOrderAddress(order) {
    if (!order || order.deliveryType === 'PICKUP') return '';
    const parts = [];
    if (order.street) parts.push(order.street);
    if (order.building) parts.push(`д. ${order.building}`);
    if (order.apt) parts.push(`кв. ${order.apt}`);
    if (order.entrance) parts.push(`подъезд ${order.entrance}`);
    if (order.floor) parts.push(`этаж ${order.floor}`);
    return parts.join(', ');
  }

  function formatOrderDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  /**
   * Аккуратное сжатие выбранного фото через canvas в JPEG data-URL (до 640px),
   * чтобы фото спокойно помещалось в localStorage. Для фона баннера передают
   * больший maxSide — такие картинки уходят на сервер, а не в localStorage.
   */
  function compressImageFile(file, options) {
    const opts = options || {};
    const MAX_SIDE = Number(opts.maxSide) > 0 ? Math.round(Number(opts.maxSide)) : 640;
    const QUALITY = Math.min(0.95, Math.max(0.1, Number(opts.quality) || 0.78));
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
        reject(new Error('Поддерживаются JPG, PNG или WebP'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Повреждённое изображение'));
        img.onload = () => {
          let { width, height } = img;
          if (width > MAX_SIDE || height > MAX_SIDE) {
            if (width >= height) {
              height = Math.round((height * MAX_SIDE) / width);
              width = MAX_SIDE;
            } else {
              width = Math.round((width * MAX_SIDE) / height);
              height = MAX_SIDE;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas недоступен'));
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', QUALITY);
            resolve(dataUrl);
          } catch (err) {
            reject(err);
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  global.EkoStore = {
    STORAGE_KEY,
    SETTINGS_KEY,
    ORDERS_KEY,
    MY_ORDERS_KEY,
    CHECKOUT_PROFILE_KEY,
    HERO_CACHE_KEY,
    ABOUT_CACHE_KEY,
    SCHEMA_VERSION,
    DEFAULT_DATA,
    DEFAULT_SETTINGS,
    DEFAULT_HERO_SLIDES,
    HERO_MAX_SLIDES,
    HERO_HREF_RE,
    DEFAULT_ABOUT,
    ABOUT_MAX_PARAGRAPHS,
    ORDER_STATUS_META,
    ORDER_STATUS_FLOW,
    ICON_LIBRARY,
    clone,
    escapeHtml,
    slugify,
    formatPrice,
    pluralize,
    optionalNumber,
    normalizeTelegramUsername,
    getTelegramUrl,
    buildProductOrderUrl,
    inferIconKey,
    renderIcon,
    loadData,
    saveData,
    resetData,
    loadSettings,
    saveSettings,
    defaultHeroSlides,
    normalizeHeroSlides,
    loadCachedHeroSlides,
    fetchHeroSlides,
    saveHeroSlides,
    normalizeAbout,
    loadCachedAbout,
    cacheAbout,
    clearCachedAbout,
    fetchAbout,
    saveAbout,
    getAdminToken,
    setAdminToken,
    shadeColor,
    fetchOrders,
    fetchOrderById,
    createOrder,
    updateOrderStatus,
    getMyOrderIds,
    rememberMyOrder,
    loadCheckoutProfile,
    saveCheckoutProfile,
    getOrderStatusMeta,
    renderOrderStatusIcon,
    getPaymentMethodLabel,
    formatOrderAddress,
    formatOrderDate,
    compressImageFile
  };
})(window);
