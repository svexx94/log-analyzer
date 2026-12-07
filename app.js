'use strict';

/* ------------------------------------------------------------------
 * Тестовые логи (включая 2 некорректные/служебные строки
 * и секретные данные для задания 3)
 * ------------------------------------------------------------------ */
const SAMPLE_LOGS = [
  '[2026-12-03 09:14:02] INFO 192.168.1.15 GET /api/users 200 34ms "User list loaded"',
  '[2026-12-03 09:14:18] WARN 10.0.0.42 POST /api/login?token=abc987xyz 401 120ms "Invalid password for admin@site.ru"',
  '[2026-12-03 09:15:01] ERROR 192.168.1.15 GET /api/orders/99 500 845ms "Database timeout"',
  '--- server worker restarted manually ---',
  '[2026-12-03 09:15:33] INFO 172.16.0.8 POST /api/orders 201 62ms "Order created by user@mail.ru"',
  '[2026-12-03 09:16:10] WARN 192.168.1.15 DELETE /api/users/5 403 18ms "Access denied"',
  '[2026-12-03 09:16:45] INFO 10.0.0.42 GET /api/products?api_key=SECRET_KEY_42 200 29ms "Catalog fetched"',
  '[2026-12-03 09:17:02] ERROR 192.168.1.15 GET /api/payments 502 1520ms "Upstream gateway error"',
  'BROKEN LINE WITHOUT FORMAT',
  '[2026-12-03 09:17:40] INFO 172.16.0.8 GET /api/health 200 5ms "OK"',
  '[2026-12-03 09:18:11] WARN 85.140.12.99 GET /admin 404 11ms "Route not found"',
  '[2026-12-03 09:18:55] ERROR 10.0.0.42 POST /api/export 500 910ms "Out of memory"'
].join('\n');

/* ------------------------------------------------------------------
 * Регулярное выражение с именованными группами (?<name>...)
 * Флаги: g — все совпадения, m — многострочный режим (^ / $).
 * ------------------------------------------------------------------ */
const LOG_REGEX = new RegExp(
  '^\\[(?<timestamp>\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2})\\]\\s+' +
  '(?<level>INFO|WARN|ERROR)\\s+' +
  '(?<ip>\\d{1,3}(?:\\.\\d{1,3}){3})\\s+' +
  '(?<method>GET|POST|PUT|PATCH|DELETE)\\s+' +
  '(?<path>\\/\\S*?)\\s+' +
  '(?<status>\\d{3})\\s+' +
  '(?<duration>\\d+)ms\\s+' +
  '"(?<message>[^"]*)"' +
  '\\s*$',
  'gm'
);

/* ------------------------------------------------------------------
 * Задание 1. Парсинг логов через matchAll и именованные группы
 * ------------------------------------------------------------------ */
function parseLogs(rawText) {
  const records = [];

  // matchAll возвращает итератор; строки, не подходящие под формат,
  // просто не попадут в результат — парсер не падает.
  for (const match of rawText.matchAll(LOG_REGEX)) {
    const g = match.groups;
    records.push({
      timestamp: g.timestamp,
      level: g.level,
      ip: g.ip,
      method: g.method,
      path: g.path,
      status: Number(g.status),
      duration: Number(g.duration),
      message: g.message
    });
  }

  // Общее число непустых строк в исходном тексте
  const totalLines = rawText
    .split(/\r?\n/)
    .filter(line => line.trim() !== '')
    .length;

  const parsed = records.length;
  const unrecognized = totalLines - parsed;

  return { records, totalLines, parsed, unrecognized };
}

/* ------------------------------------------------------------------
 * Задание 2. Статистика по всем распознанным записям
 * ------------------------------------------------------------------ */
function computeStats(records) {
  const stats = {
    total: records.length,
    errorShare: 0,
    avgDuration: 0,
    maxDuration: 0,
    topIps: []
  };

  if (records.length === 0) return stats;

  const errorCount = records.filter(r => r.status >= 400).length;
  stats.errorShare = (errorCount / records.length) * 100;

  let sumDuration = 0;
  let maxDuration = 0;
  for (const r of records) {
    sumDuration += r.duration;
    if (r.duration > maxDuration) maxDuration = r.duration;
  }
  stats.avgDuration = sumDuration / records.length;
  stats.maxDuration = maxDuration;

  // Топ-3 IP
  const ipCounts = new Map();
  for (const r of records) {
    ipCounts.set(r.ip, (ipCounts.get(r.ip) || 0) + 1);
  }
  stats.topIps = [...ipCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([ip, count]) => ({ ip, count }));

  return stats;
}

/* ------------------------------------------------------------------
 * Отрисовка сводной статистики (только DOM + textContent)
 * ------------------------------------------------------------------ */
function renderStats(parsedResult) {
  const { records, totalLines, parsed, unrecognized } = parsedResult;
  const stats = computeStats(records);
  const container = document.getElementById('stats');
  container.replaceChildren();

  const fmtNum = n => (Number.isFinite(n) ? n.toFixed(2) : '0');

  addStatCard(container, 'Всего строк (непустых)', String(totalLines));
  addStatCard(container, 'Распознано', String(parsed));
  addStatCard(container, 'Не распознано', String(unrecognized));
  addStatCard(container, 'Всего запросов (распознано)', String(stats.total));
  addStatCard(container, 'Доля ошибок (>= 400)', `${fmtNum(stats.errorShare)} %`);
  addStatCard(container, 'Среднее время ответа', `${fmtNum(stats.avgDuration)} ms`);
  addStatCard(container, 'Максимальное время ответа', `${stats.maxDuration} ms`);

  // Топ-3 IP
  const topCard = document.createElement('div');
  topCard.className = 'stat-card top-ips';
  const title = document.createElement('div');
  title.className = 'stat-title';
  title.textContent = 'Топ-3 IP по запросам';
  topCard.appendChild(title);

  const list = document.createElement('ol');
  list.className = 'stat-list';
  if (stats.topIps.length === 0) {
    const li = document.createElement('li');
    li.textContent = '—';
    list.appendChild(li);
  } else {
    for (const { ip, count } of stats.topIps) {
      const li = document.createElement('li');
      li.textContent = `${ip} — ${count}`;
      list.appendChild(li);
    }
  }
  topCard.appendChild(list);
  container.appendChild(topCard);
}

