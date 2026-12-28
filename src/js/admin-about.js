/* ============================================
   ЭКОСЕМЬЯ — АДМИНКА: РАЗДЕЛ «О НАС»
   Контент хранится на сервере (/api/about) и виден всем посетителям сайта.
   ============================================ */

(function() {
  'use strict';

  const Store = window.EkoStore;
  const Admin = window.EkoAdmin;
  if (!Store || !Admin) {
    console.error('EkoStore or EkoAdmin is not loaded');
    return;
  }

  const MAX_PARAGRAPHS = Store.ABOUT_MAX_PARAGRAPHS || 10;

  let titleEl = null;
  let textEl = null;
  let noticeEl = null;
  let tokenRow = null;
  let tokenInput = null;
  let saveBtn = null;
  let resetBtn = null;

  let about = { title: '', paragraphs: [] };
  let loading = true;
  let saving = false;
  let dirty = false;

  // --- Helpers ---
  function paragraphsToText(paragraphs) {
    return (paragraphs || []).join('\n\n');
  }

  function textToParagraphs(text) {
    return String(text || '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
      .slice(0, MAX_PARAGRAPHS);
  }

  function setNotice(text, isError) {
    if (!noticeEl) return;
    noticeEl.textContent = loading ? 'Загружаем…' : (text || '');
    noticeEl.classList.toggle('hero-editor__notice--error', !loading && Boolean(isError));
  }

  function markDirty() {
    dirty = true;
  }

  // --- Rendering ---
  function render() {
    if (titleEl) titleEl.value = about.title || '';
    if (textEl) textEl.value = paragraphsToText(about.paragraphs);
  }

  // --- Actions ---
  function resetAbout() {
    Admin.openConfirm(
      'Вернуть исходный текст?',
      'Текущий текст раздела будет заменён стандартным. На сайте ничего не изменится, пока вы не нажмёте «Сохранить раздел».',
      () => {
        about = Store.normalizeAbout(Store.DEFAULT_ABOUT);
        dirty = true;
        render();
      },
      'Вернуть'
    );
  }

  function validate() {
    const title = titleEl ? titleEl.value.trim() : '';
    const text = textEl ? textEl.value.trim() : '';
    if (!title) {
      Admin.showToast('Введите заголовок раздела', 'error');
      if (titleEl) titleEl.focus();
      return false;
    }
    if (!text) {
      Admin.showToast('Введите текст раздела', 'error');
      if (textEl) textEl.focus();
      return false;
    }
    return true;
  }

  // --- Server ---
  async function load() {
    let serverAbout = null;
    let unavailable = false;
    try {
      serverAbout = await Store.fetchAbout();
    } catch (e) {
      unavailable = true;
    }
    if (serverAbout && Array.isArray(serverAbout.paragraphs) && serverAbout.paragraphs.length > 0) {
      about = serverAbout;
    } else {
      about = Store.normalizeAbout(Store.DEFAULT_ABOUT);
    }
    loading = false;
    render();
    if (unavailable) {
      setNotice('Сервер недоступен — показан исходный текст. Для сохранения перезапустите server.py.', true);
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
      const payload = {
        title: titleEl.value.trim(),
        paragraphs: textToParagraphs(textEl.value)
      };
      about = await Store.saveAbout(payload);
      dirty = false;
      render();
      if (tokenRow) tokenRow.style.display = 'none';
      setNotice('Сохранено — изменения уже на сайте');
      Admin.showToast('Раздел «О нас» сохранён', 'success');
    } catch (err) {
      if (err && err.status === 401) {
        if (tokenRow) tokenRow.style.display = '';
        if (tokenInput) tokenInput.focus();
        setNotice('', true);
        Admin.showToast('Нужен пароль администратора', 'error');
      } else {
        setNotice((err && err.message) || 'Не удалось сохранить раздел', true);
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
    titleEl = document.getElementById('about-title');
    textEl = document.getElementById('about-text');
    noticeEl = document.getElementById('about-notice');
    tokenRow = document.getElementById('about-token-row');
    tokenInput = document.getElementById('about-admin-token');
    saveBtn = document.getElementById('about-save');
    resetBtn = document.getElementById('about-reset');
    const form = document.getElementById('about-form');

    if (!titleEl || !textEl || !form) return;

    // Отмечаем изменения при вводе, чтобы не потерять правки при уходе со страницы
    titleEl.addEventListener('input', markDirty);
    textEl.addEventListener('input', markDirty);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      save();
    });

    if (resetBtn) resetBtn.addEventListener('click', resetAbout);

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