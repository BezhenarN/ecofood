#!/usr/bin/env python3
"""
Dev server with no-cache headers and JSON APIs for ЭкоСемьЯ site.
Persists site orders to data/orders.json and the hero banner to data/hero.json
(uploaded banner images go to data/hero-images/) using Python stdlib only.
"""
import base64
import binascii
from datetime import datetime, timezone
import http.server
import json
import os
from pathlib import Path
import re
import secrets
import socketserver
import threading
from urllib.parse import parse_qs, unquote, urlparse

PORT = int(os.environ.get('PORT', '8080'))
ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = (ROOT_DIR / 'data').resolve()
ORDERS_FILE = (DATA_DIR / 'orders.json').resolve()
ORDERS_LOCK = threading.Lock()
MAX_BODY_BYTES = 1_048_576

HERO_FILE = (DATA_DIR / 'hero.json').resolve()
HERO_IMAGES_DIR = (DATA_DIR / 'hero-images').resolve()
HERO_LOCK = threading.Lock()
HERO_MAX_SLIDES = 6
HERO_MAX_BODY_BYTES = 12 * 1024 * 1024  # картинки приходят внутри JSON как data-URL
HERO_IMAGE_MAX_BYTES = 3 * 1024 * 1024
HERO_IMAGE_URL_RE = re.compile(r'^/data/hero-images/[a-f0-9]{6,32}\.(jpg|png|webp)$')
HERO_COLOR_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')
# Ссылка кнопки: якорь, путь на сайте, страница .html или внешний http(s)-адрес
HERO_HREF_RE = re.compile(
    r'^(#[^\s]*|/(?!/)[^\s]*|https?://[^\s]+'
    r'|[A-Za-z0-9][A-Za-z0-9._-]*\.html(?:\?[^\s]*)?(?:#[^\s]*)?)$'
)
# Раздел «О нас»: заголовок + список абзацев (хранится в data/about.json)
ABOUT_FILE = (DATA_DIR / 'about.json').resolve()
ABOUT_LOCK = threading.Lock()
ABOUT_MAX_PARAGRAPHS = 10
ABOUT_PARAGRAPH_MAX_CHARS = 2000
# Если задан, PUT /api/hero и /api/about требуют заголовок "Authorization: Bearer <токен>";
# без переменной запись открыта (удобно для локальной разработки)
ADMIN_TOKEN = os.environ.get('ADMIN_TOKEN', '').strip()

VALID_DELIVERY_TYPES = {'DELIVERY', 'PICKUP'}
VALID_PAYMENT_METHODS = {'CASH', 'CARD_ON_DELIVERY'}
VALID_STATUSES = {
    'CREATED',
    'CONFIRMED',
    'PREPARING',
    'ON_THE_WAY',
    'DELIVERED',
    'CANCELED',
}
ALLOWED_STATIC_ROOTS = (
    (ROOT_DIR / 'src').resolve(),
)
ALLOWED_ROOT_FILES = {
    'index.html',
    'admin.html',
    'checkout.html',
    'order.html',
}


def _safe_orders_file():
    resolved = (ROOT_DIR / 'data' / 'orders.json').resolve()
    resolved.relative_to(ROOT_DIR)
    return resolved


def _is_allowed_static_path(url_path):
    decoded = unquote(url_path)
    if '..' in decoded or '\\' in decoded or '\x00' in decoded:
        return False
    rel = decoded.lstrip('/')
    if not rel:
        return True
    candidate = (ROOT_DIR / rel).resolve()
    try:
        candidate.relative_to(ROOT_DIR)
    except ValueError:
        return False
    if candidate.parent == ROOT_DIR and candidate.name in ALLOWED_ROOT_FILES:
        return True
    # Картинки баннера — только сами файлы из data/hero-images (без списка папки)
    if candidate.parent == HERO_IMAGES_DIR:
        return True
    for allowed_root in ALLOWED_STATIC_ROOTS:
        try:
            candidate.relative_to(allowed_root)
            return True
        except ValueError:
            continue
    return False