function addStatCard(container, label, value) {
  const card = document.createElement('div');
  card.className = 'stat-card';

  const title = document.createElement('div');
  title.className = 'stat-title';
  title.textContent = label;

  const val = document.createElement('div');
  val.className = 'stat-value';
  val.textContent = value;

  card.appendChild(title);
  card.appendChild(val);
  container.appendChild(card);
}

/* ------------------------------------------------------------------
 * Задание 2. Фильтрация и отрисовка таблицы
 * ------------------------------------------------------------------ */
function getFilteredRecords(allRecords) {
  const level = document.getElementById('filterLevel').value;
  const statusGroup = document.getElementById('filterStatus').value;
  const search = document.getElementById('filterSearch').value.trim().toLowerCase();

  return allRecords.filter(r => {
    if (level !== 'ALL' && r.level !== level) return false;

    if (statusGroup !== 'ALL') {
      const cls = `${Math.floor(r.status / 100)}xx`;
      if (cls !== statusGroup) return false;
    }

    if (search) {
      const haystack = `${r.ip} ${r.path} ${r.message}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

function renderTable(allRecords) {
  const tbody = document.getElementById('logsBody');
  tbody.replaceChildren();

  const filtered = getFilteredRecords(allRecords);

  if (filtered.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.className = 'hint';
    td.textContent = allRecords.length === 0
      ? 'Нет данных. Нажмите «Разобрать логи».'
      : 'Нет записей, удовлетворяющих фильтрам.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  for (const r of filtered) {
    const tr = document.createElement('tr');
    tr.className = `row-${r.level.toLowerCase()}`;

    appendCell(tr, r.timestamp);

    // Бейдж уровня
    const levelTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge badge-${r.level.toLowerCase()}`;
    badge.textContent = r.level;
    levelTd.appendChild(badge);
    tr.appendChild(levelTd);

    appendCell(tr, r.ip);
    appendCell(tr, r.method);
    appendCell(tr, r.path);

    // Статус с цветом класса
    const statusTd = document.createElement('td');
    statusTd.textContent = String(r.status);
    statusTd.className = `status-${Math.floor(r.status / 100)}xx`;
    tr.appendChild(statusTd);

    appendCell(tr, String(r.duration));
    appendCell(tr, r.message);

    tbody.appendChild(tr);
  }
}

function appendCell(tr, text) {
  const td = document.createElement('td');
  td.textContent = text;
  tr.appendChild(td);
}

/* ------------------------------------------------------------------
 * Задание 3. Обезличивание логов через replace() + $1
 * ------------------------------------------------------------------ */
function anonymizeLogs(rawText) {
  let result = rawText;

  // 1. IP-адреса: скрываем последний октет
  result = result.replace(
    /\b(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}\b/g,
    '$1.xxx'
  );

  // 2. Секретные query-параметры: token / api_key / password
  result = result.replace(
    /\b(token|api_key|password)=([^&\s"']+)/g,
    '$1=***'
  );

  // 3. Email: a***@domain
  result = result.replace(
    /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g,
    '$1***@$2'
  );

  return result;
}

function renderAnonymized(text) {
  const output = document.getElementById('anonymizedOutput');
  output.textContent = text;
}

async function copyAnonymized() {
  const output = document.getElementById('anonymizedOutput');
  const status = document.getElementById('copyStatus');

  if (!output.textContent) {
    status.textContent = 'Нечего копировать';
    return;
  }

  try {
    await navigator.clipboard.writeText(output.textContent);
    status.textContent = 'Скопировано';
  } catch (e) {
    status.textContent = 'Не удалось скопировать';
  }

  setTimeout(() => { status.textContent = ''; }, 2000);
}

/* ------------------------------------------------------------------
 * Инициализация: навешиваем обработчики (без onclick в HTML)
 * ------------------------------------------------------------------ */
(function init() {
  const rawLogsEl = document.getElementById('rawLogs');
  let allRecords = [];

  // «Вставить тестовые логи»
  document.getElementById('btnSample').addEventListener('click', () => {
    rawLogsEl.value = SAMPLE_LOGS;
  });

  // «Разобрать логи»
  document.getElementById('btnParse').addEventListener('click', () => {
    const raw = rawLogsEl.value;
    const parsedResult = parseLogs(raw);
    allRecords = parsedResult.records;

    renderStats(parsedResult);
    renderTable(allRecords);
  });

  // «Обезличить логи»
  document.getElementById('btnAnonymize').addEventListener('click', () => {
    const raw = rawLogsEl.value;
    renderAnonymized(anonymizeLogs(raw));
    document.getElementById('copyStatus').textContent = '';
  });

  // «Копировать результат»
  document.getElementById('btnCopy').addEventListener('click', copyAnonymized);

  // Фильтры: перерисовка без повторного парсинга
  document.getElementById('filterLevel').addEventListener('change', () => {
    renderTable(allRecords);
  });
  document.getElementById('filterStatus').addEventListener('change', () => {
    renderTable(allRecords);
  });
  document.getElementById('filterSearch').addEventListener('input', () => {
    renderTable(allRecords);
  });
})();