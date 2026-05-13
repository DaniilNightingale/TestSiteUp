
import requests
import io
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import copy

# ───────────── helpers ─────────────

def set_cell_bg(cell, hex_color):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hex_color)
    tcPr.append(shd)

def set_cell_border(cell, top=None, bottom=None, left=None, right=None):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for side, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        if val:
            el = OxmlElement(f'w:{side}')
            el.set(qn('w:val'), val.get('val', 'single'))
            el.set(qn('w:sz'), str(val.get('sz', 4)))
            el.set(qn('w:color'), val.get('color', '000000'))
            tcBorders.append(el)
    tcPr.append(tcBorders)

def add_hr(doc, color='1a1a2e'):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), '6')
    bottom.set(qn('w:space'), '1')
    bottom.set(qn('w:color'), color)
    pBdr.append(bottom)
    pPr.append(pBdr)

def styled_heading(doc, text, level=1, color_hex='0d1b2a'):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14 if level == 1 else 8)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(18 if level == 1 else (14 if level == 2 else 12))
    r, g, b = int(color_hex[0:2], 16), int(color_hex[2:4], 16), int(color_hex[4:6], 16)
    run.font.color.rgb = RGBColor(r, g, b)
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    return p

def add_body(doc, text, indent=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(3)
    if indent:
        p.paragraph_format.left_indent = Cm(0.6)
    run = p.add_run(text)
    run.font.size = Pt(10.5)
    run.font.color.rgb = RGBColor(30, 30, 50)
    return p

def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.left_indent = Cm(0.4 + level * 0.5)
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(1)
    run = p.add_run(text)
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(30, 30, 50)
    return p

def add_section_badge(doc, title, bg='1a1a2e', fg='FFFFFF'):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    cell = table.cell(0, 0)
    set_cell_bg(cell, bg)
    cell.width = Cm(16)
    p = cell.paragraphs[0]
    p.paragraph_format.left_indent = Cm(0.3)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(12)
    r, g, b = int(fg[0:2], 16), int(fg[2:4], 16), int(fg[4:6], 16)
    run.font.color.rgb = RGBColor(r, g, b)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

def info_table(doc, rows_data, col_widths=(4, 12)):
    """Двухколоночная таблица ключ-значение"""
    table = doc.add_table(rows=len(rows_data), cols=2)
    table.style = 'Table Grid'
    for i, (key, val) in enumerate(rows_data):
        c0 = table.cell(i, 0)
        c1 = table.cell(i, 1)
        set_cell_bg(c0, 'f0f0f5')
        p0 = c0.paragraphs[0]
        r0 = p0.add_run(key)
        r0.bold = True
        r0.font.size = Pt(9.5)
        r0.font.color.rgb = RGBColor(20, 20, 50)
        p1 = c1.paragraphs[0]
        r1 = p1.add_run(val)
        r1.font.size = Pt(9.5)
        r1.font.color.rgb = RGBColor(30, 30, 60)
        c0.width = Cm(col_widths[0])
        c1.width = Cm(col_widths[1])
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def page_block(doc, number, title, items, role_color='1a1a2e'):
    """Блок страницы с нумерацией"""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    num_run = p.add_run(f"  {number}  ")
    num_run.bold = True
    num_run.font.size = Pt(11)
    r, g, b = int(role_color[0:2], 16), int(role_color[2:4], 16), int(role_color[4:6], 16)
    num_run.font.color.rgb = RGBColor(255, 255, 255)
    # Фон для номера через XML (shading на run не работает напрямую - используем таблицу)
    title_run = p.add_run(f"  {title}")
    title_run.bold = True
    title_run.font.size = Pt(11)
    title_run.font.color.rgb = RGBColor(r, g, b)
    for item in items:
        add_bullet(doc, item)

# ───────────── LOGO ─────────────

def download_logo():
    url = "https://oss.haisnap.com/resource-oss/tos-haisnap-resource/public/439598525559451648/images/df26f0a5-edc7-4ba7-af6e-79eea567f9e5_1777310855676.jpg"
    r = requests.get(url, timeout=15)
    if r.status_code == 200:
        with open('logo.jpg', 'wb') as f:
            f.write(r.content)
        return True
    return False

# ═══════════════════════════════════════
#          DOCUMENT BUILD
# ═══════════════════════════════════════

doc = Document()

# ── Параметры страницы ──
section = doc.sections[0]
section.page_width = Cm(21)
section.page_height = Cm(29.7)
section.left_margin = Cm(2.5)
section.right_margin = Cm(2.5)
section.top_margin = Cm(2.5)
section.bottom_margin = Cm(2)

# ── Стиль Normal ──
style = doc.styles['Normal']
font = style.font
font.name = 'Arial'
font.size = Pt(10.5)

# ─────────────────────────────────────────
# ОБЛОЖКА
# ─────────────────────────────────────────

# Логотип
print("Загружаю логотип...")
if download_logo():
    p_logo = doc.add_paragraph()
    p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run_logo = p_logo.add_run()
    run_logo.add_picture('logo.jpg', width=Cm(5))
    p_logo.paragraph_format.space_after = Pt(10)
    print("✅ Логотип добавлен")
else:
    print("⚠️ Логотип не загружен")

# Заголовок
p_title = doc.add_paragraph()
p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run_t = p_title.add_run("NIGHTINGALE EMPIRE ЦИФРА")
run_t.bold = True
run_t.font.size = Pt(24)
run_t.font.color.rgb = RGBColor(13, 27, 42)
p_title.paragraph_format.space_after = Pt(4)

p_sub = doc.add_paragraph()
p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
run_sub = p_sub.add_run("Техническое описание структуры сайта")
run_sub.font.size = Pt(13)
run_sub.font.color.rgb = RGBColor(80, 90, 120)
run_sub.italic = True
p_sub.paragraph_format.space_after = Pt(4)

p_ver = doc.add_paragraph()
p_ver.alignment = WD_ALIGN_PARAGRAPH.CENTER
run_ver = p_ver.add_run("Версия 1.0  ·  2025")
run_ver.font.size = Pt(10)
run_ver.font.color.rgb = RGBColor(130, 130, 160)
p_ver.paragraph_format.space_after = Pt(18)

add_hr(doc, '1a1a2e')
doc.add_paragraph().paragraph_format.space_after = Pt(6)

# ─────────────────────────────────────────
# 1. ОБЩЕЕ ОПИСАНИЕ ПРОЕКТА
# ─────────────────────────────────────────

styled_heading(doc, "1. Общее описание проекта", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

add_body(doc, (
    "NIGHTINGALE EMPIRE ЦИФРА — многоролевая торгово-производственная платформа для работы "
    "с 3D-печатью и сопутствующими услугами. Система объединяет четыре типа пользователей "
    "(Администратор, Покупатель, Исполнитель, Диллер) в единой экосистеме с управлением "
    "заказами, каталогом, чатами, базой моделей и системой оценок."
))

info_table(doc, [
    ("Название проекта", "NIGHTINGALE EMPIRE ЦИФРА"),
    ("Цветовая гамма", "Чёрный, белый, оттенки серого; акцент — тёмно-синий"),
    ("Логотип", "Стилизованная птица / силуэт человека в пальто. Монохромный стиль, белые линии на чёрном фоне. Надпись «NIGHTINGALE EMPIRE» дугой, агрессивный зубчатый шрифт"),
    ("Целевая аудитория", "Покупатели, Исполнители услуг 3D-печати, Диллеры, Администратор"),
    ("Типы ролей", "Администратор · Покупатель · Исполнитель · Диллер"),
    ("Общее правило цен", "Цена = Базовая цена × Коэффициент (задаётся администратором)"),
])

# ─────────────────────────────────────────
# 2. АРХИТЕКТУРА РОЛЕЙ
# ─────────────────────────────────────────

styled_heading(doc, "2. Архитектура ролей и прав доступа", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

roles = [
    ("Администратор", "1a1a2e", "Первый зарегистрировавшийся пользователь. Полный доступ ко всем разделам. Управляет правами других пользователей, ценами, акциями, запросами."),
    ("Покупатель",    "2c3e6b", "Зарегистрированный пользователь. Может быть повышен до Исполнителя или Диллера администратором. Размещает заказы, оставляет отзывы."),
    ("Исполнитель",   "1b4f72", "Пользователь с правами исполнителя. Добавляет характеристики к товарам, ведёт портфолио, участвует в комнатах заказов."),
    ("Диллер",        "154360", "Пользователь с правами диллера. Запрашивает товары на реализацию, управляет наличием, имеет собственный каталог."),
]

for name, color, desc in roles:
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    cell = table.cell(0, 0)
    r2, g2, b2 = int(color[0:2], 16), int(color[2:4], 16), int(color[4:6], 16)
    set_cell_bg(cell, color)
    p_r = cell.paragraphs[0]
    p_r.paragraph_format.left_indent = Cm(0.3)
    p_r.paragraph_format.space_before = Pt(4)
    p_r.paragraph_format.space_after = Pt(1)
    rr = p_r.add_run(f"  {name.upper()}  ")
    rr.bold = True
    rr.font.size = Pt(11)
    rr.font.color.rgb = RGBColor(255, 255, 255)
    p_desc = doc.add_paragraph()
    p_desc.paragraph_format.left_indent = Cm(0.4)
    p_desc.paragraph_format.space_before = Pt(2)
    p_desc.paragraph_format.space_after = Pt(6)
    rd = p_desc.add_run(desc)
    rd.font.size = Pt(10)
    rd.font.color.rgb = RGBColor(40, 40, 70)

# ─────────────────────────────────────────
# 3. ОБЩИЙ ЭЛЕМЕНТ — СТРАНИЦА ВХОДА
# ─────────────────────────────────────────

styled_heading(doc, "3. Общий элемент — Страница входа (единая для всех ролей)", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

add_body(doc, "Первая страница при переходе на сайт одинакова для всех пользователей:")
bullets_login = [
    "Поля ввода: Никнейм и Пароль",
    "Кнопка «Войти»",
    "Ссылка «Нет аккаунта? Зарегистрироваться»",
    "Форма регистрации: Никнейм, Пароль, Подтверждение пароля, Город",
]
for b in bullets_login:
    add_bullet(doc, b)

# ─────────────────────────────────────────
# 4. АДМИНИСТРАТОР
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "4. Интерфейс Администратора", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')
add_body(doc, (
    "Администратор — первый зарегистрировавшийся в системе пользователь. "
    "Обладает расширенным меню и полным контролем над платформой. "
    "Круглым значком отмечены права доступа, ограничиваемые администратором."
))

add_section_badge(doc, "4.1  Страница «Меню» (Dashboard)", bg='1a1a2e')
admin_menu_items = [
    "Навигационная панель: Заказы · Замеры · Запросы · Избранное · Чаты · База моделей · Профиль · Пользователи",
    "Две крупные кнопки: «Каталог услуг» и «Управление ценами / акции»",
    "Иконка аватара с никнеймом и надписью «Администратор»",
    "Статистические блоки: кол-во услуг, новых услуг (за час / день / неделю / месяц), новых сообщений, заказов, новых заказов (за час / день / неделю / месяц)",
]
for b in admin_menu_items:
    add_bullet(doc, b)

add_section_badge(doc, "4.2  Страница «Пользователи»", bg='1a1a2e')
add_bullet(doc, "Управление данными пользователей и их правами")
add_bullet(doc, "Кнопка добавления пользователя")
add_bullet(doc, "Поисковик и фильтр отображения")
add_bullet(doc, "Каталог пользователей: ID, Никнейм, Город, Дата регистрации, Роль, Статус, Действия (кнопки редактирования / блокировки)")

add_section_badge(doc, "4.3  Страница «Заказы»", bg='1a1a2e')
add_bullet(doc, "Управление всеми заказами на сайте")
add_bullet(doc, "Кнопка добавления заказа")
add_bullet(doc, "Поиск и фильтр: по статусу, времени, ID исполнителя")
add_bullet(doc, "Таблица: ID · Название · Дата · Статус · Цена · Исполнитель · Действия")

add_section_badge(doc, "4.4  Страница «Замеры»", bg='1a1a2e')
add_bullet(doc, "Управление всеми заявками на замеры")
add_bullet(doc, "Кнопка добавления замера")
add_bullet(doc, "Поиск и фильтр отображения")
add_bullet(doc, "Каталог заявок с полями: ID · Клиент · Адрес · Дата · Статус · Действия")

add_section_badge(doc, "4.5  Страница «Запросы»", bg='1a1a2e')
add_bullet(doc, "Обработка запросов от пользователей к администратору")
add_bullet(doc, "Кнопка добавления запроса")
add_bullet(doc, "Поиск и фильтр")
add_bullet(doc, "Каталог запросов с полями: ID · Тип · Описание · Статус · Действия")

add_section_badge(doc, "4.6  Страница «Избранное»", bg='1a1a2e')
add_bullet(doc, "Товары, добавленные администратором в избранное (нажатие на ♥)")
add_bullet(doc, "Используются те же карточки товаров, что и в каталоге")

add_section_badge(doc, "4.7  Страница «Чаты»", bg='1a1a2e')
add_bullet(doc, "Список чатов с пользователями (никнейм, ID, онлайн/офлайн, аватарка)")
add_bullet(doc, "Фильтр чатов (сверху)")
add_bullet(doc, "При нажатии — открывается диалог с пользователем")
add_bullet(doc, "Красная подсветка непрочитанных сообщений")

add_section_badge(doc, "4.8  Страница «Каталог услуг»", bg='1a1a2e')
add_bullet(doc, "Фильтр, поиск, кнопка «Подать заявку на замер» — сверху")
add_bullet(doc, "Карточки товара: ♥ избранное · Фото · Название · Цена от/до · Характеристики · Кнопка «В корзину» · «Выбрать характеристики»")
add_bullet(doc, "Детальная карточка: выпадающий список вариантов, описание/цена/фото исполнителя, кнопки «Запросить», «В чёрный список», «Удалить товар»")

add_section_badge(doc, "4.9  Страница «Управление ценами / акции»", bg='1a1a2e')
add_bullet(doc, "Создание / редактирование / удаление акций")
add_bullet(doc, "Управление изображением баннера акций на странице каталога")
add_bullet(doc, "Изменение коэффициента цен")
add_bullet(doc, "Управление комиссией на услуги, товары и модели")

add_section_badge(doc, "4.10  Страница «База проверенных моделей»", bg='1a1a2e')
add_bullet(doc, "Список проверенных моделей: ID · Название · Описание · Кол-во товаров")
add_bullet(doc, "Список ID товаров, использующих модель (открывается кликом)")
add_bullet(doc, "Кнопка «Добавить в базу» — для добавления новых моделей")

add_section_badge(doc, "4.11  Страница «Профиль»", bg='1a1a2e')
add_bullet(doc, "Регистрационные данные: редактирование Города, Пароля, Никнейма")
add_bullet(doc, "Системные данные: ID · Дата регистрации · Никнейм при регистрации")
add_bullet(doc, "Кнопка выхода из аккаунта")

# ─────────────────────────────────────────
# 5. ПОКУПАТЕЛЬ
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "5. Интерфейс Покупателя", level=1, color_hex='0d1b2a')
add_hr(doc, '2c3e6b')
add_body(doc, (
    "Покупатель — стандартный зарегистрированный пользователь. "
    "Может размещать заказы, оставлять отзывы, взаимодействовать с исполнителями и "
    "приобретать товары/услуги через каталог и конструктор заказа."
))

add_section_badge(doc, "5.1  Страница «Меню»", bg='2c3e6b')
add_bullet(doc, "Навигационная панель: Заказы · Замеры · Мои отзывы · Мои модели · Чаты · Избранное · Профиль · Корзина")
add_bullet(doc, "Две крупные кнопки: «Каталог услуг» и «Заказ исполнителей»")
add_bullet(doc, "Иконка аватара с никнеймом и надписью «Покупатель»")
add_bullet(doc, "Кнопка «Свяжитесь с нами» (ссылка на VK-сообщество)")

add_section_badge(doc, "5.2  Страница «Мои модели»", bg='2c3e6b')
add_bullet(doc, "Кнопка «Подать заявку на продажу 3D-модели»")
add_bullet(doc, "Форма заявки: выбор завершённого индивидуального заказа, описание, название, загрузка файла")
add_bullet(doc, "Поле реквизитов для получения процента с продаж + информация о заработанной сумме")
add_bullet(doc, "Список добавленных моделей: ID в базе · Дата · Кол-во товаров · Размер комиссии")

add_section_badge(doc, "5.3  Страница «Заказы»", bg='2c3e6b')
add_bullet(doc, "Поиск и фильтр: по статусу, дате, ID исполнителя")
add_bullet(doc, "Каталог заказов: ID · Название · Дата · Статус · Цена · Примечание · Действия")

add_section_badge(doc, "5.4  Страница «Замеры»", bg='2c3e6b')
add_bullet(doc, "Кнопка добавления замера")
add_bullet(doc, "Поиск и фильтр")
add_bullet(doc, "Каталог заявок: ID · Адрес · Дата · Статус · Действия")

add_section_badge(doc, "5.5  Страница «Запросы»", bg='2c3e6b')
add_bullet(doc, "Просмотр запросов к администратору")
add_bullet(doc, "Кнопка добавления запроса")
add_bullet(doc, "Каталог запросов с поиском и фильтром")

add_section_badge(doc, "5.6  Страница «Избранное»", bg='2c3e6b')
add_bullet(doc, "Товары, добавленные в избранное (нажатие ♥ в каталоге)")
add_bullet(doc, "Те же карточки товаров, что и в каталоге")

add_section_badge(doc, "5.7  Страница «Чаты»", bg='2c3e6b')
add_bullet(doc, "Список чатов с исполнителями и комнатами заказов")
add_bullet(doc, "Подписаны: никнейм, ID, онлайн-статус, аватарка")
add_bullet(doc, "Красная подсветка непрочитанных сообщений")

add_section_badge(doc, "5.8  Страница «Каталог услуг»", bg='2c3e6b')
add_bullet(doc, "Фильтр, поиск, кнопка «Подать заявку на замер» — сверху")
add_bullet(doc, "Карточка товара: ♥ · Фото · Название · Цена · Характеристики · Кол-во продаж · «В корзину» · «Выбрать характеристики»")
add_bullet(doc, "Детальная карточка: варианты исполнителей, описание, цена, фото (до 5 шт. до 5 МБ), «Запросить», «В чёрный список»")

add_section_badge(doc, "5.9  Страница «Корзина»", bg='2c3e6b')
add_bullet(doc, "Список добавленных товаров: Название + Характеристики + Цена")
add_bullet(doc, "Кнопка «Оплатить» с итоговой суммой")
add_bullet(doc, "Кнопка «Добавить гарантию» (+5% или иной процент, заданный администратором)")

add_section_badge(doc, "5.10  Страница «Профиль»", bg='2c3e6b')
add_bullet(doc, "Регистрационные данные: Город, Пароль, Никнейм (редактируемые)")
add_bullet(doc, "Системные данные: ID · Дата регистрации · Потраченная сумма · Дата последнего заказа · Никнейм при регистрации")
add_bullet(doc, "Кнопка выхода из аккаунта")

add_section_badge(doc, "5.11  Страница «Заказ исполнителей»", bg='2c3e6b')
add_bullet(doc, "Каталог карточек исполнителей")
add_bullet(doc, "Фильтр, поиск, кнопка «Конструктор заказа» — сверху")
add_bullet(doc, "Карточка исполнителя: ♥ · Фото · Услуги · Цена от/до · Время от/до · Никнейм · Кол-во услуг/продаж · «Посмотреть детально»")
add_bullet(doc, "Детальная карточка: Описание · Портфолио · «В чёрный список» · Среднее время · «В конструктор заказа»")

add_section_badge(doc, "5.12  Конструктор заказа", bg='2c3e6b')
add_bullet(doc, "Кнопка «Отменить конструктор»")
add_bullet(doc, "«Выбрать модель из каталога» — упрощённый каталог с вставкой фото и ID в конструктор")
add_bullet(doc, "Чекбоксы: «Использую свою модель» / «Нужно смоделировать с нуля»")
add_bullet(doc, "«Добавить исполнителя» + список выбранных; ограничение — max 5 исполнителей; при флаге «только комбинированное» — другие исполнители недоступны")
add_bullet(doc, "Описание задачи (до 3000 символов)")
add_bullet(doc, "Фото (1 шт. до 3 МБ) и ссылки — по желанию")
add_bullet(doc, "«Начать обсуждение заказа» — переход в Комнату заказа")

add_section_badge(doc, "5.13  Страница «Комната заказа» (Покупатель)", bg='2c3e6b')
add_bullet(doc, "Окно чата (никнеймы над сообщениями; только текстовые сообщения)")
add_bullet(doc, "Начальная информация по заказу (всплывающее окно)")
add_bullet(doc, "Список исполнителей (жёлтый → зелёный при подтверждении)")
add_bullet(doc, "Поля «ТЗ для исполнителя», «Цена исполнителя», «Время» — по одному на каждого; редактирование не чаще 1 раза в минуту")
add_bullet(doc, "Кнопка «Поменять исполнителей» (до начала заказа, max 5)")
add_bullet(doc, "Статус: В обсуждении / Оплачен / У исполнителя / Завершён и ждёт отправки / Завершён админом")
add_bullet(doc, "Пометки (до 300 символов) — видят все, редактирует только заказчик")
add_bullet(doc, "«Добавить гарантию» (+5%)")
add_bullet(doc, "«Приступить к исполнению» — активна когда все исполнители подтвердили")
add_bullet(doc, "«Жалоба» — запрос администратору с причиной и пометкой возврата средств")

add_section_badge(doc, "5.14  Страница «Мои отзывы»", bg='2c3e6b')
add_bullet(doc, "Таблички «Оставить отзыв» — появляются с каждым завершённым заказом")
add_bullet(doc, "Форма: Фото (1 шт. до 3 МБ, необязательно) + Текст (до 300 символов) + Оценка исполнителя")

# ─────────────────────────────────────────
# 6. ИСПОЛНИТЕЛЬ
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "6. Интерфейс Исполнителя", level=1, color_hex='0d1b2a')
add_hr(doc, '1b4f72')
add_body(doc, (
    "Исполнитель — пользователь, которому администратор выдал права исполнителя. "
    "Добавляет характеристики к товарам, ведёт портфолио, исполняет заказы и участвует "
    "в комнатах заказов."
))

add_section_badge(doc, "6.1  Страница «Меню»", bg='1b4f72')
add_bullet(doc, "Навигационная панель: Заказы · Замеры · Портфолио · Корзина · Чаты · Избранное · Профиль · База моделей")
add_bullet(doc, "Две крупные кнопки: «Каталог услуг» и «Управление услугами»")
add_bullet(doc, "Иконка аватара с никнеймом и надписью «Исполнитель»")
add_bullet(doc, "Кнопка «Свяжитесь с нами» (ссылка на VK-сообщество)")

add_section_badge(doc, "6.2  Страница «Заказы»", bg='1b4f72')
add_bullet(doc, "Просмотр всех заказов, в которых есть ID исполнителя")
add_bullet(doc, "Таблица: ID · Название · Дата · Статус · Цена · Примечание · Действия (кнопки просмотра и перехода в комнату)")

add_section_badge(doc, "6.3  Страница «Замеры»", bg='1b4f72')
add_bullet(doc, "Поиск и фильтр (в т.ч. фильтр «только мои заявки»)")
add_bullet(doc, "Каталог всех заявок: ID · Клиент · Адрес · Дата · Статус · Действия")

add_section_badge(doc, "6.4  Страница «Избранное»", bg='1b4f72')
add_bullet(doc, "Товары, отмеченные ♥ в каталоге; те же карточки")

add_section_badge(doc, "6.5  Страница «Чаты»", bg='1b4f72')
add_bullet(doc, "Список чатов с покупателями и комнаты заказов")
add_bullet(doc, "Подпись: никнейм, ID, онлайн-статус, аватарка; красная подсветка непрочитанных")

add_section_badge(doc, "6.6  Страница «Каталог услуг»", bg='1b4f72')
add_bullet(doc, "Фильтр, поиск, кнопка «Подать заявку на замер»")
add_bullet(doc, "Карточки товара: ♥ · Фото · Название · Цена · Характеристики · Кол-во продаж · «В корзину»")
add_bullet(doc, "Кнопка «Добавить характеристики» — форма добавления своего набора (после этого карточка отображается в «Мои товары и услуги»)")
add_bullet(doc, "Детальная карточка: варианты, описание, цена, фото исполнителей, «Запросить», «В чёрный список»")

add_section_badge(doc, "6.7  Страница «Корзина»", bg='1b4f72')
add_bullet(doc, "Список добавленных товаров: Название + Характеристики + Цена")
add_bullet(doc, "Кнопка «Оплатить» с итоговой суммой")
add_bullet(doc, "Кнопка «Добавить гарантию» (+5%)")

add_section_badge(doc, "6.8  Страница «Профиль»", bg='1b4f72')
add_bullet(doc, "Редактируемые поля: Город, Пароль, Никнейм")
add_bullet(doc, "Системные данные: ID · Дата регистрации · Потраченная сумма · Дата последнего заказа · Никнейм при регистрации")
add_bullet(doc, "Кнопка выхода из аккаунта")

add_section_badge(doc, "6.9  Страница «Управление товарами и услугами»", bg='1b4f72')
add_bullet(doc, "Все товары и услуги исполнителя")
add_bullet(doc, "CRUD: просмотр, добавление, редактирование, удаление")
add_bullet(doc, "Форма добавления: тип услуги, характеристики, цена, описание, фото")

add_section_badge(doc, "6.10  Страница «Портфолио»", bg='1b4f72')
add_bullet(doc, "Карточки портфолио к каждому завершённому заказу")
add_bullet(doc, "Карточка: данные из отзыва покупателя + фото покупателя + фото исполнителя (до 3 шт. по 3 МБ)")
add_bullet(doc, "Пустая карточка появляется автоматически при завершении заказа")

add_section_badge(doc, "6.11  Страница «База проверенных моделей»", bg='1b4f72')
add_bullet(doc, "Список проверенных моделей: ID · Название · Описание · Кол-во товаров")
add_bullet(doc, "Список ID товаров, использующих модель (раскрывается кликом)")
add_bullet(doc, "Кнопка формы запроса на проверку новой модели")

add_section_badge(doc, "6.12  Страница «Комната заказа» (Исполнитель)", bg='1b4f72')
add_bullet(doc, "Открывается через Чаты (появляется после добавления заказчиком)")
add_bullet(doc, "Окно чата (только текстовые сообщения, никнейм сверху)")
add_bullet(doc, "Начальная информация по заказу (всплывающее окно)")
add_bullet(doc, "Список исполнителей (жёлтый → зелёный при подтверждении)")
add_bullet(doc, "Поля «ТЗ заказчика», «Цена исполнения», «Время» — редактирование не чаще 1 раза в минуту")
add_bullet(doc, "Статус заказа")
add_bullet(doc, "Пометки (до 300 символов)")
add_bullet(doc, "«Отказаться от заказа» (только до подтверждения)")
add_bullet(doc, "«Подтвердить заказ» (никнейм загорается зелёным; показана итоговая цена)")
add_bullet(doc, "«Жалоба» — запрос администратору")
add_bullet(doc, "После старта заказа: таймер + кнопка статуса «Жду / Принял / Отдал / Выполняю»")

add_section_badge(doc, "6.13  Страница «Товары у диллеров»", bg='1b4f72')
add_bullet(doc, "Карточки товаров, заказанных на реализацию диллером")
add_bullet(doc, "Дополнительное поле цены диллера (отображается рядом с основной, надпись «Цена диллера»)")
add_bullet(doc, "Управление статусами: принято / в наличии / продано / возврат")

# ─────────────────────────────────────────
# 7. ДИЛЛЕР
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "7. Интерфейс Диллера", level=1, color_hex='0d1b2a')
add_hr(doc, '154360')
add_body(doc, (
    "Диллер — пользователь с правами диллера, выданными администратором. "
    "Запрашивает товары на реализацию, управляет их наличием, взаимодействует с исполнителями."
))

add_section_badge(doc, "7.1  Страница «Меню»", bg='154360')
add_bullet(doc, "Навигационная панель: Запросы товаров · Замеры · Наличие товара · Корзина · Чаты · Избранное · Профиль")
add_bullet(doc, "Две крупные кнопки: «Каталог товаров» и «Редактировать свои товары»")
add_bullet(doc, "Иконка аватара с никнеймом и надписью «Диллер»")
add_bullet(doc, "Кнопка «Свяжитесь с нами» (ссылка на VK-сообщество)")

add_section_badge(doc, "7.2  Страница «Запросы товара»", bg='154360')
add_bullet(doc, "Каталог запросов на товары")
add_bullet(doc, "Статус каждого запроса: Отклонено / Принято к исполнению / Поставлено на реализацию / Продано")

add_section_badge(doc, "7.3  Страница «Замеры»", bg='154360')
add_bullet(doc, "Кнопка добавления замера")
add_bullet(doc, "Поиск и фильтр")
add_bullet(doc, "Каталог заявок с полными данными")

add_section_badge(doc, "7.4  Страница «Избранное»", bg='154360')
add_bullet(doc, "Товары, отмеченные ♥ в каталоге; те же карточки")

add_section_badge(doc, "7.5  Страница «Чаты»", bg='154360')
add_bullet(doc, "Список чатов с исполнителями")
add_bullet(doc, "Подпись: никнейм, ID, онлайн-статус, аватарка; красная подсветка непрочитанных")

add_section_badge(doc, "7.6  Страница «Каталог товаров»", bg='154360')
add_bullet(doc, "Фильтр (в т.ч. по ID исполнителя), поиск, кнопка «Подать заявку на замер»")
add_bullet(doc, "Карточки товара: ♥ · Фото · Название · Цена · Характеристики · Кол-во продаж · «В корзину» · «Выбрать характеристики»")
add_bullet(doc, "Детальная карточка: варианты, описание, цена, фото, «Запросить», «В чёрный список»")

add_section_badge(doc, "7.7  Страница «Корзина» (Диллер)", bg='154360')
add_bullet(doc, "Список добавленных товаров: Название + Характеристики + Цена")
add_bullet(doc, "Кнопка «Запросить на реализацию» с общей суммой")
add_bullet(doc, "Кнопка «Добавить гарантию» (+5% или иной процент)")

add_section_badge(doc, "7.8  Страница «Профиль»", bg='154360')
add_bullet(doc, "Редактируемые поля: Город, Пароль, Никнейм")
add_bullet(doc, "Системные данные: ID · Дата регистрации · Потраченная сумма · Дата последнего заказа · Никнейм при регистрации")
add_bullet(doc, "Кнопка выхода из аккаунта")

add_section_badge(doc, "7.9  Страница «Наличие товара»", bg='154360')
add_bullet(doc, "Карточки товаров, заказанных на реализацию")
add_bullet(doc, "Поле цены диллера (отображается рядом с основной с надписью «Цена диллера»)")
add_bullet(doc, "Управление статусом наличия: в наличии / нет в наличии / продано")

# ─────────────────────────────────────────
# 8. УВЕДОМЛЕНИЯ И АВТОМАТИЗАЦИЯ
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "8. Уведомления и системная автоматизация", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

add_body(doc, "При необходимости вызова администратора (например, поступление оплаты для подтверждения), бот пишет администратору на почту или в VK-чат.")
doc.add_paragraph()
info_table(doc, [
    ("Жалоба от пользователя",       "Запрос администратору с причиной и меткой возврата средств"),
    ("Смена статуса заказа",          "Уведомление всем участникам комнаты заказа"),
    ("Оплата заказа",                 "Бот уведомляет администратора (почта / VK-чат)"),
    ("Редактирование полей заказа",   "Блокировка на 1 минуту после последнего изменения"),
    ("Проверка модели",               "Запрос исполнителя → администратор проверяет и добавляет в базу"),
    ("Заявка на продажу модели",      "Покупатель → администратор: проверка и добавление"),
])

# ─────────────────────────────────────────
# 9. ОБЩИЕ ПРАВИЛА ПЛАТФОРМЫ
# ─────────────────────────────────────────

styled_heading(doc, "9. Общие правила платформы", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

rules = [
    "Все цены = базовая цена × коэффициент (устанавливается администратором).",
    "Покупателю не показываются технические данные исполнителя (объём смолы и т.п.).",
    "Чёрный список: пользователь не видит заблокированного исполнителя ни в одном разделе.",
    "Нельзя добавить товар в корзину без выбора характеристик.",
    "При флаге «только комбинированное исполнение» нельзя добавить других исполнителей в конструктор заказа.",
    "Максимум 5 исполнителей в одном заказе.",
    "Поля в комнате заказа редактируются не чаще 1 раза в минуту (защита от конфликтов).",
    "Кнопки с ограниченным доступом отображаются серым цветом при отсутствии прав.",
    "Если данные противоречат описанию — принцип «делать больше, чем меньше».",
    "Логотип: монохромный, белые линии на чёрном фоне; шрифт — агрессивный/зубчатый.",
    "Цветовая гамма сайта: чёрный (#0d1b2a), белый, серые оттенки, акцент — тёмно-синий.",
]
for r in rules:
    add_bullet(doc, r)

# ─────────────────────────────────────────
# 10. СХЕМА НАВИГАЦИИ (СВОДНАЯ ТАБЛИЦА)
# ─────────────────────────────────────────

doc.add_page_break()
styled_heading(doc, "10. Сводная таблица навигации по ролям", level=1, color_hex='0d1b2a')
add_hr(doc, '1a1a2e')

nav_data = [
    ["Страница / Раздел",          "Администратор", "Покупатель", "Исполнитель", "Диллер"],
    ["Вход / Регистрация",         "✓", "✓", "✓", "✓"],
    ["Меню (Dashboard)",           "✓", "✓", "✓", "✓"],
    ["Каталог услуг / товаров",    "✓", "✓", "✓", "✓"],
    ["Корзина",                    "—", "✓", "✓", "✓"],
    ["Заказы",                     "✓ (все)", "✓ (свои)", "✓ (свои)", "—"],
    ["Замеры",                     "✓", "✓", "✓", "✓"],
    ["Запросы",                    "✓", "✓", "—", "✓ (запросы товаров)"],
    ["Чаты",                       "✓", "✓", "✓", "✓"],
    ["Избранное",                  "✓", "✓", "✓", "✓"],
    ["Профиль",                    "✓", "✓", "✓", "✓"],
    ["Пользователи",               "✓", "—", "—", "—"],
    ["Управление ценами / акции",  "✓", "—", "—", "—"],
    ["База проверенных моделей",   "✓", "—", "✓", "—"],
    ["Мои модели",                 "—", "✓", "—", "—"],
    ["Мои отзывы",                 "—", "✓", "—", "—"],
    ["Заказ исполнителей",         "—", "✓", "—", "—"],
    ["Конструктор заказа",         "—", "✓", "—", "—"],
    ["Комната заказа",             "—", "✓", "✓", "—"],
    ["Портфолио",                  "—", "—", "✓", "—"],
    ["Управление товарами/услугами","—", "—", "✓", "—"],
    ["Товары у диллеров",          "—", "—", "✓", "—"],
    ["Запросы товаров",            "—", "—", "—", "✓"],
    ["Наличие товара",             "—", "—", "—", "✓"],
    ["Редактировать свои товары",  "—", "—", "—", "✓"],
]

table = doc.add_table(rows=len(nav_data), cols=5)
table.style = 'Table Grid'
for i, row in enumerate(nav_data):
    for j, val in enumerate(row):
        cell = table.cell(i, j)
        p = cell.paragraphs[0]
        p.clear()
        run = p.add_run(val)
        run.font.size = Pt(9)
        if i == 0:
            run.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
            set_cell_bg(cell, '1a1a2e')
        elif val == "✓":
            run.font.color.rgb = RGBColor(0, 120, 60)
            run.bold = True
        elif val == "—":
            run.font.color.rgb = RGBColor(180, 180, 180)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER

# Ширина столбцов
col_w = [Cm(5.5), Cm(3), Cm(3), Cm(3), Cm(2.5)]
for i, col in enumerate(table.columns):
    for cell in col.cells:
        cell.width = col_w[i]

# ─────────────────────────────────────────
# FOOTER
# ─────────────────────────────────────────

doc.add_paragraph()
add_hr(doc, '1a1a2e')
p_footer = doc.add_paragraph()
p_footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
rf = p_footer.add_run("NIGHTINGALE EMPIRE ЦИФРА  ·  Техническое описание структуры сайта  ·  2025")
rf.font.size = Pt(8)
rf.font.color.rgb = RGBColor(130, 130, 160)
rf.italic = True

# ─────────────────────────────────────────
# СОХРАНЕНИЕ
# ─────────────────────────────────────────

output_path = "NIGHTINGALE_EMPIRE_Структура_Сайта.docx"
doc.save(output_path)
print(f"✅ Документ сохранён: {output_path}")
import os
size = os.path.getsize(output_path)
print(f"📄 Размер: {size:,} байт")