def _now_iso():
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def _read_orders_unlocked():
    orders_path = _safe_orders_file()
    if not orders_path.exists():
        return []
    try:
        with orders_path.open('r', encoding='utf-8') as fh:
            data = json.load(fh)
            return data if isinstance(data, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def _write_orders_unlocked(orders):
    orders_path = _safe_orders_file()
    orders_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = orders_path.with_suffix('.json.tmp')
    with tmp_path.open('w', encoding='utf-8') as fh:
        json.dump(orders, fh, ensure_ascii=False, indent=2)
    os.replace(str(tmp_path), str(orders_path))


def _clean_str(val, max_len=300):
    if val is None:
        return ''
    return str(val).strip()[:max_len]


def _clean_num(val, default=0.0):
    try:
        n = float(val)
        if n != n or n < 0:
            return default
        return round(n, 2)
    except (TypeError, ValueError):
        return default


def _clean_int(val, default=0):
    try:
        n = int(val)
        return n if n >= 0 else default
    except (TypeError, ValueError):
        return default


def _validate_and_build_order(payload, existing_orders):
    if not isinstance(payload, dict):
        return None, 'Некорректные данные заказа'

    name = _clean_str(payload.get('name'), 120)
    phone = _clean_str(payload.get('phone'), 40)
    email = _clean_str(payload.get('email'), 120)
    delivery_type = _clean_str(payload.get('deliveryType'), 20).upper() or 'DELIVERY'
    payment_method = _clean_str(payload.get('paymentMethod'), 30).upper() or 'CASH'
    consent = bool(payload.get('consent'))

    if len(name) < 2:
        return None, 'Введите имя (минимум 2 символа)'
    if len(phone) < 6:
        return None, 'Введите корректный номер телефона'
    if delivery_type not in VALID_DELIVERY_TYPES:
        return None, 'Выберите способ получения'
    if payment_method not in VALID_PAYMENT_METHODS:
        return None, 'Выберите способ оплаты'
    if not consent:
        return None, 'Подтвердите согласие на обработку персональных данных'

    street = _clean_str(payload.get('street'), 160)
    building = _clean_str(payload.get('building'), 40)
    apt = _clean_str(payload.get('apt'), 40)
    entrance = _clean_str(payload.get('entrance'), 40)
    floor = _clean_str(payload.get('floor'), 40)
    comment = _clean_str(payload.get('comment'), 500)

    if delivery_type == 'DELIVERY' and (not street or not building):
        return None, 'Укажите улицу и номер дома для доставки'

    raw_items = payload.get('items')
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return None, 'Корзина пуста'

    clean_items = []
    items_total = 0.0
    for raw in raw_items[:100]:
        if not isinstance(raw, dict):
            continue
        title = _clean_str(raw.get('title'), 160)
        qty = max(1, min(999, _clean_int(raw.get('quantity'), 1)))
        unit_price = _clean_num(raw.get('unitPrice'), 0.0)
        if not title:
            continue
        line_sum = round(unit_price * qty, 2)
        items_total = round(items_total + line_sum, 2)
        img = _clean_str(raw.get('imageData'), 200000)
        if img and not img.startswith('data:image/'):
            img = ''
        clean_items.append({
            'productId': _clean_str(raw.get('productId'), 80),
            'slug': _clean_str(raw.get('slug'), 100),
            'title': title,
            'variantName': _clean_str(raw.get('variantName'), 80),
            'unit': _clean_str(raw.get('unit'), 40),
            'unitPrice': unit_price,
            'pricePerKg': bool(raw.get('pricePerKg')),
            'quantity': qty,
            'lineTotal': line_sum,
            'icon': _clean_str(raw.get('icon'), 40) or 'leaf',
            'imageData': img,
        })

    if not clean_items:
        return None, 'В заказе нет корректных товаров'

    delivery_cost = 0.0 if delivery_type == 'PICKUP' else _clean_num(payload.get('deliveryCost'), 0.0)
    total = round(items_total + delivery_cost, 2)

    max_num = 1000
    for o in existing_orders:
        try:
            n = int(o.get('publicNumber', 0))
            if n > max_num:
                max_num = n
        except (TypeError, ValueError):
            pass
    public_number = max_num + 1

    now = _now_iso()
    order = {
        'id': 'ord_' + secrets.token_hex(6),
        'publicNumber': public_number,
        'status': 'CREATED',
        'statusNote': '',
        'createdAt': now,
        'updatedAt': now,
        'name': name,
        'phone': phone,
        'email': email,
        'deliveryType': delivery_type,
        'street': street if delivery_type == 'DELIVERY' else '',
        'building': building if delivery_type == 'DELIVERY' else '',
        'apt': apt if delivery_type == 'DELIVERY' else '',
        'entrance': entrance if delivery_type == 'DELIVERY' else '',
        'floor': floor if delivery_type == 'DELIVERY' else '',
        'paymentMethod': payment_method,
        'comment': comment,
        'items': clean_items,
        'itemsTotal': items_total,
        'deliveryCost': delivery_cost,
        'total': total,
    }
    return order, None


def _detect_image_type(blob):
    if blob.startswith(b'\xff\xd8\xff'):
        return 'jpg'
    if blob.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'png'
    if blob[:4] == b'RIFF' and blob[8:12] == b'WEBP':
        return 'webp'
    return None


def _decode_hero_image(value):
    """data:image/...;base64,... -> (расширение, байты) или None, если это не картинка."""
    header, sep, payload = value.partition(',')
    if not sep or not header.startswith('data:image/'):
        return None
    try:
        blob = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        return None
    if not blob or len(blob) > HERO_IMAGE_MAX_BYTES:
        return None
    ext = _detect_image_type(blob)
    return (ext, blob) if ext else None


def _read_hero_unlocked():
    if not HERO_FILE.exists():
        return {'slides': []}
    try:
        with HERO_FILE.open('r', encoding='utf-8') as fh:
            data = json.load(fh)
    except (OSError, json.JSONDecodeError):
        return {'slides': []}
    if not isinstance(data, dict) or not isinstance(data.get('slides'), list):
        return {'slides': []}
    return data


def _write_hero_unlocked(payload):
    HERO_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = HERO_FILE.with_suffix('.json.tmp')
    with tmp_path.open('w', encoding='utf-8') as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    os.replace(str(tmp_path), str(HERO_FILE))


def _cleanup_hero_images(keep_names):
    if not HERO_IMAGES_DIR.exists():
        return
    for item in HERO_IMAGES_DIR.iterdir():
        if item.is_file() and item.name not in keep_names:
            try:
                item.unlink()
            except OSError:
                pass


def _validate_and_build_hero(payload):
    """Проверяет слайды из админки; новые картинки превращает в файлы data/hero-images."""
    if not isinstance(payload, dict) or not isinstance(payload.get('slides'), list):
        return None, 'Некорректные данные баннера'
    raw_slides = payload['slides']
    if len(raw_slides) > HERO_MAX_SLIDES:
        return None, f'Можно сохранить не больше {HERO_MAX_SLIDES} слайдов'

    slides = []
    new_images = []  # (имя файла, байты)
    used_ids = set()
    for idx, raw in enumerate(raw_slides):
        if not isinstance(raw, dict):
            continue

        image_url = ''
        image = raw.get('image')
        if isinstance(image, str):
            if image.startswith('data:image/'):
                decoded = _decode_hero_image(image)
                if decoded is None:
                    return None, f'Слайд {idx + 1}: картинка не распознана (нужен JPG, PNG или WebP)'
                ext, blob = decoded
                filename = secrets.token_hex(8) + '.' + ext
                new_images.append((filename, blob))
                image_url = '/data/hero-images/' + filename
            elif HERO_IMAGE_URL_RE.match(image):
                image_url = image

        color = _clean_str(raw.get('color'), 7)
        if not HERO_COLOR_RE.match(color):
            color = '#2E7D32'

        cta_href = _clean_str(raw.get('ctaHref'), 300)
        if not HERO_HREF_RE.match(cta_href):
            cta_href = ''

        slide_id = _clean_str(raw.get('id'), 40)
        if not slide_id or slide_id in used_ids:
            slide_id = 'hs_' + secrets.token_hex(4)
        used_ids.add(slide_id)

        slides.append({
            'id': slide_id,
            'enabled': raw.get('enabled') is not False,
            'image': image_url,
            'color': color,
            'badge': _clean_str(raw.get('badge'), 40),
            'title': _clean_str(raw.get('title'), 120),
            'text': _clean_str(raw.get('text'), 240),
            'ctaText': _clean_str(raw.get('ctaText'), 40),
            'ctaHref': cta_href,
        })

    return {'slides': slides, 'images': new_images}, None


def _read_about_unlocked():
    if not ABOUT_FILE.exists():
        return {'title': '', 'paragraphs': []}
    try:
        with ABOUT_FILE.open('r', encoding='utf-8') as fh:
            data = json.load(fh)
    except (OSError, json.JSONDecodeError):
        return {'title': '', 'paragraphs': []}
    if not isinstance(data, dict):
        return {'title': '', 'paragraphs': []}
    title = _clean_str(data.get('title'), 120)
    raw_paragraphs = data.get('paragraphs')
    if not isinstance(raw_paragraphs, list):
        raw_paragraphs = []
    paragraphs = []
    for p in raw_paragraphs:
        p = _clean_str(p, ABOUT_PARAGRAPH_MAX_CHARS)
        if p:
            paragraphs.append(p)
    return {'title': title, 'paragraphs': paragraphs}


def _write_about_unlocked(payload):
    ABOUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = ABOUT_FILE.with_suffix('.json.tmp')
    with tmp_path.open('w', encoding='utf-8') as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
    os.replace(str(tmp_path), str(ABOUT_FILE))


def _clean_paragraphs(raw):
    """Строка или список → очищенный список непустых абзацев (разделитель — пустая строка)."""
    if isinstance(raw, str):
        raw = re.split(r'\n\s*\n', raw)
    if not isinstance(raw, list):
        return []
    paragraphs = []
    for p in raw:
        p = _clean_str(p, ABOUT_PARAGRAPH_MAX_CHARS)
        if p:
            paragraphs.append(p)
    return paragraphs[:ABOUT_MAX_PARAGRAPHS]


def _validate_and_build_about(payload):
    """Проверяет раздел «О нас» из админки: заголовок + абзацы."""
    if not isinstance(payload, dict):
        return None, 'Некорректные данные раздела «О нас»'

    title = _clean_str(payload.get('title'), 120)
    if not title:
        return None, 'Введите заголовок раздела'

    paragraphs = _clean_paragraphs(payload.get('paragraphs'))
    if not paragraphs:
        return None, 'Введите текст раздела «О нас»'

    return {'title': title, 'paragraphs': paragraphs}, None


class EkoSemyaHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def version_string(self):
        return 'EkoSemya Dev Server'

    def _send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self, max_bytes=MAX_BODY_BYTES):
        try:
            length = int(self.headers.get('Content-Length', '0') or '0')
        except ValueError:
            return None, 'Некорректный Content-Length'
        if length <= 0:
            return None, 'Пустое тело запроса'
        if length > max_bytes:
            return None, 'Слишком большой запрос'
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode('utf-8')), None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, 'Некорректный JSON'

    def _is_admin_authorized(self):
        if not ADMIN_TOKEN:
            return True
        expected = ('Bearer ' + ADMIN_TOKEN).encode('utf-8')
        return secrets.compare_digest(self.headers.get('Authorization', '').encode('utf-8'), expected)

    def _handle_api_get(self, parsed):
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == '/api/hero':
            with HERO_LOCK:
                hero = _read_hero_unlocked()
            self._send_json(200, hero)
            return True

        if path == '/api/about':
            with ABOUT_LOCK:
                about = _read_about_unlocked()
            self._send_json(200, about)
            return True

        if path == '/api/orders':
            ids_param = qs.get('ids', [''])[0].strip()
            wanted_ids = {x.strip() for x in ids_param.split(',') if x.strip()} if ids_param else None
            with ORDERS_LOCK:
                orders = _read_orders_unlocked()
            if wanted_ids is not None:
                orders = [o for o in orders if o.get('id') in wanted_ids]
            orders.sort(key=lambda o: o.get('createdAt', ''), reverse=True)
            self._send_json(200, {'orders': orders})
            return True

        if path.startswith('/api/orders/'):
            order_id = unquote(path[len('/api/orders/'):]).strip('/')
            if not order_id or '/' in order_id:
                self._send_json(404, {'error': 'Заказ не найден'})
                return True
            with ORDERS_LOCK:
                orders = _read_orders_unlocked()
            found = next((o for o in orders if o.get('id') == order_id), None)
            if not found:
                self._send_json(404, {'error': 'Заказ не найден'})
                return True
            self._send_json(200, {'order': found})
            return True

        return False

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith('/api/'):
            if self._handle_api_get(parsed):
                return
            self._send_json(404, {'error': 'Метод API не найден'})
            return
        if not _is_allowed_static_path(parsed.path):
            self.send_error(403, 'Forbidden')
            return
        super().do_GET()

    def do_HEAD(self):
        parsed = urlparse(self.path)
        if not _is_allowed_static_path(parsed.path):
            self.send_error(403, 'Forbidden')
            return
        super().do_HEAD()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != '/api/orders':
            self._send_json(404, {'error': 'Метод API не найден'})
            return

        payload, err = self._read_json_body()
        if err:
            self._send_json(400, {'error': err})
            return

        with ORDERS_LOCK:
            orders = _read_orders_unlocked()
            order, val_err = _validate_and_build_order(payload, orders)
            if val_err:
                self._send_json(400, {'error': val_err})
                return
            orders.append(order)
            _write_orders_unlocked(orders)

        self._send_json(201, {'order': order})

    def do_PATCH(self):
        parsed = urlparse(self.path)
        if not parsed.path.startswith('/api/orders/'):
            self._send_json(404, {'error': 'Метод API не найден'})
            return

        order_id = unquote(parsed.path[len('/api/orders/'):]).strip('/')
        if not order_id or '/' in order_id:
            self._send_json(404, {'error': 'Заказ не найден'})
            return

        payload, err = self._read_json_body()
        if err:
            self._send_json(400, {'error': err})
            return

        next_status = _clean_str(payload.get('status'), 30).upper()
        if next_status and next_status not in VALID_STATUSES:
            self._send_json(400, {'error': 'Некорректный статус заказа'})
            return

        with ORDERS_LOCK:
            orders = _read_orders_unlocked()
            idx = next((i for i, o in enumerate(orders) if o.get('id') == order_id), -1)
            if idx < 0:
                self._send_json(404, {'error': 'Заказ не найден'})
                return

            order = orders[idx]
            if next_status:
                order['status'] = next_status
            if 'statusNote' in payload:
                order['statusNote'] = _clean_str(payload.get('statusNote'), 300)
            order['updatedAt'] = _now_iso()
            orders[idx] = order
            _write_orders_unlocked(orders)

        self._send_json(200, {'order': order})

    def do_PUT(self):
        parsed = urlparse(self.path)
        if parsed.path == '/api/hero':
            self._put_hero()
        elif parsed.path == '/api/about':
            self._put_about()
        else:
            self._send_json(404, {'error': 'Метод API не найден'})

    def _put_hero(self):
        if not self._is_admin_authorized():
            self._send_json(401, {'error': 'Нужен пароль администратора', 'code': 'UNAUTHORIZED'})
            return

        payload, err = self._read_json_body(HERO_MAX_BODY_BYTES)
        if err:
            self._send_json(400, {'error': err})
            return

        with HERO_LOCK:
            built, val_err = _validate_and_build_hero(payload)
            if val_err:
                self._send_json(400, {'error': val_err})
                return

            HERO_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
            for filename, blob in built['images']:
                (HERO_IMAGES_DIR / filename).write_bytes(blob)
            hero = {'slides': built['slides'], 'updatedAt': _now_iso()}
            _write_hero_unlocked(hero)
            _cleanup_hero_images({s['image'].rsplit('/', 1)[-1] for s in built['slides'] if s['image']})

        self._send_json(200, hero)

    def _put_about(self):
        if not self._is_admin_authorized():
            self._send_json(401, {'error': 'Нужен пароль администратора', 'code': 'UNAUTHORIZED'})
            return

        payload, err = self._read_json_body(MAX_BODY_BYTES)
        if err:
            self._send_json(400, {'error': err})
            return

        with ABOUT_LOCK:
            built, val_err = _validate_and_build_about(payload)
            if val_err:
                self._send_json(400, {'error': val_err})
                return
            about = {
                'title': built['title'],
                'paragraphs': built['paragraphs'],
                'updatedAt': _now_iso()
            }
            _write_about_unlocked(about)

        self._send_json(200, about)


class ReusableThreadingTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == '__main__':
    os.chdir(str(ROOT_DIR))
    with ReusableThreadingTCPServer(('', PORT), EkoSemyaHandler) as httpd:
        print(f'EkoSemya server running at http://localhost:{PORT}/')
        print('   (no-cache mode + /api/orders, /api/hero and /api/about JSON APIs enabled)')
        if ADMIN_TOKEN:
            print('   (/api/hero and /api/about writes require the ADMIN_TOKEN)')
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nServer stopped')
