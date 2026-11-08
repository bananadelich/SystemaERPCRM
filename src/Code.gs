// =========================================================================
// Systema 3.0 — СЕРВЕРНОЕ ЯДРО (Code.gs)
// Сессии и пароли-хэши, права по клиентам, LockService, статусы заказов
// (Черновик → Подтверждён[резерв] → Отгружен → Отменён/сторно), возвраты,
// лимит кредита и отсрочка, FIFO-Aging, PDF накладной/УПД из HTML,
// прайс/себестоимость/настройки на листах, прогноз склада, аналитика.
// Функции с «_» на конце — приватные (недоступны из браузера).
//
// Версия 3.1 (23.10.2026) — решения из «roles-and-access.md»:
//  • роли строго из списка (неизвестная роль = нет доступа), выпадающий список в «Доступах»;
//  • аналитика и журнал — только Собственник и Инженер; контейнеры удаляют только они;
//  • отгрузка менеджером — отдельно для каждого (столбец N «Доступов»);
//  • клиент с движениями не удаляется, а уходит в архив;
//  • оплата менеджера «Внесена» → админ подтверждает; отмена только с причиной;
//  • курс сохраняется в каждой отгрузке и оплате, ₽-отчёты считаются по нему;
//  • склад/менеджер не отменяют заказ, если у клиента есть оплата (аванс); менеджеру — задача;
//  • срок резерва: напоминание за день, автоснятие; срок, заданный админом, менеджер не меняет;
//  • возврат: склад вносит метры, админ подтверждает зачёт;
//  • ошибки сервера — письмом инженеру; служебные функции закрыты от вызова со страницы;
//  • годовой архив закрытого периода.
//
// Версия 3.5 (05.11.2026):
//  • «Идеи»: любой сотрудник предлагает улучшение системы; Собственник и Инженер видят все идеи,
//    ставят статус, отвечают автору (в приложении и в Telegram) и ведут свою заметку, которую автор не видит;
//  • аналитика: юнит-экономика (метр, рулон, заказ, клиент, безубыточность); допущения
//    (процент менеджера, доставка за метр, постоянные расходы) хранятся в свойствах скрипта, видят и меняют только Собственник и Инженер.
//
// Версия 3.6 (08.11.2026): в шапке накладных и отчётов убрана надпись «SOFA FABRICS» (решение 04.11.2026).
//  Интерфейс 3.6: тема «Rayes Green» — меню-облако слева, мятно-персиковая палитра, цветной канбан.
// =========================================================================

var STD_ROLL = 50;
var PRICE_LISTS = [10, 15, 20, 25, 30];
var RET_WAIT = 'Ожидает склад', RET_DONE = 'Проведён', RET_CHECK = 'Ждёт подтверждения';
var PAY_ENT = 'Внесена', PAY_OK = 'Проведён';
var ST = { DRAFT: 'Черновик', REQ: 'Заявка', CONF: 'Подтверждён', SHIP: 'Отгружен', CANC: 'Отменён' };
// Логотип Rayes (оранжевый + графит, прозрачный фон) — для шапки накладных и отчётов
var RAYES_LOGO = 'data:image/png;base64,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';
function docBrand_() { return '<table class="nb" style="margin-bottom:6px"><tr><td style="width:46px"><img src="' + RAYES_LOGO + '" width="40" height="40"></td><td><b style="font-size:15px">Rayes</b></td></tr></table>'; }
var ROLE_LABELS = { owner: 'Собственник', engineer: 'Инженер-программист', admin: 'Администратор', manager: 'Менеджер', warehouse: 'Заведующий складом' };

var DEFAULT_FABRICS = {
  "Бархат Топ": { colors: 15, prices: {10: 1.95, 15: 2.10, 20: 2.25, 25: 2.43, 30: 2.60} },
  "Мидия Топ":  { colors: 12, prices: {10: 1.95, 15: 2.10, 20: 2.25, 25: 2.43, 30: 2.60} },
  "Варна":      { colors: 30, prices: {10: 2.05, 15: 2.20, 20: 2.35, 25: 2.55, 30: 2.75} },
  "Софт":       { colors: 16, prices: {10: 2.90, 15: 3.13, 20: 3.35, 25: 3.60, 30: 3.85} },
  "Нью Краш":   { colors: 25, prices: {10: 2.90, 15: 3.13, 20: 3.35, 25: 3.60, 30: 3.85} },
  "Брэндли":    { colors: 20, prices: {10: 3.10, 15: 3.35, 20: 3.60, 25: 3.88, 30: 4.15} },
  "Элиза":      { colors: 8,  prices: {10: 3.45, 15: 3.73, 20: 4.00, 25: 4.30, 30: 4.60} },
  "София":      { colors: 10, prices: {10: 3.85, 15: 4.15, 20: 4.45, 25: 4.80, 30: 5.15} },
  "Агата":      { colors: 8,  prices: {10: 4.00, 15: 4.33, 20: 4.65, 25: 5.00, 30: 5.35} },
  "Браво":      { colors: 10, prices: {10: 4.20, 15: 4.53, 20: 4.85, 25: 5.23, 30: 5.60} },
  "Руби":       { colors: '1-8, 10, 13-18', prices: {10: 4.20, 15: 4.53, 20: 4.85, 25: 5.23, 30: 5.60} },
  "Стар":       { colors: 18, prices: {10: 4.30, 15: 4.63, 20: 4.95, 25: 5.33, 30: 5.70} },
  "Borz":       { colors: 16, prices: {10: 4.35, 15: 4.68, 20: 5.00, 25: 5.38, 30: 5.75} },
  "Lintera":    { colors: 8,  prices: {10: 4.50, 15: 4.85, 20: 5.20, 25: 5.60, 30: 6.00} }
};

var H_CLIENTS = ['ID Клиента','Дата след. звонка','Город','Организация','Телефон','Посл. контакт','Класс клиента','Индикатор здоровья','Баланс ($)','Менеджер','Заметки','Дата скрытия истории','ДОСЬЕ (JSON)','Стадия','Лимит кредита ($)','Отсрочка (дн.)','Создан'];
var H_FIN = ['ID Клиента','Дата','Расход','Приход','Сумма (RUB)','Курс','Заметки','Товары (JSON)','№ документа','Статус','Тип','Срок оплаты','ID операции','Автор','Связанная операция','Резерв до','Срок резерва задал','Напоминание о резерве'];
var H_STOCK = ['Коллекция','Цвет','Остаток (п.м.)','Остаток (рул.)','Посл. обновление','Кто обновил','Комментарий','Мин. остаток (п.м.)'];
var H_DEM = ['ID Запроса','Дата','ID Клиента','Клиент','Менеджер','Коллекция','Цвет','Запрошено (п.м.)','Было доступно (п.м.)','Дефицит (п.м.)','Статус','Комментарий','ID операции'];
var H_CONT = ['ID Контейнера','Номер / Партия','Дата отправки (Китай)','Расчетная дата (ETA)','Статус этапа','Спецификация (JSON)','Краткое описание груза','Дата приемки на склад','Кто обновил'];
var H_COST = ['Коллекция','Себестоимость КЭШ ($/п.м.)','Себестоимость БЕЗНАЛ ($/п.м.)','Обновлено','Закупка фабрика ($/п.м.)','Доставка+пошлина ($/п.м.)'];
var H_PRICE = ['Коллекция','Цветов','Прайс 10','Прайс 15','Прайс 20','Прайс 25','Прайс 30'];
var H_ACT = ['ID клиента','Дата и время','Тип','Результат','Текст','Менеджер','Срок','Статус','ID'];
var H_HIST = ['ID Клиента','Дата и Время','Действие / Изменение','Менеджер'];
var H_SET = ['Ключ','Значение','Описание'];

var SETTING_DEFAULTS = {
  company_name: ['RAYES', 'Название продавца (для накладной и УПД)'],
  company_inn: ['', 'ИНН продавца'],
  company_kpp: ['', 'КПП продавца'],
  company_ogrn: ['', 'ОГРН / ОГРНИП продавца'],
  company_address: ['', 'Юридический адрес продавца'],
  bank_name: ['', 'Банк продавца'],
  bank_bik: ['', 'БИК'],
  bank_account: ['', 'Расчётный счёт'],
  bank_corr: ['', 'Корр. счёт'],
  director: ['', 'Руководитель (подпись)'],
  accountant: ['', 'Главный бухгалтер (подпись)'],
  vat_rate: ['0', 'Ставка НДС в УПД, %: 0 = без НДС, 10, 20'],
  default_credit_limit: ['10000', 'Лимит кредита по умолчанию, $ (0 = только предоплата)'],
  default_terms_days: ['14', 'Отсрочка платежа по умолчанию, дней'],
  target_revenue: ['25000', 'Месячная цель по выручке, $'],
  min_stock_m: ['90', 'Минимальный остаток по позиции по умолчанию, п.м.'],
  sleeping_days: ['60', 'Через сколько дней без заказов клиент считается «спящим»'],
  usd_rate: ['92.5', 'Курс ₽ за $1 по умолчанию'],
  doc_prefix: ['RP', 'Префикс номера документов'],
  manager_ship: ['нет', 'Отгрузка менеджером по умолчанию (для тех, у кого в «Доступах» столбец N «Отгрузка» пуст). «нет» = только склад и Админ (рекомендуется)'],
  reserve_days: ['7', 'Срок резерва по умолчанию, дней (за день до конца — задача менеджеру, по окончании резерв снимается)'],
  error_email: ['nasda13081990@gmail.com', 'Почта для писем об ошибках сервера (не чаще раза в 30 минут на одну ошибку)'],
  debt_reminder_tpl: ['Здравствуйте, {name}! Напоминаем, что на {date} по нашим документам задолженность перед {company} составляет {debt}.\\n{list}\\nПросим оплатить{until}. {requisites}Если оплата уже произведена — пришлите, пожалуйста, платёжное поручение. Спасибо!', 'Текст напоминания о долге. Подстановки: {name} {company} {date} {debt} {overdue} {list} {until} {requisites}; перенос строки — \\n'],
  require_scan: ['нет', 'Отгрузка ТОЛЬКО по сканеру рулонов (включите, когда весь склад заведён по рулонам)'],
  ship_tolerance_pct: ['3', 'Допуск между метражом заказа и отсканированным, % (фактический метраж пересчитывает сумму)'],
  roll_basis: ['нетто', 'Учётный метраж рулона: «нетто» (брутто − вычет, рекомендуется) или «брутто»'],
  barcode_prefix: ['299', 'Префикс штрихкода рулона (3 цифры; 200–299 — внутренний диапазон EAN-13)'],
  std_roll_m: ['50', 'Стандартная длина рулона, п.м. (для расчёта заявок до фактической отгрузки; точный метраж вносит склад)'],
  label_w_mm: ['58', 'Ширина этикетки, мм'],
  label_h_mm: ['40', 'Высота этикетки, мм'],
  test_mode: ['нет', 'Тестовые данные: «да» включает генератор (только на КОПИИ таблицы!)'],
  tfa_roles: ['', 'Вход с кодом в Telegram обязателен для ролей: owner, engineer, admin, manager, warehouse (через запятую). Меняют Собственник/Инженер в приложении: «Настройки» → «Система». АВАРИЙНО (Telegram недоступен): очистите это поле здесь, в таблице — код перестанет спрашиваться сразу.']
};

// -------------------------------------------------------------------------
// Точки входа
// -------------------------------------------------------------------------
function doGet() {
  resetX_();
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Rayes · Systema')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  html.addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return html;
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('⚙️ Systema')
    .addItem('Открыть систему', 'showApp')
    .addItem('Подготовить листы (первый запуск)', 'setupSheets')
    .addItem('Роли: выпадающий список в «Доступах»', 'setupAccessSheet')
    .addSeparator()
    .addItem('Сделать резервную копию сейчас', 'backupSpreadsheet')
    .addItem('Включить расписание (копия 03:00, резервы 07:00)', 'setupDailyBackup')
    .addSeparator()
    .addItem('🔒 Закрыть систему для сотрудников', 'lockSystemMenu')
    .addItem('🔓 Открыть систему', 'unlockSystemMenu')
    .addSeparator()
    .addItem('🔢 Обнулить нумерацию документов', 'resetDocCounterMenu')
    .addSeparator()
    .addItem('Архив закрытого года…', 'archiveYearMenu')
    .addToUi();
}

// Простой триггер: правка листов «Доступы», «Настройки», «Прайс» вручную сразу сбрасывает кэш —
// удалённый из «Доступов» сотрудник теряет доступ со следующего действия.
function onEdit(e) {
  try {
    var n = lower_(e && e.range && e.range.getSheet().getName());
    var keys = { 'доступы': 'users', 'настройки': 'settings', 'прайс': 'catalog' };
    if (keys[n]) CacheService.getScriptCache().remove(keys[n]);
  } catch (x) {}
}

// Служебные функции (меню, расписание) не должны запускаться со страницы через google.script.run.
// 1) Меню таблицы: окно таблицы доступно (SpreadsheetApp.getUi()), а меню видят только те, у кого есть
//    доступ к таблице, — Собственник и Инженер. Со страницы приложения getUi() всегда выбрасывает ошибку.
// 2) Редактор Apps Script: запускает сам владелец — активный и действующий пользователь совпадают.
// Почту активного пользователя Google отдаёт не всегда (поэтому одной проверки по почте мало).
function ownerOnly_() {
  try { SpreadsheetApp.getUi(); return; } catch (e) {}
  var a = '', ef = '';
  try { a = Session.getActiveUser().getEmail(); ef = Session.getEffectiveUser().getEmail(); } catch (e) {}
  if (a && a === ef) return;
  fail_('Эта функция запускается только из меню таблицы «⚙️ Systema» или из редактора Apps Script.');
}
function fromTrigger_(e) {
  var uid = e && e.triggerUid;
  return !!uid && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === String(uid); });
}

// Плановые задачи: вызываются только расписанием
function cronBackup(e) {
  if (!fromTrigger_(e)) fail_('Запускается только по расписанию.');
  try { backupNow_(); } catch (x) { reportError_(x, 'автокопия'); throw x; }
}
function cronReserves(e) {
  if (!fromTrigger_(e)) fail_('Запускается только по расписанию.');
  try { resetX_(); withLock_(function () { reserveJob_(); }); bumpData_(); } catch (x) { reportError_(x, 'резервы по сроку'); throw x; }
  try { resetX_(); callsDigest_(); } catch (x2) { reportError_(x2, 'Telegram: утренняя сводка'); }
}

// Резервная копия всей таблицы в папку «Systema Резервные копии» на Диске; хранятся последние 30 копий.
function backupSpreadsheet() {
  ownerOnly_();
  var name = backupNow_();
  try { SpreadsheetApp.getUi().alert('Копия создана: ' + name); } catch (e) {}
  return name;
}
function backupNow_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var it = DriveApp.getFoldersByName('Systema Резервные копии');
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder('Systema Резервные копии');
  var name = ss.getName() + ' — копия ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH-mm');
  DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
  var files = [], fi = folder.getFiles();
  var mine = ss.getName() + ' — копия ';   // считаем только копии ЭТОЙ таблицы (копии тестовой таблицы не вытесняют рабочие)
  while (fi.hasNext()) { var fx = fi.next(); if (fx.getName().indexOf(mine) === 0) files.push(fx); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(30).forEach(function (f) { f.setTrashed(true); });
  try { backupXlsx_(ss, name); } catch (e) { reportError_(e, 'копия Excel'); }
  return name;
}
// Копия в формате Excel (.xlsx) в папке «Systema Резервные копии (Excel)», последние 30.
// Google Диск для компьютера синхронизирует таблицы Google только ярлыками (.gsheet) — без интернета их не открыть.
// Файл .xlsx синхронизируется настоящим файлом и открывается на компьютере без Google.
function backupXlsx_(ss, name) {
  var it = DriveApp.getFoldersByName('Systema Резервные копии (Excel)');
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder('Systema Резервные копии (Excel)');
  var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('экспорт в Excel: ответ ' + res.getResponseCode());
  folder.createFile(res.getBlob().setName(name + '.xlsx'));
  var mine = ss.getName() + ' — копия ', files = [], fi = folder.getFiles();
  while (fi.hasNext()) { var fx = fi.next(); if (fx.getName().indexOf(mine) === 0) files.push(fx); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(30).forEach(function (f) { f.setTrashed(true); });
}
function setupDailyBackup() {
  ownerOnly_();
  var old = ['backupSpreadsheet', 'cronBackup', 'cronReserves'];
  ScriptApp.getProjectTriggers().forEach(function (t) { if (old.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('cronBackup').timeBased().everyDays(1).atHour(3).create();
  ScriptApp.newTrigger('cronReserves').timeBased().everyDays(1).atHour(7).create();
  try { SpreadsheetApp.getUi().alert('Расписание включено:\n• резервная копия около 03:00 (папка «Systema Резервные копии», хранятся последние 30);\n• около 07:00 — напоминания о резервах, которые истекают завтра, и снятие истёкших резервов.'); } catch (e) {}
}

function showApp() {
  var html = HtmlService.createHtmlOutputFromFile('Index').setWidth(1480).setHeight(940);
  SpreadsheetApp.getUi().showModalDialog(html, 'Systema');
}

function setupSheets() {
  ownerOnly_();
  resetX_(); X_.force = true; bumpData_();
  ensureSheet_('Клиенты', H_CLIENTS);
  ensureSheet_('Финансы', H_FIN);
  ensureSheet_('Склад', H_STOCK);
  ensureSheet_('Потребности', H_DEM);
  ensureSheet_('Контейнеры', H_CONT);
  ensureSheet_('История', H_HIST);
  ensureSheet_('Активность', H_ACT);
  ensureSheet_('Рулоны', H_ROLL);
  getCatalog_();
  getCostsMap_();
  getSettings_();
  CacheService.getScriptCache().removeAll(['users', 'catalog', 'settings']);
  try { SpreadsheetApp.getUi().alert('Листы подготовлены. Лист «Доступы»: логин, пароль, имя, роль. Роль выбирается из выпадающего списка (меню «Роли: выпадающий список в «Доступах»»).'); } catch (e) {}
}

// -------------------------------------------------------------------------
// Базовые помощники
// -------------------------------------------------------------------------
function tz_() { return Session.getScriptTimeZone(); }
// Кэш в пределах одного вызова сервера: таблица, список листов, проверка заголовков, чтения данных
var X_ = { ss: null, names: null, sh: {}, hdr: {}, force: false }, RM_ = null, HDR_VER = 'v7';
function resetX_() { X_ = { ss: null, names: null, sh: {}, hdr: {}, force: false }; RM_ = null; }
function rm_(k, fn) { if (!RM_) return fn(); if (!RM_[k]) RM_[k] = fn(); return RM_[k]; }
function ss_() { return X_.ss || (X_.ss = SpreadsheetApp.getActiveSpreadsheet()); }
function lower_(s) { return String(s || '').toLowerCase().trim(); }
function num_(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function r4_(n) { return Math.round((Number(n) || 0) * 10000) / 10000; }
function stdRoll_() { var v = num_(getSettings_().std_roll_m); return v > 0 ? v : STD_ROLL; }
function r1_(n) { return Math.round((Number(n) || 0) * 10) / 10; }
function iso_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function todayIso_() { return iso_(new Date()); }
function stamp_() { return Utilities.formatDate(new Date(), tz_(), 'dd.MM.yyyy HH:mm'); }
function addDaysIso_(isoStr, n) { return iso_(new Date(parseDate_(isoStr) + n * 86400000)); }
function fail_(msg, code) { var e = new Error(msg); e.user = true; if (code) e.code = code; throw e; }   // e.user — понятная пользователю ошибка, инженеру не пишем

function str_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    return iso_(v);
  }
  return String(v);
}

function parseDate_(s) {
  if (!s) return 0;
  var t = String(s).trim();
  var m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0).getTime();
  m = t.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12, 0, 0).getTime();
  var d = new Date(t);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function digits_(s) { return String(s || '').replace(/\D/g, ''); }

function findSheet_(name) {
  var t = lower_(name);
  if (X_.sh[t]) return X_.sh[t];
  if (!X_.names) { X_.names = ss_().getSheets().map(function (s) { return { t: lower_(s.getName()), s: s }; }); }
  for (var i = 0; i < X_.names.length; i++) if (X_.names[i].t === t) { X_.sh[t] = X_.names[i].s; return X_.sh[t]; }
  return null;
}

function ensureSheet_(name, headers) {
  var s = findSheet_(name);
  if (!s) {
    s = ss_().insertSheet(name);
    s.appendRow(headers);
    s.setFrozenRows(1);
    X_.sh[lower_(name)] = s;
    if (X_.names) X_.names.push({ t: lower_(name), s: s });
    return s;
  }
  // проверка заголовков — раз в 6 часов (иначе это 2–3 лишних обращения к таблице на каждое чтение)
  var hk = 'hdr_' + HDR_VER + '_' + lower_(name).replace(/[^a-z0-9а-я]/g, '').slice(0, 30), cache = null;
  if (!X_.force) {
    if (X_.hdr[hk]) return s;
    try { cache = CacheService.getScriptCache(); if (cache.get(hk)) { X_.hdr[hk] = 1; return s; } } catch (e) {}
  }
  if (s.getMaxColumns() < headers.length) s.insertColumnsAfter(s.getMaxColumns(), headers.length - s.getMaxColumns());
  var cur = s.getRange(1, 1, 1, headers.length).getValues()[0];
  for (var i = 0; i < headers.length; i++) if (!cur[i]) s.getRange(1, i + 1).setValue(headers[i]);
  X_.hdr[hk] = 1;
  try { (cache || CacheService.getScriptCache()).put(hk, '1', 21600); } catch (e) {}
  return s;
}

// Кэш данных листов (только при загрузке интерфейса): 90 секунд, сбрасывается любой записью через систему.
// Ручные правки в самой таблице видны в интерфейсе максимум через 90 секунд.
function nameOf_(sh) {
  if (!X_.names) return null;
  for (var i = 0; i < X_.names.length; i++) if (X_.names[i].s === sh) return X_.names[i].t;
  return null;
}
function dataVer_() {
  if (X_.dv) return X_.dv;
  var c = CacheService.getScriptCache(), v = c.get('dv');
  if (!v) { v = String(Date.now() % 1000000000); c.put('dv', v, 21600); }
  return (X_.dv = v);
}
function bumpData_() {
  try { CacheService.getScriptCache().put('dv', String(Date.now() % 1000000000) + String(Math.floor(Math.random() * 1000)), 21600); X_.dv = null; } catch (e) {}
}
function readBody_(sh, cols) {
  var ck = null, cache = null, nm = RM_ ? nameOf_(sh) : null;
  if (nm) {
    try {
      ck = 'dc_' + dataVer_() + '_' + nm.replace(/[^a-z0-9а-я]/g, '').slice(0, 24) + '_' + cols;
      cache = CacheService.getScriptCache();
      var meta = cache.get(ck);
      if (meta !== null && meta !== undefined) {
        var cnt = Number(meta);
        if (cnt === 0) return [];
        var keys = [];
        for (var i = 0; i < cnt; i++) keys.push(ck + '_' + i);
        var got = cache.getAll(keys), parts = [], ok = true;
        keys.forEach(function (k) { if (got[k] === undefined || got[k] === null) ok = false; else parts.push(got[k]); });
        if (ok) return JSON.parse(parts.join(''));
      }
    } catch (e) { ck = ck || null; }
  }
  var n = sh.getLastRow() - 1, vals = n > 0 ? sh.getRange(2, 1, n, cols).getValues() : [];
  if (ck && cache) {
    try {
      var rows = vals.map(function (r) { return r.map(function (x) { return Object.prototype.toString.call(x) === '[object Date]' ? str_(x) : x; }); });
      var js = JSON.stringify(rows), CH = 40000, m = vals.length ? Math.ceil(js.length / CH) : 0;
      if (m <= 40) {
        var obj = {};
        for (var j = 0; j < m; j++) obj[ck + '_' + j] = js.substr(j * CH, CH);
        obj[ck] = String(m);
        cache.putAll(obj, 90);
      }
    } catch (e2) {}
  }
  return vals;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) fail_('Система занята другим действием — повторите через несколько секунд.', 'BUSY');
  try { var res = fn(); SpreadsheetApp.flush(); return res; } finally { lock.releaseLock(); }
}

// Письмо инженеру о непредвиденной ошибке. Одна и та же ошибка — не чаще раза в 30 минут; не ломает основную работу.
function reportError_(e, context) {
  try {
    if (e && e.user) return;
    var msg = (e && e.message) ? e.message : String(e), cache = CacheService.getScriptCache();
    var key = 'err_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(context) + '|' + msg)).slice(0, 22);
    if (cache.get(key)) return;
    cache.put(key, '1', 1800);
    var to = '';
    try { to = String(getSettings_().error_email || '').trim(); } catch (x) {}
    if (!to) to = SETTING_DEFAULTS.error_email[0];
    if (MailApp.getRemainingDailyQuota() < 3) return;
    MailApp.sendEmail(to, 'Systema: ошибка — ' + String(context).slice(0, 80),
      'Когда: ' + stamp_() + '\nГде: ' + context + '\nОшибка: ' + msg + '\n\n' + String((e && e.stack) || '').slice(0, 3000));
  } catch (x) {}
}

function api_(token, opts, fn) {
  try {
    resetX_();
    var user = requireUser_(token, opts);
    if (opts && opts.admin && user.role !== 'admin') return { error: 'Доступно только Администратору.' };
    if (opts && opts.roles && opts.roles.indexOf(user.role) < 0) return { error: 'Эта операция недоступна для вашей роли.' };
    if (user.role === 'warehouse' && !(opts && opts.wh)) return { error: 'Эта операция недоступна для роли «Склад».' };
    if (opts && opts.lock) { try { return withLock_(function () { return fn(user); }); } finally { bumpData_(); } }
    return fn(user);
  } catch (e) {
    if (!(e && e.user)) reportError_(e, ((e && e.stack) || '').split('\n').slice(1, 3).join(' ').replace(/\s+/g, ' ').trim() || 'сервер');
    return { error: (e && e.user) ? e.message : 'Ошибка сервера: ' + ((e && e.message) || String(e)) + '. Инженер получил уведомление.', code: e && e.code };
  }
}

function parseItems_(json) {
  try { var a = JSON.parse(json || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}

function addHistory_(id, note, who) {
  var h = ensureSheet_('История', H_HIST);
  h.appendRow([id, stamp_(), note, who]);
}

function fmt_(n) {
  var s = (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return s.join(',');
}

function esc_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// -------------------------------------------------------------------------
// Настройки, прайс, себестоимость
// -------------------------------------------------------------------------
function getSettings_() {
  var cache = CacheService.getScriptCache(), c = cache.get('settings');
  if (c) return JSON.parse(c);
  var sh = ensureSheet_('Настройки', H_SET);
  var data = readBody_(sh, 3), map = {}, have = {};
  data.forEach(function (r) { var k = str_(r[0]).trim(); if (k) { map[k] = str_(r[1]); have[k] = true; } });
  var add = [];
  for (var k in SETTING_DEFAULTS) {
    if (!have[k]) { map[k] = SETTING_DEFAULTS[k][0]; add.push([k, SETTING_DEFAULTS[k][0], SETTING_DEFAULTS[k][1]]); }
  }
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
  cache.put('settings', JSON.stringify(map), 300);
  return map;
}

function saveSettings(token, obj) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var sh = ensureSheet_('Настройки', H_SET);
    getSettings_();
    var data = readBody_(sh, 3);
    obj = obj || {};
    for (var k in obj) {
      if (!SETTING_DEFAULTS[k]) continue;
      if (k === 'tfa_roles') continue;   // вход с кодом — только через «Система» (Собственник / Инженер)
      var found = false;
      for (var i = 0; i < data.length; i++) {
        if (str_(data[i][0]).trim() === k) { sh.getRange(i + 2, 2).setValue(String(obj[k])); found = true; break; }
      }
      if (!found) sh.appendRow([k, String(obj[k]), SETTING_DEFAULTS[k][1]]);
    }
    CacheService.getScriptCache().remove('settings');
    addHistory_('НАСТРОЙКИ', '⚙️ Обновлены настройки компании/параметры', user.name);
    return { success: true, msg: '✅ Настройки сохранены', settings: publicSettings_(getSettings_()) };
  });
}

function publicSettings_(s) {
  return {
    company_name: s.company_name, vat_rate: s.vat_rate, default_credit_limit: s.default_credit_limit,
    default_terms_days: s.default_terms_days, target_revenue: s.target_revenue, min_stock_m: s.min_stock_m,
    sleeping_days: s.sleeping_days, usd_rate: s.usd_rate, test_mode: s.test_mode, doc_prefix: s.doc_prefix,
    manager_ship: s.manager_ship, require_scan: s.require_scan, ship_tolerance_pct: s.ship_tolerance_pct, roll_basis: s.roll_basis, std_roll_m: s.std_roll_m, label_w_mm: s.label_w_mm, label_h_mm: s.label_h_mm
  };
}

function adminSettings_(s) {
  var o = {};
  for (var k in SETTING_DEFAULTS) o[k] = s[k] !== undefined ? s[k] : SETTING_DEFAULTS[k][0];
  return o;
}

// Цвета коллекции: число N (= цвета 1…N) или список «1-8, 10, 13-18» (снятые с производства номера просто не указываются)
function parseColorList_(v) {
  var t = String(v === null || v === undefined ? '' : v).trim(), out = {};
  if (/^\d+$/.test(t)) { var n = parseInt(t, 10); for (var i = 1; i <= n; i++) out[i] = 1; }
  else t.split(/[,;\s]+/).forEach(function (part) {
    var m = part.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (m) { for (var j = parseInt(m[1], 10); j <= parseInt(m[2], 10) && j < 1000; j++) out[j] = 1; }
    else if (/^\d+$/.test(part)) out[parseInt(part, 10)] = 1;
  });
  return Object.keys(out).map(Number).filter(function (x) { return x >= 1; }).sort(function (a, b) { return a - b; });
}
function colorListText_(list) {
  var contiguous = list.length && list[0] === 1 && list[list.length - 1] === list.length;
  if (contiguous) return String(list.length);
  var out = [], i = 0;
  while (i < list.length) { var a = list[i], b = a; while (list[i + 1] === b + 1) { i++; b = list[i]; } out.push(a === b ? String(a) : a + '-' + b); i++; }
  return out.join(', ');
}
function hasColor_(c, color) { color = parseInt(color, 10); return !!c && (c.list ? c.list.indexOf(color) >= 0 : (color >= 1 && color <= c.colors)); }
function colorsHint_(c) { return c.list ? colorListText_(c.list).replace(/^(\d+)$/, '1–$1') : '1–' + c.colors; }

function getCatalog_() {
  var cache = CacheService.getScriptCache(), c = cache.get('catalog');
  if (c) return JSON.parse(c);
  var sh = ensureSheet_('Прайс', H_PRICE);
  if (sh.getLastRow() < 2) {
    var rows = [];
    for (var k in DEFAULT_FABRICS) {
      var f = DEFAULT_FABRICS[k];
      rows.push([k, String(f.colors), f.prices[10], f.prices[15], f.prices[20], f.prices[25], f.prices[30]]);
    }
    sh.getRange(2, 1, rows.length, 7).setValues(rows);
  }
  var data = readBody_(sh, 7), cat = {};
  data.forEach(function (r) {
    var name = str_(r[0]).trim();
    if (!name) return;
    var cl = parseColorList_(r[1]); if (!cl.length) cl = [1];
    cat[name] = { colors: cl[cl.length - 1], list: cl, colorsText: colorListText_(cl), prices: { 10: num_(r[2]), 15: num_(r[3]), 20: num_(r[4]), 25: num_(r[5]), 30: num_(r[6]) } };
  });
  cache.put('catalog', JSON.stringify(cat), 300);
  return cat;
}

function savePriceList(token, rows) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!rows || !rows.length) fail_('Прайс-лист пуст.');
    var out = [], seen = {};
    rows.forEach(function (r, i) {
      var name = String(r.name || '').trim();
      if (!name) fail_('Строка ' + (i + 1) + ': пустое название коллекции.');
      if (seen[name]) fail_('Коллекция «' + name + '» указана дважды.');
      seen[name] = true;
      var cl = parseColorList_(r.colors);
      if (!cl.length) fail_('«' + name + '»: укажите цвета — число (например 15) или список (например 1-8, 10, 13-18).');
      var colors = colorListText_(cl);
      var p = [num_(r.p10), num_(r.p15), num_(r.p20), num_(r.p25), num_(r.p30)];
      p.forEach(function (x) { if (!(x > 0)) fail_('«' + name + '»: все цены должны быть больше 0.'); });
      out.push([name, colors, p[0], p[1], p[2], p[3], p[4]]);
    });
    var sh = ensureSheet_('Прайс', H_PRICE);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
    sh.getRange(2, 1, out.length, 7).setValues(out);
    CacheService.getScriptCache().remove('catalog');
    addHistory_('СЕБЕСТОИМОСТЬ', '💲 Обновлён прайс-лист (' + out.length + ' коллекций)', user.name);
    return { success: true, msg: '✅ Прайс-лист сохранён', catalog: getCatalog_() };
  });
}

function getCostsMap_() {
  var cat = getCatalog_();
  var sh = ensureSheet_('Себестоимость', H_COST);
  if (sh.getLastRow() < 2) {
    var rows = [], now = stamp_();
    for (var k in cat) rows.push([k, r2_(cat[k].prices[10] * 0.9), r2_(cat[k].prices[10] * 0.9), now, 0, 0]);
    if (rows.length) sh.getRange(2, 1, rows.length, 6).setValues(rows);
  }
  var map = {};
  for (var c in cat) map[c] = { cash: r2_(cat[c].prices[10] * 0.9), cashless: r2_(cat[c].prices[10] * 0.9), factory: 0, logistics: 0, real: 0 };
  readBody_(sh, 6).forEach(function (r) {
    var name = str_(r[0]).trim();
    if (!name || !map[name]) return;
    var a = num_(r[1]), b = num_(r[2]), f = num_(r[4]), l = num_(r[5]);
    if (a > 0) map[name].cash = r2_(a);
    if (b > 0) map[name].cashless = r2_(b);
    map[name].factory = r2_(f); map[name].logistics = r2_(l);
    map[name].real = (f + l) > 0 ? r2_(f + l) : 0;
  });
  return map;
}

// Закупочная стоимость всем позициям: Прайс 10 минус 10% (и для нала, и для безнала). Временное правило, пока нет реальных закупочных цен.
function writeDefaultCosts_() {
  var cat = getCatalog_(), sh = ensureSheet_('Себестоимость', H_COST), rows = [], now = stamp_();
  for (var k in cat) { var c = r2_(cat[k].prices[10] * 0.9); rows.push([k, c, c, now, 0, 0]); }
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 6).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 6).setValues(rows);
  return rows.length;
}
function fillDefaultCosts(token) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!isFull_(user)) fail_('Себестоимость доступна Собственнику и Инженеру-программисту.', 'ACCESS');
    var n = writeDefaultCosts_();
    addHistory_('СЕБЕСТОИМОСТЬ', '⚙️ Закупочная стоимость всех позиций = Прайс 10 − 10% (' + n + ' коллекций)', user.name);
    return { success: true, msg: '✅ Закупка проставлена: Прайс 10 − 10% для ' + n + ' коллекций.', costs: getCostsMap_() };
  });
}
// Один раз при первом входе админа после обновления: проставить закупку = Прайс 10 − 10% (только если вручную ничего не вводили)
function migrateCostsOnce_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('costs_p10_90')) return;
  withLock_(function () {
    if (p.getProperty('costs_p10_90')) return;
    var sh = ensureSheet_('Себестоимость', H_COST), manual = false;
    readBody_(sh, 6).forEach(function (r) { if (num_(r[4]) > 0 || num_(r[5]) > 0) manual = true; });
    if (!manual) { writeDefaultCosts_(); addHistory_('СЕБЕСТОИМОСТЬ', '⚙️ Автоматически: закупка всех позиций = Прайс 10 − 10%', 'Система'); }
    p.setProperty('costs_p10_90', '1');
  });
}

function saveCosts(token, obj) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!isFull_(user)) fail_('Себестоимость доступна Собственнику и Инженеру-программисту.', 'ACCESS');
    var cat = getCatalog_();
    var sh = ensureSheet_('Себестоимость', H_COST);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 6).clearContent();
    var rows = [], now = stamp_();
    for (var k in cat) {
      var it = (obj && obj[k]) || {};
      rows.push([k, r2_(num_(it.cash) || cat[k].prices[10] * 0.9), r2_(num_(it.cashless) || cat[k].prices[10] * 0.9), now, r2_(num_(it.factory)), r2_(num_(it.logistics))]);
    }
    if (rows.length) sh.getRange(2, 1, rows.length, 6).setValues(rows);
    addHistory_('СЕБЕСТОИМОСТЬ', '⚙️ Обновлена себестоимость тканей', user.name);
    return { success: true, msg: '✅ Себестоимость сохранена. Маржа пересчитана.', costs: getCostsMap_() };
  });
}

function costUnit_(info, isCashless) {
  if (info.real > 0) return info.real;
  return isCashless ? info.cashless : info.cash;
}

// -------------------------------------------------------------------------
// Пользователи, пароли, сессии
// -------------------------------------------------------------------------
var OWNER_WORDS = ['собственник', 'владелец', 'owner'];
var ENGINEER_WORDS = ['инженер-программист', 'инженер программист', 'инженер', 'программист', 'engineer', 'developer', 'создатель'];
// Должность для отображения (права те же, что у роли)
function roleTitle_(raw, role) {
  var r = lower_(raw);
  if (OWNER_WORDS.indexOf(r) >= 0) return 'Собственник';
  if (ENGINEER_WORDS.indexOf(r) >= 0) return 'Инженер-программист';
  return role === 'admin' ? 'Администратор' : role === 'warehouse' ? 'Заведующий складом' : role === 'manager' ? 'Менеджер' : 'Роль не назначена';
}
// Собственник и Инженер-программист: полные права, в т.ч. аналитика, журнал, удаление контейнеров
function isFull_(u) { return !!u && (u.roleKey === 'owner' || u.roleKey === 'engineer'); }
function roleKey_(raw, role) {
  var r = lower_(raw);
  if (OWNER_WORDS.indexOf(r) >= 0) return 'owner';
  if (ENGINEER_WORDS.indexOf(r) >= 0) return 'engineer';
  return role;
}

// Неизвестная или пустая роль = НЕТ доступа (раньше по умолчанию давался «Менеджер»).
function normalizeRole_(raw) {
  var r = lower_(raw).replace(/\s+/g, ' ').replace(/ё/g, 'е');
  if (r === 'admin' || r === 'админ' || r === 'администратор' || r === 'руководитель' || r === 'директор') return 'admin';
  if (OWNER_WORDS.indexOf(r) >= 0 || ENGINEER_WORDS.indexOf(r) >= 0) return 'admin';   // Собственник и Инженер-программист — полные права
  if (r === 'warehouse' || r === 'склад' || r === 'кладовщик' || r === 'завсклад' || r === 'заведующий складом' || r === 'заведующий') return 'warehouse';
  if (r === 'manager' || r === 'менеджер') return 'manager';
  return '';
}
function roleLabel_(key) { return ROLE_LABELS[key] || ''; }

function userFromRow_(r, rowNum) {
  var rawLogin = str_(r[0]).trim(), rawName = str_(r[2]).trim(), rawFio = str_(r[5]).trim(), rawEmail = str_(r[6]).trim();
  if (!(rawLogin || rawName || rawFio || rawEmail)) return null;
  var common = str_(r[8]);
  return {
    row: rowNum,
    login: lower_(rawLogin || rawName || rawEmail || rawFio),
    rawLogin: rawLogin,
    name: rawName || rawFio || rawLogin || 'Сотрудник',
    role: normalizeRole_(r[3]), title: roleTitle_(r[3], normalizeRole_(r[3])), roleKey: roleKey_(r[3], normalizeRole_(r[3])),
    lang: (str_(r[4]) || 'RU').toUpperCase().trim(),
    fio: rawFio, email: rawEmail, phone: str_(r[7]),
    wa: common, tg: str_(r[9]) || common, max: str_(r[10]) || common,
    pass: str_(r[1]).trim(),
    ship: lower_(r[13]) === 'да' ? true : lower_(r[13]) === 'нет' ? false : null,
    blocked: str_(r[14]).trim(),   // O: «Доступ закрыт» — пусто = открыт
    plan: num_(r[15]),             // P: личный план в месяц, $
    tgChat: str_(r[16]).trim(),    // Q: Telegram chat id (привязка из профиля)   // N: «Отгрузка» для менеджера; пусто = общая настройка (L, M заняты: ID устройства, доступ вне времени)
    keys: [rawLogin, rawName, rawFio, rawEmail].filter(Boolean).map(lower_)
  };
}

function loadUsers_() {
  var cache = CacheService.getScriptCache(), c = cache.get('users');
  if (c) return JSON.parse(c);
  var sh = findSheet_('Доступы');
  if (!sh) fail_('В таблице не найден лист «Доступы»!');
  var data = sh.getDataRange().getValues(), list = [];
  for (var i = 1; i < data.length; i++) { var u = userFromRow_(data[i], i + 1); if (u) list.push(u); }
  cache.put('users', JSON.stringify(list), 300);
  return list;
}

function findUser_(q) {
  q = lower_(q);
  if (!q) return null;
  var list = loadUsers_();
  for (var i = 0; i < list.length; i++) if (list[i].keys.indexOf(q) >= 0 || list[i].login === q) return list[i];
  return null;
}

function publicUser_(u) {
  return { login: u.login, name: u.name, role: u.role, roleKey: u.roleKey || u.role, title: u.title || roleTitle_('', u.role), lang: u.lang, fio: u.fio, email: u.email, phone: u.phone, wa: u.wa, tg: u.tg, max: u.max, ship: u.ship, full: isFull_(u) };
}

function hashPass_(pass, salt) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pass, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

// h2: 300 раундов SHA-256 — подбор пароля по украденной копии листа в сотни раз медленнее
function hashPass2_(pass, salt) {
  var h = salt;
  for (var i = 0; i < 300; i++) h = hashPass_(pass + ':' + i, salt + ':' + h);
  return h;
}
function makeHash_(pass) {
  var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  return 'h2$' + salt + '$' + hashPass2_(pass, salt);
}

function checkPass_(stored, input) {
  if (!stored) return false;
  if (stored.indexOf('h2$') === 0) { var q = stored.split('$'); return q.length === 3 && hashPass2_(String(input), q[1]) === q[2]; }
  if (stored.indexOf('h$') === 0) {
    var p = stored.split('$');
    return p.length === 3 && hashPass_(input, p[1]) === p[2];
  }
  return stored === String(input);
}

function login(loginInput, passwordInput, deviceId, ua) {
  try {
    resetX_();
    var q = lower_(loginInput), pass = String(passwordInput || '');
    if (!q) return { error: 'Введите логин.' };
    var cache = CacheService.getScriptCache();
    var fk = 'f_' + q.replace(/[^a-z0-9а-я]/g, '').slice(0, 40);
    var fails = num_(cache.get(fk));
    if (fails >= 5) return { error: 'Слишком много неудачных попыток. Вход для этого логина закрыт на 15 минут.' };
    var u = findUser_(q);
    if (!u || !u.pass || !checkPass_(u.pass, pass)) {
      cache.put(fk, String(fails + 1), 900);
      return { error: fails + 1 >= 5 ? 'Неверный пароль. Вход для этого логина закрыт на 15 минут.' : 'Неверный логин или пароль.' };
    }
    cache.remove(fk);
    if (!u.role) return { error: 'Роль не назначена или записана с ошибкой. Обратитесь к администратору.' };
    if (u.blocked) return { error: 'Ваш доступ закрыт. Обратитесь к администратору.' };
    var sys = sysState_();
    if (sys.lock && !isFull_(u)) return { error: lockMsg_(sys.lock), code: 'LOCKED' };
    if (u.pass.indexOf('h2$') !== 0) {   // открытый пароль или старый хэш → усиленный хэш
      findSheet_('Доступы').getRange(u.row, 2).setValue(makeHash_(pass));
      cache.remove('users');
    }
    var dev = devKey_(u, deviceId), mustChange = weakPass_(pass);
    if (tfaRequired_(u) && !isTrusted_(u, dev)) {
      if (!u.tgChat || !tgToken_()) return { error: 'Для вашей роли вход только с кодом в Telegram, а Telegram у вас не подключён. Обратитесь к Инженеру-программисту.' };
      var code = String(100000 + Math.floor(Math.random() * 900000)), tmp = Utilities.getUuid();
      cache.put('tfa_' + tmp, JSON.stringify({ login: u.login, h: hashPass_(code, tmp), tries: 0, mc: mustChange ? 1 : 0, dev: dev, ua: String(ua || '').slice(0, 300) }), 300);
      if (!tgSend_(u.tgChat, '🔐 Код входа в Rayes Systema: ' + code + '\nДействует 5 минут.\nЕсли входите не вы — никому не сообщайте код и смените пароль.')) return { error: 'Не удалось отправить код в Telegram. Повторите через минуту.' };
      return { tfa: true, tmp: tmp, msg: 'Код отправлен вам в Telegram' };
    }
    return finishLogin_(u, mustChange, dev, ua, false, false);
  } catch (e) { return { error: 'Ошибка входа: ' + e.message }; }
}

// Общий финал входа (после пароля или после кода): сеанс, запись входа, данные интерфейса
function finishLogin_(u, mustChange, dev, ua, remember, viaCode) {
  var token = newSession_(u, mustChange);
  try { recordLogin_(u, dev, ua, remember, viaCode); } catch (e) {}
  if (mustChange) return { success: true, token: token, user: publicUser_(u), boot: null, mustChange: true };   // данных не отдаём, пока пароль не сменён
  try { if (u.role === 'admin') migrateCostsOnce_(); } catch (em) {}
  var boot = null;
  try { boot = bootstrap_(u); } catch (e2) { boot = null; }   // данные приходят сразу с входом — на один обмен с сервером меньше
  return { success: true, token: token, user: publicUser_(u), boot: boot };
}
// Второй шаг входа: 6-значный код из Telegram, 5 попыток, 5 минут
function verifyLoginCode(tmp, code, remember) {
  try {
    resetX_();
    var cache = CacheService.getScriptCache(), raw = cache.get('tfa_' + String(tmp || ''));
    if (!raw) return { error: 'Код устарел. Войдите заново — придёт новый.' };
    var t = JSON.parse(raw);
    if (t.tries >= 5) { cache.remove('tfa_' + tmp); return { error: 'Слишком много неверных кодов. Войдите заново.' }; }
    if (hashPass_(String(code || '').replace(/\D/g, ''), tmp) !== t.h) {
      t.tries++; cache.put('tfa_' + tmp, JSON.stringify(t), 300);
      return { error: t.tries >= 5 ? 'Неверный код. Попытки закончились — войдите заново.' : 'Неверный код. Осталось попыток: ' + (5 - t.tries) + '.' };
    }
    cache.remove('tfa_' + tmp);
    var u = findUser_(t.login);
    if (!u || !u.role || u.blocked) return { error: 'Ваш доступ закрыт. Обратитесь к администратору.' };
    var sys = sysState_();
    if (sys.lock && !isFull_(u)) return { error: lockMsg_(sys.lock), code: 'LOCKED' };
    return finishLogin_(u, !!t.mc, t.dev, t.ua, !!remember, true);
  } catch (e) { return { error: 'Ошибка входа: ' + e.message }; }
}

function logout(token) {
  try { CacheService.getScriptCache().remove('s_' + token); } catch (e) {}
  return { success: true };
}

// Сеанс в кэше: «логин|эпоха|сменить пароль». Эпоха растёт при открытии системы после закрытия —
// все прежние сеансы становятся недействительными, каждый входит заново.
function requireUser_(token, opts) {
  if (!token) fail_('Требуется вход в систему.', 'SESSION');
  var cache = CacheService.getScriptCache(), raw = cache.get('s_' + token);
  if (!raw) fail_('Сессия истекла. Войдите заново.', 'SESSION');
  var parts = String(raw).split('|'), lg = parts[0], ep = num_(parts[1]), mc = parts[2] === '1', sys = sysState_();
  if (ep !== sys.epoch || num_(parts[3]) !== userEpoch_(lg)) { cache.remove('s_' + token); fail_('Сеанс завершён. Войдите заново.', 'SESSION'); }
  var u = findUser_(lg);
  if (!u || !u.role) { cache.remove('s_' + token); fail_('Доступ закрыт. Войдите заново или обратитесь к администратору.', 'SESSION'); }
  if (u.blocked) { cache.remove('s_' + token); fail_('Ваш доступ закрыт. Обратитесь к администратору.', 'SESSION'); }
  if (sys.lock && !isFull_(u)) { cache.remove('s_' + token); fail_(lockMsg_(sys.lock), 'LOCKED'); }
  if (mc && !(opts && opts.pwd)) fail_('Сначала смените пароль.', 'PWD');
  cache.put('s_' + token, raw, 21600);
  u.mustChange = mc;
  return u;
}

function saveMyProfile(token, p) {
  return api_(token, { lock: true, wh: true }, function (user) {
    p = p || {};
    var sh = findSheet_('Доступы');
    if (sh.getMaxColumns() < 11) sh.insertColumnsAfter(sh.getMaxColumns(), 11 - sh.getMaxColumns());
    if (p.lang) sh.getRange(user.row, 5).setValue(String(p.lang).toUpperCase() === 'AR' ? 'AR' : 'RU');
    sh.getRange(user.row, 6, 1, 6).setValues([[txt_(p.fio), txt_(p.email), txt_(p.phone), txt_(p.wa), txt_(p.tg), txt_(p.max)]]);
    CacheService.getScriptCache().remove('users');
    return { success: true, msg: '✅ Профиль сохранён', user: publicUser_(findUser_(user.login)) };
  });
}

function changePassword(token, oldPass, newPass) {
  return api_(token, { lock: true, wh: true, pwd: true }, function (user) {
    if (!checkPass_(user.pass, oldPass)) fail_('Текущий пароль неверен.');
    newPass = String(newPass || '');
    if (newPass.length < 6) fail_('Новый пароль — минимум 6 символов.');
    if (weakPass_(newPass)) fail_('Слишком простой пароль (123456, 111111, qwerty и т.п.). Придумайте другой.');
    if (newPass === String(oldPass)) fail_('Новый пароль должен отличаться от текущего.');
    findSheet_('Доступы').getRange(user.row, 2).setValue(makeHash_(newPass));
    var cache = CacheService.getScriptCache();
    cache.remove('users');
    bumpUserEpoch_(user.login, false);   // остальные устройства выходят; это устройство остаётся
    cache.put('s_' + token, sessVal_(user, false), 21600);
    addHistory_('СОТРУДНИКИ', '🔑 ' + user.name + ' сменил пароль', user.name);
    if (user.tgChat) tgSend_(user.tgChat, '🔑 Пароль в Rayes Systema изменён (' + stamp_() + '). Остальные устройства вышли из системы. Если это были не вы — срочно сообщите Инженеру.');
    return { success: true, msg: '✅ Пароль изменён. На остальных устройствах нужно войти заново.' };
  });
}

// Слабый пароль: короче 6 символов, одна цифра подряд, «123456», «qwerty» и т.п. — при входе потребуется смена.
function weakPass_(p) {
  p = String(p || '');
  if (p.length < 6) return true;
  if (/^(.)\1+$/.test(p)) return true;
  return ['123456', '1234567', '12345678', '123456789', '1234567890', '654321', 'qwerty', 'qwerty123', 'password', 'йцукен', 'rayes123', 'admin123'].indexOf(p.toLowerCase()) >= 0;
}
function sessVal_(u, mustChange) { return u.login + '|' + sysState_().epoch + '|' + (mustChange ? '1' : '0') + '|' + userEpoch_(u.login); }
function newSession_(u, mustChange) {
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put('s_' + token, sessVal_(u, mustChange), 21600);
  return token;
}

// -------------------------------------------------------------------------
// Закрытие системы для всех сотрудников (Собственник / Инженер)
// Состояние — в свойствах скрипта (не в таблице), копия в кэше на 6 часов.
// Пока система закрыта: сотрудники не входят, любое их действие отклоняется, открытые экраны
// закрываются при следующей проверке (раз в 45 секунд). Собственник и Инженер остаются внутри.
// При открытии растёт «эпоха» сеансов — все входят заново (кроме того, кто открыл).
// -------------------------------------------------------------------------
function sysState_() {
  if (X_.sys) return X_.sys;
  var cache = CacheService.getScriptCache(), raw = cache.get('sys'), s;
  if (raw) { try { s = JSON.parse(raw); } catch (e) { s = null; } }
  if (!s) {
    var p = PropertiesService.getScriptProperties(), lock = null;
    try { lock = JSON.parse(p.getProperty('sys_lock') || 'null'); } catch (e) { lock = null; }
    s = { lock: lock, epoch: num_(p.getProperty('sess_epoch')) };
    cache.put('sys', JSON.stringify(s), 21600);
  }
  s.lock = s.lock && s.lock.on ? s.lock : null;
  X_.sys = s;
  return s;
}
function setSys_(lock, bumpEpoch) {
  var p = PropertiesService.getScriptProperties(), epoch = num_(p.getProperty('sess_epoch')) + (bumpEpoch ? 1 : 0);
  p.setProperty('sys_lock', JSON.stringify(lock || null));
  p.setProperty('sess_epoch', String(epoch));
  CacheService.getScriptCache().put('sys', JSON.stringify({ lock: lock || null, epoch: epoch }), 21600);
  X_.sys = null;
}
function lockMsg_(lock) {
  return '🔒 Система временно закрыта' + (lock && lock.by ? ' (' + lock.by + ', ' + lock.at + ')' : '') + (lock && lock.reason ? '. Причина: ' + lock.reason : '') + '. Дождитесь открытия и войдите заново.';
}
function sysPublic_(user) {
  var s = sysState_();
  return isFull_(user) ? { locked: !!s.lock, by: s.lock ? s.lock.by : '', at: s.lock ? s.lock.at : '', reason: s.lock ? s.lock.reason : '' } : { locked: false };
}
function mailEngineer_(subject, body) {
  try {
    var to = String(getSettings_().error_email || SETTING_DEFAULTS.error_email[0]).trim();
    if (to && MailApp.getRemainingDailyQuota() > 2) MailApp.sendEmail(to, 'Systema: ' + subject, body);
  } catch (e) {}
}

function lockSystem(token, reason) {
  return api_(token, { lock: true }, function (user) {
    if (!isFull_(user)) fail_('Закрыть систему могут только Собственник и Инженер-программист.', 'ACCESS');
    reason = String(reason || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    var lock = { on: true, by: user.name, at: stamp_(), reason: reason };
    setSys_(lock, false);
    addHistory_('СИСТЕМА', '🔒 Система закрыта для сотрудников' + (reason ? '. Причина: ' + reason : ''), user.name);
    mailEngineer_('система закрыта', user.name + ' закрыл систему для сотрудников ' + lock.at + (reason ? '.\nПричина: ' + reason : '.') + '\nОткрыть: приложение → Настройки → Система, или меню таблицы «⚙️ Systema».');
    return { success: true, msg: '🔒 Система закрыта. Открытые экраны сотрудников закроются в течение минуты.', sys: sysPublic_(user) };
  });
}
function unlockSystem(token) {
  return api_(token, { lock: true }, function (user) {
    if (!isFull_(user)) fail_('Открыть систему могут только Собственник и Инженер-программист.', 'ACCESS');
    var was = sysState_().lock;
    setSys_(null, true);
    addHistory_('СИСТЕМА', '🔓 Система открыта' + (was ? ' (была закрыта ' + was.at + ', ' + was.by + ')' : '') + '. Все сеансы сброшены — сотрудники входят заново', user.name);
    mailEngineer_('система открыта', user.name + ' открыл систему ' + stamp_() + '. Все сотрудники входят заново.');
    return { success: true, msg: '🔓 Система открыта. Все сотрудники входят заново.', token: newSession_(user, false), sys: sysPublic_(user) };
  });
}
// Запасной путь — меню таблицы (если Собственник не может войти в приложение)
function lockSystemMenu() {
  ownerOnly_(); resetX_();
  var ui = SpreadsheetApp.getUi(), a = ui.prompt('Закрыть систему для сотрудников', 'Причина (увидят сотрудники на экране входа):', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var reason = String(a.getResponseText() || '').trim().slice(0, 200), who = Session.getEffectiveUser().getEmail() || 'Владелец таблицы';
  setSys_({ on: true, by: who, at: stamp_(), reason: reason }, false);
  addHistory_('СИСТЕМА', '🔒 Система закрыта из меню таблицы' + (reason ? '. Причина: ' + reason : ''), who);
  ui.alert('Система закрыта. Сотрудники будут отключены в течение минуты. Собственник и Инженер остаются внутри.');
}
// Нумерация накладных хранится в свойствах скрипта (doc_counter). Обнуление — только из меню таблицы.
function resetDocCounterMenu() {
  ownerOnly_(); resetX_();
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties(), last = parseInt(p.getProperty('doc_counter') || '0', 10), pref = getSettings_().doc_prefix || 'RP';
  var used = readFin_().rows.filter(function (f) { return f.docNo; }).length;
  var a = ui.alert('Обнулить нумерацию документов', 'Последний выданный номер: ' + pref + '-' + ('0000' + last).slice(-5) + '.' + (used ? '\nВнимание: в «Финансах» есть ' + used + ' документов — новые номера совпадут со старыми.' : '') + '\nСледующий документ получит номер ' + pref + '-00001. Продолжить?', ui.ButtonSet.YES_NO);
  if (a !== ui.Button.YES) return;
  p.setProperty('doc_counter', '0');
  addHistory_('СИСТЕМА', '🔢 Нумерация документов обнулена (последний был ' + pref + '-' + ('0000' + last).slice(-5) + ')', Session.getEffectiveUser().getEmail() || 'Владелец таблицы');
  ui.alert('Готово. Следующий документ — ' + pref + '-00001.');
}
function unlockSystemMenu() {
  ownerOnly_(); resetX_();
  var who = Session.getEffectiveUser().getEmail() || 'Владелец таблицы';
  setSys_(null, true);
  addHistory_('СИСТЕМА', '🔓 Система открыта из меню таблицы. Все сеансы сброшены', who);
  try { SpreadsheetApp.getUi().alert('Система открыта. Все, включая Собственника и Инженера, входят в приложение заново.'); } catch (e) {}
}

// Лёгкая проверка раз в 45 секунд со всех открытых экранов: закрыта ли система, жив ли сеанс,
// появились ли новые объявления. Ошибки LOCKED / SESSION интерфейс обрабатывает сам.
function systemStatus(token) {
  return api_(token, { wh: true, pwd: true }, function (user) {
    return { ok: true, sys: sysPublic_(user), annVer: annVer_(), ideaVer: ideaVer_(), mustChange: !!user.mustChange };
  });
}

// Закрыть / открыть доступ одному сотруднику (увольнение). Админ — кроме Собственника и Инженера; себя — нельзя.
function adminSetBlocked(token, login, block) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var u = findUser_(login);
    if (!u) fail_('Сотрудник не найден.');
    if (u.login === user.login) fail_('Нельзя закрыть доступ самому себе.');
    if (isFull_(u) && !isFull_(user)) fail_('Доступ Собственника и Инженера-программиста может менять только они сами.');
    var sh = findSheet_('Доступы');
    ensureAccCols_(sh);
    sh.getRange(u.row, 15).setValue(block ? 'Закрыт ' + stamp_() + ' · ' + user.name : '');
    CacheService.getScriptCache().remove('users');
    addHistory_('СОТРУДНИКИ', (block ? '⛔ Закрыт доступ: ' : '✅ Открыт доступ: ') + u.name + ' (' + (u.rawLogin || u.login) + ')', user.name);
    return { success: true, msg: block ? '⛔ Доступ «' + u.name + '» закрыт. Его открытые экраны закроются в течение минуты.' : '✅ Доступ «' + u.name + '» открыт' };
  });
}

// «Доступы»: O «Доступ закрыт», P «План в месяц ($)», Q «Telegram (chat id)»
function ensureAccCols_(sh) {
  if (sh.getMaxColumns() < 17) sh.insertColumnsAfter(sh.getMaxColumns(), 17 - sh.getMaxColumns());
  var h = sh.getRange(1, 14, 1, 4).getValues()[0], want = ['Отгрузка (для менеджера): да / нет', 'Доступ закрыт', 'План в месяц ($)', 'Telegram (chat id)'];
  for (var i = 0; i < 4; i++) if (!str_(h[i])) sh.getRange(1, 14 + i).setValue(want[i]);
}

// -------------------------------------------------------------------------
// Вход с кодом в Telegram, доверенные устройства, история входов, «выйти на всех устройствах»
// Данные сотрудника — в свойствах скрипта «ud_логин»: {ue, trusted:{устройство: до}, seen:{устройство: когда}, log:[…]}
// -------------------------------------------------------------------------
function tfaRoles_() { return lower_(getSettings_().tfa_roles).split(/[\s,;]+/).filter(Boolean); }
function tfaRequired_(u) { var r = tfaRoles_(); return !!u && r.length > 0 && r.indexOf(u.roleKey || u.role) >= 0; }
function devKey_(u, deviceId) { var d = String(deviceId || '').slice(0, 80); return d ? hashPass_(d, 'dev:' + u.login).slice(0, 16) : ''; }
function shortUa_(ua) {
  ua = String(ua || '');
  var os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'устройство';
  var br = /YaBrowser/.test(ua) ? 'Яндекс Браузер' : /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox/.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'браузер';
  return br + ' · ' + os;
}
function udGet_(login) {
  var o = null; try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty('ud_' + login) || 'null'); } catch (e) { o = null; }
  o = o || {}; o.ue = num_(o.ue); o.trusted = o.trusted || {}; o.seen = o.seen || {}; o.log = o.log || [];
  return o;
}
function udSet_(login, o) {
  var now = todayIso_();
  Object.keys(o.trusted).forEach(function (k) { if (o.trusted[k] < now) delete o.trusted[k]; });
  var seenKeys = Object.keys(o.seen).sort(function (a, b) { return String(o.seen[b]).localeCompare(String(o.seen[a])); });
  seenKeys.slice(30).forEach(function (k) { delete o.seen[k]; });
  o.log = o.log.slice(0, 15);
  PropertiesService.getScriptProperties().setProperty('ud_' + login, JSON.stringify(o));
  CacheService.getScriptCache().put('ue_' + login, String(o.ue), 21600);
}
function userEpoch_(login) {
  var c = CacheService.getScriptCache(), v = c.get('ue_' + login);
  if (v === null || v === undefined) { v = String(udGet_(login).ue); c.put('ue_' + login, v, 21600); }
  return num_(v);
}
function bumpUserEpoch_(login, forgetDevices) {
  var o = udGet_(login); o.ue++; if (forgetDevices) o.trusted = {}; udSet_(login, o);
}
function isTrusted_(u, dev) { if (!dev) return false; var t = udGet_(u.login).trusted[dev]; return !!t && t >= todayIso_(); }
function recordLogin_(u, dev, ua, remember, viaCode) {
  var o = udGet_(u.login), isNew = dev && !o.seen[dev], when = stamp_(), what = shortUa_(ua);
  if (remember && dev) o.trusted[dev] = addDaysIso_(todayIso_(), 30);
  if (dev) o.seen[dev] = todayIso_();
  o.log.unshift({ at: when, ua: what, code: !!viaCode, isNew: !!isNew });
  udSet_(u.login, o);
  if (isNew && u.tgChat) tgSend_(u.tgChat, '🔐 Вход в Rayes Systema с нового устройства: ' + what + ', ' + when + '.\nЕсли это не вы — откройте «Профиль» → «Выйти на всех устройствах» и смените пароль.');
}
function getMySecurity(token) {
  return api_(token, { wh: true }, function (user) {
    var o = udGet_(user.login);
    return { log: o.log, trusted: Object.keys(o.trusted).length, tfa: tfaRequired_(user), tgLinked: !!user.tgChat };
  });
}
function logoutAll(token) {
  return api_(token, { wh: true, lock: true }, function (user) {
    bumpUserEpoch_(user.login, true);
    addHistory_('СОТРУДНИКИ', '🚪 ' + user.name + ': выход на всех устройствах', user.name);
    return { success: true, msg: '🚪 Все остальные устройства вышли. Доверенные устройства забыты — при следующем входе снова потребуется код.', token: newSession_(user, false) };
  });
}
// Для каких ролей код обязателен — только Собственник / Инженер. Не даёт включить, если у кого-то из этих ролей нет Telegram (кроме force).
function setTfaRoles(token, roles, force) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!isFull_(user)) fail_('Менять вход с кодом могут только Собственник и Инженер-программист.', 'ACCESS');
    var allowed = ['owner', 'engineer', 'admin', 'manager', 'warehouse'];
    roles = (roles || []).map(lower_).filter(function (r) { return allowed.indexOf(r) >= 0; });
    if (roles.length && !tgToken_()) fail_('Сначала подключите Telegram-бота компании (ниже на этой странице).');
    var staff = loadUsers_().filter(function (u) { return u.role && !u.blocked && roles.indexOf(u.roleKey || u.role) >= 0; });
    var noTg = staff.filter(function (u) { return !u.tgChat; });
    if (noTg.some(function (u) { return u.login === user.login; })) fail_('У вас самого Telegram не подключён: «Профиль» → «Подключить Telegram». Иначе вы не сможете войти.');
    if (noTg.length && !force) return { success: false, needForce: true, noTg: noTg.map(function (u) { return u.name; }), msg: 'Telegram не подключён у: ' + noTg.map(function (u) { return u.name; }).join(', ') + '. Они не смогут войти, пока не подключат.' };
    var sh = ensureSheet_('Настройки', H_SET), data = readBody_(sh, 3), val = roles.join(', '), found = false;
    getSettings_();
    for (var i = 0; i < data.length; i++) if (str_(data[i][0]).trim() === 'tfa_roles') { sh.getRange(i + 2, 2).setValue(val); found = true; break; }
    if (!found) sh.appendRow(['tfa_roles', val, SETTING_DEFAULTS.tfa_roles[1]]);
    CacheService.getScriptCache().remove('settings');
    addHistory_('НАСТРОЙКИ', '🔐 Вход с кодом в Telegram: ' + (val || 'выключен'), user.name);
    return { success: true, msg: val ? '🔐 Вход с кодом включён для: ' + roles.map(function (r) { return ROLE_LABELS[r]; }).join(', ') : 'Вход с кодом выключен', roles: roles };
  });
}
function getTfaState(token) {
  return api_(token, { admin: true }, function (user) {
    if (!isFull_(user)) fail_('Доступно Собственнику и Инженеру-программисту.', 'ACCESS');
    return { roles: tfaRoles_(), staff: loadUsers_().filter(function (u) { return u.role && !u.blocked; }).map(function (u) { return { name: u.name, role: u.roleKey || u.role, tg: !!u.tgChat }; }) };
  });
}

// -------------------------------------------------------------------------
// Объявления: публикуют Собственник, Инженер, Администратор; видят все; автор видит, кто прочитал
// -------------------------------------------------------------------------
var H_ANN = ['ID', 'Дата', 'Автор', 'Текст', 'Важное', 'Показывать до', 'Прочитали (JSON)', 'Статус'];
function annVer_() {
  var c = CacheService.getScriptCache(), v = c.get('annv');
  if (!v) { v = String(Date.now() % 1000000000); c.put('annv', v, 21600); }
  return v;
}
function bumpAnn_() { CacheService.getScriptCache().put('annv', String(Date.now() % 1000000000) + String(Math.floor(Math.random() * 1000)), 21600); }
function readAnn_() {
  var sh = ensureSheet_('Объявления', H_ANN), list = [], n = sh.getLastRow() - 1;   // без кэша листов: отметки «прочитал» видны сразу
  (n > 0 ? sh.getRange(2, 1, n, 8).getValues() : []).forEach(function (r, i) {
    var id = str_(r[0]); if (!id) return;
    var reads = {}; try { reads = JSON.parse(str_(r[6]) || '{}') || {}; } catch (e) { reads = {}; }
    list.push({ row: i + 2, id: id, date: str_(r[1]), author: str_(r[2]), text: str_(r[3]), important: lower_(r[4]) === 'да', until: str_(r[5]), reads: reads, status: str_(r[7]) });
  });
  return { sheet: sh, list: list };
}
function annForUser_(user) {
  var today = todayIso_(), canSee = user.role === 'admin', staff = null;
  if (canSee) staff = loadUsers_().filter(function (u) { return u.role && !u.blocked; });
  return readAnn_().list.filter(function (a) { return a.status !== 'Снято' && (!a.until || a.until >= today); })
    .sort(function (a, b) { return b.id.localeCompare(a.id); }).slice(0, 20)
    .map(function (a) {
      var o = { id: a.id, date: a.date, author: a.author, text: a.text, important: a.important, until: a.until, read: !!a.reads[user.login], readAt: a.reads[user.login] || '' };
      if (canSee) {
        o.readers = staff.map(function (u) { return { name: u.name, at: a.reads[u.login] || '' }; });
        o.readCount = o.readers.filter(function (x) { return x.at; }).length;
      }
      return o;
    });
}
function getAnnouncements(token) {
  return api_(token, { wh: true }, function (user) { return { ann: annForUser_(user), annVer: annVer_() }; });
}
function postAnnouncement(token, p) {
  return api_(token, { admin: true, lock: true }, function (user) {
    p = p || {};
    var text = String(p.text || '').trim();
    if (!text) fail_('Напишите текст объявления.');
    if (text.length > 2000) fail_('Объявление слишком длинное (максимум 2000 символов).');
    var until = /^\d{4}-\d{2}-\d{2}$/.test(String(p.until || '')) ? String(p.until) : '';
    if (until && until < todayIso_()) fail_('Дата «Показывать до» уже прошла.');
    var id = 'ANN-' + Date.now();
    ensureSheet_('Объявления', H_ANN).appendRow([id, stamp_(), txt_(user.name), txt_(text), p.important ? 'да' : '', until, JSON.stringify(_obj_(user.login, stamp_())), 'Активно']);
    bumpAnn_();
    addHistory_('ОБЪЯВЛЕНИЯ', '📢 ' + text.slice(0, 120), user.name);
    var sent = 0;
    if (p.tg) loadUsers_().forEach(function (u) { if (u.login !== user.login && u.role && !u.blocked && u.tgChat && tgSend_(u.tgChat, '📢 ' + (p.important ? 'ВАЖНО. ' : '') + 'Объявление от ' + user.name + ':\n\n' + text)) sent++; });
    return { success: true, msg: '📢 Объявление опубликовано' + (p.tg ? ' · в Telegram отправлено: ' + sent : ''), ann: annForUser_(user), annVer: annVer_() };
  });
}
function _obj_(k, v) { var o = {}; o[k] = v; return o; }
function markAnnRead(token, id) {
  return api_(token, { wh: true }, function (user) {
    return withLock_(function () {
      var a = readAnn_(), f = a.list.filter(function (x) { return x.id === String(id); })[0];
      if (!f) fail_('Объявление не найдено.');
      if (!f.reads[user.login]) { f.reads[user.login] = stamp_(); a.sheet.getRange(f.row, 7).setValue(JSON.stringify(f.reads)); bumpAnn_(); }
      return { success: true, ann: annForUser_(user), annVer: annVer_() };
    });
  });
}
function removeAnnouncement(token, id) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var a = readAnn_(), f = a.list.filter(function (x) { return x.id === String(id); })[0];
    if (!f) fail_('Объявление не найдено.');
    a.sheet.getRange(f.row, 8).setValue('Снято');
    bumpAnn_();
    addHistory_('ОБЪЯВЛЕНИЯ', '🗑 Снято объявление от ' + f.date + ': ' + f.text.slice(0, 80), user.name);
    return { success: true, msg: 'Объявление снято', ann: annForUser_(user), annVer: annVer_() };
  });
}

// -------------------------------------------------------------------------
// Идеи по улучшению системы (3.5): предлагает любой сотрудник, включая склад.
// Все идеи видят и отвечают только Собственник и Инженер; автор видит свои идеи, статус и ответ.
// «Заметка» — только для Собственника и Инженера, автору не показывается.
// -------------------------------------------------------------------------
var H_IDEA = ['ID', 'Дата', 'Логин', 'Автор', 'Роль', 'Раздел', 'Идея', 'Статус', 'Ответ', 'Ответил', 'Дата ответа', 'Заметка (видят только Собственник и Инженер)', 'Ответ прочитан'];
var IDEA_ST = ['Новая', 'Рассматриваем', 'Принята', 'Сделано', 'Отклонена'];
var IDEA_SEC = ['Клиенты и звонки', 'Заказы и отгрузки', 'Склад', 'Оплаты и долги', 'Отчёты и аналитика', 'Удобство и интерфейс', 'Другое'];
function ideaVer_() {
  var c = CacheService.getScriptCache(), v = c.get('ideav');
  if (!v) { v = String(Date.now() % 1000000000); c.put('ideav', v, 21600); }
  return v;
}
function bumpIdea_() { CacheService.getScriptCache().put('ideav', String(Date.now() % 1000000000) + String(Math.floor(Math.random() * 1000)), 21600); }
function readIdeas_() {
  var sh = ensureSheet_('Идеи', H_IDEA), list = [], n = sh.getLastRow() - 1;
  (n > 0 ? sh.getRange(2, 1, n, H_IDEA.length).getValues() : []).forEach(function (r, i) {
    var id = str_(r[0]); if (!id) return;
    list.push({ row: i + 2, id: id, date: str_(r[1]), login: str_(r[2]), author: str_(r[3]), role: str_(r[4]), section: str_(r[5]), text: str_(r[6]),
      status: IDEA_ST.indexOf(str_(r[7])) >= 0 ? str_(r[7]) : 'Новая', answer: str_(r[8]), answeredBy: str_(r[9]), answeredAt: str_(r[10]), note: str_(r[11]), seen: str_(r[12]) });
  });
  list.sort(function (a, b) { return b.id.localeCompare(a.id); });
  return { sheet: sh, list: list };
}
function ideaOut_(x, full) {
  var o = { id: x.id, date: x.date, author: x.author, role: x.role, section: x.section, text: x.text, status: x.status, answer: x.answer, answeredBy: x.answeredBy, answeredAt: x.answeredAt, unread: !!x.answeredAt && !x.seen };
  if (full) o.note = x.note;
  return o;
}
// Счётчик в меню: Собственнику и Инженеру — новые идеи; остальным — свои идеи с непрочитанным ответом.
function ideaBadge_(user, list) {
  try {
    list = list || readIdeas_().list;
    if (isFull_(user)) return list.filter(function (x) { return x.status === 'Новая'; }).length;
    return list.filter(function (x) { return x.login === user.login && x.answeredAt && !x.seen; }).length;
  } catch (e) { return 0; }
}
function ideasPayload_(user) {
  var list = readIdeas_().list, full = isFull_(user);
  var res = { mine: list.filter(function (x) { return x.login === user.login; }).map(function (x) { return ideaOut_(x, false); }), badge: ideaBadge_(user, list), ideaVer: ideaVer_(), sections: IDEA_SEC, statuses: IDEA_ST, full: full };
  if (full) res.all = list.map(function (x) { return ideaOut_(x, true); });
  return res;
}
function getIdeas(token) {
  return api_(token, { wh: true }, function (user) { return ideasPayload_(user); });
}
function postIdea(token, p) {
  return api_(token, { wh: true }, function (user) {
    return withLock_(function () {
      p = p || {};
      var text = String(p.text || '').trim();
      if (text.length < 5) fail_('Опишите идею хотя бы одним предложением.');
      if (text.length > 3000) fail_('Слишком длинный текст (максимум 3000 символов).');
      var sec = IDEA_SEC.indexOf(String(p.section || '')) >= 0 ? String(p.section) : 'Другое';
      var day = stamp_().slice(0, 10), today = readIdeas_().list.filter(function (x) { return x.login === user.login && x.date.slice(0, 10) === day; }).length;
      if (today >= 20) fail_('Сегодня вы уже отправили 20 идей. Продолжите завтра.');
      ensureSheet_('Идеи', H_IDEA).appendRow(['IDEA-' + Date.now(), stamp_(), user.login, txt_(user.name), ROLE_LABELS[user.roleKey] || ROLE_LABELS[user.role] || '', sec, txt_(text), 'Новая', '', '', '', '', '']);
      bumpIdea_();
      addHistory_('ИДЕИ', '💡 ' + text.slice(0, 120), user.name);
      loadUsers_().forEach(function (u) {
        if (isFull_(u) && u.login !== user.login && !u.blocked && u.tgChat) tgSend_(u.tgChat, '💡 Новая идея от ' + user.name + ' (' + sec + '):\n\n' + text.slice(0, 1500) + '\n\nОтветить: Systema → «Идеи».');
      });
      return Object.assign({ success: true, msg: '💡 Спасибо! Идея отправлена Собственнику.' }, ideasPayload_(user));
    });
  });
}
function answerIdea(token, p) {
  return api_(token, { admin: true }, function (user) {
    if (!isFull_(user)) fail_('Отвечать на идеи могут Собственник и Инженер-программист.', 'ACCESS');
    return withLock_(function () {
      p = p || {};
      var d = readIdeas_(), f = d.list.filter(function (x) { return x.id === String(p.id || ''); })[0];
      if (!f) fail_('Идея не найдена.');
      var status = IDEA_ST.indexOf(String(p.status || '')) >= 0 ? String(p.status) : f.status;
      var answer = p.answer === undefined ? f.answer : String(p.answer).trim();
      var note = p.note === undefined ? f.note : String(p.note).trim();
      if (answer.length > 3000 || note.length > 3000) fail_('Слишком длинный текст (максимум 3000 символов).');
      var changed = answer !== f.answer || status !== f.status;
      d.sheet.getRange(f.row, 8, 1, 6).setValues([[status, txt_(answer), changed ? txt_(user.name) : f.answeredBy, changed ? stamp_() : f.answeredAt, txt_(note), changed ? '' : f.seen]]);
      bumpIdea_();
      var sent = false;
      if (changed && f.login !== user.login) {
        var au = findUser_(f.login);
        if (au && au.tgChat && !au.blocked) sent = !!tgSend_(au.tgChat, '💡 Ответ на вашу идею от ' + f.date + ':\n«' + f.text.slice(0, 300) + '»\n\nСтатус: ' + status + (answer ? '\nОтвет: ' + answer.slice(0, 1500) : ''));
      }
      if (changed) addHistory_('ИДЕИ', '💬 ' + status + ' — ' + f.author + ': ' + f.text.slice(0, 80), user.name);
      return Object.assign({ success: true, msg: changed ? 'Ответ сохранён' + (sent ? ' · автору отправлено в Telegram' : '') : 'Заметка сохранена' }, ideasPayload_(user));
    });
  });
}
// Автор открыл «Идеи» — ответы на его идеи считаются прочитанными.
function markIdeasSeen(token) {
  return api_(token, { wh: true }, function (user) {
    return withLock_(function () {
      var d = readIdeas_(), now = stamp_(), n = 0;
      d.list.forEach(function (x) { if (x.login === user.login && x.answeredAt && !x.seen) { d.sheet.getRange(x.row, 13).setValue(now); n++; } });
      if (n) bumpIdea_();
      return ideasPayload_(user);
    });
  });
}

// -------------------------------------------------------------------------
// Личный прогресс менеджера за текущий месяц (только свои цифры)
// Отгружено — заказы, отгруженные в этом месяце, где автор заказа он (или клиент закреплён за ним).
// Оплаты — поступления от его клиентов (без отменённых; «внесена» показывается отдельно).
// -------------------------------------------------------------------------
function progress_(user, fin, clients, acts) {
  var month = todayIso_().slice(0, 7), prev = addDaysIso_(month + '-01', -1).slice(0, 7), me = lower_(user.name);
  var cmap = {}; clients.forEach(function (c) { cmap[c.id] = c; });
  var mine = function (f) { var c = cmap[f.clientId]; return f.author ? lower_(f.author) === me : !!(c && canSeeClient_(user, c.manager) && c.manager); };
  var r = { month: month, plan: user.plan || 0, shipped: 0, shippedPrev: 0, shipments: 0, paid: 0, paidUnconfirmed: 0, calls: 0, meetings: 0, newClients: 0, reserves: 0, reservesSum: 0 };
  fin.rows.forEach(function (f) {
    var m = String(f.date || '').slice(0, 7);
    if (f.type === 'ORDER' && f.status === ST.SHIP && mine(f)) {
      if (m === month) { r.shipped += f.expense; r.shipments++; } else if (m === prev) r.shippedPrev += f.expense;
    } else if (f.type === 'ORDER' && f.status === ST.CONF && mine(f)) { r.reserves++; r.reservesSum += f.expense; }
    else if (f.type === 'PAYMENT' && f.status !== ST.CANC && m === month && cmap[f.clientId] && canSeeClient_(user, cmap[f.clientId].manager)) {
      r.paid += f.receipt; if (f.status === PAY_ENT) r.paidUnconfirmed += f.receipt;
    }
  });
  (acts || []).forEach(function (a) {
    var t = parseDate_(a.date);
    if (lower_(a.manager) !== me || !t || iso_(new Date(t)).slice(0, 7) !== month) return;
    if (a.type === 'Звонок') r.calls++; else if (a.type === 'Встреча') r.meetings++;
  });
  clients.forEach(function (c) { if (String(c.created || '').slice(0, 7) === month && lower_(c.manager) === me) r.newClients++; });
  ['shipped', 'shippedPrev', 'paid', 'paidUnconfirmed', 'reservesSum'].forEach(function (k) { r[k] = r2_(r[k]); });
  r.pct = r.plan > 0 ? Math.round(r.shipped / r.plan * 100) : null;
  var d = new Date(), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  r.dayPct = Math.round(d.getDate() / dim * 100);   // какая часть месяца прошла — для сравнения с % плана
  return r;
}

// -------------------------------------------------------------------------
// Telegram: один бот компании; каждый сотрудник привязывает свой Telegram из профиля.
// Токен бота хранится в свойствах скрипта (не в таблице), вводят Собственник / Инженер.
// Приём сообщений — по запросу (getUpdates), без вебхука.
// -------------------------------------------------------------------------
function tgToken_() { return PropertiesService.getScriptProperties().getProperty('tg_token') || ''; }
function tgBot_() { return PropertiesService.getScriptProperties().getProperty('tg_bot') || ''; }
function tgApi_(method, payload, tok) {
  tok = tok || tgToken_();
  if (!tok) return null;
  var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/' + method, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true });
  var j = null; try { j = JSON.parse(res.getContentText()); } catch (e) { j = null; }
  return j;
}
function tgSend_(chatId, text) {
  if (!chatId || !tgToken_()) return false;
  try { var j = tgApi_('sendMessage', { chat_id: chatId, text: String(text).slice(0, 3900), disable_web_page_preview: true }); return !!(j && j.ok); } catch (e) { return false; }
}
// Уведомление сотруднику по имени или логину (поле «Менеджер» у клиента хранит имя)
function tgNotify_(who, text) {
  try {
    if (!who || !tgToken_()) return false;
    var u = findUser_(who);
    if (!u) { var w = lower_(who); u = loadUsers_().filter(function (x) { return lower_(x.name) === w; })[0]; }
    if (!u || !u.tgChat || u.blocked || !u.role) return false;
    return tgSend_(u.tgChat, text);
  } catch (e) { return false; }
}
function saveTgToken(token, botToken) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!isFull_(user)) fail_('Подключить бота могут Собственник и Инженер-программист.', 'ACCESS');
    var p = PropertiesService.getScriptProperties();
    botToken = String(botToken || '').trim();
    if (!botToken) { p.deleteProperty('tg_token'); p.deleteProperty('tg_bot'); addHistory_('НАСТРОЙКИ', '🤖 Telegram-бот отключён', user.name); return { success: true, msg: 'Telegram-бот отключён', tg: { bot: '' } }; }
    if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(botToken)) fail_('Похоже, это не токен бота. Он выглядит так: 1234567890:AAH…');
    var j = tgApi_('getMe', {}, botToken);
    if (!j || !j.ok || !j.result) fail_('Telegram не принял токен: ' + ((j && j.description) || 'нет ответа') + '.');
    p.setProperty('tg_token', botToken); p.setProperty('tg_bot', j.result.username); p.deleteProperty('tg_offset');
    addHistory_('НАСТРОЙКИ', '🤖 Подключён Telegram-бот @' + j.result.username, user.name);
    return { success: true, msg: '🤖 Бот @' + j.result.username + ' подключён', tg: { bot: j.result.username } };
  });
}
function tgInfo(token) {
  return api_(token, { wh: true }, function (user) { return { bot: tgBot_(), linked: !!user.tgChat }; });
}
function tgLinkStart(token) {
  return api_(token, { wh: true }, function (user) {
    var bot = tgBot_();
    if (!bot) fail_('Telegram-бот компании ещё не подключён. Обратитесь к Собственнику или Инженеру.');
    var code = Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase();
    CacheService.getScriptCache().put('tgc_' + code, user.login, 1800);
    return { url: 'https://t.me/' + bot + '?start=' + code, bot: bot };
  });
}
// Забирает новые сообщения бота: «/start КОД» привязывает Telegram к сотруднику, выдавшему код
function tgPoll_() {
  var p = PropertiesService.getScriptProperties(), off = num_(p.getProperty('tg_offset'));
  var j = tgApi_('getUpdates', { offset: off || undefined, timeout: 0, allowed_updates: ['message'] });
  if (!j || !j.ok) fail_('Telegram не ответил: ' + ((j && j.description) || 'нет связи') + '.');
  var cache = CacheService.getScriptCache(), sh = null, linked = [];
  (j.result || []).forEach(function (up) {
    off = Math.max(off, up.update_id + 1);
    var m = up.message; if (!m || !m.chat || m.chat.type !== 'private') return;
    var mt = String(m.text || '').match(/^\/start\s+([A-Z0-9]{10})$/);
    if (!mt) { tgSend_(m.chat.id, 'Это бот уведомлений Rayes Systema. Чтобы подключиться, откройте в системе «Мой профиль» → «Подключить Telegram».'); return; }
    var lg = cache.get('tgc_' + mt[1]); if (!lg) { tgSend_(m.chat.id, 'Ссылка устарела. Нажмите «Подключить Telegram» в профиле ещё раз.'); return; }
    var u = findUser_(lg); if (!u) return;
    sh = sh || findSheet_('Доступы'); ensureAccCols_(sh);
    sh.getRange(u.row, 17).setValue(String(m.chat.id));
    cache.remove('tgc_' + mt[1]); cache.remove('users');
    linked.push(u.login);
    tgSend_(m.chat.id, '✅ ' + u.name + ', Telegram подключён. Сюда будут приходить напоминания Rayes Systema: резервы, подтверждённые оплаты, звонки на сегодня, объявления.');
    addHistory_('СОТРУДНИКИ', '🤖 Подключён Telegram: ' + u.name, u.name);
  });
  p.setProperty('tg_offset', String(off));
  return linked;
}
function tgLinkCheck(token) {
  return api_(token, { wh: true, lock: true }, function (user) {
    if (!tgToken_()) fail_('Telegram-бот компании не подключён.');
    var linked = tgPoll_();
    var ok = linked.indexOf(user.login) >= 0 || !!(findUser_(user.login) || {}).tgChat;
    return ok ? { success: true, linked: true, msg: '✅ Telegram подключён' } : { success: true, linked: false, msg: 'Пока не вижу. Откройте бота, нажмите «Старт» и проверьте ещё раз.' };
  });
}
function tgUnlink(token) {
  return api_(token, { wh: true, lock: true }, function (user) {
    var sh = findSheet_('Доступы'); ensureAccCols_(sh);
    sh.getRange(user.row, 17).setValue('');
    CacheService.getScriptCache().remove('users');
    return { success: true, linked: false, msg: 'Telegram отключён' };
  });
}
function tgTest(token) {
  return api_(token, { wh: true }, function (user) {
    if (!user.tgChat) fail_('Сначала подключите Telegram.');
    if (!tgSend_(user.tgChat, '🔔 Проверка: уведомления Rayes Systema работают.')) fail_('Не удалось отправить. Возможно, бот заблокирован в Telegram — откройте бота и нажмите «Старт».');
    return { success: true, msg: 'Отправлено — проверьте Telegram' };
  });
}
// Утренняя сводка менеджерам: звонки на сегодня и просроченные (вызывается в 07:00 вместе с резервами)
function callsDigest_() {
  if (!tgToken_()) return 0;
  var today = todayIso_(), list = readClients_().list, n = 0;
  loadUsers_().forEach(function (u) {
    if (u.role !== 'manager' || !u.tgChat || u.blocked) return;
    var mine = list.filter(function (c) { return c.manager && canSeeClient_(u, c.manager) && c.nextCall && c.nextCall <= today && c.clientClass !== 'Закрылся' && !(c.dossier && c.dossier.archived); });
    if (!mine.length) return;
    var late = mine.filter(function (c) { return c.nextCall < today; });
    var txt = '📞 Звонки на сегодня: ' + (mine.length - late.length) + (late.length ? ', просрочено: ' + late.length : '') + '\n\n' +
      mine.slice(0, 25).map(function (c) { return (c.nextCall < today ? '⚠️ ' : '• ') + c.name + (c.city ? ' (' + c.city + ')' : '') + (c.phone ? ' — ' + c.phone : ''); }).join('\n') +
      (mine.length > 25 ? '\n… и ещё ' + (mine.length - 25) : '');
    if (tgSend_(u.tgChat, txt)) n++;
  });
  return n;
}

function adminListUsers(token) {
  return api_(token, { admin: true }, function () {
    return { users: loadUsers_().map(function (u) { return { login: u.rawLogin || u.login, name: u.name, role: u.roleKey || u.role, title: u.title || roleTitle_('', u.role), lang: u.lang, email: u.email, hasPassword: !!u.pass, ship: u.ship === true ? 'да' : u.ship === false ? 'нет' : '', blocked: u.blocked || '', plan: u.plan || '', tg: !!u.tgChat, full: isFull_(u) }; }) };
  });
}

function adminSaveUser(token, d) {
  return api_(token, { admin: true, lock: true }, function (user) {
    d = d || {};
    var lg = String(d.login || '').trim();
    if (!lg) fail_('Укажите логин.');
    var sh = findSheet_('Доступы');
    ensureAccCols_(sh);
    var key = ROLE_LABELS[d.role] ? d.role : '', role = normalizeRole_(key), cell = roleLabel_(key);
    if (!cell) fail_('Выберите роль из списка.');
    var existing = findUser_(lg);
    // Администратор не может назначать полные роли и менять Собственника/Инженера (иначе сам себе откроет аналитику и журнал)
    if (!isFull_(user) && (key === 'owner' || key === 'engineer' || (existing && isFull_(existing)))) fail_('Назначать и изменять роли «Собственник» и «Инженер-программист» могут только они сами.');
    var ship = d.ship === 'да' || d.ship === 'нет' ? d.ship : '';
    if (existing) {
      sh.getRange(existing.row, 3).setValue(d.name || existing.name);
      sh.getRange(existing.row, 4).setValue(cell);
      sh.getRange(existing.row, 14).setValue(ship);
      if (d.plan !== undefined) sh.getRange(existing.row, 16).setValue(num_(d.plan) > 0 ? r2_(num_(d.plan)) : '');
      if (d.lang) sh.getRange(existing.row, 5).setValue(String(d.lang).toUpperCase());
      if (d.password) {
        if (String(d.password).length < 6) fail_('Пароль — минимум 6 символов.');
        sh.getRange(existing.row, 2).setValue(makeHash_(String(d.password)));
      }
    } else {
      if (!d.password || String(d.password).length < 6) fail_('Для нового сотрудника задайте пароль (минимум 6 символов).');
      if (weakPass_(d.password)) fail_('Слишком простой пароль для нового сотрудника. Минимум 6 символов, не 123456 / qwerty.');
      sh.appendRow([lg, makeHash_(String(d.password)), txt_(d.name || lg), cell, (d.lang || 'RU').toUpperCase(), '', '', '', '', '', '', '', '', ship, '', num_(d.plan) > 0 ? r2_(num_(d.plan)) : '', '']);
    }
    CacheService.getScriptCache().remove('users');
    addHistory_('СОТРУДНИКИ', '👤 Сотрудник «' + lg + '» (' + roleTitle_(cell, role) + ') сохранён', user.name);
    return { success: true, msg: '✅ Сотрудник сохранён' };
  });
}

// Меню: в «Доступах» роли приводятся к единому написанию, в столбце D — выпадающий список, в N — «Отгрузка» (да/нет/пусто).
function setupAccessSheet() {
  ownerOnly_();
  resetX_();
  var sh = findSheet_('Доступы');
  if (!sh) fail_('Нет листа «Доступы».');
  ensureAccCols_(sh);
  var n = Math.max(1, sh.getMaxRows() - 1), col = sh.getRange(2, 4, n, 1), vals = col.getValues(), bad = [];
  var keyOf = function (raw) {
    var r = lower_(raw);
    if (OWNER_WORDS.indexOf(r) >= 0) return 'owner';
    if (ENGINEER_WORDS.indexOf(r) >= 0) return 'engineer';
    return normalizeRole_(raw);
  };
  var out = vals.map(function (v, i) {
    if (v[0] === '' || v[0] === null) return [''];
    var k = keyOf(v[0]);
    if (!k) { bad.push('строка ' + (i + 2) + ': «' + v[0] + '»'); return [v[0]]; }
    return [ROLE_LABELS[k]];
  });
  col.clearDataValidations();
  col.setValues(out);
  var labels = Object.keys(ROLE_LABELS).map(function (k) { return ROLE_LABELS[k]; });
  col.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(labels, true).setAllowInvalid(false)
    .setHelpText('Роль только из списка. Любое другое значение = нет доступа.').build());
  sh.getRange(2, 14, n, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['да', 'нет'], true).setAllowInvalid(false)
    .setHelpText('Может ли менеджер сам отгружать. Пусто — по общей настройке manager_ship.').build());
  CacheService.getScriptCache().remove('users');
  var msg = bad.length ? 'Не распознаны (доступа у них не будет, выберите роль из списка):\n' + bad.join('\n') : 'Все роли приведены к списку.';
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
  return msg;
}

function canSeeClient_(user, manager) {
  if (user.role === 'admin') return true;
  if (user.role === 'warehouse') return false;
  var m = lower_(manager);
  return !m || m === lower_(user.name) || m === user.login || m === lower_(user.rawLogin);
}

// -------------------------------------------------------------------------
// Клиенты
// -------------------------------------------------------------------------
function clientObj_(r, rowNum) {
  var d = {};
  try { d = JSON.parse(str_(r[12]) || '{}') || {}; } catch (e) {}
  return {
    row: rowNum, id: str_(r[0]), nextCall: str_(r[1]), city: str_(r[2]), name: str_(r[3]), phone: str_(r[4]),
    lastContact: str_(r[5]), clientClass: str_(r[6]) || 'Хороший', health: str_(r[7]) || 'Нормально',
    balance: num_(r[8]), manager: str_(r[9]).trim(), notes: str_(r[10]), hideDate: str_(r[11]), dossier: d,
    stage: str_(r[13]) || 'Клиент',
    creditLimit: (r[14] === '' || r[14] === undefined || r[14] === null) ? null : num_(r[14]),
    terms: (r[15] === '' || r[15] === undefined || r[15] === null) ? null : num_(r[15]),
    created: str_(r[16])
  };
}

// Текст, начинающийся с + = - @, таблица считает формулой: «+7 909 354 7992» превращался в #ERROR!.
// Апостроф в начале заставляет хранить его как текст (при чтении апострофа нет).
function txt_(v) { var s = String(v === null || v === undefined ? '' : v); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function clientToRow_(c) {
  return [c.id, c.nextCall || '', txt_(c.city), txt_(c.name), txt_(c.phone), c.lastContact || '', c.clientClass || 'Хороший',
    c.health || 'Нормально', c.balance || 0, txt_(c.manager), txt_(c.notes), c.hideDate || '', JSON.stringify(c.dossier || {}),
    c.stage || 'Клиент', c.creditLimit === null || c.creditLimit === undefined ? '' : c.creditLimit,
    c.terms === null || c.terms === undefined ? '' : c.terms, c.created || ''];
}

function readClients_() { return rm_('readClients_', readClients_0_); }
function readClients_0_() {
  var sh = ensureSheet_('Клиенты', H_CLIENTS), list = [];
  readBody_(sh, 17).forEach(function (r, i) { if (str_(r[0])) list.push(clientObj_(r, i + 2)); });
  return { sheet: sh, list: list };
}

function findClient_(id) {
  var cs = readClients_();
  for (var i = 0; i < cs.list.length; i++) if (cs.list[i].id === String(id)) return { sheet: cs.sheet, c: cs.list[i], all: cs.list };
  return null;
}

function clientDigits_(c) {
  var out = [];
  var p = digits_(c.phone); if (p.length >= 7) out.push(p.slice(-10));
  (c.dossier.reps || []).forEach(function (r) { var d = digits_(r.phone); if (d.length >= 7) out.push(d.slice(-10)); });
  return out;
}

function findDuplicates_(all, excludeId, phones, inn) {
  var res = [];
  all.forEach(function (c) {
    if (c.id === excludeId) return;
    var why = '';
    var cp = clientDigits_(c);
    for (var i = 0; i < phones.length; i++) if (cp.indexOf(phones[i]) >= 0) { why = 'телефон'; break; }
    if (!why && inn && c.dossier.inn && digits_(c.dossier.inn) === inn) why = 'ИНН';
    if (why) res.push({ id: c.id, name: c.name, city: c.city, manager: c.manager, reason: why });
  });
  return res.slice(0, 5);
}


function normUrl_(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s\/$.?#][^\s]*\.[^\s]{2,}$/i.test(u)) fail_('Некорректный адрес сайта: ' + u);
  return u;
}

function saveClient(token, form, force) {
  return api_(token, { lock: true }, function (user) {
    form = form || {};
    if (!form.id) { var dupc = idemGet_(form.reqId); if (dupc) return dupc; }
    var found = form.id ? findClient_(form.id) : null;
    var old = found ? found.c : null;
    if (old && !canSeeClient_(user, old.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var dossier = {};
    try { dossier = JSON.parse(form.dossier || '{}') || {}; } catch (e) {}
    var reps = (dossier.reps || []).slice(0, 12);
    dossier.reps = reps;
    dossier.email = String(dossier.email || '').trim().toLowerCase();
    if (dossier.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(dossier.email)) fail_('Некорректный e-mail: ' + dossier.email);
    dossier.website = normUrl_(dossier.website);
    if (old && old.dossier && old.dossier.geo) dossier.geo = old.dossier.geo;
    if (old && old.dossier && old.dossier.promises) dossier.promises = old.dossier.promises;
    if (old && old.dossier && old.dossier.archived) dossier.archived = old.dossier.archived;
    var phone = String(form.phone || (reps[0] && reps[0].phone) || '').trim();
    var name = String(form.name || '').trim();
    if (!name || !phone) fail_('Укажите наименование и телефон представителя.');

    var all = found ? found.all : readClients_().list;
    var phones = clientDigits_({ phone: phone, dossier: dossier });
    var innD = digits_(dossier.inn);
    var dups = findDuplicates_(all, old ? old.id : '', phones, innD.length >= 10 ? innD : '');
    if (dups.length && !force) return { success: false, duplicates: dups };

    var isAdmin = user.role === 'admin';
    var c = old ? old : { id: 'ID-' + Date.now() + '-' + Math.floor(Math.random() * 9000 + 1000), balance: 0, created: todayIso_(), dossier: {}, creditLimit: null, terms: null };
    var before = old ? JSON.parse(JSON.stringify(old)) : null;
    c.name = name; c.city = String(form.city || '').trim(); c.phone = phone;
    c.dossier = dossier;
    c.nextCall = form.nextCall || ''; c.lastContact = form.lastContact || c.lastContact || todayIso_();
    c.clientClass = form.clientClass || c.clientClass || 'Хороший';
    c.health = form.health || c.health || 'Нормально';
    c.stage = form.stage || c.stage || 'Клиент';
    c.notes = form.notes !== undefined ? form.notes : c.notes;
    c.manager = (isAdmin && form.manager) ? form.manager : (old ? old.manager : user.name);
    if (isAdmin) {
      if (form.clearHistory) c.hideDate = todayIso_();
      if (form.creditLimit !== undefined) c.creditLimit = (form.creditLimit === '' || form.creditLimit === null) ? null : num_(form.creditLimit);
      if (form.terms !== undefined) c.terms = (form.terms === '' || form.terms === null) ? null : num_(form.terms);
    }
    if (old) {
      found.sheet.getRange(old.row, 1, 1, 17).setValues([clientToRow_(c)]);
      var ch = [];
      if (before.name !== c.name) ch.push('Орг: ' + before.name + ' ➔ ' + c.name);
      if (before.clientClass !== c.clientClass) ch.push('Класс: ' + before.clientClass + ' ➔ ' + c.clientClass);
      if (before.nextCall !== c.nextCall) ch.push('Звонок: ' + before.nextCall + ' ➔ ' + c.nextCall);
      if (before.manager !== c.manager) ch.push('Менеджер: ' + before.manager + ' ➔ ' + c.manager);
      if (before.creditLimit !== c.creditLimit) ch.push('Лимит: ' + before.creditLimit + ' ➔ ' + c.creditLimit);
      addHistory_(c.id, ch.length ? '📝 Изменено: ' + ch.join(' | ') : '📝 Обновлена карточка клиента', user.name);
    } else {
      var sh = ensureSheet_('Клиенты', H_CLIENTS);
      sh.appendRow(clientToRow_(c));
      addHistory_(c.id, '✨ Создан клиент: ' + c.name, user.name);
    }
    return old ? { success: true, id: c.id, msg: '✅ Профиль клиента сохранён' } : idemPut_(form.reqId, { success: true, id: c.id, msg: '✅ Профиль клиента сохранён' });
  });
}

// -------------------------------------------------------------------------
// Карта клиентов: координаты хранятся в досье клиента (dossier.geo)
// -------------------------------------------------------------------------
function geoQuery_(c) {
  var d = c.dossier || {};
  return [d.address || '', c.city || ''].map(function (x) { return String(x).trim(); }).filter(Boolean).join(', ');
}
function geoOf_(c) {
  var g = c.dossier && c.dossier.geo;
  if (!g || g.lat === undefined || g.lat === null || g.fail || g.q !== geoQuery_(c)) return null;
  return [g.lat, g.lng, g.approx ? 1 : 0, g.manual ? 1 : 0];
}

function geocodeClients(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var cs = readClients_(), todo = [];
    cs.list.forEach(function (c) {
      if (!canSeeClient_(user, c.manager)) return;
      var q = geoQuery_(c); if (!q) return;
      var g = c.dossier.geo;
      if (!g || g.q !== q || (g.fail && p.retry)) todo.push({ c: c, q: q });
    });
    var batch = todo.slice(0, 20), found = 0, failed = 0, done = 0, limit = false, gc = Maps.newGeocoder().setLanguage('ru');
    function look(q) {
      var r = gc.geocode(q);
      if (r && r.status === 'OVER_QUERY_LIMIT') { limit = true; return null; }
      if (r && r.status === 'OK' && r.results && r.results.length) { var l = r.results[0].geometry.location; return { lat: Math.round(l.lat * 1e6) / 1e6, lng: Math.round(l.lng * 1e6) / 1e6 }; }
      return null;
    }
    for (var i = 0; i < batch.length && !limit; i++) {
      var x = batch[i], g2 = { q: x.q, at: todayIso_() }, pt = null;
      try {
        pt = look(x.q);
        if (!pt && !limit && x.c.city && x.q !== String(x.c.city).trim()) { pt = look(String(x.c.city).trim()); if (pt) g2.approx = true; }
      } catch (e) { pt = null; }
      if (limit) break;
      if (pt) { g2.lat = pt.lat; g2.lng = pt.lng; found++; } else { g2.fail = true; failed++; }
      x.c.dossier.geo = g2;
      cs.sheet.getRange(x.c.row, 1, 1, 17).setValues([clientToRow_(x.c)]);
      done++;
    }
    return { success: true, done: done, found: found, failed: failed, left: todo.length - done, limit: limit, total: todo.length };
  });
}

function setClientGeo(token, id, lat, lng) {
  return api_(token, { lock: true }, function (user) {
    var f = findClient_(id);
    if (!f) fail_('Клиент не найден.');
    if (!canSeeClient_(user, f.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    lat = Number(lat); lng = Number(lng);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail_('Некорректные координаты.');
    f.c.dossier.geo = { q: geoQuery_(f.c), lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, manual: true, at: todayIso_() };
    f.sheet.getRange(f.c.row, 1, 1, 17).setValues([clientToRow_(f.c)]);
    return { success: true, geo: geoOf_(f.c) };
  });
}

// Запустите из редактора Apps Script (Выполнить → diagnose): покажет, что работает, что падает и сколько мс занимает каждый шаг.
function diagnose() {
  ownerOnly_();
  var out = [], tAll = Date.now();
  resetX_();
  function step(name, fn) {
    var t = Date.now();
    try { var r = fn(); out.push('OK   ' + name + ' — ' + (Date.now() - t) + ' мс' + (r !== undefined ? ' · ' + r : '')); }
    catch (e) { out.push('FAIL ' + name + ' — ' + (e && e.message) + '\n       ' + String((e && e.stack) || '').split('\n').slice(0, 4).join('\n       ')); }
  }
  try { CacheService.getScriptCache().removeAll(['users', 'catalog', 'settings']); } catch (e) {}
  step('Таблица открывается', function () { return ss_().getName(); });
  step('Листы', function () { return ss_().getSheets().map(function (s) { return s.getName(); }).join(', '); });
  var admin = null;
  step('Доступы (пользователи)', function () { var l = loadUsers_(); admin = l.filter(function (u) { return isFull_(u); })[0] || l.filter(function (u) { return u.role === 'admin'; })[0] || l[0]; return l.length + ' польз.'; });
  step('Клиенты', function () { return readClients_().list.length + ' шт.'; });
  step('Финансы', function () { return readFin_().rows.length + ' строк'; });
  step('Склад', function () { return readStock_().list.length + ' позиций'; });
  step('Рулоны', function () { return readRolls_().list.length + ' рулонов'; });
  step('Прайс', function () { return Object.keys(getCatalog_()).length + ' тканей'; });
  step('Настройки', function () { return Object.keys(getSettings_()).length + ' параметров'; });
  step('Полная загрузка как при входе (1-й раз)', function () { var b = bootstrap_(admin); return 'клиентов ' + b.clients.length + ', ' + Math.round(JSON.stringify(b).length / 1024) + ' КБ'; });
  resetX_();
  step('Полная загрузка (повторно)', function () { var b = bootstrap_(admin); return Math.round(JSON.stringify(b).length / 1024) + ' КБ'; });
  step('Аналитика (период «всё время»)', function () {
    var tk = 'diag' + Utilities.getUuid(); CacheService.getScriptCache().put('s_' + tk, admin.login, 120);
    var r = getAnalytics(tk, {}); CacheService.getScriptCache().remove('s_' + tk);
    if (r && r.error) throw new Error(r.error);
    return 'ок';
  });
  step('Карта: геокодер Google', function () { var r = Maps.newGeocoder().geocode('Москва'); return r.status; });
  out.push('ИТОГО: ' + (Date.now() - tAll) + ' мс');
  Logger.log(out.join('\n'));
  return out.join('\n');
}

// Удаление клиента (Админ / Собственник / Инженер-программист).
// Клиент без отгрузок, оплат и возвратов удаляется вместе с черновиками и заявками.
// Клиент с движениями НЕ удаляется: он уходит в архив — скрыт из списков, вся история и долги сохраняются.
function deleteClient(token, id) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var f = findClient_(id);
    if (!f) fail_('Клиент не найден.');
    var c = f.c, fin = readFin_(), rows = fin.rows.filter(function (x) { return x.clientId === c.id; });
    var hard = rows.filter(function (x) { return x.status !== ST.CANC && ((x.type === 'ORDER' && x.status === ST.SHIP) || x.type === 'PAYMENT' || x.type === 'RETURN'); });
    if (hard.length) {
      var open = rows.filter(function (x) { return x.type === 'ORDER' && (x.status === ST.CONF || x.status === ST.REQ); });
      if (open.length) fail_('У клиента есть резерв или заявка (' + open.map(function (x) { return x.docNo; }).join(', ') + '). Сначала снимите их, затем архивируйте.');
      c.dossier = c.dossier || {};
      c.dossier.archived = { date: todayIso_(), by: user.name };
      f.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
      var fc = calcFin_(rows, termsFor_(c, getSettings_()));
      addHistory_(c.id, '🗄 Клиент перенесён в архив: ' + c.name + ' (отгрузок/оплат/возвратов: ' + hard.length + ', баланс $' + fc.balance + ')', user.name);
      return { success: true, archived: true, msg: '🗄 «' + c.name + '» перенесён в архив. История и долги сохранены' + (fc.balance < -0.005 ? ' (долг $' + (-fc.balance) + ' остаётся в учёте)' : '') + '.' };
    }
    rows.forEach(function (x) { if (x.type === 'ORDER') closeDemandsByOp_(x.opId); });
    rows.map(function (x) { return x.row; }).sort(function (a, b) { return b - a; }).forEach(function (r) { fin.sheet.deleteRow(r); });
    var ash = ensureSheet_('Активность', H_ACT), ad = readBody_(ash, 9), arows = [];
    ad.forEach(function (r, i) { if (str_(r[0]) === c.id) arows.push(i + 2); });
    arows.sort(function (a, b) { return b - a; }).forEach(function (r) { ash.deleteRow(r); });
    f.sheet.deleteRow(c.row);
    addHistory_(c.id, '🗑 Клиент удалён: ' + c.name + (rows.length ? ' (черновиков/отменённых строк: ' + rows.length + ')' : ''), user.name);
    return { success: true, msg: '🗑 Клиент «' + c.name + '» удалён' };
  });
}

function restoreClient(token, id) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var f = findClient_(id);
    if (!f) fail_('Клиент не найден.');
    var c = f.c;
    if (!c.dossier || !c.dossier.archived) fail_('Клиент не в архиве.');
    delete c.dossier.archived;
    f.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
    addHistory_(c.id, '♻️ Клиент возвращён из архива', user.name);
    return { success: true, msg: '♻️ «' + c.name + '» возвращён из архива' };
  });
}

function quickUpdateClient(token, id, patch) {
  return api_(token, { lock: true }, function (user) {
    var f = findClient_(id);
    if (!f) fail_('Клиент не найден.');
    if (!canSeeClient_(user, f.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    patch = patch || {};
    var c = f.c, msgs = [];
    if (patch.nextCall !== undefined) { msgs.push('Звонок: ' + c.nextCall + ' ➔ ' + patch.nextCall); c.nextCall = patch.nextCall || ''; }
    if (patch.stage) { msgs.push('Стадия: ' + c.stage + ' ➔ ' + patch.stage); c.stage = patch.stage; }
    if (patch.clientClass) { msgs.push('Класс: ' + c.clientClass + ' ➔ ' + patch.clientClass); c.clientClass = patch.clientClass; }
    f.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
    if (msgs.length) addHistory_(c.id, '📝 ' + msgs.join(' | '), user.name);
    return { success: true };
  });
}

function importClients(token, rows) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!rows || !rows.length) fail_('Файл пуст.');
    var cs = readClients_(), all = cs.list.slice(), added = [], skipped = 0, today = todayIso_();
    rows.slice(0, 2000).forEach(function (r, i) {
      var name = String(r.name || '').trim(), phone = String(r.phone || '').trim();
      if (!name || !phone) { skipped++; return; }
      var inn = digits_(r.inn);
      var dossier = { reps: [{ name: r.contact || '', role: 'Менеджер', phone: phone, city: r.city || '' }], tk: r.tk || 'Самовывоз', inn: r.inn || '', email: String(r.email || '').trim().toLowerCase(), website: String(r.website || '').trim(), address: '', ogrn: '', account: '', legalAddress: '' };
      var tmp = { id: 'ID-' + Date.now() + '-' + i, name: name, city: String(r.city || ''), phone: phone, dossier: dossier };
      var dups = findDuplicates_(all, '', clientDigits_(tmp), inn.length >= 10 ? inn : '');
      if (dups.length) { skipped++; return; }
      var c = { id: tmp.id, nextCall: '', city: tmp.city, name: name, phone: phone, lastContact: '', clientClass: 'Хороший', health: 'Нормально', balance: 0, manager: String(r.manager || '').trim(), notes: '', hideDate: '', dossier: dossier, stage: 'Лид', creditLimit: null, terms: null, created: today };
      all.push(c); added.push(clientToRow_(c));
    });
    if (added.length) cs.sheet.getRange(cs.sheet.getLastRow() + 1, 1, added.length, 17).setValues(added);
    addHistory_('КЛИЕНТЫ', '⬆️ Импорт клиентов: добавлено ' + added.length + ', пропущено ' + skipped, user.name);
    return { success: true, msg: '✅ Импорт: добавлено ' + added.length + ', пропущено (дубли/пустые) ' + skipped };
  });
}

function bulkUpdateClients(token, ids, patch) {
  return api_(token, { admin: true, lock: true }, function (user) {
    patch = patch || {};
    var cs = readClients_(), set = {}, n = 0;
    (ids || []).forEach(function (i) { set[i] = true; });
    cs.list.forEach(function (c) {
      if (!set[c.id]) return;
      if (patch.manager) c.manager = patch.manager;
      if (patch.clientClass) c.clientClass = patch.clientClass;
      if (patch.stage) c.stage = patch.stage;
      cs.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
      n++;
    });
    addHistory_('КЛИЕНТЫ', '🧩 Массовое изменение: ' + n + ' клиентов (' + JSON.stringify(patch) + ')', user.name);
    return { success: true, msg: '✅ Обновлено клиентов: ' + n };
  });
}

// -------------------------------------------------------------------------
// Финансы: строки, баланс, FIFO, Aging
// -------------------------------------------------------------------------
function finObj_(r, rowNum) {
  var cid = str_(r[0]);
  if (!cid) return null;
  var exp = num_(r[2]), rec = num_(r[3]);
  var type = str_(r[10]) || (exp > 0 ? 'ORDER' : 'PAYMENT');
  var status = str_(r[9]) || (type === 'ORDER' ? ST.SHIP : 'Проведён');
  return {
    row: rowNum, clientId: cid, date: str_(r[1]), expense: exp, receipt: rec, rub: r[4], rate: r[5], notes: str_(r[6]),
    itemsJson: str_(r[7]), docNo: str_(r[8]), status: status, type: type, dueDate: str_(r[11]),
    opId: str_(r[12]) || ('L' + rowNum), author: str_(r[13]), ref: str_(r[14]),
    reserveUntil: str_(r[15]), reserveBy: str_(r[16]), reserveReminded: str_(r[17])
  };
}

function readFin_() { return rm_('readFin_', readFin_0_); }
function readFin_0_() {
  var sh = ensureSheet_('Финансы', H_FIN), rows = [];
  readBody_(sh, 18).forEach(function (r, i) { var f = finObj_(r, i + 2); if (f) rows.push(f); });
  return { sheet: sh, rows: rows };
}

// Оплата «Внесена» (менеджер, ещё не подтверждена админом) уже уменьшает долг — отмечается в unconfirmed.
// Возврат «Ждёт подтверждения» (склад принял, админ ещё не подтвердил зачёт) долг НЕ уменьшает — pendingReturns.
function calcFin_(rows, terms) {
  var orders = [], credits = 0, confirmed = 0, shipped = 0, paid = 0, returns = 0, unconfirmed = 0, pendingReturns = 0;
  rows.forEach(function (f) {
    if (f.status === ST.CANC) return;
    if (f.type === 'ORDER') {
      if (f.status === ST.SHIP) { orders.push(f); shipped += f.expense; }
      else if (f.status === ST.CONF) confirmed += f.expense;
    } else if (f.type === 'PAYMENT') { credits += f.receipt; paid += f.receipt; if (f.status === PAY_ENT) unconfirmed += f.receipt; }
    else if (f.type === 'RETURN') {
      if (f.status === RET_CHECK) { pendingReturns += f.receipt; return; }
      credits += f.receipt; returns += f.receipt;
    }
  });
  orders.sort(function (a, b) { return (parseDate_(a.date) - parseDate_(b.date)) || (a.row - b.row); });
  var left = credits, now = Date.now(), debt = 0, overdue = 0, maxOverdue = 0;
  var aging = { d0_7: { count: 0, amount: 0 }, d8_14: { count: 0, amount: 0 }, d15_30: { count: 0, amount: 0 }, d30_plus: { count: 0, amount: 0 } };
  orders.forEach(function (o) {
    var pay = Math.min(left, o.expense); left -= pay;
    o.paid = r2_(pay); o.outstanding = r2_(o.expense - pay);
    var ts = parseDate_(o.date);
    o.age = ts ? Math.max(0, Math.round((parseDate_(todayIso_()) - ts) / 86400000)) : 0;   // в календарных днях
    var due = o.dueDate ? parseDate_(o.dueDate) : (ts ? ts + terms * 86400000 : 0);
    o.overdueDays = (o.outstanding > 0.005 && due && now > due) ? Math.floor((now - due) / 86400000) : 0;
    if (o.outstanding > 0.005) {
      debt += o.outstanding;
      var b = o.age <= 7 ? 'd0_7' : o.age <= 14 ? 'd8_14' : o.age <= 30 ? 'd15_30' : 'd30_plus';
      aging[b].count++; aging[b].amount += o.outstanding;
      if (o.overdueDays > 0) { overdue += o.outstanding; if (o.overdueDays > maxOverdue) maxOverdue = o.overdueDays; }
    }
  });
  Object.keys(aging).forEach(function (k) { aging[k].amount = r2_(aging[k].amount); });
  return {
    balance: r2_(credits - shipped), debt: r2_(debt), advance: r2_(left), confirmed: r2_(confirmed),
    shipped: r2_(shipped), paid: r2_(paid), returns: r2_(returns), overdue: r2_(overdue), maxOverdueDays: maxOverdue,
    aging: aging, orders: orders, unconfirmed: r2_(unconfirmed), pendingReturns: r2_(pendingReturns)
  };
}

function termsFor_(c, settings) { return c.terms !== null && c.terms !== undefined ? c.terms : num_(settings.default_terms_days); }
function limitFor_(c, settings) { return c.creditLimit !== null && c.creditLimit !== undefined ? c.creditLimit : num_(settings.default_credit_limit); }

function syncClientBalance_(clientId) {
  var f = findClient_(clientId);
  if (!f) return 0;
  var settings = getSettings_();
  var rows = readFin_().rows.filter(function (x) { return x.clientId === clientId; });
  var fc = calcFin_(rows, termsFor_(f.c, settings));
  f.sheet.getRange(f.c.row, 9).setValue(fc.balance);
  return fc.balance;
}

function creditCheck_(user, cl, finRows, newTotal, force, settings, excludeOp) {
  var rows = finRows.filter(function (f) { return f.clientId === cl.id && f.opId !== excludeOp; });
  var fc = calcFin_(rows, termsFor_(cl, settings));
  var limit = limitFor_(cl, settings);
  var exposure = -fc.balance + fc.confirmed + newTotal;
  // Просрочка НЕ запрещает резерв/заявку/отгрузку (решение 23.10.2026) — только оповещение.
  // Лимит кредита по-прежнему проводит только Администратор.
  var warn = [];
  if (fc.overdue > 0.005) warn.push('⚠️ Внимание: у клиента просроченная задолженность $' + fc.overdue + ' (до ' + fc.maxOverdueDays + ' дн.). Напомните клиенту об оплате.');
  if (exposure > limit + 0.005) {
    var lim = 'Превышен лимит кредита: долг+резервы+заказ = $' + r2_(exposure) + ' при лимите $' + limit + (limit === 0 ? ' (только предоплата).' : '.');
    if (user.role === 'admin' && force) warn.push('Проведено с разрешения Админа: ' + lim);
    else fail_(lim + (user.role === 'admin' ? '' : ' Проведение возможно только с разрешения Администратора.'), user.role === 'admin' ? 'CREDIT_ADMIN' : 'CREDIT');
  }
  return warn;
}

// -------------------------------------------------------------------------
// Склад: остатки, резервы, потребности, контейнеры, прогноз
// -------------------------------------------------------------------------
function readStock_() { return rm_('readStock_', readStock_0_); }
function readStock_0_() {
  var sh = ensureSheet_('Склад', H_STOCK), map = {}, list = [];
  readBody_(sh, 8).forEach(function (r, i) {
    var col = str_(r[0]).trim(); if (!col) return;
    var color = str_(r[1]).trim();
    var o = { row: i + 2, collection: col, color: color, m: num_(r[2]), updatedAt: str_(r[4]), updatedBy: str_(r[5]), note: str_(r[6]), min: (r[7] === '' || r[7] === undefined) ? null : num_(r[7]) };
    map[col + '|' + color] = o; list.push(o);
  });
  return { sheet: sh, map: map, list: list };
}

function applyDeltas_(deltas, user, note) {
  var agg = {};
  deltas.forEach(function (d) {
    var col = String(d.collection || '').trim(), color = String(d.color || '1').trim(), k = col + '|' + color;
    if (!col) return;
    if (!agg[k]) agg[k] = { collection: col, color: color, delta: 0 };
    agg[k].delta += num_(d.meters);
  });
  var st = readStock_(), nowStr = stamp_(), append = [];
  for (var k in agg) {
    var a = agg[k], cur = st.map[k];
    if (cur) {
      var nm = Math.max(0, r2_(cur.m + a.delta));
      var vals = [[nm, r1_(nm / stdRoll_()), nowStr, user.name]];
      st.sheet.getRange(cur.row, 3, 1, 4).setValues(vals);
      if (note) st.sheet.getRange(cur.row, 7).setValue(note);
    } else if (a.delta > 0) {
      append.push([a.collection, a.color, r2_(a.delta), r1_(a.delta / stdRoll_()), nowStr, user.name, note || 'Приход', '']);
    }
  }
  if (append.length) st.sheet.getRange(st.sheet.getLastRow() + 1, 1, append.length, 8).setValues(append);
}

function reservedMap_(finRows, excludeOp) {
  var res = {};
  finRows.forEach(function (f) {
    if (f.type !== 'ORDER' || f.status !== ST.CONF || f.opId === excludeOp) return;
    parseItems_(f.itemsJson).forEach(function (it) {
      if (it.isSample) return;
      var k = it.collection + '|' + it.color;
      res[k] = (res[k] || 0) + num_(it.meters);
    });
  });
  return res;
}

function availability_(items, finRows, excludeOp) {
  var st = readStock_(), res = reservedMap_(finRows, excludeOp), need = {}, short = [], avail = {};
  items.forEach(function (it) {
    if (it.isSample) return;
    var k = it.collection + '|' + it.color;
    need[k] = (need[k] || 0) + num_(it.meters);
  });
  for (var k in need) {
    var stock = st.map[k] ? st.map[k].m : 0;
    var av = stock - (res[k] || 0);
    avail[k] = { stock: stock, avail: av };
    if (need[k] > av + 0.0001) {
      var p = k.split('|');
      short.push({ collection: p[0], color: p[1], need: r2_(need[k]), avail: r2_(Math.max(0, av)), stock: r2_(stock), deficit: r2_(need[k] - Math.max(0, av)) });
    }
  }
  return { short: short, avail: avail };
}

function recordDemands_(user, cl, short, opId, docNo) {
  if (!short.length) return;
  var sh = ensureSheet_('Потребности', H_DEM), today = todayIso_(), rows = [];
  short.forEach(function (s, i) {
    rows.push(['REQ-' + Date.now() + '-' + i + Math.floor(Math.random() * 100), today, cl.id, cl.name, user.name, s.collection, s.color,
      s.need, s.avail, s.deficit, 'Актуально', 'Резерв заказа ' + docNo, opId]);
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, 13).setValues(rows);
}

function closeDemandsByOp_(opId) {
  var sh = ensureSheet_('Потребности', H_DEM);
  readBody_(sh, 13).forEach(function (r, i) {
    if (str_(r[12]) === opId && str_(r[10]) !== 'Закрыто') sh.getRange(i + 2, 11).setValue('Закрыто');
  });
}

function warehouseState_(user, finRead) {
  var fin = finRead || readFin_(), st = readStock_(), catalog = getCatalog_(), settings = getSettings_();
  var defMin = num_(settings.min_stock_m), res = {}, vel = {}, now = Date.now();
  fin.rows.forEach(function (f) {
    if (f.type !== 'ORDER') return;
    var items = parseItems_(f.itemsJson);
    if (f.status === ST.CONF) {
      items.forEach(function (it) { if (!it.isSample) { var k = it.collection + '|' + it.color; res[k] = (res[k] || 0) + num_(it.meters); } });
    } else if (f.status === ST.SHIP) {
      var ts = parseDate_(f.date);
      if (ts && now - ts <= 90 * 86400000) items.forEach(function (it) { if (!it.isSample) vel[it.collection] = (vel[it.collection] || 0) + num_(it.meters); });
    }
  });

  var containers = [], inTransit = {}, inTransitByCol = {}, tUnk = {};
  var ctSheet = ensureSheet_('Контейнеры', H_CONT);
  readBody_(ctSheet, 9).forEach(function (r) {
    var cid = str_(r[0]); if (!cid) return;
    var dep = str_(r[2]), depTs = parseDate_(dep), eta = str_(r[3]), stage = str_(r[4]) || 'В пути (Море / ЖД)';
    var days = depTs ? Math.max(0, Math.floor((now - depTs) / 86400000)) : 0;
    var minEta = '', maxEta = '';
    if (depTs) { minEta = iso_(new Date(depTs + 45 * 86400000)); maxEta = iso_(new Date(depTs + 75 * 86400000)); if (!eta) eta = iso_(new Date(depTs + 60 * 86400000)); }
    var itemsJson = str_(r[5]);
    if (stage !== 'Разгружен на склад') {
      parseItems_(itemsJson).forEach(function (it) {
        var m = num_(it.meters) || num_(it.rolls) * stdRoll_(), k = it.collection + '|' + it.color;
        inTransit[k] = (inTransit[k] || 0) + m;
        if (it.qtyUnknown) tUnk[k] = 1;
        inTransitByCol[it.collection] = (inTransitByCol[it.collection] || 0) + m;
      });
    }
    containers.push({ id: cid, name: str_(r[1]), departureDate: dep, etaDate: eta, minEtaDate: minEta, maxEtaDate: maxEta, daysInTransit: days, stage: stage, itemsJson: itemsJson, summary: str_(r[6]), receivedDate: str_(r[7]), updatedBy: str_(r[8]) });
  });

  var rollsAll = readRolls_(), tr = trackedMap_(rollsAll), rollsN = 0, rollsM = 0, untrackedM = 0;
  var list = [], stockMap = {}, byCol = {}, low = 0, zero = 0;
  st.list.forEach(function (o) {
    var k = o.collection + '|' + o.color, rs = res[k] || 0, min = o.min !== null ? o.min : defMin;
    var item = { collection: o.collection, color: o.color, meters: r2_(o.m), rolls: r1_(o.m / stdRoll_()), reserved: r2_(rs), available: r2_(o.m - rs), min: min, minCustom: o.min !== null, inTransit: r2_(inTransit[k] || 0), updatedAt: o.updatedAt, updatedBy: o.updatedBy, note: o.note };
    var tk = tr[k] || { m: 0, n: 0 };
    item.rollsN = tk.n; item.rollsM = r2_(tk.m); item.untracked = r2_(Math.max(0, o.m - tk.m));
    rollsN += tk.n; rollsM += tk.m; untrackedM += item.untracked;
    list.push(item);
    stockMap[k] = { m: item.meters, r: item.reserved, a: item.available, t: item.inTransit, rn: tk.n, rm: item.rollsM };
    if (tUnk[k]) stockMap[k].tu = 1;
    byCol[o.collection] = (byCol[o.collection] || 0) + o.m;
    if (o.m <= 0) zero++; else if (o.m < min) low++;
  });
  for (var k in res) if (!stockMap[k]) stockMap[k] = { m: 0, r: r2_(res[k]), a: -r2_(res[k]), t: r2_(inTransit[k] || 0) };
  for (var k2 in inTransit) if (!stockMap[k2]) stockMap[k2] = { m: 0, r: 0, a: 0, t: r2_(inTransit[k2]) };
  for (var k3 in tUnk) { if (!stockMap[k3]) stockMap[k3] = { m: 0, r: 0, a: 0, t: 0 }; stockMap[k3].tu = 1; }

  var resByCol = {};
  for (var kk in res) { var c = kk.split('|')[0]; resByCol[c] = (resByCol[c] || 0) + res[kk]; }
  var forecast = [];
  for (var col in catalog) {
    var stock = byCol[col] || 0, rsv = resByCol[col] || 0, v = (vel[col] || 0) / 90, tr = inTransitByCol[col] || 0;
    var free = stock - rsv, cover = v > 0 ? Math.floor(free / v) : null;
    var target = v * (75 + 30);
    var need = Math.max(0, target - free - tr);
    forecast.push({ collection: col, stock: r2_(stock), reserved: r2_(rsv), inTransit: r2_(tr), velocity: r2_(v * 30), daysCover: cover, suggestM: r2_(need), suggestRolls: Math.ceil(need / stdRoll_()), sold90: r2_(vel[col] || 0) });
  }
  forecast.sort(function (a, b) { return (a.daysCover === null ? 9999 : a.daysCover) - (b.daysCover === null ? 9999 : b.daysCover); });

  var demands = [], summary = {};
  var dSheet = ensureSheet_('Потребности', H_DEM), dData = readBody_(dSheet, 13);
  for (var d = dData.length - 1; d >= 0; d--) {
    var r = dData[d], id = str_(r[0]); if (!id) continue;
    var status = str_(r[10]) || 'Актуально', dc = str_(r[5]), dcol = str_(r[6]), deficit = num_(r[9]);
    if (status === 'Актуально' && dc) {
      var sk = dc + ' (Цвет ' + dcol + ')';
      if (!summary[sk]) summary[sk] = { meters: 0, count: 0 };
      summary[sk].meters += deficit; summary[sk].count++;
    }
    demands.push({ id: id, date: str_(r[1]), clientId: str_(r[2]), clientName: str_(r[3]), manager: str_(r[4]), collection: dc, color: dcol, requestedMeters: num_(r[7]), stockAtMoment: num_(r[8]), deficitMeters: r2_(deficit), deficitRolls: r1_(deficit / stdRoll_()), status: status, note: str_(r[11]) });
    if (demands.length >= 300) break;
  }
  var out = { stockMap: stockMap, list: list, demands: demands, demandsSummary: summary, containers: containers, forecast: forecast, alerts: { low: low, zero: zero }, rollsSummary: { count: rollsN, meters: r2_(rollsM), untracked: r2_(untrackedM) } };
  if (isFull_(user)) out.costs = getCostsMap_();   // себестоимость = аналитика: только Собственник и Инженер
  return out;
}

function updateStock(token, p) {
  return api_(token, { admin: true, lock: true }, function (user) {
    p = p || {};
    var col = String(p.collection || '').trim(), color = String(p.color || '1').trim(), mode = p.mode || 'add';
    var cat = getCatalog_();
    if (!cat[col]) fail_('Неизвестная коллекция.');
    var st = readStock_(), cur = st.map[col + '|' + color], note = String(p.note || '').trim();
    if (mode === 'min') {
      var min = num_(p.min);
      if (cur) st.sheet.getRange(cur.row, 8).setValue(min);
      else st.sheet.appendRow([col, color, 0, 0, stamp_(), user.name, 'Минимальный остаток', min]);
      return { success: true, msg: '✅ Минимальный остаток: ' + col + ' Цв.' + color + ' = ' + min + ' п.м.', warehouse: warehouseState_(user) };
    }
    var meters = num_(p.meters);
    if (meters < 0) fail_('Метраж не может быть отрицательным.');
    var delta = mode === 'set' ? meters - (cur ? cur.m : 0) : meters;
    var trk = trackedMap_(readRolls_())[col + '|' + color];
    if (trk && (cur ? cur.m : 0) + delta < trk.m - 0.01) fail_('По этой позиции учтено ' + trk.n + ' рулонов на ' + r2_(trk.m) + ' п.м. Итог не может быть меньше. Списывайте рулоны через вкладку «Рулоны».');
    applyDeltas_([{ collection: col, color: color, meters: delta }], user, note || (mode === 'set' ? 'Инвентаризация' : 'Приход'));
    if (mode === 'set' && !cur) {
      // позиция не существовала и delta>0 — уже добавлена; если 0 — ничего не делаем
    }
    addHistory_('СКЛАД', '📦 Склад: ' + col + ' (Цвет ' + color + ') ' + (mode === 'set' ? 'инвентаризация = ' : '+') + meters + ' п.м.', user.name);
    return { success: true, msg: '✅ Склад обновлён: ' + col + ' Цв.' + color, warehouse: warehouseState_(user) };
  });
}

function addDemand(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var cl = p.clientId ? findClient_(p.clientId) : null;
    var col = String(p.collection || '').trim(), color = String(p.color || '1').trim(), req = num_(p.requestedMeters);
    if (!col || req <= 0) fail_('Укажите ткань и метраж.');
    var st = readStock_(), cur = st.map[col + '|' + color], fin = readFin_();
    var av = (cur ? cur.m : 0) - (reservedMap_(fin.rows, '')[col + '|' + color] || 0);
    var short = [{ collection: col, color: color, need: req, avail: r2_(Math.max(0, av)), deficit: r2_(Math.max(0, req - Math.max(0, av))) || req }];
    recordDemands_(user, cl ? cl.c : { id: '', name: p.clientName || 'Не указан' }, short, '', 'предзаказ');
    addHistory_(p.clientId || 'СКЛАД', '🔥 Потребность: ' + col + ' (Цвет ' + color + ') — ' + short[0].deficit + ' п.м.', user.name);
    return { success: true, msg: '📌 Потребность записана', warehouse: warehouseState_(user) };
  });
}

function resolveDemand(token, demandId) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var sh = ensureSheet_('Потребности', H_DEM);
    readBody_(sh, 13).forEach(function (r, i) { if (str_(r[0]) === String(demandId)) sh.getRange(i + 2, 11).setValue('Закрыто'); });
    return { success: true, msg: '✅ Потребность закрыта', warehouse: warehouseState_(user) };
  });
}

function saveContainer(token, p) {
  return api_(token, { admin: true, lock: true }, function (user) {
    p = p || {};
    var sh = ensureSheet_('Контейнеры', H_CONT);
    var cid = p.id || ('CNT-' + Date.now());
    var dep = p.departureDate || todayIso_(), depTs = parseDate_(dep);
    var eta = p.etaDate || (depTs ? iso_(new Date(depTs + 60 * 86400000)) : '');
    var items = [];
    (p.items || []).forEach(function (it) {
      var col = String(it.collection || '').trim(), rolls = num_(it.rolls), m = r2_(rolls * stdRoll_());
      if (col && rolls > 0) items.push({ collection: col, color: String(it.color || '1'), rolls: rolls, meters: m });
    });
    var summary = p.summary || items.map(function (i) { return i.collection + ' Цв.' + i.color + ' (' + i.rolls + ' рул. / ' + i.meters + ' п.м.)'; }).join(', ');
    var vals = [cid, p.name || cid, dep, eta, p.stage || 'В пути (Море / ЖД)', JSON.stringify(items), summary, '', user.name];
    var found = -1;
    readBody_(sh, 9).forEach(function (r, i) { if (str_(r[0]) === String(cid)) found = i + 2; });
    if (found > 0) sh.getRange(found, 1, 1, 9).setValues([vals]); else sh.appendRow(vals);
    addHistory_('СКЛАД', '🚢 Контейнер «' + (p.name || cid) + '»: ' + vals[4], user.name);
    return { success: true, msg: '✅ Контейнер сохранён', warehouse: warehouseState_(user) };
  });
}

// ---------- Импорт из Excel: фактические остатки и контейнеры в пути ----------
function parseImportName_(raw, aliases) { return aliases[normName_(raw)] || null; }

// rows: [{collection, meters, color}] — фактические остатки. zeroOthers: обнулить позиции, которых нет в списке.
// extendColors: если цвет больше, чем в прайсе, — увеличить число цветов коллекции. preview: только проверка.
function importStock(token, p) {
  return api_(token, { admin: true, lock: true }, function (user) {
    p = p || {};
    var cat = getCatalog_(), aliases = aliasMap_(cat), rows = p.rows || [], target = {}, unknown = {}, overflow = {}, bad = [];
    if (!rows.length) fail_('Нет строк для загрузки.');
    rows.forEach(function (r, i) {
      var raw = String(r.collection || '').trim(); if (!raw) return;
      var col = parseImportName_(raw, aliases), color = parseInt(r.color, 10), m = r2_(num_(r.meters));
      if (!(color >= 1)) { bad.push('Строка ' + (i + 1) + ': нет номера цвета (' + raw + ')'); return; }
      if (m < 0) { bad.push('Строка ' + (i + 1) + ': отрицательный метраж'); return; }
      if (!col) { unknown[raw] = Math.max(unknown[raw] || 0, color); return; }
      if (!hasColor_(cat[col], color)) { (overflow[col] = overflow[col] || {})[color] = 1; if (!p.extendColors) return; }
      var k = col + '|' + color; target[k] = r2_((target[k] || 0) + m);
    });
    var st = readStock_(), trk = trackedMap_(readRolls_()), deltas = [], skipped = [], zeroed = 0, changed = 0, total = 0;
    for (var k in target) total += target[k];
    var keys = {};
    Object.keys(target).forEach(function (k) { keys[k] = 1; });
    if (p.zeroOthers) st.list.forEach(function (o) { if (o.m > 0.004) keys[o.collection + '|' + o.color] = 1; });
    Object.keys(keys).forEach(function (k) {
      var want = target[k] !== undefined ? target[k] : 0, cur = st.map[k] ? st.map[k].m : 0, t = trk[k];
      if (t && want < t.m - 0.01) { skipped.push(k.replace('|', ' Цв.') + ': учтено рулонов на ' + r2_(t.m) + ' п.м.'); return; }
      var d = r2_(want - cur);
      if (Math.abs(d) < 0.005) return;
      if (target[k] === undefined) zeroed++; else changed++;
      var pp = k.split('|'); deltas.push({ collection: pp[0], color: pp[1], meters: d });
    });
    var res = { success: true, positions: Object.keys(target).length, meters: r2_(total), changed: changed, zeroed: zeroed, skipped: skipped, bad: bad,
      unknown: Object.keys(unknown).map(function (n) { return { name: n, maxColor: unknown[n] }; }),
      overflow: Object.keys(overflow).map(function (c) { var miss = Object.keys(overflow[c]).map(Number).sort(function (a, b) { return a - b; }); return { collection: c, colors: cat[c].colorsText || cat[c].colors, missing: miss, maxColor: miss[miss.length - 1] }; }) };
    if (p.preview) { res.preview = true; return res; }
    if (p.extendColors && res.overflow.length) {
      var ps = ensureSheet_('Прайс', H_PRICE);
      readBody_(ps, 7).forEach(function (r, i) { var n = str_(r[0]).trim(); if (overflow[n]) { var nl = parseColorList_(r[1]).concat(Object.keys(overflow[n]).map(Number)); nl = nl.filter(function (x, j) { return nl.indexOf(x) === j; }).sort(function (a, b) { return a - b; }); ps.getRange(i + 2, 2).setValue(colorListText_(nl)); } });
      CacheService.getScriptCache().remove('catalog');
    }
    if (deltas.length) applyDeltas_(deltas, user, 'Инвентаризация: загрузка остатков из Excel');
    addHistory_('СКЛАД', '📋 Загружены фактические остатки: ' + res.positions + ' позиций, ' + res.meters + ' п.м.' + (zeroed ? ', обнулено ' + zeroed : ''), user.name);
    res.msg = '✅ Остатки загружены: ' + res.positions + ' позиций, ' + res.meters + ' п.м. Изменено ' + changed + (zeroed ? ', обнулено ' + zeroed : '') + '.';
    res.warehouse = warehouseState_(user);
    return res;
  });
}

// rows: [{collection, color, container, rolls?}], dates: {'157-26': '2026-10-05'} — контейнеры в пути (количество можно не указывать)
function importTransit(token, p) {
  return api_(token, { admin: true, lock: true }, function (user) {
    p = p || {};
    var cat = getCatalog_(), aliases = aliasMap_(cat), rows = p.rows || [], byC = {}, unknown = {}, bad = [];
    if (!rows.length) fail_('Нет строк для загрузки.');
    rows.forEach(function (r, i) {
      var raw = String(r.collection || '').trim(), cn = String(r.container || '').trim(); if (!raw) return;
      if (!cn) { bad.push('Строка ' + (i + 1) + ': нет номера контейнера'); return; }
      var col = parseImportName_(raw, aliases), color = parseInt(r.color, 10);
      if (!(color >= 1)) { bad.push('Строка ' + (i + 1) + ': нет номера цвета'); return; }
      if (!col) { unknown[raw] = 1; return; }
      var rolls = num_(r.rolls);
      (byC[cn] = byC[cn] || []).push({ collection: col, color: String(color), rolls: rolls, meters: rolls > 0 ? r2_(rolls * stdRoll_()) : 0, qtyUnknown: !(rolls > 0) });
    });
    var names = Object.keys(byC), dates = p.dates || {};
    var res = { success: true, containers: names.map(function (n) { return { name: n, items: byC[n].length, departure: dates[n] || '' }; }), unknown: Object.keys(unknown), bad: bad };
    if (p.preview) { res.preview = true; return res; }
    names.forEach(function (n) { if (!parseDate_(dates[n])) fail_('Укажите дату отправки контейнера ' + n + '.'); });
    var sh = ensureSheet_('Контейнеры', H_CONT), data = readBody_(sh, 9);
    names.forEach(function (n) {
      var cid = 'CNT-' + n.replace(/[^\wА-Яа-яЁё-]+/g, '_'), dep = iso_(new Date(parseDate_(dates[n]))), eta = iso_(new Date(parseDate_(dep) + 60 * 86400000));
      var items = byC[n], summary = items.map(function (i) { return i.collection + ' Цв.' + i.color + (i.rolls > 0 ? ' (' + i.rolls + ' рул.)' : ''); }).join(', ');
      var vals = [cid, n, dep, eta, 'В пути (Море / ЖД)', JSON.stringify(items), summary, '', user.name], found = -1;
      data.forEach(function (r, i) { if (str_(r[0]) === cid) found = i + 2; });
      if (found > 0) { if (str_(sh.getRange(found, 5).getValue()) === 'Разгружен на склад') fail_('Контейнер ' + n + ' уже разгружен — его нельзя перезаписать.'); sh.getRange(found, 1, 1, 9).setValues([vals]); }
      else sh.appendRow(vals);
    });
    addHistory_('СКЛАД', '🚢 Загружены контейнеры в пути: ' + names.join(', '), user.name);
    res.msg = '✅ Контейнеры в пути: ' + names.join(', ') + ' (' + rows.length + ' позиций).';
    res.warehouse = warehouseState_(user);
    return res;
  });
}

// Удалить контейнер могут только Собственник и Инженер-программист. Остаток склада и принятые рулоны не меняются.
function deleteContainer(token, containerId) {
  return api_(token, { admin: true, lock: true }, function (user) {
    if (!isFull_(user)) fail_('Удалять контейнеры могут только Собственник и Инженер-программист.');
    var sh = ensureSheet_('Контейнеры', H_CONT), row = -1, name = '', stage = '';
    readBody_(sh, 9).forEach(function (r, i) { if (str_(r[0]) === String(containerId)) { row = i + 2; name = str_(r[1]); stage = str_(r[4]); } });
    if (row < 0) fail_('Контейнер не найден.');
    sh.deleteRow(row);
    addHistory_('СКЛАД', '🗑 Удалён контейнер «' + name + '» (' + stage + '). Остаток склада не менялся.', user.name);
    return { success: true, msg: '🗑 Контейнер «' + name + '» удалён', warehouse: warehouseState_(user) };
  });
}

function receiveContainer(token, containerId) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    if (readRolls_().list.some(function (o) { return o.container === String(containerId); })) fail_('По этому контейнеру уже начата приёмка рулонов — завершите её там (кнопка «Закрыть контейнер»).');
    var sh = ensureSheet_('Контейнеры', H_CONT), data = readBody_(sh, 9), row = -1, name = '', items = [];
    data.forEach(function (r, i) {
      if (str_(r[0]) === String(containerId)) {
        if (str_(r[4]) === 'Разгружен на склад') fail_('Этот контейнер уже разгружен.');
        row = i + 2; name = str_(r[1]); items = parseItems_(str_(r[5]));
      }
    });
    if (row < 0) fail_('Контейнер не найден.');
    var deltas = items.map(function (it) { return { collection: it.collection, color: it.color, meters: num_(it.meters) || num_(it.rolls) * stdRoll_() }; });
    applyDeltas_(deltas, user, 'Приход из ' + name);
    sh.getRange(row, 5).setValue('Разгружен на склад');
    sh.getRange(row, 8).setValue(stamp_());
    sh.getRange(row, 9).setValue(user.name);
    addHistory_('СКЛАД', '📥 Контейнер «' + name + '» принят на склад', user.name);
    return { success: true, msg: '✅ Контейнер «' + name + '» разгружен, рулоны зачислены.', warehouse: warehouseState_(user) };
  });
}

// -------------------------------------------------------------------------
// Рулоны: приёмка с этикетками, штрихкоды, отгрузка сканером
// (партия/лот хранится и печатается ТОЛЬКО как справка; подбор по партиям не ведётся)
// -------------------------------------------------------------------------
var H_ROLL = ['Штрихкод','Коллекция','Цвет','Метраж (текущий)','Исходный метраж','Статус','№ рулона (фабрика)','Лот (справочно)','Ширина, см','Брутто','Вычет','Дата приёмки','Контейнер','Документ отгрузки','Место','Принял','Комментарий','Дата отгрузки'];
var RS = { IN: 'На складе', OUT: 'Отгружен', OFF: 'Списан' };
var DEFAULT_ALIASES = {
  'Бархат Топ': ['barhat top', 'barkhat top', 'velvet top', 'bahat top'], 'Мидия Топ': ['midiya top', 'midia top', 'midea top', 'media top', 'midea'],
  'Варна': ['varna', 'warna'], 'Софт': ['soft'], 'Нью Краш': ['new crash', 'new krash', 'newcrash', 'newkrash', 'new_krash', 'new_crash'],
  'Брэндли': ['brandley', 'bradley', 'brendli', 'brendly', 'brandly', 'brandli', 'bredli'], 'Элиза': ['eliza', 'elisa'], 'София': ['sofia', 'sophia'],
  'Агата': ['agata', 'agatha'], 'Браво': ['bravo'], 'Руби': ['ruby', 'rubi'], 'Стар': ['star'], 'Borz': ['borz'], 'Lintera': ['lintera']
};

function normName_(s) { return String(s || '').toLowerCase().replace(/[^a-zа-яё0-9]+/g, ''); }

function aliasMap_(catalog) {
  var m = {};
  Object.keys(catalog).forEach(function (k) { m[normName_(k)] = k; });
  for (var c in DEFAULT_ALIASES) if (catalog[c]) DEFAULT_ALIASES[c].forEach(function (a) { m[normName_(a)] = c; });
  return m;
}

function readRolls_() { return rm_('readRolls_', readRolls_0_); }
function readRolls_0_() {
  var sh = ensureSheet_('Рулоны', H_ROLL), list = [], map = {};
  readBody_(sh, 18).forEach(function (r, i) {
    var b = str_(r[0]).trim(); if (!b) return;
    var o = { row: i + 2, barcode: b, collection: str_(r[1]), color: str_(r[2]), m: num_(r[3]), m0: num_(r[4]), status: str_(r[5]) || RS.IN,
      rollNo: str_(r[6]), lot: str_(r[7]), width: str_(r[8]), gross: r[9] === '' ? null : num_(r[9]), deducted: r[10] === '' ? null : num_(r[10]),
      received: str_(r[11]), container: str_(r[12]), doc: str_(r[13]), place: str_(r[14]), by: str_(r[15]), note: str_(r[16]), shipped: str_(r[17]) };
    list.push(o); map[b] = o;
  });
  return { sheet: sh, list: list, map: map };
}

function trackedMap_(rolls) {
  var t = {};
  rolls.list.forEach(function (o) {
    if (o.status !== RS.IN) return;
    var k = o.collection + '|' + o.color;
    if (!t[k]) t[k] = { m: 0, n: 0 };
    t[k].m += o.m; t[k].n++;
  });
  return t;
}

function ean13Check_(body12) {
  var s = 0;
  for (var i = 0; i < 12; i++) s += parseInt(body12.charAt(i), 10) * (i % 2 === 0 ? 1 : 3);
  return String((10 - (s % 10)) % 10);
}

function reserveBarcodes_(count, settings, map) {
  var p = PropertiesService.getScriptProperties(), pre = digits_(settings.barcode_prefix || '299').slice(0, 5) || '299';
  var seqLen = 12 - pre.length, n = parseInt(p.getProperty('roll_seq') || '0', 10), out = [];
  while (out.length < count) {
    n++;
    var body = pre + ('000000000000' + n).slice(-seqLen), code = body + ean13Check_(body);
    if (!map[code]) out.push(code);
  }
  p.setProperty('roll_seq', String(n));
  return out;
}

function rollView_(o) {
  return { barcode: o.barcode, collection: o.collection, color: o.color, meters: r2_(o.m), meters0: r2_(o.m0), status: o.status, rollNo: o.rollNo, lot: o.lot,
    width: o.width, gross: o.gross, deducted: o.deducted, received: o.received, container: o.container, doc: o.doc, place: o.place, note: o.note, shipped: o.shipped };
}

// Менеджер отгружает, только если ему это разрешено: столбец N «Доступов» = да (пусто — общая настройка manager_ship)
function canShip_(user, settings) {
  if (user.role === 'admin' || user.role === 'warehouse') return true;
  if (user.role !== 'manager') return false;
  return user.ship === true || (user.ship === null || user.ship === undefined ? lower_(settings.manager_ship) === 'да' : false);
}

// Рулоны учтены по сканеру: «безрулонный» остаток = склад − рулоны. Свободно отгрузить без сканера можно только его.
function assertUntracked_(items, settings) {
  var need = {}, any = false;
  items.forEach(function (it) { if (it.isSample) return; var k = it.collection + '|' + it.color; need[k] = (need[k] || 0) + num_(it.meters); any = true; });
  if (!any) return;
  if (lower_(settings.require_scan) === 'да') fail_('Включён режим «только по сканеру»: отгрузку проводите сканированием рулонов.', 'SCAN');
  var rolls = readRolls_(), tr = trackedMap_(rolls), st = readStock_();
  for (var k in need) {
    if (!tr[k]) continue;
    var untracked = Math.max(0, (st.map[k] ? st.map[k].m : 0) - tr[k].m);
    if (need[k] > untracked + 0.0001) {
      var p = k.split('|');
      fail_(p[0] + ' Цв.' + p[1] + ': на складе учтены рулоны (' + tr[k].n + ' шт., ' + r2_(tr[k].m) + ' п.м.), без сканера можно отгрузить только ' + r2_(untracked) + ' п.м. Проведите отгрузку со сканированием.', 'SCAN');
    }
  }
}

function containerRow_(containerId) {
  var sh = ensureSheet_('Контейнеры', H_CONT), out = null;
  readBody_(sh, 9).forEach(function (r, i) {
    if (str_(r[0]) === String(containerId)) out = { sheet: sh, row: i + 2, id: str_(r[0]), name: str_(r[1]), stage: str_(r[4]), items: parseItems_(str_(r[5])) };
  });
  return out;
}

function containerRecon_(cont, rollsList) {
  var plan = {}, got = {};
  cont.items.forEach(function (it) {
    var k = it.collection + '|' + it.color;
    if (!plan[k]) plan[k] = { rolls: 0, m: 0 };
    plan[k].rolls += num_(it.rolls); plan[k].m += num_(it.meters) || num_(it.rolls) * stdRoll_();
  });
  rollsList.forEach(function (o) {
    if (o.container !== cont.id) return;
    var k = o.collection + '|' + o.color;
    if (!got[k]) got[k] = { rolls: 0, m: 0 };
    got[k].rolls++; got[k].m += o.m0;
  });
  var keys = {}, out = [];
  Object.keys(plan).concat(Object.keys(got)).forEach(function (k) { keys[k] = 1; });
  Object.keys(keys).sort().forEach(function (k) {
    var p = k.split('|'), a = plan[k] || { rolls: 0, m: 0 }, g = got[k] || { rolls: 0, m: 0 };
    out.push({ collection: p[0], color: p[1], planRolls: a.rolls, planM: r2_(a.m), gotRolls: g.rolls, gotM: r2_(g.m) });
  });
  return out;
}

function receiveRolls(token, p) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    p = p || {};
    var catalog = getCatalog_(), settings = getSettings_(), aliases = aliasMap_(catalog), list = p.rolls || [];
    if (!list.length) fail_('Нет рулонов для приёмки.');
    if (list.length > 800) fail_('Не более 800 рулонов за один раз — разделите приёмку на части.');
    var cont = p.containerId ? containerRow_(p.containerId) : null;
    if (p.containerId && !cont) fail_('Контейнер не найден.');
    if (cont && cont.stage === 'Разгружен на склад') fail_('Контейнер уже закрыт (разгружен).');
    var rolls = readRolls_(), cid = cont ? cont.id : '', basisGross = lower_(settings.roll_basis) === 'брутто';
    var seen = {};
    rolls.list.forEach(function (o) { if (o.rollNo) seen[[o.container, o.collection, o.color, o.lot, o.rollNo].join('|')] = 1; });
    var rows = [], created = [], skipped = [], deltas = [], today = todayIso_(), need = 0;
    list.forEach(function (r, i) {
      var n = 'Строка ' + (i + 1) + ': ';
      var col = aliases[normName_(r.collection)];
      if (!col) fail_(n + 'неизвестная ткань «' + r.collection + '». Сопоставьте название с коллекцией из прайса.');
      var color = parseInt(r.color, 10);
      if (!hasColor_(catalog[col], color)) fail_(n + col + ': нет цвета ' + r.color + ' (в прайсе: ' + colorsHint_(catalog[col]) + ').');
      var gross = num_(r.gross), ded = num_(r.deducted), net = num_(r.net);
      if (gross > 0) net = r2_(gross - ded);
      var meters = r2_(basisGross && gross > 0 ? gross : net);
      if (!(meters > 0) || meters > 1000) fail_(n + 'проверьте метраж (получилось ' + meters + ').');
      var lot = String(r.lot || '').trim(), rollNo = String(r.rollNo || '').trim();
      var dk = [cid, col, String(color), lot, rollNo].join('|');
      if (rollNo && seen[dk]) { skipped.push(col + ' Цв.' + color + ' рулон №' + rollNo + (lot ? ' лот ' + lot : '')); return; }
      if (rollNo) seen[dk] = 1;
      var bc = String(r.barcode || '').trim();
      if (bc) { if (rolls.map[bc]) fail_(n + 'штрихкод ' + bc + ' уже есть в системе.'); }
      else need++;
      rows.push({ bc: bc, col: col, color: String(color), meters: meters, gross: gross > 0 ? gross : '', ded: gross > 0 ? ded : '', lot: lot, rollNo: rollNo, width: String(r.width || '').trim(), place: String(r.place || '').trim(), note: String(r.note || '').trim() });
    });
    if (!rows.length) return { success: true, created: [], skipped: skipped, msg: 'Все ' + skipped.length + ' рулонов уже были приняты раньше — ничего не добавлено.', warehouse: warehouseState_(user) };
    var codes = need ? reserveBarcodes_(need, settings, rolls.map) : [], ci = 0, sheetRows = [], totalM = 0;
    rows.forEach(function (r) {
      var bc = r.bc || codes[ci++];
      if (rolls.map[bc]) fail_('Штрихкод ' + bc + ' повторяется.');
      rolls.map[bc] = true;
      sheetRows.push([bc, r.col, r.color, r.meters, r.meters, RS.IN, r.rollNo, r.lot, r.width, r.gross, r.ded, today, cid, '', r.place, user.name, r.note, '']);
      created.push({ barcode: bc, collection: r.col, color: r.color, meters: r.meters, rollNo: r.rollNo, lot: r.lot, width: r.width, gross: r.gross, deducted: r.ded, received: today, place: r.place });
      deltas.push({ collection: r.col, color: r.color, meters: r.meters });
      totalM += r.meters;
    });
    var sh = rolls.sheet, start = sh.getLastRow() + 1;
    var rg = sh.getRange(start, 1, sheetRows.length, 18);
    if (rg.setNumberFormat) sh.getRange(start, 1, sheetRows.length, 1).setNumberFormat('@');
    rg.setValues(sheetRows);
    var adoptAdded = 0;
    if (p.adopt) {
      var trk = trackedMap_(rolls), stk = readStock_(), byKey = {}, adj = [];
      deltas.forEach(function (d) { var k = d.collection + '|' + d.color; byKey[k] = (byKey[k] || 0) + d.meters; });
      for (var k in byKey) {
        var untracked = Math.max(0, (stk.map[k] ? stk.map[k].m : 0) - (trk[k] ? trk[k].m : 0)), extra = r2_(byKey[k] - untracked);
        if (extra > 0.005) { var pp = k.split('|'); adj.push({ collection: pp[0], color: pp[1], meters: extra }); adoptAdded += extra; }
      }
      if (adj.length) applyDeltas_(adj, user, 'Постановка рулонов на учёт: добавлено сверх остатка');
    } else {
      applyDeltas_(deltas, user, 'Приёмка рулонов' + (cont ? ' · ' + cont.name : ''));
    }
    if (cont && p.close) {
      cont.sheet.getRange(cont.row, 5).setValue('Разгружен на склад');
      cont.sheet.getRange(cont.row, 8).setValue(stamp_());
      cont.sheet.getRange(cont.row, 9).setValue(user.name);
    }
    addHistory_('СКЛАД', (p.adopt ? '🏷 Постановка на учёт (склад не увеличен): ' : '📥 Приёмка рулонов: ') + created.length + ' шт., ' + r2_(totalM) + ' п.м.' + (cont ? ' · контейнер «' + cont.name + '»' + (p.close ? ' закрыт' : '') : ''), user.name);
    var recon = cont ? containerRecon_(cont, readRolls_().list) : [];
    return { success: true, created: created, skipped: skipped, recon: recon, closed: !!(cont && p.close),
      msg: (p.adopt ? '✅ Поставлено на учёт рулонов: ' : '✅ Принято рулонов: ') + created.length + ' (' + r2_(totalM) + ' п.м.)' + (p.adopt && adoptAdded > 0.005 ? ', из них ' + r2_(adoptAdded) + ' п.м. добавлено к остатку склада' : '') + (skipped.length ? ', пропущено повторов: ' + skipped.length : ''), warehouse: warehouseState_(user) };
  });
}

function getRolls(token, p) {
  return api_(token, { roles: ['admin', 'warehouse'], wh: true }, function (user) {
    p = p || {};
    var rolls = readRolls_(), out = [], cap = 6000;
    if (p.reconOnly && p.containerId) { var cc = containerRow_(p.containerId); return { rolls: [], total: rolls.list.length, recon: cc ? containerRecon_(cc, rolls.list) : [] }; }
    var want = p.status === 'all' ? null : RS.IN;
    for (var i = rolls.list.length - 1; i >= 0 && out.length < cap; i--) {
      var o = rolls.list[i];
      if (want && o.status !== want) continue;
      if (p.containerId && o.container !== p.containerId) continue;
      out.push([o.barcode, o.collection, o.color, r2_(o.m), o.place, o.received, o.lot, o.rollNo, o.container, o.status, o.doc, r2_(o.m0), o.width, o.gross, o.deducted]);
    }
    var res = { rolls: out, total: rolls.list.length };
    if (p.containerId) { var c = containerRow_(p.containerId); if (c) res.recon = containerRecon_(c, rolls.list); }
    return res;
  });
}

function lookupRoll(token, barcode) {
  return api_(token, { wh: true }, function (user) {
    if (!canShip_(user, getSettings_())) fail_('Реестр рулонов доступен складу и администратору.', 'ACCESS');
    var o = readRolls_().map[String(barcode || '').trim()];
    if (!o) fail_('Рулон с таким штрихкодом не найден.');
    return { roll: rollView_(o) };
  });
}

function updateRoll(token, barcode, patch) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    var rolls = readRolls_(), o = rolls.map[String(barcode || '').trim()];
    if (!o) fail_('Рулон не найден.');
    patch = patch || {};
    if (patch.place !== undefined) rolls.sheet.getRange(o.row, 15).setValue(String(patch.place).trim());
    if (patch.note !== undefined) rolls.sheet.getRange(o.row, 17).setValue(String(patch.note).trim());
    if (patch.meters !== undefined && patch.meters !== '' && patch.meters !== null) {
      var nm = r2_(num_(patch.meters));
      if (o.status !== RS.IN) fail_('Метраж можно менять только у рулона на складе.');
      if (!(nm > 0) || nm > 1000) fail_('Проверьте метраж.');
      var dl = r2_(nm - o.m);
      if (Math.abs(dl) > 0.0001) {
        rolls.sheet.getRange(o.row, 4).setValue(nm);
        if (Math.abs(o.m - o.m0) < 0.0001) rolls.sheet.getRange(o.row, 5).setValue(nm);
        applyDeltas_([{ collection: o.collection, color: o.color, meters: dl }], user, 'Корректировка метража рулона ' + o.barcode);
        addHistory_('СКЛАД', '✏️ Рулон ' + o.barcode + ' (' + o.collection + ' Цв.' + o.color + '): ' + o.m + ' ➔ ' + nm + ' п.м.', user.name);
      }
    }
    return { success: true, msg: '✅ Рулон обновлён', warehouse: warehouseState_(user) };
  });
}

// Все остатки «Склада», для которых ещё нет рулонов, ставятся на учёт рулонами стандартной длины (как будто вчера принят контейнер).
// Остаток «Склада» НЕ меняется. Метраж каждого рулона потом можно уточнить (updateRoll).
function adoptStockRolls(token, p) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    p = p || {};
    var settings = getSettings_(), len = stdRoll_(), rolls = readRolls_(), st = readStock_(), trk = trackedMap_(rolls), plan = [], totalM = 0;
    st.list.forEach(function (o) {
      var left = r2_(o.m - ((trk[o.collection + '|' + o.color] || { m: 0 }).m));
      if (left < 0.5) return;
      var full = Math.floor(left / len + 1e-9), rest = r2_(left - full * len);
      for (var i = 0; i < full; i++) plan.push({ col: o.collection, color: o.color, m: len });
      if (rest >= 0.5) plan.push({ col: o.collection, color: o.color, m: rest });
      totalM += left;
    });
    if (!plan.length) return { success: true, rolls: 0, meters: 0, created: [], msg: 'Все остатки уже поставлены на учёт рулонами.' };
    if (plan.length > 3000) fail_('Слишком много рулонов за раз (' + plan.length + '). Обратитесь к администратору.');
    if (p.preview) return { success: true, preview: true, rolls: plan.length, meters: r2_(totalM), len: len };
    var yesterday = addDaysIso_(todayIso_(), -1), codes = reserveBarcodes_(plan.length, settings, rolls.map), rows = [], created = [];
    plan.forEach(function (x, i) {
      var bc = codes[i];
      rows.push([bc, x.col, x.color, x.m, x.m, RS.IN, '', '', '', '', '', yesterday, 'Начальный остаток', '', '', user.name, 'Принят как есть (постановка на учёт)', '']);
      created.push({ barcode: bc, collection: x.col, color: x.color, meters: x.m, rollNo: '', lot: '', width: '', gross: '', deducted: '', received: yesterday, place: '' });
    });
    var sh = rolls.sheet, start = sh.getLastRow() + 1, rg = sh.getRange(start, 1, rows.length, 18);
    if (rg.setNumberFormat) sh.getRange(start, 1, rows.length, 1).setNumberFormat('@');
    rg.setValues(rows);
    addHistory_('СКЛАД', '🏷 Остатки поставлены на учёт рулонами «как есть»: ' + rows.length + ' рул., ' + r2_(totalM) + ' п.м. (длина рулона ' + len + ' м, остаток склада не менялся)', user.name);
    return { success: true, rolls: rows.length, meters: r2_(totalM), created: created, msg: '✅ Поставлено на учёт: ' + rows.length + ' рулонов, ' + r2_(totalM) + ' п.м. Остаток склада не изменился. Распечатайте этикетки.', warehouse: warehouseState_(user) };
  });
}

function writeOffRoll(token, barcode, reason) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var rolls = readRolls_(), o = rolls.map[String(barcode || '').trim()];
    if (!o) fail_('Рулон не найден.');
    if (o.status !== RS.IN) fail_('Рулон уже не на складе (' + o.status + ').');
    if (!String(reason || '').trim()) fail_('Укажите причину списания.');
    rolls.sheet.getRange(o.row, 4).setValue(0);
    rolls.sheet.getRange(o.row, 6).setValue(RS.OFF);
    rolls.sheet.getRange(o.row, 17).setValue('Списан: ' + String(reason).trim());
    applyDeltas_([{ collection: o.collection, color: o.color, meters: -o.m }], user, 'Списание рулона ' + o.barcode);
    addHistory_('СКЛАД', '🗑 Списан рулон ' + o.barcode + ' (' + o.collection + ' Цв.' + o.color + ', ' + o.m + ' п.м.): ' + reason, user.name);
    return { success: true, msg: '✅ Рулон списан', warehouse: warehouseState_(user) };
  });
}

function shipQueue_(user, fin, visible) {
  var out = [], cl = {};
  readClients_().list.forEach(function (c) { cl[c.id] = c; });
  fin.rows.forEach(function (f) {
    if (f.type !== 'ORDER' || f.status !== ST.CONF) return;
    var c = cl[f.clientId]; if (!c) return;
    if (user.role === 'manager' && !canSeeClient_(user, c.manager)) return;
    var items = parseItems_(f.itemsJson).map(function (it) {
      var o = { collection: it.collection, color: it.color, meters: num_(it.meters), qtyRolls: it.qtyRolls || 0, est: !!it.est, isSample: !!it.isSample };
      if (user.role !== 'warehouse') o.price = it.price;
      return o;
    });
    var q = { opId: f.opId, docNo: f.docNo, clientName: c.name, city: c.city, date: f.date, author: f.author, items: items, note: f.notes, reserveUntil: f.reserveUntil, reserveBy: f.reserveBy };
    if (user.role !== 'warehouse') q.total = f.expense;
    out.push(q);
  });
  out.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  return out;
}

function requestQueue_(user, fin) {
  var out = [], cl = {};
  readClients_().list.forEach(function (c) { cl[c.id] = c; });
  fin.rows.forEach(function (f) {
    if (f.type !== 'ORDER' || f.status !== ST.REQ) return;
    var c = cl[f.clientId]; if (!c) return;
    if (user.role === 'manager' && !canSeeClient_(user, c.manager)) return;
    var parsed = parseItems_(f.itemsJson);
    var items = parsed.map(function (it) {
      var o = { collection: it.collection, color: it.color, meters: num_(it.meters), qtyRolls: it.qtyRolls || 0, isSample: !!it.isSample };
      if (user.role !== 'warehouse') o.price = it.price;
      return o;
    });
    var q = { opId: f.opId, docNo: f.docNo, clientName: c.name, city: c.city, date: f.date, author: f.author, items: items, note: f.notes, short: availability_(parsed, fin.rows, f.opId).short };
    if (user.role !== 'warehouse') q.total = f.expense;
    out.push(q);
  });
  out.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  return out;
}

// Заведующий складом (или админ) подтверждает заявку менеджера (→ резерв) либо возвращает её с причиной
function reviewRequest(token, opId, decision, reason) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заявка не найдена.');
    if (f.status !== ST.REQ) fail_('Заявка уже обработана (сейчас: ' + f.status + ').');
    var cf = findClient_(f.clientId); if (!cf) fail_('Клиент не найден.');
    var cl = cf.c, items = parseItems_(f.itemsJson), warnings = [];
    if (decision === 'reject') {
      if (!String(reason || '').trim()) fail_('Укажите причину возврата менеджеру.');
      fin.sheet.getRange(f.row, 10).setValue(ST.DRAFT);
      fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ↩ Склад вернул заявку: ' + String(reason).trim());
      syncClientBalance_(cl.id);
      addHistory_(cl.id, '↩️ ' + f.docNo + ': склад вернул заявку менеджеру — ' + String(reason).trim(), user.name);
      notifyManager_(cl, '↩ ' + f.docNo + ': склад вернул заявку — ' + String(reason).trim());
    } else if (decision === 'approve') {
      var av = availability_(items, fin.rows, f.opId);
      if (av.short.length) {
        recordDemands_(user, cl, av.short, f.opId, f.docNo);
        warnings.push('Не хватает на складе, записано в «Потребность»: ' + av.short.map(function (x) { return x.collection + ' Цв.' + x.color + ' −' + x.deficit + ' п.м.'; }).join(', '));
      }
      fin.sheet.getRange(f.row, 10).setValue(ST.CONF);
      var rsv = defaultReserveUntil_(getSettings_());
      setReserve_(fin.sheet, f.row, rsv, 'авто');
      syncClientBalance_(cl.id);
      addHistory_(cl.id, '✅ ' + f.docNo + ': заявка подтверждена складом, товар в резерве до ' + ruDate_(rsv), user.name);
    } else fail_('Неизвестное решение.');
    var fin2 = readFin_();
    return { success: true, warnings: warnings, msg: decision === 'approve' ? '✅ ' + f.docNo + ' подтверждена — товар в резерве' : '↩ ' + f.docNo + ' возвращена менеджеру',
      warehouse: warehouseState_(user, fin2), queue: shipQueue_(user, fin2), reqQueue: requestQueue_(user, fin2) };
  });
}

// Заведующий складом (или админ) отменяет заявку или подтверждённый заказ (снимает резерв). Отгруженные — только сторно у админа.
function whCancelOrder(token, opId, reason) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заказ не найден.');
    if ([ST.REQ, ST.CONF].indexOf(f.status) < 0) fail_('Склад может отменить только заявку или подтверждённый заказ (сейчас: ' + f.status + ').');
    var why = String(reason || '').trim();
    if (!why) fail_('Укажите причину отмены — её увидит менеджер.');
    var cfw = findClient_(f.clientId);
    if (user.role !== 'admin' && cfw) {
      var pi = prepaidInfo_(f, fin.rows, cfw.c, getSettings_());
      if (pi.paid) fail_('По заказу есть оплата' + (pi.linked ? '' : ' (аванс клиента $' + pi.advance + ')') + ' — отменить может только Администратор. Верните заявку менеджеру с причиной или обратитесь к Админу.', 'PAID');
    }
    fin.sheet.getRange(f.row, 10).setValue(ST.CANC);
    fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ✖ Отменён складом: ' + why);
    if (!fin.sheet.getRange(f.row, 13).getValue()) fin.sheet.getRange(f.row, 13).setValue(f.opId);
    closeDemandsByOp_(f.opId);
    syncClientBalance_(f.clientId);
    addHistory_(f.clientId, '✖ ' + f.docNo + ': ' + (f.status === ST.REQ ? 'заявка' : 'заказ (резерв)') + ' отменён складом — ' + why, user.name);
    if (cfw) notifyManager_(cfw.c, '✖ ' + f.docNo + ' отменён складом (' + user.name + '): ' + why + '. Резерв снят.');
    var fin2 = readFin_();
    return { success: true, msg: '✖ ' + f.docNo + ' отменён', warehouse: warehouseState_(user, fin2), queue: shipQueue_(user, fin2), reqQueue: requestQueue_(user, fin2) };
  });
}

// Срок резерва. Менеджер меняет срок своих резервов, пока его не задал админ; срок, заданный админом, меняет только админ.
function setReserveTerm(token, opId, untilIso) {
  return api_(token, { roles: ['admin', 'manager'], lock: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заказ не найден.');
    if (f.status !== ST.CONF) fail_('Срок задаётся только для заказа в резерве (сейчас: ' + f.status + ').');
    var cf = findClient_(f.clientId); if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var d = String(untilIso || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) fail_('Укажите дату.');
    if (d < todayIso_()) fail_('Срок резерва не может быть в прошлом.');
    if (user.role !== 'admin' && f.reserveBy === 'админ') fail_('Срок этого резерва установил администратор — изменить его может только он.');
    var by = user.role === 'admin' ? 'админ' : 'менеджер';
    setReserve_(fin.sheet, f.row, d, by);
    addHistory_(f.clientId, '⏱ ' + f.docNo + ': срок резерва ' + (f.reserveUntil ? ruDate_(f.reserveUntil) : '—') + ' ➔ ' + ruDate_(d) + ' (' + by + ')', user.name);
    return { success: true, msg: '⏱ Резерв ' + f.docNo + ' до ' + ruDate_(d) + (by === 'админ' ? ' — менеджер этот срок изменить не сможет' : '') };
  });
}

// Каждое утро (cronReserves): за день до конца срока — задача менеджеру; истёкший резерв возвращается в черновик.
// Старым резервам без срока срок назначается от сегодняшнего дня (внезапно ничего не снимется).
function reserveJob_() {
  var fin = readFin_(), today = todayIso_(), tomorrow = addDaysIso_(today, 1), settings = getSettings_(), cl = {}, changed = {};
  readClients_().list.forEach(function (c) { cl[c.id] = c; });
  fin.rows.forEach(function (f) {
    if (f.type !== 'ORDER' || f.status !== ST.CONF) return;
    var c = cl[f.clientId] || { id: f.clientId, manager: '' };
    if (!f.reserveUntil) { setReserve_(fin.sheet, f.row, defaultReserveUntil_(settings), 'авто'); return; }
    if (f.reserveUntil < today) {
      fin.sheet.getRange(f.row, 10).setValue(ST.DRAFT);
      fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ⏱ Резерв снят автоматически: срок до ' + ruDate_(f.reserveUntil) + ' истёк');
      closeDemandsByOp_(f.opId);
      changed[f.clientId] = 1;
      addHistory_(f.clientId, '⏱ ' + f.docNo + ': резерв снят по сроку (до ' + ruDate_(f.reserveUntil) + '), заказ возвращён в черновик', 'Система');
      notifyManager_(c, '⏱ Резерв ' + f.docNo + ' снят: истёк срок ' + ruDate_(f.reserveUntil) + '. Заказ в черновиках — поставьте резерв заново, если клиент берёт.');
    } else if (f.reserveUntil <= tomorrow && !f.reserveReminded) {
      fin.sheet.getRange(f.row, 18).setValue(stamp_());
      notifyManager_(c, '⏱ Резерв ' + f.docNo + ' истекает ' + ruDate_(f.reserveUntil) + '. Продлите срок или отгрузите — иначе резерв снимется.', f.reserveUntil);
    }
  });
  Object.keys(changed).forEach(function (id) { syncClientBalance_(id); });
}

function getShipQueue(token) {
  return api_(token, { wh: true }, function (user) { var fq = readFin_(); return { queue: shipQueue_(user, fq), reqQueue: requestQueue_(user, fq) }; });
}

// reqId — защита от повтора: если ответ потерялся из-за сети и страница отправила отгрузку ещё раз, вернётся первый результат
function shipOrderScanned(token, opId, picks, force, manual, reqId) {
  return api_(token, { lock: true, wh: true }, function (user) {
    var dupS = idemGet_(reqId); if (dupS) return dupS;
    var settings = getSettings_();
    if (!canShip_(user, settings)) fail_('Отгрузку проводит склад или Администратор.', 'SHIPROLE');
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заказ не найден.');
    if (f.status !== ST.CONF && !(f.status === ST.DRAFT && user.role === 'admin')) fail_('Отгрузить можно только подтверждённый заказ (сейчас: ' + f.status + ').');
    var cf = findClient_(f.clientId); if (!cf) fail_('Клиент не найден.');
    var cl = cf.c;
    if (user.role === 'manager' && !canSeeClient_(user, cl.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var items = parseItems_(f.itemsJson), rolls = readRolls_(), tol = Math.max(0, num_(settings.ship_tolerance_pct)) / 100;
    var requireScan = lower_(settings.require_scan) === 'да';
    manual = manual || {};
    var ordered = {}, needRolls = {}, estKey = {}, plainKey = {}, cnt = {};
    items.forEach(function (it) {
      if (it.isSample) return;
      var k = it.collection + '|' + it.color;
      ordered[k] = (ordered[k] || 0) + num_(it.meters);
      if (it.est && num_(it.qtyRolls) > 0) { estKey[k] = true; needRolls[k] = (needRolls[k] || 0) + num_(it.qtyRolls); } else plainKey[k] = true;
    });
    for (var ek in estKey) if (plainKey[ek]) delete estKey[ek];
    var seen = {}, scanned = {}, list = [];
    (picks || []).forEach(function (pk) {
      var bc = String(pk.barcode || '').trim(), o = rolls.map[bc];
      if (!o) fail_('Рулон ' + bc + ' не найден в системе.');
      if (seen[bc]) fail_('Рулон ' + bc + ' отсканирован дважды.');
      seen[bc] = 1;
      if (o.status !== RS.IN) fail_('Рулон ' + bc + ' уже ' + o.status.toLowerCase() + (o.doc ? ' (' + o.doc + ')' : '') + '.');
      var k = o.collection + '|' + o.color;
      if (ordered[k] === undefined) fail_('Рулон ' + bc + ' (' + o.collection + ' Цв.' + o.color + ') не входит в этот заказ.');
      var m = r2_(o.m);   // продажа только целыми рулонами: отгружается весь рулон
      if (!(m > 0)) fail_('Рулон ' + bc + ': метраж рулона не указан — уточните его в карточке рулона.');
      scanned[k] = (scanned[k] || 0) + m; cnt[k] = (cnt[k] || 0) + 1;
      list.push({ o: o, m: m, k: k });
    });
    var st = readStock_(), tr = trackedMap_(rolls), actual = {}, notes = [];
    for (var k in ordered) {
      var ord = ordered[k], sc = scanned[k] || 0, rem = ord - sc, p = k.split('|');
      if (estKey[k]) {
        // заказ по рулонам: сколько рулонов нужно — столько и сканируем; метраж и сумма берутся по факту
        var want = Math.ceil(needRolls[k] - 0.0001), have = cnt[k] || 0, man = r2_(num_(manual[k]));
        var untr = Math.max(0, (st.map[k] ? st.map[k].m : 0) - (tr[k] ? tr[k].m : 0));
        if (have < want) {
          if (man > 0 && !requireScan && man <= untr + 0.0001) { actual[k] = r2_(sc + man); notes.push(p[0] + ' Цв.' + p[1] + ': ' + man + ' п.м. без этикетки (старый остаток), метраж внесён вручную'); }
          else fail_('Не добрано: ' + p[0] + ' Цв.' + p[1] + ' — в заявке ' + needRolls[k] + ' рул., отсканировано ' + have + '.' + (untr > 0.0001 && !requireScan ? ' Остаток без этикеток можно отгрузить, указав его фактический метраж.' : ''));
        } else if (have > want && !(user.role === 'admin' && force)) {
          fail_('Лишнее: ' + p[0] + ' Цв.' + p[1] + ' — в заявке ' + needRolls[k] + ' рул., отсканировано ' + have + '. Уберите лишний рулон.');
        } else actual[k] = r2_(sc);
        if (!(actual[k] > 0)) fail_(p[0] + ' Цв.' + p[1] + ': фактический метраж не определён.');
        if (Math.abs(actual[k] - ord) > 0.005) notes.push(p[0] + ' Цв.' + p[1] + ': по факту ' + actual[k] + ' п.м. (расчёт по заявке ≈' + r2_(ord) + ')');
      } else if (rem > ord * tol + 0.0001) {
        var untracked = Math.max(0, (st.map[k] ? st.map[k].m : 0) - (tr[k] ? tr[k].m : 0));
        if (!requireScan && rem <= untracked + 0.0001) { actual[k] = ord; notes.push(p[0] + ' Цв.' + p[1] + ': ' + r2_(rem) + ' п.м. отгружено без сканера (старый остаток)'); }
        else fail_('Не добрано: ' + p[0] + ' Цв.' + p[1] + ' — в заказе ' + r2_(ord) + ' п.м., отсканировано ' + r2_(sc) + ' п.м.');
      } else if (-rem > ord * tol + 0.0001 && !(user.role === 'admin' && force)) {
        fail_('Лишнее: ' + p[0] + ' Цв.' + p[1] + ' — в заказе ' + r2_(ord) + ' п.м., отсканировано ' + r2_(sc) + ' п.м. (допуск ' + r2_(settings.ship_tolerance_pct) + '%). Уберите рулон или попросите Админа заказ исправить.');
      } else { actual[k] = r2_(sc); if (Math.abs(rem) > 0.005) notes.push(p[0] + ' Цв.' + p[1] + ': по факту ' + r2_(sc) + ' п.м. вместо ' + r2_(ord)); }
    }
    // обновляем строки заказа по факту, привязываем рулоны
    var lastIdx = {}, firstIdx = {};
    items.forEach(function (it, i) { if (it.isSample) return; var k = it.collection + '|' + it.color; lastIdx[k] = i; if (firstIdx[k] === undefined) firstIdx[k] = i; });
    for (var k2 in actual) {
      var delta = r2_(actual[k2] - ordered[k2]), li = lastIdx[k2];
      if (estKey[k2]) {
        var lines = [], acc = 0;
        items.forEach(function (it, i) { if (!it.isSample && it.collection + '|' + it.color === k2) lines.push(i); });
        lines.forEach(function (i, n) {
          var share = (n === lines.length - 1) ? r2_(actual[k2] - acc) : r2_(actual[k2] * num_(items[i].qtyRolls) / needRolls[k2]);
          if (!(share > 0)) fail_('Фактический метраж не позволяет сохранить позицию ' + k2.replace('|', ' Цв.') + '.');
          items[i].meters = share; items[i].est = false; acc += share;
        });
      } else if (Math.abs(delta) > 0.0001) {
        items[li].meters = r2_(num_(items[li].meters) + delta);
        if (!(items[li].meters > 0)) fail_('Фактический метраж не позволяет сохранить заказ по ' + k2.replace('|', ' Цв.') + '. Уберите позицию из заказа.');
      }
      var rl = list.filter(function (x) { return x.k === k2; }).map(function (x) { return { b: x.o.barcode, m: x.m }; });
      if (rl.length) items[firstIdx[k2]].rolls = rl;
    }
    items.forEach(function (it) { it.total = r2_(num_(it.price) * num_(it.meters)); });
    var newTotal = r2_(items.reduce(function (s, i) { return s + i.total; }, 0)), warnings = notes.slice();
    if (f.status === ST.DRAFT || newTotal > num_(f.expense) + 0.005) {
      var pr = creditCheck_(user, cl, fin.rows, newTotal, force, settings, f.opId);
      if (pr.length) warnings = warnings.concat(pr);
    }
    // списание рулонов
    var today = todayIso_();
    list.forEach(function (x) {
      var left = r2_(x.o.m - x.m), sh = rolls.sheet;
      if (left <= 0.0001) { sh.getRange(x.o.row, 4).setValue(0); sh.getRange(x.o.row, 6).setValue(RS.OUT); sh.getRange(x.o.row, 14).setValue(f.docNo); sh.getRange(x.o.row, 18).setValue(today); }
      else { sh.getRange(x.o.row, 4).setValue(left); sh.getRange(x.o.row, 17).setValue('Отрезано ' + x.m + ' п.м. по ' + f.docNo + ', остаток ' + left); }
    });
    var deltas = [];
    for (var k3 in actual) { var q = k3.split('|'); deltas.push({ collection: q[0], color: q[1], meters: -actual[k3] }); }
    applyDeltas_(deltas, user, 'Отгрузка ' + f.docNo + ' (сканер)');
    var oldNote = itemsNote_(parseItems_(f.itemsJson)), userNote = String(f.notes || '').indexOf(oldNote) === 0 ? String(f.notes).slice(oldNote.length) : '';
    var noteTxt = itemsNote_(items) + userNote;
    fin.sheet.getRange(f.row, 1, 1, 15).setValues([[f.clientId, today, newTotal, 0, '', rateNow_(settings), noteTxt, JSON.stringify(items), f.docNo, ST.SHIP, 'ORDER', addDaysIso_(today, termsFor_(cl, settings)), f.opId, f.author, '']]);
    closeDemandsByOp_(f.opId);
    syncClientBalance_(cl.id);
    addHistory_(cl.id, '🚚 Отгружен ' + f.docNo + ' по сканеру: ' + list.length + ' рул., $' + newTotal.toFixed(2) + ' (провёл: ' + user.name + ')', user.name);
    var resS = { success: true, docNo: f.docNo, total: newTotal, rolls: list.length, warnings: warnings, msg: '✅ Отгружено ' + f.docNo + ': ' + list.length + ' рул.' + (user.role === 'warehouse' ? '' : ' — $' + newTotal.toFixed(2)) };
    idemPut_(reqId, resS);
    resS.warehouse = warehouseState_(user); resS.queue = shipQueue_(user, readFin_());
    return resS;
  });
}

function restoreRolls_(items, docNo) {
  var any = items.some(function (i) { return i.rolls && i.rolls.length; });
  if (!any) return;
  var rolls = readRolls_();
  items.forEach(function (it) {
    (it.rolls || []).forEach(function (x) {
      var o = rolls.map[x.b]; if (!o) return;
      if (o.status === RS.OUT && o.doc === docNo) {
        rolls.sheet.getRange(o.row, 4).setValue(r2_(x.m)); rolls.sheet.getRange(o.row, 6).setValue(RS.IN);
        rolls.sheet.getRange(o.row, 14).setValue(''); rolls.sheet.getRange(o.row, 18).setValue('');
      } else if (o.status === RS.IN) {
        rolls.sheet.getRange(o.row, 4).setValue(r2_(o.m + num_(x.m)));
      }
    });
  });
}

// -------------------------------------------------------------------------
// Заказы: черновик → подтверждён (резерв) → отгружен; сторно; возвраты; оплаты
// -------------------------------------------------------------------------

// Курс ₽ за $1 на сегодня — сохраняется в каждой отгрузке, оплате и возврате (столбец «Курс»).
// Берётся из настройки usd_rate: обновляйте её, когда меняется курс компании.
function rateNow_(settings) { var v = num_((settings || getSettings_()).usd_rate); return v > 0 ? r4_(v) : ''; }

// Задача менеджеру клиента — так он узнаёт об отмене заказа складом, снятии резерва и т.п.
function notifyManager_(cl, text, due) {
  if (!cl || !cl.id) return;
  ensureSheet_('Активность', H_ACT).appendRow([cl.id, stamp_(), 'Задача', '', text, cl.manager || '', due || todayIso_(), 'Открыта', 'ACT-' + Date.now() + '-' + Math.floor(Math.random() * 1000)]);
  if (cl.manager) tgNotify_(cl.manager, text + (cl.name ? '\nКлиент: ' + cl.name : ''));
}

// «По заказу есть оплата»: оплата, привязанная к заказу, или аванс клиента (оплаты сверх отгруженного).
// Оплаты в системе не привязаны к заказам, поэтому аванс считаем предоплатой резервов.
function prepaidInfo_(f, finRows, cl, settings) {
  var rows = finRows.filter(function (x) { return x.clientId === f.clientId; });
  var linked = rows.some(function (x) { return x.type === 'PAYMENT' && x.status !== ST.CANC && x.ref === f.opId; });
  var adv = calcFin_(rows, termsFor_(cl, settings)).advance;
  return { paid: linked || adv > 0.005, advance: adv, linked: linked };
}

// Срок резерва: столбцы P «Резерв до», Q «Срок резерва задал» (авто / менеджер / админ), R «Напоминание»
function setReserve_(sheet, row, untilIso, by) { sheet.getRange(row, 16, 1, 3).setValues([[untilIso, by, '']]); }
function defaultReserveUntil_(settings) { var d = Math.max(1, Math.round(num_(settings.reserve_days) || 7)); return addDaysIso_(todayIso_(), d); }

function nextDocNo_(settings) {
  var p = PropertiesService.getScriptProperties();
  var n = parseInt(p.getProperty('doc_counter') || '0', 10) + 1;
  p.setProperty('doc_counter', String(n));
  return (settings.doc_prefix || 'RP') + '-' + ('0000' + n).slice(-5);
}

function validateItems_(user, items, catalog) {
  if (!items || !items.length) fail_('Добавьте хотя бы одну позицию.');
  var out = [];
  items.forEach(function (it, i) {
    var n = 'Позиция ' + (i + 1) + ': ';
    var col = String(it.collection || '').trim(), c = catalog[col];
    if (!c) fail_(n + 'выберите коллекцию.');
    var qtyRolls = it.isSample ? 0 : num_(it.qtyRolls), est = qtyRolls > 0;
    if (est && Math.abs(qtyRolls - Math.round(qtyRolls)) > 1e-9) fail_(n + 'продаём только целыми рулонами — укажите целое число рулонов.');
    var qty = est ? r2_(qtyRolls * stdRoll_()) : num_(it.meters), price = num_(it.price);
    if (qty <= 0) fail_(n + (it.isSample ? 'укажите количество.' : 'укажите количество рулонов.'));
    if (it.isSample) {
      if (price < 0) fail_(n + 'цена образца не может быть отрицательной.');
      out.push({ collection: col, color: '', priceList: 'Образец', meters: r2_(qty), price: r4_(price), total: r2_(r4_(price) * qty), isSample: true });
      return;
    }
    var color = parseInt(it.color, 10);
    if (!hasColor_(c, color)) fail_(n + 'неверный цвет (' + colorsHint_(c) + ').');
    var pl = parseInt(it.priceList, 10);
    if (PRICE_LISTS.indexOf(pl) < 0) fail_(n + 'неверный прайс.');
    if (!(price > 0)) fail_(n + 'укажите цену.');
    var minP = c.prices[10];
    if (price < minP - 0.0051 && user.role !== 'admin') fail_(n + 'цена $' + price + ' ниже минимальной (Прайс 10 = $' + minP + '). Скидку может согласовать только Администратор.');
    var o2 = { collection: col, color: String(color), priceList: String(pl), meters: r2_(qty), price: r4_(price), total: r2_(r4_(price) * qty), isSample: false, listPrice: c.prices[pl] };
    if (est) { o2.qtyRolls = r2_(qtyRolls); o2.est = true; }
    out.push(o2);
  });
  return out;
}

function itemsNote_(items) {
  return items.map(function (it) {
    if (it.isSample) return 'Образец: ' + it.collection + ' (' + it.meters + ' шт.)';
    return it.collection + ' (Цвет ' + it.color + ') - Прайс ' + it.priceList + ': ' + (it.est && it.qtyRolls ? it.qtyRolls + ' рул. (≈' + it.meters + ' п.м.)' : it.meters + ' п.м.');
  }).join(' | ');
}

// Защита от двойного нажатия: одинаковый reqId в течение 10 минут возвращает первый результат, а не создаёт дубль
function idemGet_(id) { if (!id) return null; try { var v = CacheService.getScriptCache().get('idem_' + id); if (v) { var o = JSON.parse(v); o.duplicate = true; return o; } } catch (e) {} return null; }
function idemPut_(id, res) {
  if (!id || !res || !res.success) return res;
  var keep = {}; ['success', 'msg', 'opId', 'docNo', 'status', 'total', 'warnings', 'id'].forEach(function (k) { if (res[k] !== undefined) keep[k] = res[k]; });
  try { CacheService.getScriptCache().put('idem_' + id, JSON.stringify(keep), 600); } catch (e) {}
  return res;
}

function newOpId_() { return 'OP-' + Date.now() + '-' + Math.floor(Math.random() * 1000); }

function saveOrder(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var dup = idemGet_(p.reqId); if (dup) return dup;
    var cf = findClient_(p.clientId);
    if (!cf) fail_('Клиент не найден. Сначала сохраните клиента.');
    var cl = cf.c;
    if (!canSeeClient_(user, cl.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var action = p.action || 'draft';
    if (['draft', 'request', 'confirm', 'ship'].indexOf(action) < 0) fail_('Неизвестное действие.');
    var settings = getSettings_(), catalog = getCatalog_();
    var items = validateItems_(user, p.items, catalog);
    var fin = readFin_(), existing = null;
    if (p.opId) {
      existing = fin.rows.filter(function (f) { return f.opId === p.opId; })[0];
      if (!existing || existing.type !== 'ORDER') fail_('Заказ не найден.');
      if (existing.clientId !== cl.id) fail_('Заказ принадлежит другому клиенту.');
      if (existing.status !== ST.DRAFT) fail_('Редактировать можно только черновик. Отгруженный заказ исправляется через сторно и новый заказ.');
    }
    var total = r2_(items.reduce(function (s, i) { return s + i.total; }, 0));
    var status = action === 'draft' ? ST.DRAFT : action === 'request' ? ST.REQ : action === 'confirm' ? ST.CONF : ST.SHIP;
    if (status === ST.SHIP) {
      if (!canShip_(user, settings)) fail_('Отгрузку и списание со склада проводит склад (или Администратор). Подтвердите заказ — он попадёт в очередь на отгрузку.', 'SHIPROLE');
      assertUntracked_(items, settings);
      items.forEach(function (i) { if (i.est) { i.est = false; } });   // прямая отгрузка админом: метраж считается фактическим
    }
    var opId = existing ? existing.opId : newOpId_();
    var docNo = existing && existing.docNo ? existing.docNo : nextDocNo_(settings);
    var warnings = [];
    if (status !== ST.DRAFT) {
      var pr = creditCheck_(user, cl, fin.rows, total, p.force, settings, opId);
      if (pr.length) warnings = warnings.concat(pr);
      var av = availability_(items, fin.rows, opId);
      if (status === ST.SHIP) {
        if (av.short.length) {
          fail_('Недостаточно на складе: ' + av.short.map(function (s) { return s.collection + ' Цв.' + s.color + ' — нужно ' + s.need + ', доступно ' + s.avail + ' п.м.'; }).join('; ') + '. Сократите метраж или подтвердите заказ с резервом (потребность запишется автоматически).');
        }
        applyDeltas_(items.filter(function (i) { return !i.isSample; }).map(function (i) { return { collection: i.collection, color: i.color, meters: -i.meters }; }), user, 'Списание по заказу ' + docNo);
      } else if (status === ST.REQ) {
        if (av.short.length) warnings.push('Сейчас не хватает на складе: ' + av.short.map(function (s) { return s.collection + ' Цв.' + s.color + ' −' + s.deficit + ' п.м.'; }).join(', ') + '. Склад увидит это в заявке.');
      } else if (av.short.length) {
        recordDemands_(user, cl, av.short, opId, docNo);
        warnings.push('Дефицит записан в «Потребность»: ' + av.short.map(function (s) { return s.collection + ' Цв.' + s.color + ' −' + s.deficit + ' п.м.'; }).join(', '));
      }
    }
    var today = todayIso_(), terms = p.terms !== undefined && p.terms !== '' && user.role === 'admin' ? num_(p.terms) : termsFor_(cl, settings);
    var rowVals = [cl.id, today, total, 0, '', status === ST.SHIP ? rateNow_(settings) : '', itemsNote_(items) + (p.note ? ' | ' + p.note : ''), JSON.stringify(items), docNo, status, 'ORDER', addDaysIso_(today, terms), opId, user.name, ''];
    var rowNo = existing ? existing.row : fin.sheet.getLastRow() + 1;
    fin.sheet.getRange(rowNo, 1, 1, 15).setValues([rowVals]);
    if (status === ST.CONF) {
      var ru = /^\d{4}-\d{2}-\d{2}$/.test(String(p.reserveUntil || '')) && p.reserveUntil >= today ? String(p.reserveUntil) : '';
      setReserve_(fin.sheet, rowNo, ru || defaultReserveUntil_(settings), ru ? (user.role === 'admin' ? 'админ' : 'менеджер') : 'авто');
    }
    syncClientBalance_(cl.id);
    var label = status === ST.DRAFT ? 'Черновик' : status === ST.REQ ? 'Заявка отправлена на склад' : status === ST.CONF ? 'Подтверждён (резерв)' : 'Отгружен';
    addHistory_(cl.id, '📦 ' + label + ' ' + docNo + ': $' + total.toFixed(2) + ' | ' + itemsNote_(items), user.name);
    return idemPut_(p.reqId, { success: true, opId: opId, docNo: docNo, status: status, total: total, warnings: warnings, msg: '✅ ' + label + ' ' + docNo + ' — $' + total.toFixed(2) });
  });
}

function changeOrderStatus(token, opId, newStatus, force) {
  return api_(token, { lock: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заказ не найден.');
    var cf = findClient_(f.clientId);
    if (!cf) fail_('Клиент не найден.');
    var cl = cf.c;
    if (!canSeeClient_(user, cl.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var items = parseItems_(f.itemsJson), settings = getSettings_(), from = f.status, to = newStatus;
    var ok = (from === ST.DRAFT && [ST.REQ, ST.CONF, ST.SHIP, ST.CANC].indexOf(to) >= 0) || (from === ST.REQ && [ST.DRAFT, ST.CONF, ST.CANC].indexOf(to) >= 0) || (from === ST.CONF && [ST.SHIP, ST.CANC].indexOf(to) >= 0) || (from === ST.SHIP && to === ST.CANC);
    if (from === ST.REQ && to === ST.CONF && user.role !== 'admin') fail_('Заявку подтверждает заведующий складом (или Администратор).');
    if (!ok) fail_('Недопустимый переход: ' + from + ' ➔ ' + to + '.');
    if (from === ST.SHIP && to === ST.CANC && user.role !== 'admin') fail_('Сторно отгруженного заказа может сделать только Администратор.');
    if (to === ST.CANC && (from === ST.REQ || from === ST.CONF) && user.role !== 'admin') {
      var pi = prepaidInfo_(f, fin.rows, cl, settings);
      if (pi.paid) fail_('По заказу есть оплата' + (pi.linked ? '' : ' (аванс клиента $' + pi.advance + ')') + ' — отменить его может только Администратор.', 'PAID');
    }
    var warnings = [];
    if (to === ST.REQ || to === ST.CONF || to === ST.SHIP) {
      var pr = creditCheck_(user, cl, fin.rows, f.expense, force, settings, f.opId);
      if (pr.length) warnings = pr;
      var av = availability_(items, fin.rows, f.opId);
      if (to === ST.SHIP) {
        if (!canShip_(user, settings)) fail_('Отгрузку и списание со склада проводит склад (или Администратор).', 'SHIPROLE');
        assertUntracked_(items, settings);
        if (av.short.length) fail_('Недостаточно на складе: ' + av.short.map(function (s) { return s.collection + ' Цв.' + s.color + ' — нужно ' + s.need + ', доступно ' + s.avail; }).join('; '));
        applyDeltas_(items.filter(function (i) { return !i.isSample; }).map(function (i) { return { collection: i.collection, color: i.color, meters: -num_(i.meters) }; }), user, 'Списание по заказу ' + f.docNo);
        fin.sheet.getRange(f.row, 2).setValue(todayIso_());
        fin.sheet.getRange(f.row, 6).setValue(rateNow_(settings));
        fin.sheet.getRange(f.row, 12).setValue(addDaysIso_(todayIso_(), termsFor_(cl, settings)));
        if (items.some(function (i) { return i.est; })) { items.forEach(function (i) { i.est = false; }); fin.sheet.getRange(f.row, 8).setValue(JSON.stringify(items)); }
        closeDemandsByOp_(f.opId);
      } else if (to === ST.REQ) {
        if (av.short.length) warnings.push('Сейчас не хватает на складе: ' + av.short.map(function (s) { return s.collection + ' Цв.' + s.color + ' −' + s.deficit + ' п.м.'; }).join(', '));
      } else if (av.short.length) {
        recordDemands_(user, cl, av.short, f.opId, f.docNo);
        warnings.push('Дефицит записан в «Потребность».');
      }
      if (to === ST.CONF) setReserve_(fin.sheet, f.row, defaultReserveUntil_(settings), 'авто');
    }
    if (from === ST.REQ && to === ST.DRAFT) { fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ↩ Заявка отозвана менеджером'); }
    if (to === ST.CANC) {
      if (from === ST.SHIP) {
        // Возвращаем на склад только то, что ещё не вернулось по возвратам; сами возвраты аннулируем вместе с заказом.
        var back = {};
        items.forEach(function (i) { if (!i.isSample) { var k = i.collection + '|' + i.color; back[k] = (back[k] || 0) + num_(i.meters); } });
        fin.rows.forEach(function (x) {
          if (x.type === 'RETURN' && x.ref === f.opId && x.status !== ST.CANC) {
            if (x.status !== RET_WAIT) parseItems_(x.itemsJson).forEach(function (i) { var k = i.collection + '|' + i.color; back[k] = (back[k] || 0) - num_(i.meters); });
            fin.sheet.getRange(x.row, 10).setValue(ST.CANC);
          }
        });
        var deltas = [];
        for (var bk in back) { var bp = bk.split('|'); if (back[bk] > 0.0001) deltas.push({ collection: bp[0], color: bp[1], meters: r2_(back[bk]) }); }
        if (deltas.length) applyDeltas_(deltas, user, 'Сторно ' + f.docNo);
        restoreRolls_(items, f.docNo);
      }
      closeDemandsByOp_(f.opId);
    }
    fin.sheet.getRange(f.row, 10).setValue(to);
    if (!fin.sheet.getRange(f.row, 13).getValue()) fin.sheet.getRange(f.row, 13).setValue(f.opId);
    syncClientBalance_(cl.id);
    addHistory_(cl.id, '🔄 ' + f.docNo + ': ' + from + ' ➔ ' + to + (from === ST.SHIP && to === ST.CANC ? ' (сторно, остаток возвращён на склад)' : ''), user.name);
    if (to === ST.CANC && from !== ST.DRAFT && lower_(cl.manager) !== lower_(user.name)) notifyManager_(cl, '✖ ' + f.docNo + ' отменён (' + user.name + '): ' + from + ' ➔ Отменён');
    return { success: true, warnings: warnings, msg: '✅ ' + f.docNo + ': ' + to };
  });
}

// ---------- Возвраты: только рулонами. Менеджер/админ оформляет — склад принимает и вносит фактический метраж ----------
function shippedRolls_(items, k) {
  var out = [], cnt = 0;
  items.forEach(function (it) {
    if (it.isSample || it.collection + '|' + it.color !== k) return;
    if (it.rolls && it.rolls.length) it.rolls.forEach(function (x) { out.push(x); });
    else cnt += num_(it.qtyRolls) > 0 ? Math.round(num_(it.qtyRolls)) : Math.max(1, Math.round(num_(it.meters) / stdRoll_()));
  });
  return { rolls: out, legacy: cnt };
}

function createReturn(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var dup = idemGet_(p.reqId); if (dup) return dup;
    var fin = readFin_(), ref = fin.rows.filter(function (x) { return x.opId === p.refOpId; })[0];
    if (!ref || ref.type !== 'ORDER' || ref.status !== ST.SHIP) fail_('Возврат возможен только по отгруженному заказу.');
    var cf = findClient_(ref.clientId); if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var items = parseItems_(ref.itemsJson), used = {}, usedCnt = {};
    fin.rows.forEach(function (x) {
      if (x.type !== 'RETURN' || x.ref !== ref.opId || x.status === ST.CANC) return;
      parseItems_(x.itemsJson).forEach(function (it) { var k = it.collection + '|' + it.color; (it.rollsBack || []).forEach(function (b) { used[b] = 1; }); if (!(it.rollsBack || []).length) usedCnt[k] = (usedCnt[k] || 0) + num_(it.qtyRolls); });
    });
    var out = [];
    (p.items || []).forEach(function (rq) {
      var k = rq.collection + '|' + rq.color, src = items.filter(function (it) { return !it.isSample && it.collection + '|' + it.color === k; });
      if (!src.length) fail_('Позиции ' + rq.collection + ' Цв.' + rq.color + ' нет в заказе.');
      var sh = shippedRolls_(items, k), line = { collection: src[0].collection, color: String(src[0].color), price: num_(src[0].price), priceList: '', isSample: false, qtyRolls: 0, rollsBack: [], expected: 0, meters: 0 };
      (rq.barcodes || []).forEach(function (b) {
        var sr = sh.rolls.filter(function (x) { return x.b === b; })[0];
        if (!sr) fail_('Рулон ' + b + ' не из этой отгрузки.');
        if (used[b]) fail_('Рулон ' + b + ' уже возвращён или ждёт приёмки.');
        used[b] = 1; line.rollsBack.push(b); line.expected = r2_(line.expected + num_(sr.m));
      });
      var n = parseInt(rq.qtyRolls, 10) || 0;
      if (n > 0) {
        if (n > sh.legacy - (usedCnt[k] || 0)) fail_(rq.collection + ' Цв.' + rq.color + ': вернуть можно не больше ' + Math.max(0, sh.legacy - (usedCnt[k] || 0)) + ' рул. без штрихкода.');
        usedCnt[k] = (usedCnt[k] || 0) + n; line.expected = r2_(line.expected + n * stdRoll_());
      }
      line.qtyRolls = line.rollsBack.length + n; line.legacyRolls = n;
      if (line.qtyRolls > 0) out.push(line);
    });
    if (!out.length) fail_('Отметьте рулоны, которые возвращает клиент.');
    var settings = getSettings_(), docNo = nextDocNo_(settings) + '-В', opId = newOpId_(), rolls = out.reduce(function (s2, l) { return s2 + l.qtyRolls; }, 0);
    fin.sheet.appendRow([ref.clientId, todayIso_(), 0, 0, '', '', 'Возврат по ' + ref.docNo + ': ' + rolls + ' рул., ожидает приёмки складом' + (p.note ? ' | ' + p.note : ''), JSON.stringify(out), docNo, RET_WAIT, 'RETURN', '', opId, user.name, ref.opId]);
    addHistory_(ref.clientId, '↩️ Оформлен возврат ' + docNo + ' по ' + ref.docNo + ': ' + rolls + ' рул. — ждёт приёмки складом', user.name);
    return idemPut_(p.reqId, { success: true, opId: opId, docNo: docNo, msg: '✅ Возврат ' + docNo + ' оформлен: ' + rolls + ' рул. Сумма зачтётся после приёмки складом по фактическому метражу.' });
  });
}

function returnQueue_(user, fin) {
  var out = [], cl = {}, byOp = {};
  readClients_().list.forEach(function (c) { cl[c.id] = c; });
  fin.rows.forEach(function (f) { if (f.type === 'ORDER') byOp[f.opId] = f; });
  fin.rows.forEach(function (f) {
    if (f.type !== 'RETURN' || f.status !== RET_WAIT) return;
    var c = cl[f.clientId]; if (!c) return;
    if (user.role === 'manager' && !canSeeClient_(user, c.manager)) return;
    var ref = byOp[f.ref], refItems = ref ? parseItems_(ref.itemsJson) : [];
    var items = parseItems_(f.itemsJson).map(function (it) {
      var sh = shippedRolls_(refItems, it.collection + '|' + it.color), m = {};
      sh.rolls.forEach(function (x) { m[x.b] = x.m; });
      return { collection: it.collection, color: it.color, qtyRolls: it.qtyRolls, legacyRolls: it.legacyRolls || 0, rolls: (it.rollsBack || []).map(function (b) { return { b: b, m: m[b] || 0 }; }) };
    });
    out.push({ opId: f.opId, docNo: f.docNo, refDocNo: ref ? ref.docNo : '', clientName: c.name, date: f.date, author: f.author, items: items, note: f.notes });
  });
  return out;
}

// Склад принимает возврат: по каждому рулону — фактический метраж. lines: [{i, barcode, meters}] (barcode пустой — рулон без штрихкода, получит новый)
function acceptReturn(token, opId, lines) {
  return api_(token, { roles: ['admin', 'warehouse'], lock: true, wh: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'RETURN') fail_('Возврат не найден.');
    if (f.status !== RET_WAIT) fail_('Возврат уже обработан (' + f.status + ').');
    var items = parseItems_(f.itemsJson), rolls = readRolls_(), settings = getSettings_(), today = todayIso_();
    var need = {}, newRolls = [], deltas = [], credit = 0;
    items.forEach(function (it, i) { need[i] = { codes: {}, legacy: num_(it.legacyRolls), sum: 0, got: 0 }; (it.rollsBack || []).forEach(function (b) { need[i].codes[b] = 0; }); });
    (lines || []).forEach(function (l) {
      var i = parseInt(l.i, 10), it = items[i], m = r2_(num_(l.meters));
      if (!it) fail_('Неверная строка возврата.');
      if (!(m > 0) || m > 1000) fail_(it.collection + ' Цв.' + it.color + ': укажите фактический метраж рулона.');
      var b = String(l.barcode || '').trim();
      if (b) {
        if (need[i].codes[b] !== 0) fail_('Рулон ' + b + ' не входит в этот возврат или указан дважды.');
        var o = rolls.map[b]; if (!o) fail_('Рулон ' + b + ' не найден.');
        if (o.status !== RS.OUT) fail_('Рулон ' + b + ' сейчас «' + o.status + '» — принять как возврат нельзя.');
        need[i].codes[b] = m;
        rolls.sheet.getRange(o.row, 4, 1, 3).setValues([[m, m, RS.IN]]);
        rolls.sheet.getRange(o.row, 14).setValue('');
        rolls.sheet.getRange(o.row, 17).setValue('Возврат ' + f.docNo + ' ' + today + ': отгружали ' + o.m0 + ' п.м., принято ' + m);
        rolls.sheet.getRange(o.row, 18).setValue('');
      } else {
        if (need[i].got >= need[i].legacy) fail_(it.collection + ' Цв.' + it.color + ': лишний рулон без штрихкода.');
        need[i].got++;
        newRolls.push({ col: it.collection, color: String(it.color), m: m });
      }
      need[i].sum = r2_(need[i].sum + m);
    });
    items.forEach(function (it, i) {
      for (var b in need[i].codes) if (!(need[i].codes[b] > 0)) fail_('Укажите метраж рулона ' + b + ' (' + it.collection + ' Цв.' + it.color + ').');
      if (need[i].got < need[i].legacy) fail_(it.collection + ' Цв.' + it.color + ': укажите метраж всех рулонов без штрихкода (' + need[i].legacy + ').');
      it.meters = need[i].sum; it.total = r2_(num_(it.price) * it.meters); credit += it.total;
      deltas.push({ collection: it.collection, color: String(it.color), meters: it.meters });
    });
    var created = [];
    if (newRolls.length) {
      var codes = reserveBarcodes_(newRolls.length, settings, rolls.map), rows = [];
      newRolls.forEach(function (x, j) {
        rows.push([codes[j], x.col, x.color, x.m, x.m, RS.IN, '', '', '', '', '', today, 'Возврат', '', '', user.name, 'Возврат ' + f.docNo, '']);
        created.push({ barcode: codes[j], collection: x.col, color: x.color, meters: x.m, rollNo: '', lot: '', width: '', received: today, place: '' });
      });
      var st0 = rolls.sheet.getLastRow() + 1, rg = rolls.sheet.getRange(st0, 1, rows.length, 18);
      if (rg.setNumberFormat) rolls.sheet.getRange(st0, 1, rows.length, 1).setNumberFormat('@');
      rg.setValues(rows);
    }
    applyDeltas_(deltas, user, 'Возврат ' + f.docNo);
    credit = r2_(credit);
    // Зачёт клиенту = фактические метры × цена из исходной накладной. Склад принимает — Администратор подтверждает зачёт.
    var byAdmin = user.role === 'admin', newSt = byAdmin ? RET_DONE : RET_CHECK;
    var gotM = r2_(deltas.reduce(function (s2, d) { return s2 + d.meters; }, 0)), expM = r2_(items.reduce(function (s2, it) { return s2 + num_(it.expected); }, 0));
    fin.sheet.getRange(f.row, 2, 1, 5).setValues([[today, 0, credit, '', rateNow_(settings)]]);
    fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '').replace('ожидает приёмки складом', 'принят складом') + ' | принято ' + gotM + ' п.м.' + (expM > 0 && Math.abs(expM - gotM) > 0.05 ? ' (отгружали ' + expM + ' п.м.)' : ''));
    fin.sheet.getRange(f.row, 8).setValue(JSON.stringify(items));
    fin.sheet.getRange(f.row, 10).setValue(newSt);
    syncClientBalance_(f.clientId);
    addHistory_(f.clientId, '↩️ Возврат ' + f.docNo + ' принят складом: ' + items.map(function (it) { return it.collection + ' Цв.' + it.color + ' ' + it.qtyRolls + ' рул. / ' + it.meters + ' п.м.'; }).join('; ') + (user.role === 'warehouse' ? '' : ' — к зачёту $' + credit.toFixed(2)) + (byAdmin ? ' (зачтено)' : ' — ждёт подтверждения администратора'), user.name);
    var fin2 = readFin_();
    return { success: true, created: created, msg: '✅ Возврат ' + f.docNo + ' принят' + (user.role === 'warehouse' ? ' — товар на складе, зачёт клиенту подтвердит администратор' : byAdmin ? ', клиенту зачтено $' + credit.toFixed(2) : '') + (created.length ? '. Распечатайте ' + created.length + ' новых этикеток.' : ''),
      warehouse: warehouseState_(user, fin2), retQueue: returnQueue_(user, fin2) };
  });
}

// Администратор подтверждает зачёт по возврату, который принял склад (фактические метры × цена накладной)
function confirmReturn(token, opId) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'RETURN') fail_('Возврат не найден.');
    if (f.status === RET_DONE) return { success: true, msg: 'Возврат уже подтверждён' };
    if (f.status !== RET_CHECK) fail_('Подтвердить можно только возврат, принятый складом (сейчас: ' + f.status + ').');
    fin.sheet.getRange(f.row, 10).setValue(RET_DONE);
    fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ✔ зачёт подтвердил ' + user.name + ' ' + stamp_());
    syncClientBalance_(f.clientId);
    addHistory_(f.clientId, '✔ Возврат ' + f.docNo + ': зачёт $' + f.receipt.toFixed(2) + ' подтверждён (' + RET_CHECK + ' ➔ ' + RET_DONE + ')', user.name);
    return { success: true, msg: '✔ Возврат ' + f.docNo + ': клиенту зачтено $' + f.receipt.toFixed(2) };
  });
}

function cancelReturn(token, opId) {
  return api_(token, { lock: true, wh: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'RETURN') fail_('Возврат не найден.');
    if (f.status !== RET_WAIT) fail_('Отменить можно только возврат, который ещё не принят складом.');
    var cf = findClient_(f.clientId);
    if (user.role === 'manager' && (!cf || !canSeeClient_(user, cf.c.manager))) fail_('Нет доступа.', 'ACCESS');
    fin.sheet.getRange(f.row, 10).setValue(ST.CANC);
    addHistory_(f.clientId, '✖ Возврат ' + f.docNo + ' отменён', user.name);
    return { success: true, msg: '✖ Возврат ' + f.docNo + ' отменён' };
  });
}

// Оплату вносит менеджер — статус «Внесена» (долг уменьшается сразу, с пометкой «не подтверждена»);
// Администратор подтверждает → «Проведён». Оплата, внесённая админом, сразу проведена. Редактирования нет — только отмена с причиной.
function addPayment(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var dup = idemGet_(p.reqId); if (dup) return dup;
    var cf = findClient_(p.clientId);
    if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var amt = num_(p.amount), rate = num_(p.rate), isRub = p.currency === 'RUB', settings = getSettings_();
    if (!(amt > 0)) fail_('Укажите сумму оплаты.');
    if (isRub && !(rate > 0)) fail_('Укажите курс доллара.');
    var date = /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '')) ? String(p.date) : todayIso_();
    if (date > todayIso_()) fail_('Дата оплаты не может быть в будущем.');
    var usd = r2_(isRub ? amt / rate : amt);
    var status = user.role === 'admin' ? PAY_OK : PAY_ENT;
    var fin = ensureSheet_('Финансы', H_FIN);
    // курс: для ₽ — по которому пересчитали; для $ — курс компании на сегодня (для ₽-отчётов)
    fin.getRange(fin.getLastRow() + 1, 1, 1, 15).setValues([[cf.c.id, date, 0, usd, isRub ? amt : '', isRub ? rate : rateNow_(settings), '💵 Оплата: ' + (p.note || 'Оплата от клиента'), '', '', status, 'PAYMENT', '', newOpId_(), user.name, '']]);
    var bal = syncClientBalance_(cf.c.id);
    try { closeKeptPromiseTasks_(cf.c); } catch (ep) {}
    addHistory_(cf.c.id, '💰 Оплата: +$' + usd.toFixed(2) + (isRub ? ' (' + amt + ' ₽ по курсу ' + rate + ')' : '') + (status === PAY_ENT ? ' — внесена, ждёт подтверждения' : ' — проведена'), user.name);
    return idemPut_(p.reqId, { success: true, msg: (status === PAY_ENT ? '✅ Оплата внесена +$' + usd.toFixed(2) + ' — ждёт подтверждения администратора' : '✅ Оплата зачислена +$' + usd.toFixed(2)) + ' • Баланс: $' + bal.toFixed(2) });
  });
}

function confirmPayment(token, opId) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'PAYMENT') fail_('Оплата не найдена.');
    if (f.status === PAY_OK) return { success: true, msg: 'Оплата уже подтверждена' };
    if (f.status !== PAY_ENT) fail_('Подтвердить можно только внесённую оплату (сейчас: ' + f.status + ').');
    fin.sheet.getRange(f.row, 10).setValue(PAY_OK);
    fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | ✔ подтвердил ' + user.name + ' ' + stamp_());
    if (!fin.sheet.getRange(f.row, 13).getValue()) fin.sheet.getRange(f.row, 13).setValue(f.opId);
    addHistory_(f.clientId, '✔ Оплата $' + f.receipt.toFixed(2) + ' от ' + ruDate_(f.date) + ' (внёс ' + (f.author || '—') + ') подтверждена: ' + PAY_ENT + ' ➔ ' + PAY_OK, user.name);
    var pc = findClient_(f.clientId), pcn = pc ? pc.c.name : f.clientId;
    tgNotify_(f.author || (pc ? pc.c.manager : ''), '✔ Оплата подтверждена: $' + f.receipt.toFixed(2) + (f.rub ? ' (' + f.rub + ' ₽)' : '') + ' от ' + ruDate_(f.date) + '\nКлиент: ' + pcn + '\nПодтвердил: ' + user.name);
    return { success: true, msg: '✔ Оплата $' + f.receipt.toFixed(2) + ' подтверждена' };
  });
}

function cancelPayment(token, opId, reason) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'PAYMENT') fail_('Оплата не найдена.');
    if (f.status === ST.CANC) fail_('Оплата уже отменена.');
    var why = String(reason || '').trim();
    if (!why) fail_('Укажите причину отмены оплаты.');
    fin.sheet.getRange(f.row, 10).setValue(ST.CANC);
    fin.sheet.getRange(f.row, 7).setValue(String(f.notes || '') + ' | 🚫 отменил ' + user.name + ' ' + stamp_() + ': ' + why);
    if (!fin.sheet.getRange(f.row, 13).getValue()) fin.sheet.getRange(f.row, 13).setValue(f.opId);
    syncClientBalance_(f.clientId);
    addHistory_(f.clientId, '🚫 Оплата $' + f.receipt.toFixed(2) + ' от ' + ruDate_(f.date) + ' отменена: ' + f.status + ' ➔ Отменён. Причина: ' + why, user.name);
    var cfp = findClient_(f.clientId);
    if (cfp && lower_(cfp.c.manager) !== lower_(user.name)) notifyManager_(cfp.c, '🚫 Отменена оплата $' + f.receipt.toFixed(2) + ' от ' + ruDate_(f.date) + ': ' + why);
    return { success: true, msg: '✅ Оплата отменена' };
  });
}

// -------------------------------------------------------------------------
// Обещания оплаты (хранятся в досье клиента) и напоминание о долге
// -------------------------------------------------------------------------
function ruDate_(iso) { var t = String(iso || '').split('-'); return t.length === 3 ? t[2] + '.' + t[1] + '.' + t[0] : (iso || ''); }

// Производные статусы: kept — получено не меньше обещанного; late — дата прошла, а денег нет; wait — ждём
function promisesOf_(c, finRows) {
  var list = (c.dossier && c.dossier.promises) || [];
  if (!list.length) return [];
  var today = todayIso_(), pays = finRows.filter(function (f) { return f.clientId === c.id && f.type === 'PAYMENT' && f.status !== ST.CANC && f.receipt > 0; })
    .map(function (f) { return { date: f.date, left: f.receipt }; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
  var out = [];
  list.slice().sort(function (a, b) { return String(a.created).localeCompare(String(b.created)); }).forEach(function (p) {
    var o = { id: p.id, date: p.date, amount: num_(p.amount), note: p.note || '', by: p.by || '', created: p.created, task: p.task || '', taskDone: !!p.taskDone, received: 0, status: '' };
    if (p.status === 'cancelled') { o.status = 'cancelled'; out.push(o); return; }
    var need = o.amount;
    pays.forEach(function (x) { if (need > 0.005 && x.left > 0.005 && x.date >= p.created) { var t = Math.min(x.left, need); x.left -= t; need -= t; o.received += t; } });
    o.received = r2_(o.received);
    o.status = need <= 0.01 ? 'kept' : (p.date < today ? 'late' : 'wait');
    out.push(o);
  });
  var rank = { late: 0, wait: 1, kept: 2, cancelled: 3 };
  return out.sort(function (a, b) { return (rank[a.status] - rank[b.status]) || a.date.localeCompare(b.date); });
}

function closeTask_(actId) {
  if (!actId) return;
  var sh = ensureSheet_('Активность', H_ACT);
  readBody_(sh, 9).forEach(function (r, i) { if (str_(r[8]) === String(actId) && str_(r[7]) !== 'Выполнена') sh.getRange(i + 2, 8).setValue('Выполнена'); });
}

function addPromise(token, p) {
  return api_(token, { roles: ['admin', 'manager'], lock: true }, function (user) {
    p = p || {};
    var dup = idemGet_(p.reqId); if (dup) return dup;
    var cf = findClient_(p.clientId);
    if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var amt = num_(p.amount), isRub = p.currency === 'RUB', rate = num_(p.rate);
    if (!(amt > 0)) fail_('Укажите сумму, которую клиент обещает оплатить.');
    if (isRub && !(rate > 0)) fail_('Укажите курс доллара.');
    var usd = r2_(isRub ? amt / rate : amt), date = String(p.date || ''), today = todayIso_();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail_('Укажите дату, когда клиент обещает оплатить.');
    if (date < today) fail_('Дата обещания не может быть в прошлом.');
    if (date > addDaysIso_(today, 120)) fail_('Дата обещания слишком далеко (не более 120 дней).');
    var c = cf.c; c.dossier = c.dossier || {};
    var list = c.dossier.promises = c.dossier.promises || [];
    var id = 'PR-' + Date.now() + '-' + Math.floor(Math.random() * 1000), taskId = 'ACT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    var note = String(p.note || '').trim().slice(0, 200);
    ensureSheet_('Активность', H_ACT).appendRow([c.id, stamp_(), 'Задача', '', 'Обещание оплаты $' + usd.toFixed(2) + ' на ' + ruDate_(date) + ' — проверить поступление' + (note ? ' (' + note + ')' : ''), user.name, date, 'Открыта', taskId]);
    list.push({ id: id, date: date, amount: usd, note: note, by: user.name, created: today, status: 'open', task: taskId });
    if (list.length > 40) c.dossier.promises = list.slice(-40);
    cf.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
    addHistory_(c.id, '🤝 Обещание оплаты: $' + usd.toFixed(2) + ' до ' + ruDate_(date) + (note ? ' — ' + note : ''), user.name);
    return idemPut_(p.reqId, { success: true, id: id, msg: '✅ Обещание записано: $' + usd.toFixed(2) + ' до ' + ruDate_(date) + '. В этот день появится задача проверить оплату.' });
  });
}

function cancelPromise(token, clientId, promiseId) {
  return api_(token, { roles: ['admin', 'manager'], lock: true }, function (user) {
    var cf = findClient_(clientId);
    if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var c = cf.c, pr = ((c.dossier && c.dossier.promises) || []).filter(function (x) { return x.id === promiseId; })[0];
    if (!pr) fail_('Обещание не найдено.');
    pr.status = 'cancelled';
    closeTask_(pr.task);
    cf.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
    addHistory_(c.id, '✖ Обещание оплаты $' + num_(pr.amount).toFixed(2) + ' на ' + ruDate_(pr.date) + ' отменено', user.name);
    return { success: true, msg: '✅ Обещание отменено' };
  });
}

// После оплаты закрываем задачи по выполненным обещаниям
function closeKeptPromiseTasks_(c) {
  if (!c.dossier || !c.dossier.promises || !c.dossier.promises.length) return;
  var res = promisesOf_(c, readFin_().rows), changed = false;
  res.forEach(function (o) {
    if (o.status !== 'kept' || o.taskDone) return;
    var raw = c.dossier.promises.filter(function (x) { return x.id === o.id; })[0];
    if (raw) { closeTask_(raw.task); raw.taskDone = true; changed = true; }
  });
  if (changed) { var cf = findClient_(c.id); if (cf) cf.sheet.getRange(cf.c.row, 1, 1, 17).setValues([clientToRow_(c)]); }
}

var DEFAULT_REMINDER = 'Здравствуйте, {name}! Напоминаем, что на {date} по нашим документам задолженность перед {company} составляет {debt}.\\n{list}\\nПросим оплатить{until}. {requisites}Если оплата уже произведена — пришлите, пожалуйста, платёжное поручение. Спасибо!';

function debtReminder(token, clientId, opts) {
  return api_(token, { roles: ['admin', 'manager'] }, function (user) {
    opts = opts || {};
    var cf = findClient_(clientId);
    if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var c = cf.c, isRub = opts.currency === 'RUB', k = isRub ? num_(opts.rate) : 1;
    if (isRub && !(k > 0)) fail_('Укажите корректный курс.');
    var s = getSettings_(), rows = readFin_().rows.filter(function (x) { return x.clientId === c.id; }), fc = calcFin_(rows, termsFor_(c, s));
    if (!(fc.debt > 0.005)) fail_('У клиента нет задолженности — напоминать не о чем.');
    var sym = isRub ? '₽' : '$', money = function (v) { return fmt_(v) + ' ' + sym; };
    var os = fc.orders.filter(function (o) { return o.outstanding > 0.005; });
    var cv = function (o, v) { return inCur_(v, o, k, isRub); };   // ₽ — по курсу отгрузки каждой накладной
    var debtCur = 0, overCur = 0;
    os.forEach(function (o) { var v = cv(o, o.outstanding); debtCur += v; if (o.overdueDays > 0) overCur += v; });
    var lines = os.slice(0, 12).map(function (o) { return '• ' + o.docNo + ' от ' + ruDate_(o.date) + ' — ' + money(cv(o, o.outstanding)) + (o.overdueDays > 0 ? ' (просрочено ' + o.overdueDays + ' дн.)' : (o.dueDate ? ' (срок до ' + ruDate_(o.dueDate) + ')' : '')); });
    if (os.length > 12) lines.push('• и ещё ' + (os.length - 12) + ' накладн.');
    var pr = promisesOf_(c, rows).filter(function (x) { return x.status === 'wait' || x.status === 'late'; }).sort(function (a, b) { return a.date.localeCompare(b.date); })[0];
    var reps = (c.dossier && c.dossier.reps) || [], rep = reps[0] || {};
    var req = s.bank_account ? 'Реквизиты: ' + s.company_name + (s.company_inn ? ', ИНН ' + s.company_inn : '') + ', р/с ' + s.bank_account + (s.bank_name ? ', ' + s.bank_name : '') + (s.bank_bik ? ', БИК ' + s.bank_bik : '') + (s.bank_corr ? ', к/с ' + s.bank_corr : '') + '. ' : '';
    var vals = { name: rep.name || c.name, company: s.company_name || '', date: ruDate_(todayIso_()), debt: money(r2_(debtCur)), overdue: money(r2_(overCur)), list: lines.join('\n'), until: pr ? ' до ' + ruDate_(pr.date) + ' (как договаривались)' : '', requisites: req };
    var tpl = String(s.debt_reminder_tpl || '').trim() || DEFAULT_REMINDER;
    var text = tpl.replace(/\\n/g, '\n').replace(/\{(name|company|date|debt|overdue|list|until|requisites)\}/g, function (m, key) { return vals[key]; }).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return { success: true, text: text, debt: fc.debt, overdue: fc.overdue, count: os.length, phone: rep.phone || c.phone || '', repName: rep.name || '' };
  });
}

// -------------------------------------------------------------------------
// Повторить прошлый заказ: собираем позиции для новой формы по текущему прайсу
// -------------------------------------------------------------------------
function repeatOrder(token, opId) {
  return api_(token, { roles: ['admin', 'manager'] }, function (user) {
    var f = readFin_().rows.filter(function (x) { return x.opId === opId && x.type === 'ORDER'; })[0];
    if (!f) fail_('Заказ не найден.');
    var cf = findClient_(f.clientId);
    if (!cf || !canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var catalog = getCatalog_(), rows = [], notes = [];
    parseItems_(f.itemsJson).forEach(function (it) {
      var c = catalog[it.collection];
      if (!c) { notes.push('«' + it.collection + '» больше нет в прайсе — позиция пропущена.'); return; }
      if (it.isSample) { rows.push({ collection: it.collection, color: '', priceList: 'Образец', price: num_(it.price), meters: num_(it.meters), qtyRolls: '', isSample: true }); return; }
      var col = parseInt(it.color, 10);
      if (!hasColor_(c, col)) { notes.push(it.collection + ': цвета ' + it.color + ' больше нет — позиция пропущена.'); return; }
      var pl = String(it.priceList), cur = num_(c.prices[parseInt(pl, 10)]), price = num_(it.price), was = num_(it.listPrice);
      if (cur > 0 && was > 0 && Math.abs(price - was) < 0.0051 && Math.abs(price - cur) > 0.0051) { notes.push(it.collection + ' Цв.' + it.color + ': цена обновлена по прайсу $' + r2_(price) + ' → $' + r2_(cur) + '.'); price = cur; }
      var rolls = it.qtyRolls ? Math.round(num_(it.qtyRolls)) : (it.rolls && it.rolls.length ? it.rolls.length : Math.round(num_(it.meters) / stdRoll_()));
      rows.push({ collection: it.collection, color: String(col), priceList: pl, price: r4_(price), meters: '', qtyRolls: Math.max(1, rolls), isSample: false });
    });
    if (!rows.length) fail_('Повторить заказ не получилось: ни одной позиции из него больше нет в прайсе.');
    return { success: true, clientId: f.clientId, docNo: f.docNo, rows: rows, notes: notes };
  });
}

// -------------------------------------------------------------------------
// Активность клиента (звонки, заметки, задачи)
// -------------------------------------------------------------------------
function logActivity(token, p) {
  return api_(token, { lock: true }, function (user) {
    p = p || {};
    var cf = findClient_(p.clientId);
    if (!cf) fail_('Клиент не найден.');
    var c = cf.c;
    if (!canSeeClient_(user, c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var type = ['Звонок', 'Встреча', 'Заметка', 'Задача'].indexOf(p.type) >= 0 ? p.type : 'Заметка';
    var text = String(p.text || '').trim();
    if (!text && !p.result) fail_('Опишите результат или оставьте комментарий.');
    var sh = ensureSheet_('Активность', H_ACT);
    sh.appendRow([c.id, stamp_(), type, txt_(p.result), txt_(text), user.name, p.due || '', type === 'Задача' ? 'Открыта' : 'Выполнена', 'ACT-' + Date.now() + '-' + Math.floor(Math.random() * 1000)]);
    if (type !== 'Задача') c.lastContact = todayIso_();
    if (p.nextCall !== undefined && p.nextCall !== null && p.nextCall !== '') c.nextCall = p.nextCall;
    if (p.stage) c.stage = p.stage;
    cf.sheet.getRange(c.row, 1, 1, 17).setValues([clientToRow_(c)]);
    addHistory_(c.id, '🗒️ ' + type + (p.result ? ' (' + p.result + ')' : '') + ': ' + text.slice(0, 120), user.name);
    return { success: true, msg: '✅ Записано' };
  });
}

function completeTask(token, actId) {
  return api_(token, { lock: true }, function (user) {
    var sh = ensureSheet_('Активность', H_ACT), done = false;
    readBody_(sh, 9).forEach(function (r, i) {
      if (str_(r[8]) === String(actId)) {
        var cf = findClient_(str_(r[0]));
        if (cf && !canSeeClient_(user, cf.c.manager)) fail_('Нет доступа.', 'ACCESS');
        sh.getRange(i + 2, 8).setValue('Выполнена'); done = true;
      }
    });
    if (!done) fail_('Задача не найдена.');
    return { success: true, msg: '✅ Задача выполнена' };
  });
}

function readActivities_(onlyClient) { return rm_('act|' + (onlyClient || ''), function () { return readActivities0_(onlyClient); }); }
function readActivities0_(onlyClient) {
  var sh = ensureSheet_('Активность', H_ACT), list = [];
  readBody_(sh, 9).forEach(function (r) {
    var cid = str_(r[0]);
    if (!cid || (onlyClient && cid !== onlyClient)) return;
    list.push({ clientId: cid, date: str_(r[1]), type: str_(r[2]), result: str_(r[3]), text: str_(r[4]), manager: str_(r[5]), due: str_(r[6]), status: str_(r[7]), id: str_(r[8]) });
  });
  return list;
}

// -------------------------------------------------------------------------
// Загрузка данных для интерфейса
// -------------------------------------------------------------------------
function getBootstrap(token) {
  return api_(token, { wh: true }, function (user) { return bootstrap_(user); });
}

function bootstrap_(user) {
  RM_ = {};
  try {
    if (user.role === 'warehouse') {
      var finW = readFin_();
      return { ann: annForUser_(user), annVer: annVer_(), ideaBadge: ideaBadge_(user), ideaVer: ideaVer_(), sys: sysPublic_(user), tg: { bot: tgBot_(), linked: !!user.tgChat }, user: publicUser_(user), catalog: getCatalog_(), aliases: aliasMap_(getCatalog_()), settings: publicSettings_(getSettings_()), clients: [], managers: [], warehouse: warehouseState_(user, finW), work: { tasks: [], toShip: [], drafts: [] }, shipQueue: shipQueue_(user, finW), reqQueue: requestQueue_(user, finW), retQueue: returnQueue_(user, finW), today: todayIso_(), costs: null };
    }
    var settings = getSettings_(), catalog = getCatalog_();
    var cs = readClients_(), fin = readFin_();
    var sleepDays = num_(settings.sleeping_days) || 60, today = Date.now();
    var byClient = {};
    fin.rows.forEach(function (f) { (byClient[f.clientId] = byClient[f.clientId] || []).push(f); });

    var managers = [];
    loadUsers_().forEach(function (u) { if (managers.indexOf(u.name) < 0) managers.push(u.name); });
    var clients = [], visible = {};
    cs.list.forEach(function (c) {
      if (c.manager && managers.indexOf(c.manager) < 0) managers.push(c.manager);
      if (!canSeeClient_(user, c.manager)) return;
      var arch = !!(c.dossier && c.dossier.archived);
      if (arch && user.role !== 'admin') return;   // архив видит только админ (фильтр «В архиве»)
      visible[c.id] = c;
      var rows = byClient[c.id] || [], fc = calcFin_(rows, termsFor_(c, settings));
      var lastOrder = '', cnt = 0;
      fc.orders.forEach(function (o) { cnt++; if (o.date > lastOrder) lastOrder = o.date; });
      var days = lastOrder ? Math.floor((today - parseDate_(lastOrder)) / 86400000) : null;
      var phones = clientDigits_(c);
      clients.push({
        id: c.id, name: c.name, city: c.city, phone: c.phone, manager: c.manager || 'Не назначен', nextCall: c.nextCall, lastContact: c.lastContact,
        clientClass: c.clientClass, health: c.health, notes: c.notes, stage: c.stage, balance: fc.balance, debt: fc.debt, overdue: fc.overdue,
        maxOverdue: fc.maxOverdueDays, confirmed: fc.confirmed, shipped: fc.shipped, orders: cnt, lastOrder: lastOrder, daysSince: days,
        sleeping: cnt > 0 && days !== null && days >= sleepDays, addr: c.dossier.address || '', geo: geoOf_(c), geoFail: !!(c.dossier.geo && c.dossier.geo.fail && c.dossier.geo.q === geoQuery_(c)), inn: c.dossier.inn || '', email: c.dossier.email || '', website: c.dossier.website || '', tk: c.dossier.tk || '', phones: phones,
        reps: (c.dossier.reps || []).map(function (r) { return r.name || ''; }).join(' '),
        creditLimit: c.creditLimit, terms: c.terms, limitEff: limitFor_(c, settings), created: c.created,
        promise: promiseBrief_(c, rows), archived: arch, unconfirmed: fc.unconfirmed
      });
    });

    var work = { tasks: [], toShip: [], drafts: [], payConfirm: [], retConfirm: [] };
    var acts = readActivities_(null);
    acts.forEach(function (a) {
      if (a.type === 'Задача' && a.status === 'Открыта' && visible[a.clientId]) work.tasks.push({ id: a.id, clientId: a.clientId, clientName: visible[a.clientId].name, text: a.text, due: a.due, manager: a.manager });
    });
    fin.rows.forEach(function (f) {
      if (f.type !== 'ORDER' || !visible[f.clientId]) return;
      var o = { opId: f.opId, docNo: f.docNo, clientId: f.clientId, clientName: visible[f.clientId].name, total: f.expense, date: f.date, author: f.author };
      if (f.status === ST.CONF) { o.reserveUntil = f.reserveUntil; work.toShip.push(o); }
      else if (f.status === ST.DRAFT) work.drafts.push(o);
    });
    if (user.role === 'admin') {   // на подтверждение: оплаты менеджеров и зачёты по возвратам, принятым складом
      fin.rows.forEach(function (f) {
        if (!visible[f.clientId]) return;
        if (f.type === 'PAYMENT' && f.status === PAY_ENT) work.payConfirm.push({ opId: f.opId, clientId: f.clientId, clientName: visible[f.clientId].name, date: f.date, usd: f.receipt, rub: f.rub, rate: f.rate, author: f.author, notes: f.notes });
        else if (f.type === 'RETURN' && f.status === RET_CHECK) work.retConfirm.push({ opId: f.opId, docNo: f.docNo, clientId: f.clientId, clientName: visible[f.clientId].name, date: f.date, usd: f.receipt, author: f.author, notes: f.notes });
      });
    }
    work.tasks.sort(function (a, b) { return (a.due || '9999').localeCompare(b.due || '9999'); });

    return {
      user: publicUser_(user), catalog: catalog, settings: publicSettings_(settings), clients: clients,
      managers: managers, warehouse: warehouseState_(user, fin), work: work, shipQueue: shipQueue_(user, fin), reqQueue: requestQueue_(user, fin), retQueue: returnQueue_(user, fin), aliases: aliasMap_(catalog), today: todayIso_(),
      costs: isFull_(user) ? getCostsMap_() : null,
      ann: annForUser_(user), annVer: annVer_(), ideaBadge: ideaBadge_(user), ideaVer: ideaVer_(), sys: sysPublic_(user), tg: { bot: tgBot_(), linked: !!user.tgChat },
      progress: user.role === 'manager' ? progress_(user, fin, cs.list.filter(function (c) { return visible[c.id]; }), acts) : null
    };
  } finally { RM_ = null; }
}

function getClient(token, id) {
  return api_(token, {}, function (user) {
    var f = findClient_(id);
    if (!f) fail_('Клиент не найден.');
    var c = f.c;
    if (!canSeeClient_(user, c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var settings = getSettings_();
    var rows = readFin_().rows.filter(function (x) { return x.clientId === c.id; });
    var fc = calcFin_(rows, termsFor_(c, settings));
    var cutoff = (user.role === 'manager' && c.hideDate) ? parseDate_(c.hideDate) : 0;
    var orders = [], payments = [], returns = [];
    rows.forEach(function (x) {
      // клиент передан «без истории»: старое скрыто, но неоплаченные накладные (долги) передаются всегда
      if (cutoff && parseDate_(x.date) < cutoff && !(x.type === 'ORDER' && x.outstanding > 0.005)) return;
      var base = { opId: x.opId, docNo: x.docNo, date: x.date, status: x.status, notes: x.notes, itemsJson: x.itemsJson, author: x.author, dueDate: x.dueDate };
      if (x.type === 'ORDER') orders.push(Object.assign(base, { total: x.expense, paid: x.paid || 0, outstanding: x.outstanding !== undefined ? x.outstanding : (x.status === ST.SHIP ? x.expense : 0), overdueDays: x.overdueDays || 0, rate: num_(x.rate) || 0, reserveUntil: x.status === ST.CONF ? x.reserveUntil : '', reserveBy: x.status === ST.CONF ? x.reserveBy : '' }));
      else if (x.type === 'PAYMENT') payments.push(Object.assign(base, { usd: x.receipt, rub: x.rub, rate: x.rate }));
      else if (x.type === 'RETURN') returns.push(Object.assign(base, { usd: x.receipt, ref: x.ref }));
    });
    orders.sort(function (a, b) { return b.date.localeCompare(a.date); });
    payments.sort(function (a, b) { return b.date.localeCompare(a.date); });
    var acts = readActivities_(c.id).reverse();
    return {
      client: { id: c.id, name: c.name, city: c.city, phone: c.phone, nextCall: c.nextCall, lastContact: c.lastContact, clientClass: c.clientClass, health: c.health, manager: c.manager, notes: c.notes, stage: c.stage, dossier: c.dossier, creditLimit: c.creditLimit, terms: c.terms, limitEff: limitFor_(c, settings), termsEff: termsFor_(c, settings), archived: (c.dossier && c.dossier.archived) || null },
      summary: { balance: fc.balance, debt: fc.debt, advance: fc.advance, overdue: fc.overdue, maxOverdue: fc.maxOverdueDays, confirmed: fc.confirmed, shipped: fc.shipped, paid: fc.paid, returns: fc.returns, aging: fc.aging, unconfirmed: fc.unconfirmed, pendingReturns: fc.pendingReturns },
      promises: promisesOf_(c, rows),
      expect: (function () { var E = expectedOf_(rows, fc, termsFor_(c, settings)); return { buckets: E.buckets, conf: E.conf, req: E.req, advance: E.advance, afterAdvance: E.afterAdvance, next: E.lines.length ? { docNo: E.lines[0].docNo, due: E.lines[0].due, dueIn: E.lines[0].dueIn, amount: E.lines[0].amount } : null }; })(),
      orders: orders, payments: payments, returns: returns, activities: acts.slice(0, 80)
    };
  });
}

function getAdminSettings(token) {
  return api_(token, { admin: true }, function () { return { settings: adminSettings_(getSettings_()), descriptions: Object.keys(SETTING_DEFAULTS).reduce(function (o, k) { o[k] = SETTING_DEFAULTS[k][1]; return o; }, {}) }; });
}

function getAudit(token) {
  return api_(token, { admin: true }, function (user) {
    if (!isFull_(user)) fail_('Журнал действий доступен Собственнику и Инженеру-программисту.', 'ACCESS');
    var sh = ensureSheet_('История', H_HIST), data = readBody_(sh, 4), res = [];
    for (var i = data.length - 1; i >= 0 && res.length < 300; i--) {
      if (!data[i][0]) continue;
      res.push({ id: str_(data[i][0]), date: str_(data[i][1]), action: str_(data[i][2]), manager: str_(data[i][3]) });
    }
    return { data: res };
  });
}

// -------------------------------------------------------------------------
// Документы: Накладная и УПД (HTML ➔ PDF), архив в Drive
// -------------------------------------------------------------------------
function generateDocument(token, opId, docType, currency, rate) {
  return api_(token, {}, function (user) {
    var fin = readFin_(), f = fin.rows.filter(function (x) { return x.opId === opId; })[0];
    if (!f || f.type !== 'ORDER') fail_('Заказ не найден.');
    if (f.status === ST.CANC) fail_('Заказ отменён — документ не формируется.');
    var cf = findClient_(f.clientId);
    if (!cf || !canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var settings = getSettings_(), pre = f.status !== ST.SHIP, isUpd = !pre && docType === 'UPD', isRub = currency === 'RUB', k = isRub ? num_(rate) : 1;
    if (isRub && !pre && num_(f.rate) > 0) k = num_(f.rate);   // отгруженная накладная в ₽ — по курсу на дату отгрузки
    if (isRub && !(k > 0)) fail_('Укажите корректный курс.');
    var html = buildDocHtml_(f, cf.c, settings, user, isUpd, isRub, k, pre);
    var title = (pre ? 'Накладная_предв_' : isUpd ? 'УПД_' : 'Накладная_') + f.docNo + '_' + cf.c.name.replace(/[^\wА-Яа-яЁё\-]+/g, '_') + (isRub ? '_RUB' : '_USD');
    var res = pdfOut_(html, title);
    addHistory_(f.clientId, '🧾 Сформирован документ ' + (pre ? 'Накладная (предварительная)' : isUpd ? 'УПД' : 'Накладная') + ' ' + f.docNo + (isRub ? ' (₽, курс ' + k + ')' : ' ($)'), user.name);
    res.success = true;
    return res;
  });
}

function buildDocHtml_(f, c, s, user, isUpd, isRub, k, pre) {
  var items = parseItems_(f.itemsJson), d = c.dossier || {};
  var sym = isRub ? '₽' : '$', vat = isUpd ? num_(s.vat_rate) : 0;
  var rowsHtml = '', sumNoTax = 0, sumTax = 0, n = 0;
  items.forEach(function (it) {
    n++;
    var qty = num_(it.meters), price = num_(it.price) * k, base = r2_(price * qty), tax = r2_(base * vat / 100);
    sumNoTax += base; sumTax += tax;
    var name = it.isSample ? 'Образец: ' + it.collection : 'Ткань «' + it.collection + ' (цвет ' + it.color + ')»';
    var unit = it.isSample ? 'шт.' : 'м';
    var okei = it.isSample ? '796' : '006';
    if (pre) {
      rowsHtml += '<tr><td>' + n + '</td><td style="text-align:left">' + esc_(name) + '</td><td>' + (it.isSample ? '—' : (it.qtyRolls ? it.qtyRolls : '—')) + '</td><td>' + (it.isSample ? qty + ' шт.' : (it.est ? '≈ ' : '') + qty + ' м') + '</td><td>' + fmt_(price) + '</td><td>' + fmt_(base) + '</td></tr>';
    } else if (isUpd) {
      rowsHtml += '<tr><td>' + n + '</td><td style="text-align:left">' + esc_(name) + '</td><td>' + okei + '</td><td>' + unit + '</td><td>' + qty + '</td><td>' + fmt_(price) + '</td><td>' + fmt_(base) + '</td><td>без акциза</td><td>' + (vat > 0 ? vat + '%' : 'без НДС') + '</td><td>' + (vat > 0 ? fmt_(tax) : '—') + '</td><td>' + fmt_(base + tax) + '</td><td>156 / Китай</td><td></td></tr>';
    } else {
      rowsHtml += '<tr><td>' + n + '</td><td style="text-align:left">' + esc_(name) + '</td><td>' + qty + ' ' + unit + (it.rolls && it.rolls.length ? ' (' + it.rolls.length + ' рул.)' : '') + '</td><td>' + fmt_(price) + '</td><td>' + fmt_(base) + '</td></tr>';
    }
  });
  var total = sumNoTax + sumTax;
  var css = '<style>body{font-family:Arial,sans-serif;font-size:10px;color:#000}h2{font-size:14px;margin:0 0 6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:3px 4px;text-align:center;font-size:9px}.nb td{border:none;text-align:left;padding:2px 0;font-size:10px}.sign td{border:none;padding-top:22px;text-align:left}</style>';
  var dt = f.date.split('-'), dateRu = dt.length === 3 ? dt[2] + '.' + dt[1] + '.' + dt[0] : f.date;
  var seller = esc_(s.company_name) + (s.company_inn ? ', ИНН ' + esc_(s.company_inn) : '') + (s.company_kpp ? '/КПП ' + esc_(s.company_kpp) : '') + (s.company_address ? ', ' + esc_(s.company_address) : '');
  var bank = s.bank_account ? ('Р/с ' + esc_(s.bank_account) + ', ' + esc_(s.bank_name) + ', БИК ' + esc_(s.bank_bik) + ', к/с ' + esc_(s.bank_corr)) : '';
  var buyer = esc_(c.name) + (d.inn ? ', ИНН ' + esc_(d.inn) : '') + (d.ogrn ? ', ОГРН/КПП ' + esc_(d.ogrn) : '') + ', ' + esc_(d.legalAddress || d.address || c.city);
  var cur = isRub ? 'Российский рубль (643), курс ' + k + ' ₽/$' : 'Доллар США (840)';
  var out = '<html><head><meta charset="utf-8">' + css + '</head><body>' + docBrand_();
  if (pre) {
    out += '<h2>Накладная (предварительная) № ' + esc_(f.docNo) + ' от ' + dateRu + '</h2><table class="nb">';
    out += '<tr><td><b>Поставщик:</b> ' + seller + '</td></tr>';
    if (bank) out += '<tr><td>' + bank + '</td></tr>';
    out += '<tr><td><b>Покупатель:</b> ' + esc_(c.name) + ', ' + esc_(c.city) + '</td></tr>';
    out += '<tr><td><b>Менеджер:</b> ' + esc_(f.author || user.name) + ' &nbsp; <b>Валюта:</b> ' + cur + '</td></tr></table><br>';
    out += '<table><tr><th>№</th><th>Наименование</th><th>Рулонов</th><th>Метраж</th><th>Цена (' + sym + ')</th><th>Сумма (' + sym + ')</th></tr>' + rowsHtml;
    out += '<tr><td colspan="5" style="text-align:right"><b>ИТОГО (ориентировочно, ' + sym + '):</b></td><td><b>' + fmt_(total) + '</b></td></tr></table>';
    out += '<p style="font-size:9px">Накладная предварительная. Количество указано в рулонах; ориентировочный метраж посчитан по стандартной длине рулона (' + stdRoll_() + ' м). Фактический метраж определяется складом при отгрузке по рулонам, итоговая сумма и товарная накладная формируются по факту отгрузки.</p>';
  } else if (isUpd) {
    out += '<h2>Универсальный передаточный документ № ' + esc_(f.docNo) + ' от ' + dateRu + '</h2>';
    out += '<div>Статус: 2 (передаточный документ)</div><table class="nb">';
    out += '<tr><td><b>Продавец:</b> ' + seller + '</td></tr>';
    if (bank) out += '<tr><td>' + bank + '</td></tr>';
    out += '<tr><td><b>Грузоотправитель:</b> он же</td></tr>';
    out += '<tr><td><b>Грузополучатель:</b> ' + buyer + (d.tk ? ' (ТК: ' + esc_(d.tk) + ')' : '') + '</td></tr>';
    out += '<tr><td><b>Покупатель:</b> ' + buyer + '</td></tr>';
    out += '<tr><td><b>Валюта:</b> ' + cur + '</td></tr></table><br>';
    out += '<table><tr><th>№</th><th>Наименование товара</th><th>Код ОКЕИ</th><th>Ед.</th><th>Кол-во</th><th>Цена (' + sym + ')</th><th>Стоимость без налога</th><th>Акциз</th><th>Ставка</th><th>Сумма налога</th><th>Стоимость с налогом</th><th>Страна происх.</th><th>№ ТД</th></tr>' + rowsHtml;
    out += '<tr><td colspan="6" style="text-align:right"><b>Всего к оплате</b></td><td><b>' + fmt_(sumNoTax) + '</b></td><td></td><td></td><td><b>' + (vat > 0 ? fmt_(sumTax) : '—') + '</b></td><td><b>' + fmt_(total) + '</b></td><td></td><td></td></tr></table>';
    out += '<table class="sign"><tr><td>Руководитель: _______________ ' + esc_(s.director) + '</td><td>Главный бухгалтер: _______________ ' + esc_(s.accountant) + '</td></tr><tr><td>Товар передал: _______________ М.П.</td><td>Товар получил: _______________ М.П.</td></tr></table>';
  } else {
    out += '<h2>Товарная накладная № ' + esc_(f.docNo) + ' от ' + dateRu + '</h2><table class="nb">';
    out += '<tr><td><b>Поставщик:</b> ' + seller + '</td></tr>';
    out += '<tr><td><b>Покупатель:</b> ' + esc_(c.name) + ', ' + esc_(c.city) + '</td></tr>';
    out += '<tr><td><b>Транспортная компания:</b> ' + esc_(d.tk || 'Самовывоз') + ' &nbsp; <b>Менеджер:</b> ' + esc_(f.author || user.name) + '</td></tr>';
    out += '<tr><td><b>Валюта:</b> ' + cur + '</td></tr></table><br>';
    out += '<table><tr><th>№</th><th>Наименование</th><th>Количество</th><th>Цена (' + sym + ')</th><th>Сумма (' + sym + ')</th></tr>' + rowsHtml;
    out += '<tr><td colspan="4" style="text-align:right"><b>ИТОГО К ОПЛАТЕ (' + sym + '):</b></td><td><b>' + fmt_(total) + '</b></td></tr></table>';
    out += '<table class="sign"><tr><td>Отпустил: _______________</td><td>Получил: _______________</td></tr></table>';
  }
  return out + '</body></html>';
}

// -------------------------------------------------------------------------
// Отчёты по клиенту (PDF): движение (приход/расход), ожидаемые поступления, долги
// -------------------------------------------------------------------------
function pdfOut_(html, title) {
  var blob = Utilities.newBlob(html, 'text/html', title + '.html').getAs('application/pdf').setName(title + '.pdf');
  var driveUrl = '';
  try {
    var it = DriveApp.getFoldersByName('Systema Документы');
    var folder = it.hasNext() ? it.next() : DriveApp.createFolder('Systema Документы');
    driveUrl = folder.createFile(blob).getUrl();
  } catch (e) {}
  return { filename: title + '.pdf', base64: Utilities.base64Encode(blob.getBytes()), mime: 'application/pdf', driveUrl: driveUrl };
}

function itemsText_(json) {
  return parseItems_(json).map(function (i) {
    if (i.isSample) return 'Образец ' + i.collection;
    var r = i.qtyRolls ? Math.round(i.qtyRolls) + ' рул.' : (i.rolls && i.rolls.length ? i.rolls.length + ' рул.' : '');
    var mm = (i.est ? '≈' : '') + num_(i.meters) + ' м';
    return i.collection + ' ' + i.color + ' — ' + (r ? r + ' (' + mm + ')' : mm);
  }).join('; ');
}

function dueBucket_(dd) { return dd < 0 ? 'overdue' : dd <= 7 ? 'd0_7' : dd <= 14 ? 'd8_14' : dd <= 30 ? 'd15_30' : 'later'; }

// Ожидаемые поступления: неоплаченные отгрузки по сроку оплаты + то, что будет отгружено (резервы и заявки)
function promiseBrief_(c, rows) {
  if (!c.dossier || !c.dossier.promises || !c.dossier.promises.length) return null;
  var act = promisesOf_(c, rows).filter(function (x) { return x.status === 'wait' || x.status === 'late'; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
  return act.length ? { date: act[0].date, amount: act[0].amount, left: r2_(act[0].amount - act[0].received), late: act[0].status === 'late', n: act.length } : null;
}

function expectedOf_(rows, fc, terms) {
  var today = parseDate_(todayIso_()), lines = [], b = { overdue: 0, d0_7: 0, d8_14: 0, d15_30: 0, later: 0 }, pipe = [], conf = 0, req = 0;
  fc.orders.forEach(function (o) {
    if (!(o.outstanding > 0.005)) return;
    var ts = parseDate_(o.date), due = o.dueDate ? parseDate_(o.dueDate) : (ts ? ts + terms * 86400000 : today);
    var dd = Math.round((due - today) / 86400000), bk = dueBucket_(dd);
    b[bk] += o.outstanding;
    lines.push({ opId: o.opId, docNo: o.docNo, date: o.date, total: o.expense, paid: o.paid, amount: o.outstanding, due: iso_(new Date(due)), dueIn: dd, bucket: bk });
  });
  lines.sort(function (x, y) { return x.dueIn - y.dueIn; });
  rows.forEach(function (f) {
    if (f.type !== 'ORDER') return;
    if (f.status === ST.CONF) { conf += f.expense; pipe.push({ opId: f.opId, docNo: f.docNo, date: f.date, total: f.expense, status: f.status, text: itemsText_(f.itemsJson) }); }
    else if (f.status === ST.REQ) { req += f.expense; pipe.push({ opId: f.opId, docNo: f.docNo, date: f.date, total: f.expense, status: f.status, text: itemsText_(f.itemsJson) }); }
  });
  Object.keys(b).forEach(function (k) { b[k] = r2_(b[k]); });
  var after = r2_(Math.max(0, conf + req - fc.advance));
  return { lines: lines, buckets: b, pipe: pipe, conf: r2_(conf), req: r2_(req), debt: fc.debt, advance: fc.advance, afterAdvance: after };
}

// Пересчёт в ₽ — по курсу, сохранённому в самой операции (отгрузка, оплата, возврат).
// Для старых операций без сохранённого курса используется курс k, указанный при печати.
function opRate_(f, k) { var r = num_(f && f.rate); return r > 0 ? r : k; }
function inCur_(usd, f, k, isRub) {
  if (!isRub) return r2_(usd);
  if (f && f.type === 'PAYMENT' && num_(f.rub) > 0) return r2_(num_(f.rub));   // оплата в ₽ — ровно та сумма, что пришла
  return r2_(usd * opRate_(f, k));
}

// Движение (акт сверки): расход = отгрузки, приход = ПОДТВЕРЖДЁННЫЕ оплаты и принятые возвраты.
// Не подтверждённые админом оплаты и зачёты в акт не попадают — их сумма показывается отдельно.
function ledgerOf_(rows, fromIso, toIso, k, isRub) {
  k = k || 1;
  var docOf = {}, ev = [], skipped = 0, skippedN = 0, legacy = 0;
  rows.forEach(function (f) { if (f.type === 'ORDER') docOf[f.opId] = f.docNo; });
  rows.forEach(function (f) {
    if (f.status === ST.CANC) return;
    var e = { ts: parseDate_(f.date), row: f.row, date: f.date, doc: f.docNo, exp: 0, rec: 0, kind: f.type, text: '' };
    if (f.type === 'ORDER') {
      if (f.status !== ST.SHIP) return;
      e.exp = inCur_(f.expense, f, k, isRub); e.text = 'Отгрузка: ' + itemsText_(f.itemsJson);
    } else if (f.type === 'PAYMENT') {
      if (f.status === PAY_ENT) { skipped += inCur_(f.receipt, f, k, isRub); skippedN++; return; }
      e.rec = inCur_(f.receipt, f, k, isRub); e.text = 'Оплата: ' + (String(f.notes || '').replace(/^💵\s*(Оплата:\s*)?/, '').replace(/\s*\|\s*✔.*$/, '') || 'от клиента') + (f.rub ? ' (' + fmt_(num_(f.rub)) + ' ₽ по курсу ' + f.rate + ')' : '');
    } else if (f.type === 'RETURN') {
      if (!(f.receipt > 0)) return;
      if (f.status === RET_CHECK) { skipped += inCur_(f.receipt, f, k, isRub); skippedN++; return; }
      e.rec = inCur_(f.receipt, f, k, isRub); e.doc = f.docNo; e.text = 'Возврат' + (docOf[f.ref] ? ' по ' + docOf[f.ref] : '') + ': ' + itemsText_(f.itemsJson);
    } else return;
    if (isRub && !(num_(f.rate) > 0) && !(f.type === 'PAYMENT' && num_(f.rub) > 0)) legacy++;
    ev.push(e);
  });
  ev.sort(function (a, b) { return (a.ts - b.ts) || (a.row - b.row); });
  var fromTs = fromIso ? parseDate_(fromIso) : 0, toTs = toIso ? parseDate_(toIso) : 0, opening = 0, list = [], te = 0, tr = 0;
  ev.forEach(function (e) {
    if (fromTs && e.ts < fromTs) { opening += e.rec - e.exp; return; }
    if (toTs && e.ts > toTs) return;
    list.push(e); te += e.exp; tr += e.rec;
  });
  var bal = opening;
  list.forEach(function (e) { bal += e.rec - e.exp; e.bal = r2_(bal); });
  return { opening: r2_(opening), list: list, totalExp: r2_(te), totalRec: r2_(tr), closing: r2_(opening + tr - te), skipped: r2_(skipped), skippedN: skippedN, legacy: legacy };
}

// Все суммы отчёта сразу в валюте печати: накладные — по курсу отгрузки, резервы и заявки — по курсу k (они ещё не отгружены).
function reportData_(c, rows, settings, user, opts, k, isRub) {
  k = isRub ? k : 1;
  var terms = termsFor_(c, settings), fc = calcFin_(rows, terms);
  var from = opts.from || '', cutoff = (user.role === 'manager' && c.hideDate) ? c.hideDate : '';
  if (cutoff && (!from || from < cutoff)) from = cutoff;
  var E0 = expectedOf_(rows, fc, terms), byOp = {};
  fc.orders.forEach(function (o) { byOp[o.opId] = o; });
  var conv = function (usd, o) { return inCur_(usd, o, k, isRub); };
  var debtLines = fc.orders.filter(function (o) { return o.outstanding > 0.005; }).map(function (o) {
    return { docNo: o.docNo, date: o.date, expense: conv(o.expense, o), paid: conv(o.paid, o), outstanding: conv(o.outstanding, o), age: o.age, dueDate: o.dueDate, overdueDays: o.overdueDays };
  });
  var ag = { d0_7: { count: 0, amount: 0 }, d8_14: { count: 0, amount: 0 }, d15_30: { count: 0, amount: 0 }, d30_plus: { count: 0, amount: 0 } }, debt = 0, overdue = 0;
  debtLines.forEach(function (o) {
    var bk = o.age <= 7 ? 'd0_7' : o.age <= 14 ? 'd8_14' : o.age <= 30 ? 'd15_30' : 'd30_plus';
    ag[bk].count++; ag[bk].amount = r2_(ag[bk].amount + o.outstanding); debt += o.outstanding; if (o.overdueDays > 0) overdue += o.outstanding;
  });
  var buckets = { overdue: 0, d0_7: 0, d8_14: 0, d15_30: 0, later: 0 };
  var lines = E0.lines.map(function (l) { var a = conv(l.amount, byOp[l.opId]); buckets[l.bucket] = r2_(buckets[l.bucket] + a); return { docNo: l.docNo, date: l.date, due: l.due, dueIn: l.dueIn, amount: a }; });
  var pipe = E0.pipe.map(function (x) { return { docNo: x.docNo, date: x.date, status: x.status, text: x.text, total: r2_(x.total * k) }; });
  var conf = r2_(E0.conf * k), req = r2_(E0.req * k), adv = r2_(fc.advance * k);
  return {
    fc: { balance: r2_(adv - debt), debt: r2_(debt), overdue: r2_(overdue), maxOverdueDays: fc.maxOverdueDays, advance: adv, unconfirmed: r2_(fc.unconfirmed * k), pendingReturns: r2_(fc.pendingReturns * k), aging: ag, lines: debtLines },
    ledger: ledgerOf_(rows, from, opts.to || '', k, isRub),
    expect: { lines: lines, buckets: buckets, pipe: pipe, conf: conf, req: req, debt: r2_(debt), advance: adv, afterAdvance: r2_(Math.max(0, conf + req - adv)) },
    promises: promisesOf_(c, rows).filter(function (x) { return x.status === 'wait' || x.status === 'late'; }).map(function (p) { return { date: p.date, amount: r2_(p.amount * k), received: r2_(p.received * k), status: p.status, note: p.note }; }),
    from: from, to: opts.to || '', terms: terms
  };
}

function generateClientReport(token, clientId, kind, opts) {
  return api_(token, { roles: ['admin', 'manager'] }, function (user) {
    opts = opts || {};
    if (['MOVE', 'EXPECT', 'DEBT', 'ALL'].indexOf(kind) < 0) fail_('Неизвестный тип отчёта.');
    var cf = findClient_(clientId);
    if (!cf) fail_('Клиент не найден.');
    if (!canSeeClient_(user, cf.c.manager)) fail_('Нет доступа к этому клиенту.', 'ACCESS');
    var isRub = opts.currency === 'RUB', k = isRub ? num_(opts.rate) : 1;
    if (isRub && !(k > 0)) fail_('Укажите корректный курс.');
    var okDate = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : ''; };
    var o = { from: okDate(opts.from), to: okDate(opts.to) };
    if (o.from && o.to && o.from > o.to) fail_('Дата «с» позже даты «по».');
    var settings = getSettings_(), rows = readFin_().rows.filter(function (x) { return x.clientId === cf.c.id; });
    var data = reportData_(cf.c, rows, settings, user, o, k, isRub);
    var html = buildReportHtml_(kind, cf.c, settings, user, data, isRub, k);
    var names = { MOVE: 'Движение', EXPECT: 'Ожидаемые_поступления', DEBT: 'Долги', ALL: 'Сводка' };
    var title = names[kind] + '_' + cf.c.name.replace(/[^\wА-Яа-яЁё\-]+/g, '_') + '_' + todayIso_() + (isRub ? '_RUB' : '_USD');
    var res = pdfOut_(html, title);
    addHistory_(cf.c.id, '🖨 Сформирован отчёт «' + { MOVE: 'Движение (приход/расход)', EXPECT: 'Ожидаемые поступления', DEBT: 'Долги', ALL: 'Сводка' }[kind] + '»' + (isRub ? ' (₽: курсы операций, без курса — ' + k + ')' : ' ($)'), user.name);
    res.success = true;
    return res;
  });
}

// Все суммы в data уже в валюте печати (см. reportData_)
function buildReportHtml_(kind, c, s, user, data, isRub, k) {
  var d = c.dossier || {}, sym = isRub ? '₽' : '$', m = function (v) { return fmt_(Number(v) || 0); };
  var ruDate = function (iso) { var t = String(iso || '').split('-'); return t.length === 3 ? t[2] + '.' + t[1] + '.' + t[0] : (iso || ''); };
  var css = '<style>body{font-family:Arial,sans-serif;font-size:10px;color:#000}h2{font-size:14px;margin:0 0 4px}h3{font-size:11.5px;margin:14px 0 4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:3px 4px;font-size:9px;text-align:center}td.l{text-align:left}td.r{text-align:right}.nb td{border:none;text-align:left;padding:2px 0;font-size:10px}.sign td{border:none;padding-top:22px;text-align:left}.note{font-size:9px;color:#333;margin:4px 0}.tot td{font-weight:bold;background:#eee}</style>';
  var title = { MOVE: 'Движение по клиенту: приход и расход', EXPECT: 'Ожидаемые поступления по клиенту', DEBT: 'Задолженность клиента', ALL: 'Сводка по клиенту: расчёты, ожидаемые поступления, долги' }[kind];
  var out = '<html><head><meta charset="utf-8">' + css + '</head><body>' + docBrand_() + '<h2>' + title + '</h2><table class="nb">';
  out += '<tr><td><b>Поставщик:</b> ' + esc_(s.company_name) + (s.company_inn ? ', ИНН ' + esc_(s.company_inn) : '') + '</td></tr>';
  out += '<tr><td><b>Клиент:</b> ' + esc_(c.name) + (d.inn ? ', ИНН ' + esc_(d.inn) : '') + ', ' + esc_(c.city) + ' &nbsp; <b>Менеджер:</b> ' + esc_(c.manager || '—') + '</td></tr>';
  out += '<tr><td><b>Сформировано:</b> ' + ruDate(todayIso_()) + ' (' + esc_(user.name) + ') &nbsp; <b>Валюта:</b> ' + (isRub ? 'рубли: каждая операция по курсу на её дату; резервы, заявки и операции без сохранённого курса — по ' + k + ' ₽/$' : 'доллары США') + '</td></tr></table>';
  var balTxt = function (b) { return b < -0.005 ? 'клиент должен ' + sym + ' ' + m(-b) : b > 0.005 ? 'аванс клиента ' + sym + ' ' + m(b) : 'расчёты закрыты'; };
  var secMove = function () {
    var L = data.ledger, h = '<h3>Движение за период' + (data.from || data.to ? ': ' + (data.from ? 'с ' + ruDate(data.from) : '') + (data.to ? ' по ' + ruDate(data.to) : '') : ' (за всё время)') + '</h3>';
    h += '<table><tr><th>Дата</th><th>Документ</th><th>Содержание</th><th>Расход (отгрузка), ' + sym + '</th><th>Приход (оплата/возврат), ' + sym + '</th><th>Сальдо, ' + sym + '</th></tr>';
    if (data.from) h += '<tr><td colspan="5" class="r"><i>Входящее сальдо на ' + ruDate(data.from) + '</i></td><td>' + m(L.opening) + '</td></tr>';
    L.list.forEach(function (e) { h += '<tr><td>' + ruDate(e.date) + '</td><td>' + esc_(e.doc || '—') + '</td><td class="l">' + esc_(e.text) + '</td><td class="r">' + (e.exp ? m(e.exp) : '') + '</td><td class="r">' + (e.rec ? m(e.rec) : '') + '</td><td class="r">' + m(e.bal) + '</td></tr>'; });
    if (!L.list.length) h += '<tr><td colspan="6">Движений за период нет</td></tr>';
    h += '<tr class="tot"><td colspan="3" class="r">ИТОГО за период</td><td class="r">' + m(L.totalExp) + '</td><td class="r">' + m(L.totalRec) + '</td><td class="r">' + m(L.closing) + '</td></tr></table>';
    h += '<p class="note">Сальдо = приход − расход. Отрицательное сальдо — задолженность клиента. На конец периода: <b>' + balTxt(L.closing) + '</b>.' +
      (L.skippedN ? ' В акт не включены ' + L.skippedN + ' операц. на ' + sym + ' ' + m(L.skipped) + ', ещё не подтверждённые администратором.' : '') + '</p>';
    return h;
  };
  var secDebt = function () {
    var fc = data.fc, ag = fc.aging, h = '<h3>Задолженность клиента (отгружено и не оплачено)</h3>';
    h += '<table><tr><th>Накладная</th><th>Дата отгрузки</th><th>Сумма, ' + sym + '</th><th>Оплачено, ' + sym + '</th><th>Долг, ' + sym + '</th><th>Дней с отгрузки</th><th>Срок оплаты</th><th>Просрочка, дн.</th></tr>';
    fc.lines.forEach(function (o) { h += '<tr><td>' + esc_(o.docNo) + '</td><td>' + ruDate(o.date) + '</td><td class="r">' + m(o.expense) + '</td><td class="r">' + m(o.paid) + '</td><td class="r"><b>' + m(o.outstanding) + '</b></td><td>' + o.age + '</td><td>' + (o.dueDate ? ruDate(o.dueDate) : '—') + '</td><td>' + (o.overdueDays > 0 ? '<b>' + o.overdueDays + '</b>' : '—') + '</td></tr>'; });
    if (!fc.lines.length) h += '<tr><td colspan="8">Задолженности нет</td></tr>';
    h += '<tr class="tot"><td colspan="4" class="r">ИТОГО долг</td><td class="r">' + m(fc.debt) + '</td><td colspan="3"></td></tr></table>';
    h += '<p class="note">Из них просрочено: <b>' + sym + ' ' + m(fc.overdue) + '</b>' + (fc.maxOverdueDays ? ' (до ' + fc.maxOverdueDays + ' дн.)' : '') + '. Отсрочка по договорённости: ' + data.terms + ' дн. Оплаты засчитываются в первую очередь в самые ранние отгрузки.' + (fc.advance > 0.005 ? ' Аванс клиента: ' + sym + ' ' + m(fc.advance) + '.' : '') +
      (fc.unconfirmed > 0.005 ? ' В расчёте учтены оплаты на ' + sym + ' ' + m(fc.unconfirmed) + ', <b>не подтверждённые</b> администратором.' : '') +
      (fc.pendingReturns > 0.005 ? ' Возвраты на ' + sym + ' ' + m(fc.pendingReturns) + ' приняты складом и ждут подтверждения — в долг ещё не зачтены.' : '') + '</p>';
    h += '<table><tr><th>0–7 дн.</th><th>8–14 дн.</th><th>15–30 дн.</th><th>31+ дн.</th></tr><tr><td>' + m(ag.d0_7.amount) + ' (' + ag.d0_7.count + ')</td><td>' + m(ag.d8_14.amount) + ' (' + ag.d8_14.count + ')</td><td>' + m(ag.d15_30.amount) + ' (' + ag.d15_30.count + ')</td><td>' + m(ag.d30_plus.amount) + ' (' + ag.d30_plus.count + ')</td></tr></table><p class="note">Структура долга по дням с даты отгрузки (до дня оплаты): сумма (количество накладных).</p>';
    return h;
  };
  var secExpect = function () {
    var E = data.expect, b = E.buckets, h = '<h3>Ожидаемые поступления по отгруженному</h3>';
    h += '<table><tr><th>Просрочено</th><th>В течение 7 дн.</th><th>8–14 дн.</th><th>15–30 дн.</th><th>Позже</th><th>Итого по отгруженному</th></tr><tr><td>' + m(b.overdue) + '</td><td>' + m(b.d0_7) + '</td><td>' + m(b.d8_14) + '</td><td>' + m(b.d15_30) + '</td><td>' + m(b.later) + '</td><td><b>' + m(E.debt) + '</b></td></tr></table>';
    h += '<p class="note">Срок поступления — срок оплаты накладной (дата отгрузки + отсрочка ' + data.terms + ' дн.).</p>';
    h += '<table><tr><th>Накладная</th><th>Дата</th><th>Срок оплаты</th><th>Через (дн.)</th><th>Ожидается, ' + sym + '</th></tr>';
    E.lines.forEach(function (o) { h += '<tr><td>' + esc_(o.docNo) + '</td><td>' + ruDate(o.date) + '</td><td>' + ruDate(o.due) + '</td><td>' + (o.dueIn < 0 ? '<b>просрочено ' + (-o.dueIn) + '</b>' : o.dueIn) + '</td><td class="r">' + m(o.amount) + '</td></tr>'; });
    if (!E.lines.length) h += '<tr><td colspan="5">Неоплаченных отгрузок нет</td></tr>';
    h += '</table>';
    h += '<h3>Прогноз: после отгрузки резервов и заявок</h3><table><tr><th>Документ</th><th>Дата</th><th>Статус</th><th>Состав</th><th>Сумма, ' + sym + '</th></tr>';
    E.pipe.forEach(function (o) { h += '<tr><td>' + esc_(o.docNo) + '</td><td>' + ruDate(o.date) + '</td><td>' + esc_(o.status) + '</td><td class="l">' + esc_(o.text) + '</td><td class="r">' + m(o.total) + '</td></tr>'; });
    if (!E.pipe.length) h += '<tr><td colspan="5">Резервов и заявок нет</td></tr>';
    h += '<tr class="tot"><td colspan="4" class="r">ИТОГО прогноз (резервы + заявки)</td><td class="r">' + m(E.conf + E.req) + '</td></tr></table>';
    if (data.promises && data.promises.length) {
      h += '<h3>Обещания клиента об оплате</h3><table><tr><th>Дата</th><th>Обещано, ' + sym + '</th><th>Получено, ' + sym + '</th><th>Статус</th><th>Комментарий</th></tr>';
      data.promises.forEach(function (p) { h += '<tr><td>' + ruDate(p.date) + '</td><td class="r">' + m(p.amount) + '</td><td class="r">' + m(p.received) + '</td><td>' + (p.status === 'late' ? '<b>не выполнено в срок</b>' : 'ожидается') + '</td><td class="l">' + esc_(p.note) + '</td></tr>'; });
      h += '</table>';
    }
    h += '<p class="note">' + (E.advance > 0.005 ? 'Аванс клиента ' + sym + ' ' + m(E.advance) + ' будет зачтён: к доплате после отгрузки ' + sym + ' ' + m(E.afterAdvance) + '. ' : '') + 'Прогноз — не долг: резервы и заявки станут долгом только после отгрузки; сумма предварительная (метраж уточняется при отгрузке).</p>';
    return h;
  };
  if (kind === 'MOVE') out += secMove();
  else if (kind === 'DEBT') out += secDebt();
  else if (kind === 'EXPECT') out += secExpect();
  else out += '<p><b>Текущее состояние: ' + balTxt(data.fc.balance) + '</b></p>' + secDebt() + secExpect() + secMove();
  if (kind === 'MOVE' || kind === 'ALL') out += '<table class="sign"><tr><td>Поставщик: _______________ М.П.</td><td>Покупатель (сальдо подтверждаем): _______________ М.П.</td></tr></table>';
  return out + '</body></html>';
}

// -------------------------------------------------------------------------
// Сквозной список заказов (для страницы «Заказы»)
// -------------------------------------------------------------------------
function listOrders(token, p) {
  return api_(token, { roles: ['admin', 'manager'] }, function (user) {
    p = p || {};
    var okDate = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : ''; };
    var from = okDate(p.from), to = okDate(p.to), settings = getSettings_(), cs = readClients_(), fin = readFin_();
    var visible = {}, byClient = {};
    cs.list.forEach(function (c) { if (canSeeClient_(user, c.manager)) visible[c.id] = c; });
    fin.rows.forEach(function (f) { if (visible[f.clientId]) (byClient[f.clientId] = byClient[f.clientId] || []).push(f); });
    var out = [];
    Object.keys(byClient).forEach(function (cid) {
      var c = visible[cid], rows = byClient[cid], fc = calcFin_(rows, termsFor_(c, settings));
      var cutoff = (user.role === 'manager' && c.hideDate) ? parseDate_(c.hideDate) : 0, fo = {};
      fc.orders.forEach(function (o) { fo[o.opId] = o; });
      rows.forEach(function (f) {
        if (f.type !== 'ORDER') return;
        if (cutoff && parseDate_(f.date) < cutoff && !(fo[f.opId] && fo[f.opId].outstanding > 0.005)) return;   // долги передаются всегда
        if (from && f.date < from) return;
        if (to && f.date > to) return;
        var o = fo[f.opId], items = parseItems_(f.itemsJson), rolls = 0, meters = 0, est = false;
        items.forEach(function (i) { if (i.isSample) return; rolls += i.qtyRolls ? Math.round(i.qtyRolls) : (i.rolls ? i.rolls.length : 0); meters += num_(i.meters); if (i.est) est = true; });
        out.push({ opId: f.opId, docNo: f.docNo, clientId: c.id, clientName: c.name, city: c.city, manager: c.manager || '', author: f.author, date: f.date, status: f.status, total: f.expense,
          paid: o ? o.paid : 0, outstanding: o ? o.outstanding : 0, overdueDays: o ? o.overdueDays : 0, dueDate: f.dueDate, rolls: rolls, meters: r2_(meters), est: est, text: itemsText_(f.itemsJson), row: f.row,
          rate: num_(f.rate) || 0, reserveUntil: f.status === ST.CONF ? f.reserveUntil : '' });
      });
    });
    out.sort(function (a, b) { return b.date.localeCompare(a.date) || (b.row - a.row); });
    var LIM = 3000, truncated = out.length > LIM;
    if (truncated) out = out.slice(0, LIM);
    out.forEach(function (o) { delete o.row; });
    return { orders: out, truncated: truncated };
  });
}

// -------------------------------------------------------------------------
// Аналитика (только Администратор)
// -------------------------------------------------------------------------
function econ_(f, costs) {
  var e = { fabricRev: 0, sampleRev: 0, margin: 0, meters: 0, cash: 0, cashless: 0, lines: [], hasData: false };
  var items = parseItems_(f.itemsJson);
  e.hasData = items.length > 0;
  items.forEach(function (it) {
    var q = num_(it.meters), p = num_(it.price), rev = q * p;
    if (it.isSample) { e.sampleRev += rev; return; }
    var pl = parseInt(it.priceList, 10) || 10, less = pl >= 20, info = costs[it.collection];
    var unit = info ? costUnit_(info, less) : p * 0.9;
    var m = (p - unit) * q;
    e.fabricRev += rev; e.margin += m; e.meters += q;
    if (less) e.cashless += rev; else e.cash += rev;
    e.lines.push({ collection: it.collection, meters: q, rev: rev, margin: m });
  });
  return e;
}

function getAnalytics(token, params) {
  return api_(token, { admin: true }, function (user) {
    if (!isFull_(user)) fail_('Аналитика доступна Собственнику и Инженеру-программисту.', 'ACCESS');
    params = params || {};
    var settings = getSettings_(), DAY = 86400000, now = Date.now();
    var monthly = num_(params.targetRevenue) > 0 ? num_(params.targetRevenue) : (num_(settings.target_revenue) || 25000);
    var pStart = params.start ? parseDate_(params.start) - DAY / 2 : 0;
    var pEnd = params.end ? parseDate_(params.end) + DAY / 2 : Infinity;
    var pMgr = params.manager || 'Все';
    var sleepDays = num_(settings.sleeping_days) || 60;

    var cs = readClients_().list, fin = readFin_().rows, costs = getCostsMap_();
    var cmap = {}, managers = [];
    cs.forEach(function (c) { cmap[c.id] = c; var m = c.manager || 'Не назначен'; if (managers.indexOf(m) < 0) managers.push(m); });

    var stats = {}, fabricSales = {}, timeline = {}, clientSpends = {}, hot = [], classFunnel = { 'Отличный': 0, 'Хороший': 0, 'Удовлетворительный': 0, 'Под вопросом': 0, 'Закрылся': 0 };
    var summary = { revenue: 0, gross: 0, returns: 0, cashRevenue: 0, cashlessRevenue: 0, sampleRevenue: 0, collected: 0, debtTotal: 0, overdueTotal: 0, margin: 0, marginPct: 0, meters: 0, rolls: 0, orders: 0, clients: 0, actions: 0, noDataOrders: 0 };
    var marginBase = 0, minTs = Infinity;

    function mgrStat(m) {
      if (!stats[m]) stats[m] = { totalClients: 0, sleeping: 0, revenue: 0, margin: 0, marginBase: 0, meters: 0, orders: 0, actions: 0, cash: 0, cashless: 0 };
      return stats[m];
    }

    cs.forEach(function (c) {
      var m = c.manager || 'Не назначен';
      if (pMgr !== 'Все' && m !== pMgr) return;
      summary.clients++;
      if (classFunnel[c.clientClass] !== undefined) classFunnel[c.clientClass]++;
      mgrStat(m).totalClients++;
    });

    fin.forEach(function (f) {
      if (f.status === ST.CANC) return;
      var ts = parseDate_(f.date);
      var c = cmap[f.clientId];
      var mgr = f.author || (c ? c.manager : '') || 'Не назначен';
      if (pMgr !== 'Все' && mgr !== pMgr) return;
      if (ts < pStart || ts > pEnd) return;
      if (f.type === 'PAYMENT') { summary.collected += f.receipt; return; }
      var isOrder = f.type === 'ORDER' && f.status === ST.SHIP, isRet = f.type === 'RETURN' && f.status !== RET_CHECK && f.status !== RET_WAIT;
      if (!isOrder && !isRet) return;
      var sg = isRet ? -1 : 1, total = isRet ? f.receipt : f.expense, e = econ_(f, costs), st = mgrStat(mgr);
      if (ts && ts < minTs) minTs = ts;
      summary.revenue += sg * total;
      if (isRet) summary.returns += total; else summary.gross += total;
      summary.cashRevenue += sg * e.cash; summary.cashlessRevenue += sg * e.cashless; summary.sampleRevenue += sg * e.sampleRev;
      summary.margin += sg * e.margin; summary.meters += sg * e.meters;
      if (e.hasData) marginBase += sg * e.fabricRev; else if (isOrder) summary.noDataOrders++;
      st.revenue += sg * total; st.margin += sg * e.margin; st.marginBase += sg * e.fabricRev; st.meters += sg * e.meters; st.cash += sg * e.cash; st.cashless += sg * e.cashless;
      if (isOrder) {
        summary.orders++; st.orders++;
        if (!timeline[f.date]) timeline[f.date] = { rev: 0, mar: 0 };
        timeline[f.date].rev += total; timeline[f.date].mar += e.margin;
        if (!clientSpends[f.clientId]) clientSpends[f.clientId] = { spent: 0, margin: 0 };
        clientSpends[f.clientId].spent += total; clientSpends[f.clientId].margin += e.margin;
        hot.push({ clientId: f.clientId, client: c ? c.name : f.clientId, city: c ? c.city : '—', manager: mgr, date: f.date, total: r2_(total), margin: r2_(e.margin), marginPct: e.fabricRev > 0 ? r1_(e.margin / e.fabricRev * 100) : 0, meters: r1_(e.meters), docNo: f.docNo, note: f.notes });
      }
      e.lines.forEach(function (l) {
        if (!fabricSales[l.collection]) fabricSales[l.collection] = { meters: 0, revenue: 0, margin: 0 };
        fabricSales[l.collection].meters += sg * l.meters; fabricSales[l.collection].revenue += sg * l.rev; fabricSales[l.collection].margin += sg * l.margin;
      });
    });

    // Дебиторка (FIFO) по клиентам выбранного менеджера
    var byClient = {};
    fin.forEach(function (f) { (byClient[f.clientId] = byClient[f.clientId] || []).push(f); });
    var aging = { d0_7: { count: 0, amount: 0 }, d8_14: { count: 0, amount: 0 }, d15_30: { count: 0, amount: 0 }, d30_plus: { count: 0, amount: 0 } };
    var rfm = { 'Чемпионы': 0, 'Лояльные': 0, 'Новые': 0, 'В зоне риска': 0, 'Спящие': 0, 'Без заказов': 0 };
    var buyers = 0, repeaters = 0;
    cs.forEach(function (c) {
      var m = c.manager || 'Не назначен';
      if (pMgr !== 'Все' && m !== pMgr) return;
      var rows = byClient[c.id] || [], fc = calcFin_(rows, termsFor_(c, settings));
      summary.debtTotal += fc.debt; summary.overdueTotal += fc.overdue;
      Object.keys(aging).forEach(function (k) { aging[k].count += fc.aging[k].count; aging[k].amount += fc.aging[k].amount; });
      var cnt = fc.orders.length, last = 0;
      fc.orders.forEach(function (o) { var t = parseDate_(o.date); if (t > last) last = t; });
      var days = last ? Math.floor((now - last) / DAY) : null;
      if (cnt > 0) buyers++; if (cnt > 1) repeaters++;
      var seg;
      if (!cnt) seg = 'Без заказов';
      else if (days > 120 || days >= sleepDays * 2) seg = 'Спящие';
      else if (days > sleepDays) seg = 'В зоне риска';
      else if (cnt >= 3 && days <= 30) seg = 'Чемпионы';
      else if (cnt >= 2) seg = 'Лояльные';
      else seg = 'Новые';
      rfm[seg]++;
      if (cnt > 0 && days >= sleepDays) mgrStat(m).sleeping++;
    });
    Object.keys(aging).forEach(function (k) { aging[k].amount = r2_(aging[k].amount); });

    var hSheet = ensureSheet_('История', H_HIST), logs = [], hd = readBody_(hSheet, 4);
    for (var h = hd.length - 1; h >= 0; h--) {
      if (!hd[h][0]) continue;
      var ts2 = parseDate_(str_(hd[h][1])), mn = str_(hd[h][3]);
      if (ts2 && (ts2 < pStart || ts2 > pEnd)) continue;
      if (pMgr !== 'Все' && mn !== pMgr) continue;
      summary.actions++; mgrStat(mn).actions++;
      if (logs.length < 40) logs.push({ date: str_(hd[h][1]), manager: mn, action: str_(hd[h][2]), client: str_(hd[h][0]) });
    }

    var effStart = pStart > 0 ? pStart : (minTs === Infinity ? now : minTs);
    var effEnd = pEnd === Infinity ? now : Math.min(pEnd, now);
    var periodDays = Math.max(1, Math.round((effEnd - effStart) / DAY));
    var targetPeriod = monthly * periodDays / 30.4;
    summary.targetRevenue = r2_(targetPeriod);
    summary.quotaPct = targetPeriod > 0 ? Math.round(summary.revenue / targetPeriod * 100) : 0;
    summary.marginPct = marginBase > 0 ? r1_(summary.margin / marginBase * 100) : 0;
    summary.rolls = r1_(summary.meters / stdRoll_());
    summary.aov = summary.orders ? r2_(summary.gross / summary.orders) : 0;
    summary.dso = summary.revenue > 0 ? Math.round(summary.debtTotal / summary.revenue * periodDays) : 0;
    summary.conversion = summary.clients ? Math.round(buyers / summary.clients * 100) : 0;
    summary.repeatRate = buyers ? Math.round(repeaters / buyers * 100) : 0;
    ['revenue', 'gross', 'returns', 'cashRevenue', 'cashlessRevenue', 'sampleRevenue', 'collected', 'debtTotal', 'overdueTotal', 'margin', 'meters'].forEach(function (k) { summary[k] = r2_(summary[k]); });

    var maxMargin = 0;
    for (var mm in stats) if (stats[mm].margin > maxMargin) maxMargin = stats[mm].margin;
    var managersOut = [];
    for (var m2 in stats) {
      var s = stats[m2], aov = s.orders ? s.revenue / s.orders : 0, mp = s.marginBase > 0 ? s.margin / s.marginBase * 100 : 0;
      var rec;
      if (s.actions > 20 && s.orders === 0) rec = '🔴 Много действий (' + s.actions + ') без отгрузок — проверить качество звонков.';
      else if (s.orders === 0) rec = '📢 Нет отгрузок за период: дожать горячих клиентов, отправить образцы.';
      else if (mp < 11.2) rec = '⚠️ Низкая маржа (' + mp.toFixed(1) + '%): продавать по Прайсу 15 (кэш) и 25–30 (безнал).';
      else if (aov < 450) rec = '📦 Маржа хорошая (' + mp.toFixed(1) + '%), но мелкий чек ($' + aov.toFixed(0) + '): продавать кратно рулону (45 п.м.).';
      else if (s.sleeping >= 3) rec = '📈 Сильные продажи. Потенциал: вернуть ' + s.sleeping + ' «спящих» клиентов.';
      else rec = '🏆 Лидер эффективности (маржа ' + mp.toFixed(1) + '%): масштабировать премиум-ткани.';
      managersOut.push({ manager: m2, totalClients: s.totalClients, orders: s.orders, meters: r1_(s.meters), rolls: r1_(s.meters / stdRoll_()), actions: s.actions, revenue: r2_(s.revenue), cash: r2_(s.cash), cashless: r2_(s.cashless), margin: r2_(s.margin), marginPct: r1_(mp), aov: r2_(aov), kpi: maxMargin > 0 ? Math.max(0, Math.round(s.margin / maxMargin * 100)) : 0, sleeping: s.sleeping, recommendation: rec });
    }
    managersOut.sort(function (a, b) { return b.margin - a.margin; });

    var fabrics = [], totalFabRev = 0;
    for (var fb in fabricSales) totalFabRev += fabricSales[fb].revenue;
    for (var fn in fabricSales) { var fs = fabricSales[fn]; fabrics.push({ name: fn, meters: r1_(fs.meters), rolls: r1_(fs.meters / stdRoll_()), revenue: r2_(fs.revenue), margin: r2_(fs.margin) }); }
    fabrics.sort(function (a, b) { return b.revenue - a.revenue; });
    var cum = 0;
    fabrics.forEach(function (f) { cum += f.revenue; var share = totalFabRev > 0 ? cum / totalFabRev : 1; f.abc = share <= 0.8 ? 'A' : share <= 0.95 ? 'B' : 'C'; });

    var topClients = [];
    for (var ck in clientSpends) topClients.push({ id: ck, name: cmap[ck] ? cmap[ck].name : ck, city: cmap[ck] ? cmap[ck].city : '—', spent: r2_(clientSpends[ck].spent), margin: r2_(clientSpends[ck].margin), balance: cmap[ck] ? cmap[ck].balance : 0 });
    topClients.sort(function (a, b) { return b.spent - a.spent; });

    var dates = Object.keys(timeline).sort(function (a, b) { return parseDate_(a) - parseDate_(b); });
    var dailyTarget = r2_(monthly / 30.4);
    hot.sort(function (a, b) { return b.total - a.total; });

    return {
      summary: summary, managers: managersOut, topFabrics: fabrics, topClients: topClients.slice(0, 12), hotDeals: hot.slice(0, 6), aging: aging,
      lineChart: { labels: dates, values: dates.map(function (d) { return r2_(timeline[d].rev); }), marginValues: dates.map(function (d) { return r2_(timeline[d].mar); }), target: dailyTarget },
      funnel: classFunnel, rfm: rfm, managerNames: managers, logs: logs,
      unit: unitEconomics_({ fabricSales: fabricSales, summary: summary, clientSpends: clientSpends, periodDays: periodDays, costs: costs }),
      extra: extraAnalytics_({ cs: cs, fin: fin, cmap: cmap, costs: costs, pStart: pStart, pEnd: pEnd, pMgr: pMgr, effEnd: effEnd, periodDays: periodDays, summary: summary, monthly: monthly })
    };
  });
}


// -------------------------------------------------------------------------
// Юнит-экономика (3.5). Цена, себестоимость и маржа — из отгрузок за период (как во всей аналитике).
// Процент менеджера, доставка за метр и постоянные расходы — допущения Собственника, пока нет модуля расходов.
// Вклад = маржа − процент менеджера − доставка: то, что остаётся на постоянные расходы и прибыль.
// -------------------------------------------------------------------------
function ueGet_() {
  var o = {};
  try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty('ue_assume') || '{}') || {}; } catch (e) { o = {}; }
  return { commissionPct: num_(o.commissionPct), deliveryM: num_(o.deliveryM), fixedMonth: num_(o.fixedMonth), at: str_(o.at), by: str_(o.by) };
}
function saveUnitAssumptions(token, p) {
  return api_(token, { admin: true }, function (user) {
    if (!isFull_(user)) fail_('Юнит-экономика доступна Собственнику и Инженеру-программисту.', 'ACCESS');
    p = p || {};
    var c = num_(p.commissionPct), d = num_(p.deliveryM), f = num_(p.fixedMonth);
    if (c < 0 || c > 50) fail_('Процент менеджера — от 0 до 50.');
    if (d < 0 || d > 100) fail_('Доставка за метр — от 0 до 100 $.');
    if (f < 0 || f > 10000000) fail_('Постоянные расходы — от 0 до 10 000 000 $ в месяц.');
    var o = { commissionPct: r2_(c), deliveryM: r2_(d), fixedMonth: r2_(f), at: stamp_(), by: user.name };
    PropertiesService.getScriptProperties().setProperty('ue_assume', JSON.stringify(o));
    addHistory_('АНАЛИТИКА', 'Юнит-экономика: процент менеджера ' + o.commissionPct + '%, доставка $' + o.deliveryM + '/п.м., постоянные $' + o.fixedMonth + '/мес.', user.name);
    return { success: true, msg: 'Допущения сохранены' };
  });
}
function unitEconomics_(a) {
  var ua = ueGet_(), s = a.summary, roll = stdRoll_(), rows = [], meters = 0, rev = 0, mar = 0;
  Object.keys(a.fabricSales).forEach(function (n) {
    var f = a.fabricSales[n];
    if (!(f.meters > 0.0001)) return;
    var info = a.costs[n], price = f.revenue / f.meters, mpm = f.margin / f.meters;
    var contrib = mpm - price * ua.commissionPct / 100 - ua.deliveryM;
    rows.push({ name: n, meters: r1_(f.meters), rolls: r1_(f.meters / roll), revenue: r2_(f.revenue), cost: r2_(f.revenue - f.margin), margin: r2_(f.margin),
      price: r2_(price), costM: r2_(price - mpm), marginM: r2_(mpm), marginPct: f.revenue > 0 ? r1_(f.margin / f.revenue * 100) : 0,
      contribM: r2_(contrib), contrib: r2_(contrib * f.meters), real: !!(info && info.real > 0) });
    meters += f.meters; rev += f.revenue; mar += f.margin;
  });
  rows.sort(function (x, y) { return y.contrib - x.contrib; });
  var orders = s.orders || 0, buyers = Object.keys(a.clientSpends || {}).length;
  var price = meters > 0 ? rev / meters : 0, mpm = meters > 0 ? mar / meters : 0;
  var commM = price * ua.commissionPct / 100, contribM = mpm - commM - ua.deliveryM;
  var monthM = meters / Math.max(1, a.periodDays) * 30.4, monthContrib = contribM * monthM;
  return {
    meters: r1_(meters), revenue: r2_(rev), cost: r2_(rev - mar), margin: r2_(mar),
    price: r2_(price), costM: r2_(price - mpm), marginM: r2_(mpm), marginPct: rev > 0 ? r1_(mar / rev * 100) : 0,
    commM: r2_(commM), deliveryM: r2_(ua.deliveryM), contribM: r2_(contribM), contribPct: price > 0 ? r1_(contribM / price * 100) : 0,
    perRoll: { meters: roll, revenue: r2_(price * roll), margin: r2_(mpm * roll), contrib: r2_(contribM * roll) },
    perOrder: orders ? { count: orders, revenue: r2_(s.gross / orders), meters: r1_(meters / orders), margin: r2_(mar / orders), contrib: r2_(contribM * meters / orders) } : null,
    perBuyer: buyers ? { count: buyers, revenue: r2_(rev / buyers), margin: r2_(mar / buyers), orders: r1_(orders / buyers), meters: r1_(meters / buyers), contrib: r2_(contribM * meters / buyers) } : null,
    month: { meters: r1_(monthM), revenue: r2_(price * monthM), contrib: r2_(monthContrib), fixed: r2_(ua.fixedMonth), profit: r2_(monthContrib - ua.fixedMonth),
      breakevenM: contribM > 0 && ua.fixedMonth > 0 ? Math.ceil(ua.fixedMonth / contribM) : null },
    assume: ua, periodDays: a.periodDays, samples: r2_(s.sampleRevenue), byCollection: rows,
    conditional: rows.filter(function (r) { return !r.real; }).map(function (r) { return r.name; })
  };
}


// Дополнительная аналитика: сравнение периодов, динамика, города, цвета, склад, упущенный спрос, образцы
function extraAnalytics_(a) {
  var DAY = 86400000, now = Date.now(), out = {}, cmap = a.cmap, fin = a.fin, costs = a.costs, pMgr = a.pMgr, cs = a.cs;
  function mgrOf(f) { var c = cmap[f.clientId]; return f.author || (c ? c.manager : '') || 'Не назначен'; }
  function sign(f) {
    if (f.status === ST.CANC) return 0;
    if (f.type === 'ORDER' && f.status === ST.SHIP) return 1;
    if (f.type === 'RETURN' && f.status !== RET_CHECK && f.status !== RET_WAIT) return -1;
    return 0;
  }
  function inMgr(f) { return pMgr === 'Все' || mgrOf(f) === pMgr; }
  function inPeriod(ts) { return ts >= a.pStart && ts <= a.pEnd; }
  function money(f, sg) { return sg * (sg < 0 ? f.receipt : f.expense); }

  // 1) Сравнение с предыдущим периодом такой же длины
  function agg(from, to) {
    var r = { revenue: 0, margin: 0, orders: 0, meters: 0 };
    fin.forEach(function (f) {
      var sg = sign(f); if (!sg || !inMgr(f)) return;
      var ts = parseDate_(f.date); if (ts < from || ts > to) return;
      var e = econ_(f, costs);
      r.revenue += money(f, sg); r.margin += sg * e.margin; r.meters += sg * e.meters; if (sg > 0) r.orders++;
    });
    return { revenue: r2_(r.revenue), margin: r2_(r.margin), orders: r.orders, meters: r2_(r.meters) };
  }
  out.compare = null;
  if (a.pStart > 0) {
    var len = Math.max(DAY, a.effEnd - a.pStart), prev = agg(a.pStart - len, a.pStart - 1);
    var cur = { revenue: a.summary.revenue, margin: a.summary.margin, orders: a.summary.orders, meters: a.summary.meters };
    var pct = function (c, p) { return p > 0 ? r1_((c - p) / p * 100) : null; };
    out.compare = { prev: prev, cur: cur, pct: { revenue: pct(cur.revenue, prev.revenue), margin: pct(cur.margin, prev.margin), orders: pct(cur.orders, prev.orders), meters: pct(cur.meters, prev.meters) } };
  }

  // 2) Динамика по месяцам (12 мес., независимо от выбранного периода)
  var months = [], idx = {}, d0 = new Date();
  for (var i = 11; i >= 0; i--) {
    var dd = new Date(d0.getFullYear(), d0.getMonth() - i, 1), key = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2);
    idx[key] = months.length; months.push({ key: key, revenue: 0, margin: 0, meters: 0, orders: 0, newClients: 0, collected: 0 });
  }
  fin.forEach(function (f) {
    if (f.status === ST.CANC || !inMgr(f)) return;
    var k = String(f.date).slice(0, 7); if (idx[k] === undefined) return;
    if (f.type === 'PAYMENT') { months[idx[k]].collected += f.receipt; return; }
    var sg = sign(f); if (!sg) return;
    var e = econ_(f, costs), m = months[idx[k]];
    m.revenue += money(f, sg); m.margin += sg * e.margin; m.meters += sg * e.meters; if (sg > 0) m.orders++;
  });
  cs.forEach(function (c) {
    if (pMgr !== 'Все' && (c.manager || 'Не назначен') !== pMgr) return;
    var k = String(c.created || '').slice(0, 7); if (idx[k] !== undefined) months[idx[k]].newClients++;
  });
  months.forEach(function (m) { m.revenue = r2_(m.revenue); m.margin = r2_(m.margin); m.meters = r1_(m.meters); m.collected = r2_(m.collected); });
  out.monthly = months;

  // 3) Города, ходовые цвета, прайс-микс, новые/повторные, концентрация — за выбранный период
  var cities = {}, colors = {}, mix = {}, spend = {}, firstOp = {}, newRev = 0, repRev = 0, totalRev = 0;
  var allShip = fin.filter(function (f) { return f.type === 'ORDER' && f.status === ST.SHIP; }).sort(function (x, y) { return parseDate_(x.date) - parseDate_(y.date); });
  allShip.forEach(function (f) { if (!firstOp[f.clientId]) firstOp[f.clientId] = f.opId; });
  var lastSale = {}, sold90 = {};
  allShip.forEach(function (f) {
    var ts = parseDate_(f.date);
    parseItems_(f.itemsJson).forEach(function (it) {
      if (it.isSample) return;
      var k = it.collection + '|' + it.color;
      if (!lastSale[k] || ts > lastSale[k]) lastSale[k] = ts;
      if (now - ts <= 90 * DAY) sold90[k] = (sold90[k] || 0) + num_(it.meters);
    });
  });
  fin.forEach(function (f) {
    var sg = sign(f); if (sg !== 1 || !inMgr(f)) return;
    var ts = parseDate_(f.date); if (!inPeriod(ts)) return;
    var c = cmap[f.clientId], city = (c && c.city) ? String(c.city).trim() : '—';
    if (!cities[city]) cities[city] = { revenue: 0, orders: 0, clients: {} };
    cities[city].revenue += f.expense; cities[city].orders++; cities[city].clients[f.clientId] = 1;
    spend[f.clientId] = (spend[f.clientId] || 0) + f.expense; totalRev += f.expense;
    if (firstOp[f.clientId] === f.opId) newRev += f.expense; else repRev += f.expense;
    parseItems_(f.itemsJson).forEach(function (it) {
      if (it.isSample) return;
      var q = num_(it.meters), rev = q * num_(it.price), k = it.collection + '|' + it.color;
      if (!colors[k]) colors[k] = { collection: it.collection, color: it.color, meters: 0, revenue: 0 };
      colors[k].meters += q; colors[k].revenue += rev;
      var pl = String(it.priceList || '10');
      if (!mix[pl]) mix[pl] = { pl: pl, meters: 0, revenue: 0, discW: 0, discBase: 0 };
      mix[pl].meters += q; mix[pl].revenue += rev;
      var lp = num_(it.listPrice) || 0;
      if (lp > 0) { mix[pl].discW += (lp - num_(it.price)) * q; mix[pl].discBase += lp * q; }
    });
  });
  out.cities = Object.keys(cities).map(function (c) { return { city: c, revenue: r2_(cities[c].revenue), orders: cities[c].orders, clients: Object.keys(cities[c].clients).length }; })
    .sort(function (x, y) { return y.revenue - x.revenue; }).slice(0, 10);
  var stockNow = readStock_(), stockMapNow = stockNow.map, periodDays = a.periodDays;
  out.colors = Object.keys(colors).map(function (k) {
    var o = colors[k], v = o.meters / Math.max(1, periodDays), stock = stockMapNow[k] ? stockMapNow[k].m : 0;
    return { collection: o.collection, color: o.color, meters: r1_(o.meters), revenue: r2_(o.revenue), stock: r1_(stock), cover: v > 0 ? Math.floor(stock / v) : null };
  }).sort(function (x, y) { return y.meters - x.meters; }).slice(0, 15);
  out.priceMix = Object.keys(mix).sort(function (x, y) { return num_(x) - num_(y); }).map(function (k) {
    var o = mix[k]; return { pl: o.pl, meters: r1_(o.meters), revenue: r2_(o.revenue), avgDiscount: o.discBase > 0 ? r1_(o.discW / o.discBase * 100) : 0 };
  });
  var spends = Object.keys(spend).map(function (k) { return spend[k]; }).sort(function (x, y) { return y - x; });
  var top5 = spends.slice(0, 5).reduce(function (s, v) { return s + v; }, 0);
  out.customers = { buyers: spends.length, top5Share: totalRev > 0 ? r1_(top5 / totalRev * 100) : 0, newRevenue: r2_(newRev), repeatRevenue: r2_(repRev), newShare: totalRev > 0 ? r1_(newRev / totalRev * 100) : 0 };

  // 4) Образцы → заказы
  var sampleFirst = {}, convInfo = { sent: 0, converted: 0, days: [] };
  fin.forEach(function (f) {
    if (f.type !== 'ORDER' || f.status === ST.CANC || f.status === ST.DRAFT) return;
    if (!parseItems_(f.itemsJson).some(function (it) { return it.isSample; })) return;
    var ts = parseDate_(f.date);
    if (!sampleFirst[f.clientId] || ts < sampleFirst[f.clientId]) sampleFirst[f.clientId] = ts;
  });
  Object.keys(sampleFirst).forEach(function (cid) {
    var c = cmap[cid]; if (!c) return;
    if (pMgr !== 'Все' && (c.manager || 'Не назначен') !== pMgr) return;
    var st0 = sampleFirst[cid]; if (!inPeriod(st0)) return;
    convInfo.sent++;
    var ord = allShip.filter(function (f) { return f.clientId === cid && parseDate_(f.date) >= st0 && parseItems_(f.itemsJson).some(function (it) { return !it.isSample; }); })[0];
    if (ord) { convInfo.converted++; convInfo.days.push(Math.max(0, Math.round((parseDate_(ord.date) - st0) / DAY))); }
  });
  out.samples = { sent: convInfo.sent, converted: convInfo.converted, rate: convInfo.sent ? Math.round(convInfo.converted / convInfo.sent * 100) : 0,
    avgDays: convInfo.days.length ? Math.round(convInfo.days.reduce(function (s, v) { return s + v; }, 0) / convInfo.days.length) : null };

  // 5) Стадии воронки клиентов
  var stages = { 'Лид': 0, 'Образцы отправлены': 0, 'Переговоры': 0, 'Клиент': 0 };
  cs.forEach(function (c) { if (pMgr !== 'Все' && (c.manager || 'Не назначен') !== pMgr) return; if (stages[c.stage] !== undefined) stages[c.stage]++; });
  out.stages = stages;

  // 6) Склад: стоимость, залежалый товар, возраст рулонов
  var stockCost = 0, stockRetail = 0, stockM = 0, dead = [], deadCost = 0, deadM = 0, cat = getCatalog_();
  stockNow.list.forEach(function (o) {
    if (o.m <= 0) return;
    var info = costs[o.collection], unit = info ? costUnit_(info, false) : 0, price = cat[o.collection] ? cat[o.collection].prices[10] : 0, k = o.collection + '|' + o.color;
    stockCost += o.m * unit; stockRetail += o.m * price; stockM += o.m;
    var ls = lastSale[k], days = ls ? Math.floor((now - ls) / DAY) : null;
    if (!sold90[k]) { dead.push({ collection: o.collection, color: o.color, meters: r1_(o.m), cost: r2_(o.m * unit), lastSale: ls ? iso_(new Date(ls)) : '', days: days }); deadCost += o.m * unit; deadM += o.m; }
  });
  dead.sort(function (x, y) { return y.cost - x.cost; });
  var turnover = stockCost > 0 ? r1_((a.summary.meters / Math.max(1, periodDays) * 365) / Math.max(1, stockM)) : null;
  var ages = [{ l: '0–30', max: 30 }, { l: '31–90', max: 90 }, { l: '91–180', max: 180 }, { l: '180+', max: 99999 }].map(function (b) { return { label: b.l, max: b.max, rolls: 0, meters: 0 }; });
  var rollsAll = readRolls_(), rollsIn = 0;
  rollsAll.list.forEach(function (o) {
    if (o.status !== RS.IN) return; rollsIn++;
    var ts = parseDate_(o.received), days = ts ? Math.floor((now - ts) / DAY) : 0;
    for (var j = 0; j < ages.length; j++) if (days <= ages[j].max) { ages[j].rolls++; ages[j].meters += o.m; break; }
  });
  ages.forEach(function (b) { b.meters = r1_(b.meters); delete b.max; });
  out.stock = { meters: r1_(stockM), costValue: r2_(stockCost), retailValue: r2_(stockRetail), deadCount: dead.length, deadMeters: r1_(deadM), deadCost: r2_(deadCost), dead: dead.slice(0, 10), turnover: turnover, rollsInStock: rollsIn, rollAges: ages };

  // 7) Упущенный спрос (дефицит на момент резерва)
  var lost = {}, lostTotalM = 0, lostRev = 0, dSheet = ensureSheet_('Потребности', H_DEM);
  readBody_(dSheet, 13).forEach(function (r) {
    if (!str_(r[0])) return;
    var ts = parseDate_(str_(r[1])); if (ts && !inPeriod(ts)) return;
    if (pMgr !== 'Все' && str_(r[4]) !== pMgr) return;
    var col = str_(r[5]), color = str_(r[6]), def = num_(r[9]), k = col + '|' + color;
    if (!col || def <= 0) return;
    if (!lost[k]) lost[k] = { collection: col, color: color, meters: 0, requests: 0 };
    lost[k].meters += def; lost[k].requests++; lostTotalM += def; lostRev += def * (cat[col] ? cat[col].prices[20] : 0);
  });
  out.lostDemand = { meters: r1_(lostTotalM), revenue: r2_(lostRev), top: Object.keys(lost).map(function (k) { return { collection: lost[k].collection, color: lost[k].color, meters: r1_(lost[k].meters), requests: lost[k].requests }; }).sort(function (x, y) { return y.meters - x.meters; }).slice(0, 8) };

  // 8) Прогноз выручки месяца (run-rate)
  var cm = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2), curM = months[idx[cm]] ? months[idx[cm]].revenue : 0;
  var daysIn = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), elapsed = d0.getDate(), proj = elapsed > 0 ? curM / elapsed * daysIn : 0;
  out.forecast = { monthRevenue: r2_(curM), projected: r2_(proj), target: r2_(a.monthly), daysLeft: daysIn - elapsed, needPerDay: daysIn - elapsed > 0 ? r2_(Math.max(0, a.monthly - curM) / (daysIn - elapsed)) : 0, pct: a.monthly > 0 ? Math.round(proj / a.monthly * 100) : 0 };
  return out;
}

// -------------------------------------------------------------------------
// Архив закрытого года: меню таблицы → «Архив закрытого года…»
// Сначала проверка (ничего не меняет), затем перенос. Перед переносом делается резервная копия.
// Переносятся только клиенты, у которых за этот год всё закрыто: нет резервов/заявок/черновиков,
// нет неподтверждённых оплат и возвратов, все отгрузки года оплачены. Их остаток (аванс) переносится
// одной строкой «Входящее сальдо» — баланс, долги и сроки по новым накладным не меняются.
// Клиенты с открытыми делами остаются целиком в рабочей таблице.
// -------------------------------------------------------------------------
function archiveYearMenu() {
  ownerOnly_();
  var ui = SpreadsheetApp.getUi(), nowY = new Date().getFullYear();
  var a = ui.prompt('Архив закрытого года', 'Какой год перенести в архив? Можно только завершившийся год (не позже ' + (nowY - 1) + ').\nСовет: переносите год, когда закончился следующий за ним, — тогда аналитика за 12 месяцев не пострадает.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var year = parseInt(a.getResponseText(), 10);
  if (!(year >= 2000 && year <= nowY - 1)) { ui.alert('Укажите завершившийся год, например ' + (nowY - 1) + '.'); return; }
  var pre = archiveYear_(year, false);
  var b = ui.alert('Проверка архива ' + year, pre.text + '\n\nПеренести в архив? Перед переносом будет сделана резервная копия.', ui.ButtonSet.OK_CANCEL);
  if (b !== ui.Button.OK) return;
  var res = archiveYear_(year, true);
  ui.alert('Архив ' + year, res.text + (res.url ? '\n\nФайл архива: ' + res.url : ''), ui.ButtonSet.OK);
}

function archiveYear_(year, apply) {
  resetX_();
  return withLock_(function () {
    var cutoff = year + '-12-31', settings = getSettings_(), fin = readFin_(), cs = readClients_().list, cmap = {};
    cs.forEach(function (c) { cmap[c.id] = c; });
    var isOld = function (iso) { return !!iso && String(iso).slice(0, 10) <= cutoff; };
    var by = {};
    fin.rows.forEach(function (f) { (by[f.clientId] = by[f.clientId] || []).push(f); });
    var moveRow = {}, opening = [], okClients = 0, skip = { open: 0, debt: 0, ref: 0 }, movedFin = 0;
    Object.keys(by).forEach(function (cid) {
      var rows = by[cid], old = rows.filter(function (f) { return isOld(f.date); });
      if (!old.length) return;
      var oldOps = {};
      old.forEach(function (f) { oldOps[f.opId] = 1; });
      var open = old.some(function (f) {
        return (f.type === 'ORDER' && [ST.DRAFT, ST.REQ, ST.CONF].indexOf(f.status) >= 0) ||
          (f.type === 'RETURN' && (f.status === RET_WAIT || f.status === RET_CHECK)) || (f.type === 'PAYMENT' && f.status === PAY_ENT);
      });
      if (open) { skip.open++; return; }
      if (rows.some(function (f) { return !isOld(f.date) && f.ref && oldOps[f.ref]; })) { skip.ref++; return; }
      var c = cmap[cid] || { terms: null }, oc = calcFin_(old.map(function (f) { return Object.assign({}, f); }), termsFor_(c, settings));
      if (oc.debt > 0.005) { skip.debt++; return; }
      old.forEach(function (f) { moveRow[f.row] = 1; movedFin++; });
      if (oc.advance > 0.005) opening.push([cid, cutoff, 0, r2_(oc.advance), '', rateNow_(settings), '💵 Входящее сальдо (аванс) на ' + ruDate_(cutoff) + ' — архив ' + year, '', 'САЛЬДО-' + year, PAY_OK, 'PAYMENT', '', 'OPEN-' + year + '-' + cid, 'Система', '']);
      okClients++;
    });
    // История, выполненные задачи, закрытые потребности за год
    var side = [
      { name: 'История', hdr: H_HIST, cols: 4, test: function (r) { return isOld(iso_(new Date(parseDate_(str_(r[1])) || 0))) && parseDate_(str_(r[1])) > 0; } },
      { name: 'Активность', hdr: H_ACT, cols: 9, test: function (r) { var t = parseDate_(str_(r[1])); return t > 0 && isOld(iso_(new Date(t))) && str_(r[7]) !== 'Открыта'; } },
      { name: 'Потребности', hdr: H_DEM, cols: 13, test: function (r) { return isOld(str_(r[1])) && str_(r[10]) === 'Закрыто'; } }
    ];
    var plan = side.map(function (x) {
      var sh = ensureSheet_(x.name, x.hdr), n = sh.getLastRow() - 1, data = n > 0 ? sh.getRange(2, 1, n, x.cols).getValues() : [];
      var mv = [], keep = [];
      data.forEach(function (r) { (x.test(r) ? mv : keep).push(r); });
      return { x: x, sh: sh, mv: mv, keep: keep };
    });
    var text = 'Год ' + year + ' (по ' + ruDate_(cutoff) + '):\n• клиентов к переносу: ' + okClients + ', строк финансов: ' + movedFin + ', строк «Входящее сальдо»: ' + opening.length +
      '\n• остаются целиком (открытые резервы/заявки, неподтверждённые оплаты/возвраты): ' + skip.open + '\n• остаются (неоплаченные отгрузки года): ' + skip.debt + '\n• остаются (возвраты по старым накладным): ' + skip.ref +
      plan.map(function (p) { return '\n• «' + p.x.name + '»: ' + p.mv.length + ' строк'; }).join('');
    if (!apply) return { text: text };
    if (!movedFin && !plan.some(function (p) { return p.mv.length; })) return { text: 'Переносить нечего.\n' + text };

    backupNow_();
    var it = DriveApp.getFoldersByName('Systema Архив'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('Systema Архив');
    var arch = SpreadsheetApp.create(ss_().getName() + ' — архив ' + year);
    DriveApp.getFileById(arch.getId()).moveTo(folder);
    var write = function (name, hdr, rows) {
      var sh = arch.insertSheet(name);
      sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
      if (rows.length) sh.getRange(2, 1, rows.length, hdr.length).setValues(rows.map(function (r) { var o = r.slice(0, hdr.length); while (o.length < hdr.length) o.push(''); return o; }));
      SpreadsheetApp.flush();
      if (sh.getLastRow() - 1 !== rows.length) fail_('Архив «' + name + '» записан не полностью — перенос остановлен, рабочая таблица не изменена.');
    };
    var fsh = fin.sheet, fn = fsh.getLastRow() - 1, fdata = fn > 0 ? fsh.getRange(2, 1, fn, H_FIN.length).getValues() : [];
    var fMove = [], fKeep = [];
    fdata.forEach(function (r, i) { (moveRow[i + 2] ? fMove : fKeep).push(r); });
    write('Финансы', H_FIN, fMove);
    plan.forEach(function (p) { write(p.x.name, p.x.hdr, p.mv); });
    var def = arch.getSheetByName('Sheet1') || arch.getSheetByName('Лист1');
    if (def && arch.getSheets().length > 1) arch.deleteSheet(def);
    // рабочая таблица: остаётся всё, кроме перенесённого, + строки «Входящее сальдо»
    var rewrite = function (sh, keep, width) {
      var last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, width).clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, width).setValues(keep);
    };
    var openRows = opening.map(function (r) { while (r.length < H_FIN.length) r.push(''); return r; });
    rewrite(fsh, fKeep.concat(openRows), H_FIN.length);
    plan.forEach(function (p) { rewrite(p.sh, p.keep, p.x.cols); });
    bumpData_();
    addHistory_('АРХИВ', '🗄 Архив ' + year + ': клиентов ' + okClients + ', строк финансов ' + movedFin + ', «Входящее сальдо» ' + opening.length + '. Файл: ' + arch.getUrl(), 'Система');
    return { text: 'Готово.\n' + text, url: arch.getUrl() };
  });
}

// -------------------------------------------------------------------------
// Тестовые данные (только если test_mode = «да» на листе «Настройки»)
// -------------------------------------------------------------------------
function clearData_(name, headers) {
  var sh = ensureSheet_(name, headers);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getMaxColumns()).clearContent();
  return sh;
}

function generateTestData(token) {
  return api_(token, { admin: true, lock: true }, function (user) {
    var settings = getSettings_();
    if (lower_(settings.test_mode) !== 'да') fail_('Генератор отключён. Для теста на КОПИИ таблицы поставьте test_mode = да на листе «Настройки».');
    var catalog = getCatalog_(), names = Object.keys(catalog);
    var cSheet = clearData_('Клиенты', H_CLIENTS), fSheet = clearData_('Финансы', H_FIN);
    clearData_('История', H_HIST); clearData_('Активность', H_ACT); clearData_('Потребности', H_DEM); clearData_('Рулоны', H_ROLL);
    var wSheet = clearData_('Склад', H_STOCK), ctSheet = clearData_('Контейнеры', H_CONT);
    PropertiesService.getScriptProperties().setProperty('doc_counter', '0');

    var mgrs = [user.name, 'Ади', 'Наталья', 'Самман', 'Хузейфа'], classes = ['Отличный', 'Хороший', 'Удовлетворительный', 'Под вопросом', 'Хороший'];
    var cities = ['Москва', 'Казань', 'Ростов', 'Сочи', 'Краснодар', 'Санкт-Петербург', 'Екатеринбург'], stages = ['Лид', 'Образцы отправлены', 'Переговоры', 'Клиент', 'Клиент'];
    var today = todayIso_(), cRows = [], fRows = [], pl = [10, 15, 20, 25, 30];

    for (var i = 1; i <= 20; i++) {
      var id = 'ID-TEST-' + i, city = cities[i % cities.length], mgr = mgrs[i % mgrs.length];
      var phone = '+7999000' + (i < 10 ? '0' + i : i);
      var dossier = { reps: [{ name: 'Представитель ' + i, role: 'Собственник', phone: phone, city: city }], tk: i % 2 ? 'ПЭК' : 'Деловые Линии', inn: '77000000' + (i < 10 ? '0' + i : i) + '00', ogrn: '1027700000' + i, account: '40702810000000000' + i, legalAddress: 'г. ' + city + ', ул. Промышленная, д. ' + i, address: 'г. ' + city + ', склад №' + i };
      var cl = { id: id, nextCall: addDaysIso_(today, (i % 7) - 2), city: city, name: 'ТЕСТ_Фабрика_' + i, phone: phone, lastContact: addDaysIso_(today, -(i * 3)), clientClass: classes[i % 5], health: 'Нормально', balance: 0, manager: mgr, notes: 'Оптовый клиент', hideDate: '', dossier: dossier, stage: stages[i % 5], creditLimit: null, terms: null, created: addDaysIso_(today, -120) };
      var nOrd = 1 + (i % 3), rowsForClient = [], totalShipped = 0;
      for (var k = 0; k < nOrd; k++) {
        var fab = names[(i + k * 3) % names.length], pln = pl[(i + k) % 5], price = catalog[fab].prices[pln];
        var meters = ((i + k) % 5 + 2) * stdRoll_(), color = String(catalog[fab].list ? catalog[fab].list[i % catalog[fab].list.length] : (i % catalog[fab].colors) + 1), total = r2_(price * meters);
        var date = addDaysIso_(today, -(i * 2 + k * 25 + 3)), items = [{ collection: fab, color: color, priceList: String(pln), meters: meters, price: price, total: total, isSample: false }];
        fRows.push([id, date, total, 0, '', '', itemsNote_(items), JSON.stringify(items), nextDocNo_(settings), ST.SHIP, 'ORDER', addDaysIso_(date, 14), newOpId_() + k, mgr, '']);
        totalShipped += total;
      }
      if (i % 3 === 0) fRows.push([id, addDaysIso_(today, -2), 0, r2_(totalShipped), '', '', '💵 Оплата: по счёту', '', '', 'Проведён', 'PAYMENT', '', newOpId_() + 'p', mgr, '']);
      else if (i % 3 === 1) fRows.push([id, addDaysIso_(today, -5), 0, r2_(totalShipped * 0.45), '', '', '💵 Оплата: аванс', '', '', 'Проведён', 'PAYMENT', '', newOpId_() + 'p', mgr, '']);
      if (i % 7 === 0) {
        var fab2 = names[i % names.length], it2 = [{ collection: fab2, color: '1', priceList: '15', meters: 90, price: catalog[fab2].prices[15], total: r2_(catalog[fab2].prices[15] * 90), isSample: false }];
        fRows.push([id, today, it2[0].total, 0, '', '', itemsNote_(it2), JSON.stringify(it2), nextDocNo_(settings), ST.CONF, 'ORDER', addDaysIso_(today, 14), newOpId_() + 'c', mgr, '']);
      }
      cRows.push(cl);
    }
    var fin = fRows.map(function (r, idx) { return finObj_(r, idx + 2); });
    cRows.forEach(function (c) {
      var rows = fin.filter(function (x) { return x.clientId === c.id; });
      c.balance = calcFin_(rows, 14).balance;
    });
    cSheet.getRange(2, 1, cRows.length, 17).setValues(cRows.map(clientToRow_));
    fSheet.getRange(2, 1, fRows.length, 15).setValues(fRows);

    var wRows = [], nowStr = stamp_();
    names.forEach(function (col) { for (var c = 1; c <= catalog[col].colors; c++) { if (!hasColor_(catalog[col], c)) continue; var rolls = Math.floor(Math.random() * 10) + 1; wRows.push([col, String(c), rolls * stdRoll_(), rolls, nowStr, user.name, 'Стартовая партия', '']); } });
    wSheet.getRange(2, 1, wRows.length, 8).setValues(wRows);

    var nowMs = Date.now();
    function it_(c, color, rolls) { return { collection: c, color: String(color), rolls: rolls, meters: rolls * stdRoll_() }; }
    var cn = [
      ['CNT-101', 'MSKU-748210 (Шанхай)', iso_(new Date(nowMs - 22 * 86400000)), iso_(new Date(nowMs + 38 * 86400000)), 'В пути (Море / ЖД)', [it_('Софт', 1, 20), it_('Варна', 3, 15)]],
      ['CNT-102', 'TCNU-904112 (Нинбо)', iso_(new Date(nowMs - 54 * 86400000)), iso_(new Date(nowMs + 6 * 86400000)), 'Подходит к РФ (Окно 1.5–2.5 мес.)', [it_('Borz', 2, 12), it_('Бархат Топ', 5, 25)]],
      ['CNT-103', 'FCIU-551908 (Гуанчжоу)', iso_(new Date(nowMs - 68 * 86400000)), iso_(new Date(nowMs + 3 * 86400000)), 'Таможня РФ ➔ Склад', [it_('Lintera', 1, 10), it_('Нью Краш', 4, 18)]]
    ].map(function (x) { return [x[0], x[1], x[2], x[3], x[4], JSON.stringify(x[5]), x[5].map(function (i) { return i.collection + ' Цв.' + i.color + ' (' + i.rolls + ' рул.)'; }).join(', '), '', user.name]; });
    ctSheet.getRange(2, 1, cn.length, 9).setValues(cn);
    ensureSheet_('Активность', H_ACT).appendRow(['ID-TEST-1', stamp_(), 'Задача', '', 'Отправить образцы Софт и Варна', user.name, addDaysIso_(today, 1), 'Открыта', 'ACT-TEST-1']);
    addHistory_('СКЛАД', '⚡ Сгенерированы тестовые данные (20 клиентов, склад, 3 контейнера)', user.name);
    return { success: true, msg: '✅ Тестовые данные созданы: 20 клиентов, заказы разных статусов, склад и 3 контейнера.' };
  });
}
