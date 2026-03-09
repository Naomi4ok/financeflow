/**
 * app.js — Основная логика приложения FinanceFlow
 * Импортирует модули storage, charts, export
 */

import {
  getTransactions,
  saveTransaction,
  deleteTransaction,
  updateTransaction,
  getBalance,
  getMonthlyIncome,
  getMonthlyExpenses,
} from './storage.js';

import {
  renderDoughnutChart,
  renderBarChart,
  getPaletteColor,
} from './charts.js';

import {
  exportToCSV,
  exportToJSON,
} from './export.js';

// ========================================================
// КОНСТАНТЫ: категории
// ========================================================

/** Категории расходов */
const EXPENSE_CATEGORIES = [
  { id: 'food',          icon: '🍕', label: 'Еда' },
  { id: 'auto',          icon: '🚗', label: 'Авто' },
  { id: 'home',          icon: '🏠', label: 'Жильё' },
  { id: 'fun',           icon: '🎮', label: 'Развлечения' },
  { id: 'clothes',       icon: '👔', label: 'Одежда' },
  { id: 'health',        icon: '💊', label: 'Здоровье' },
  { id: 'travel',        icon: '✈️', label: 'Путешествия' },
  { id: 'education',     icon: '📚', label: 'Образование' },
  { id: 'other_expense', icon: '📦', label: 'Другое' },
];

/** Категории доходов */
const INCOME_CATEGORIES = [
  { id: 'work',           icon: '💼', label: 'Работа' },
  { id: 'salary',         icon: '💰', label: 'Зарплата' },
  { id: 'gifts',          icon: '🎁', label: 'Подарки' },
  { id: 'investments',    icon: '📈', label: 'Инвестиции' },
  { id: 'other_income',   icon: '📦', label: 'Другое' },
];

/** Категории переводов */
const TRANSFER_CATEGORIES = [
  { id: 'transfer', icon: '🔄', label: 'Перевод' },
];

/** Объединённый словарь всех категорий для поиска по id */
const ALL_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
  ...TRANSFER_CATEGORIES,
];

/**
 * Найти данные категории по id
 * @param {string} id
 * @returns {{ id, icon, label }|null}
 */
function getCategoryById(id) {
  return ALL_CATEGORIES.find(c => c.id === id) || null;
}

// ========================================================
// УТИЛИТЫ
// ========================================================

/**
 * Форматировать число как рубли
 * @param {number} n
 * @returns {string}
 */
function formatMoney(n) {
  return '₽ ' + n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Названия месяцев (сокращённые, русский) */
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн',
                      'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

/**
 * Форматировать ISO-дату в "DD MMM" (русский)
 * @param {string} dateStr — 'YYYY-MM-DD'
 * @returns {string}
 */
function formatDate(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${parseInt(d)} ${MONTHS_SHORT[parseInt(m) - 1]}`;
}

/**
 * Форматировать ISO-дату в заголовок группы
 * @param {string} dateStr — 'YYYY-MM-DD'
 * @returns {string}
 */
function formatGroupHeader(dateStr) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (dateStr === todayStr) return 'Сегодня';
  if (dateStr === yesterdayStr) return 'Вчера';

  const [y, m, d] = dateStr.split('-');
  return `${parseInt(d)} ${MONTHS_SHORT[parseInt(m) - 1]} ${y}`;
}

/**
 * Получить строку вида 'YYYY-MM' из ISO-даты
 * @param {string} dateStr
 * @returns {string}
 */
function getYearMonth(dateStr) {
  return dateStr.slice(0, 7);
}

/**
 * Сгенерировать уникальный id транзакции
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Получить сегодняшнюю дату в формате 'YYYY-MM-DD'
 * @returns {string}
 */
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// ========================================================
// ТОСТЫ
// ========================================================

/**
 * Показать тост-уведомление
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 */
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  // Автоматически скрываем через 3 секунды
  setTimeout(() => {
    toast.classList.add('hiding');
    toast.addEventListener('animationend', () => toast.remove());
  }, 3000);
}

// ========================================================
// НАВИГАЦИЯ
// ========================================================

/** Текущий активный раздел */
let activeSection = 'dashboard';

/**
 * Переключиться на раздел
 * @param {string} sectionId — 'dashboard' | 'transactions' | 'analytics'
 */
function navigateTo(sectionId) {
  // Скрыть все секции
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

  // Показать нужную
  const section = document.getElementById(sectionId);
  if (section) section.classList.add('active');

  // Обновить активные кнопки в sidebar
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  // Обновить активные кнопки в bottom nav
  document.querySelectorAll('.bottom-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  activeSection = sectionId;

  // Обновить содержимое раздела при переходе
  if (sectionId === 'dashboard') {
    updateDashboard();
  } else if (sectionId === 'transactions') {
    renderTransactionsList();
  } else if (sectionId === 'analytics') {
    updateAnalytics();
  }
}

// ========================================================
// ТЕМА
// ========================================================

/** Переключить тему и сохранить в localStorage */
function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('financeflow_theme', next);
  updateThemeIcons(next);
}

/**
 * Обновить иконки кнопок темы
 * @param {string} theme — 'dark' | 'light'
 */
function updateThemeIcons(theme) {
  const icon = theme === 'dark' ? '🌙' : '☀️';
  document.querySelectorAll('.theme-toggle').forEach(btn => {
    btn.textContent = icon;
  });
  // Обновляем meta theme-color
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#1a1a2e' : '#f0f2f5');
  }
}

// ========================================================
// DASHBOARD
// ========================================================

/** Обновить Dashboard: баланс, диаграмма, список транзакций */
function updateDashboard() {
  // Баланс
  document.getElementById('balanceAmount').textContent = formatMoney(getBalance());
  document.getElementById('monthlyIncome').textContent = formatMoney(getMonthlyIncome());
  document.getElementById('monthlyExpenses').textContent = formatMoney(getMonthlyExpenses());

  // Круговая диаграмма (с защитой от ошибок загрузки Chart.js)
  try {
    updateDoughnutChart();
  } catch (err) {
    console.warn('Ошибка рендеринга диаграммы:', err);
  }

  // Список последних транзакций
  renderRecentTransactions();
}

/**
 * Обновить круговую диаграмму расходов по категориям за текущий месяц
 */
function updateDoughnutChart() {
  const ym = new Date().toISOString().slice(0, 7);
  const expenses = getTransactions().filter(
    tx => tx.type === 'expense' && tx.date.startsWith(ym)
  );

  const canvasWrapper = document.getElementById('doughnutSection');
  const emptyEl = document.getElementById('doughnutEmpty');
  const legendEl = document.getElementById('doughnutLegend');
  const chartWrapper = canvasWrapper.querySelector('.chart-wrapper');

  if (expenses.length === 0) {
    chartWrapper.style.display = 'none';
    legendEl.style.display = 'none';
    emptyEl.style.display = 'block';
    return;
  }

  chartWrapper.style.display = 'block';
  legendEl.style.display = 'flex';
  emptyEl.style.display = 'none';

  // Группировка по категориям
  const categoryMap = {};
  expenses.forEach(tx => {
    categoryMap[tx.category] = (categoryMap[tx.category] || 0) + tx.amount;
  });

  const total = Object.values(categoryMap).reduce((s, v) => s + v, 0);
  const labels = Object.keys(categoryMap);
  const values = labels.map(k => categoryMap[k]);

  renderDoughnutChart('doughnutChart', { labels: labels.map(id => {
    const cat = getCategoryById(id);
    return cat ? cat.label : id;
  }), values });

  // Легенда
  legendEl.innerHTML = labels.map((id, i) => {
    const cat = getCategoryById(id);
    const icon = cat ? cat.icon : '📦';
    const name = cat ? cat.label : id;
    const amount = values[i];
    const pct = total > 0 ? ((amount / total) * 100).toFixed(1) : '0.0';
    const color = getPaletteColor(i);
    return `
      <div class="legend-item">
        <span class="legend-dot" style="background:${color}"></span>
        <span class="legend-icon">${icon}</span>
        <span class="legend-name">${name}</span>
        <span class="legend-amount">${formatMoney(amount)}</span>
        <span class="legend-percent">${pct}%</span>
      </div>
    `;
  }).join('');
}

/**
 * Отрисовать список последних транзакций (7 штук) на Dashboard
 */
function renderRecentTransactions() {
  const container = document.getElementById('recentTransactions');
  const all = getTransactions()
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 7);

  if (all.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">💸</span>
        <p>Пока нет транзакций. Добавьте первую!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = all.map(tx => buildTransactionItem(tx)).join('');
  attachTransactionActions(container);
}

/**
 * Построить HTML одной транзакции
 * @param {Object} tx
 * @returns {string}
 */
function buildTransactionItem(tx) {
  const cat = getCategoryById(tx.category);
  const icon = cat ? cat.icon : '📦';
  const name = cat ? cat.label : tx.category;

  const badgeClass = `badge-${tx.type}`;
  const badgeText = tx.type === 'expense' ? 'Расход'
    : tx.type === 'income' ? 'Доход' : 'Перевод';

  const amountClass = tx.type === 'expense' ? 'expense'
    : tx.type === 'income' ? 'income' : 'transfer';
  const amountPrefix = tx.type === 'expense' ? '− ' : tx.type === 'income' ? '+ ' : '';

  return `
    <div class="tx-item" data-id="${tx.id}">
      <div class="tx-icon">${icon}</div>
      <div class="tx-info">
        <div class="tx-category">${name}${tx.comment ? ` · ${tx.comment}` : ''}</div>
        <div class="tx-meta">
          <span class="tx-date">${formatDate(tx.date)}</span>
          <span class="tx-badge ${badgeClass}">${badgeText}</span>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${amountClass}">${amountPrefix}${formatMoney(tx.amount)}</span>
        <div class="tx-actions">
          <button class="tx-btn btn-edit" data-id="${tx.id}" title="Редактировать">✏️</button>
          <button class="tx-btn btn-delete" data-id="${tx.id}" title="Удалить">🗑️</button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Привязать обработчики кнопок редактирования и удаления
 * @param {HTMLElement} container
 */
function attachTransactionActions(container) {
  container.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.id));
  });
  container.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => confirmDeleteTransaction(btn.dataset.id));
  });
}

// ========================================================
// МОДАЛЬНОЕ ОКНО
// ========================================================

/** Текущий тип транзакции в форме */
let currentType = 'expense';
/** Выбранная категория */
let selectedCategory = '';
/** ID редактируемой транзакции (null при добавлении) */
let editingId = null;

/**
 * Открыть модальное окно для добавления транзакции
 */
function openAddModal() {
  editingId = null;
  currentType = 'expense';
  selectedCategory = '';
  document.getElementById('modalTitle').textContent = 'Новая транзакция';
  document.getElementById('amountInput').value = '';
  document.getElementById('dateInput').value = todayISO();
  document.getElementById('commentInput').value = '';
  document.getElementById('saveBtn').disabled = true;
  setActiveTypeTab('expense');
  renderCategoryGrid('expense');
  openModal();
  // Автофокус на поле суммы
  setTimeout(() => document.getElementById('amountInput').focus(), 100);
}

/**
 * Открыть модальное окно для редактирования транзакции
 * @param {string} id
 */
function openEditModal(id) {
  const tx = getTransactions().find(t => t.id === id);
  if (!tx) return;

  editingId = id;
  currentType = tx.type;
  selectedCategory = tx.category;

  document.getElementById('modalTitle').textContent = 'Редактировать';
  document.getElementById('amountInput').value = tx.amount;
  document.getElementById('dateInput').value = tx.date;
  document.getElementById('commentInput').value = tx.comment || '';

  setActiveTypeTab(tx.type);
  renderCategoryGrid(tx.type, tx.category);
  validateSaveBtn();
  openModal();
}

/** Открыть модальное окно */
function openModal() {
  document.getElementById('modalOverlay').classList.add('open');
}

/** Закрыть модальное окно */
function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  editingId = null;
  selectedCategory = '';
}

/**
 * Подсветить активный таб типа транзакции
 * @param {string} type
 */
function setActiveTypeTab(type) {
  document.querySelectorAll('.type-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === type);
  });
}

/**
 * Отрисовать сетку категорий
 * @param {string} type — 'expense' | 'income' | 'transfer'
 * @param {string} [activeId] — выбранная категория
 */
function renderCategoryGrid(type, activeId = '') {
  const categories = type === 'expense' ? EXPENSE_CATEGORIES
    : type === 'income' ? INCOME_CATEGORIES
    : TRANSFER_CATEGORIES;

  const grid = document.getElementById('categoriesGrid');
  grid.innerHTML = categories.map(cat => `
    <button class="category-btn ${cat.id === activeId ? 'active' : ''}" data-cat="${cat.id}">
      <span class="cat-icon">${cat.icon}</span>
      <span>${cat.label}</span>
    </button>
  `).join('');

  // Обработчики выбора категории
  grid.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      grid.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedCategory = btn.dataset.cat;
      validateSaveBtn();
    });
  });
}

/**
 * Проверить валидность формы и включить/выключить кнопку «Сохранить»
 */
function validateSaveBtn() {
  const amount = parseFloat(document.getElementById('amountInput').value);
  const valid = amount > 0 && selectedCategory !== '';
  document.getElementById('saveBtn').disabled = !valid;
}

/**
 * Сохранить транзакцию (новая или обновление существующей)
 */
function saveForm() {
  const amount = parseFloat(document.getElementById('amountInput').value);
  const date = document.getElementById('dateInput').value || todayISO();
  const comment = document.getElementById('commentInput').value.trim();

  if (amount <= 0 || !selectedCategory) return;

  if (editingId) {
    // Обновление
    updateTransaction(editingId, {
      type: currentType,
      amount,
      category: selectedCategory,
      date,
      comment,
    });
    showToast('Транзакция обновлена', 'success');
  } else {
    // Создание новой
    const tx = {
      id: generateId(),
      type: currentType,
      amount,
      category: selectedCategory,
      date,
      comment,
      createdAt: Date.now(),
    };
    saveTransaction(tx);
    showToast('Транзакция добавлена', 'success');
  }

  closeModal();
  refreshCurrentSection();
}

/**
 * Обновить текущий активный раздел после изменения данных
 */
function refreshCurrentSection() {
  if (activeSection === 'dashboard') {
    updateDashboard();
  } else if (activeSection === 'transactions') {
    renderTransactionsList();
    updateDashboard(); // обновляем баланс в фоне
  } else if (activeSection === 'analytics') {
    updateAnalytics();
    updateDashboard();
  }
}

// ========================================================
// УДАЛЕНИЕ
// ========================================================

/** ID транзакции, ожидающей подтверждения удаления */
let pendingDeleteId = null;

/**
 * Показать диалог подтверждения удаления
 * @param {string} id
 */
function confirmDeleteTransaction(id) {
  pendingDeleteId = id;
  document.getElementById('confirmOverlay').classList.add('open');
}

/** Закрыть диалог подтверждения */
function closeConfirmDialog() {
  document.getElementById('confirmOverlay').classList.remove('open');
  pendingDeleteId = null;
}

/** Выполнить удаление транзакции после подтверждения */
function executeDelete() {
  if (!pendingDeleteId) return;
  deleteTransaction(pendingDeleteId);
  showToast('Транзакция удалена', 'error');
  closeConfirmDialog();
  refreshCurrentSection();
}

// ========================================================
// РАЗДЕЛ TRANSACTIONS
// ========================================================

/** Текущий фильтр периода */
let filterPeriod = 'all';
/** Текущий фильтр типа */
let filterType = 'all';
/** Текущий фильтр категории */
let filterCategory = 'all';
/** Строка поиска */
let filterSearch = '';

/**
 * Получить дату начала периода для фильтрации
 * @param {string} period — 'all' | 'week' | 'month' | 'year'
 * @returns {string|null} — ISO-дата или null
 */
function getPeriodStart(period) {
  if (period === 'all') return null;
  const now = new Date();
  if (period === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  }
  if (period === 'month') {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  }
  if (period === 'year') {
    const d = new Date(now);
    d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Фильтровать транзакции по текущим фильтрам
 * @returns {Array}
 */
function getFilteredTransactions() {
  const periodStart = getPeriodStart(filterPeriod);
  return getTransactions()
    .filter(tx => {
      if (periodStart && tx.date < periodStart) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
      if (filterSearch) {
        const q = filterSearch.toLowerCase();
        if (!(tx.comment || '').toLowerCase().includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/**
 * Обновить выпадающий список категорий в фильтрах
 */
function updateCategoryFilterOptions() {
  const all = getTransactions();
  const uniqueIds = [...new Set(all.map(tx => tx.category))];
  const select = document.getElementById('categoryFilter');
  const current = select.value;

  select.innerHTML = '<option value="all">Все категории</option>';
  uniqueIds.forEach(id => {
    const cat = getCategoryById(id);
    const label = cat ? `${cat.icon} ${cat.label}` : id;
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = label;
    select.appendChild(opt);
  });

  // Восстановить выбранное значение, если оно ещё существует
  if ([...select.options].some(o => o.value === current)) {
    select.value = current;
  } else {
    select.value = 'all';
    filterCategory = 'all';
  }
}

/**
 * Отрисовать список транзакций с группировкой по датам
 */
function renderTransactionsList() {
  updateCategoryFilterOptions();

  const filtered = getFilteredTransactions();
  const container = document.getElementById('transactionsList');

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <span class="empty-icon">🔍</span>
          <p>Ничего не найдено. Попробуйте изменить фильтры.</p>
        </div>
      </div>
    `;
    return;
  }

  // Группировка по дате
  const groups = {};
  filtered.forEach(tx => {
    if (!groups[tx.date]) groups[tx.date] = [];
    groups[tx.date].push(tx);
  });

  const html = Object.entries(groups)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => `
      <div class="date-group-header">${formatGroupHeader(date)}</div>
      <div class="card" style="padding: 12px 16px; margin-bottom: 8px;">
        <div class="transactions-list">
          ${items.map(tx => buildTransactionItem(tx)).join('')}
        </div>
      </div>
    `).join('');

  container.innerHTML = html;
  attachTransactionActions(container);
}

// ========================================================
// РАЗДЕЛ ANALYTICS
// ========================================================

/** Текущий период аналитики (соответствует первому активному табу в HTML) */
let analyticsPeriod = 'week';

/**
 * Получить транзакции за выбранный период аналитики
 * @returns {Array}
 */
function getAnalyticsTransactions() {
  const now = new Date();
  let start;

  if (analyticsPeriod === 'week') {
    start = new Date(now);
    start.setDate(start.getDate() - 7);
  } else if (analyticsPeriod === 'month') {
    start = new Date(now);
    start.setMonth(start.getMonth() - 1);
  } else {
    start = new Date(now);
    start.setFullYear(start.getFullYear() - 1);
  }

  const startStr = start.toISOString().slice(0, 10);
  return getTransactions().filter(tx => tx.type === 'expense' && tx.date >= startStr);
}

/**
 * Обновить раздел аналитики
 */
function updateAnalytics() {
  const expenses = getAnalyticsTransactions();
  try {
    updateBarChart(expenses);
  } catch (err) {
    console.warn('Ошибка рендеринга столбчатой диаграммы:', err);
  }
  updateAnalyticsTable(expenses);
}

/**
 * Обновить столбчатую диаграмму
 * @param {Array} expenses
 */
function updateBarChart(expenses) {
  const emptyEl = document.getElementById('barChartEmpty');
  const canvasWrapper = document.querySelector('#analytics .chart-card .chart-wrapper');

  if (expenses.length === 0) {
    if (canvasWrapper) canvasWrapper.style.display = 'none';
    emptyEl.style.display = 'block';
    return;
  }

  if (canvasWrapper) canvasWrapper.style.display = 'block';
  emptyEl.style.display = 'none';

  // Группировка по месяцам
  const monthMap = {};
  expenses.forEach(tx => {
    const ym = getYearMonth(tx.date);
    monthMap[ym] = (monthMap[ym] || 0) + tx.amount;
  });

  const sorted = Object.entries(monthMap).sort(([a], [b]) => a.localeCompare(b));
  const labels = sorted.map(([ym]) => {
    const [y, m] = ym.split('-');
    return `${MONTHS_SHORT[parseInt(m) - 1]} ${y}`;
  });
  const values = sorted.map(([, v]) => v);

  renderBarChart('barChart', labels, values);
}

/**
 * Обновить таблицу по категориям
 * @param {Array} expenses
 */
function updateAnalyticsTable(expenses) {
  const container = document.getElementById('analyticsTable');

  if (expenses.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📊</span>
        <p>Нет данных за выбранный период</p>
      </div>
    `;
    return;
  }

  const total = expenses.reduce((s, tx) => s + tx.amount, 0);

  // Группировка по категориям
  const catMap = {};
  expenses.forEach(tx => {
    catMap[tx.category] = (catMap[tx.category] || 0) + tx.amount;
  });

  const sorted = Object.entries(catMap).sort(([, a], [, b]) => b - a);

  container.innerHTML = `
    <div class="analytics-table">
      ${sorted.map(([id, amount]) => {
        const cat = getCategoryById(id);
        const icon = cat ? cat.icon : '📦';
        const name = cat ? cat.label : id;
        const pct = total > 0 ? ((amount / total) * 100).toFixed(1) : '0.0';
        return `
          <div class="analytics-row">
            <div class="analytics-icon">${icon}</div>
            <div class="analytics-name">${name}</div>
            <div class="analytics-right">
              <span class="analytics-amount">${formatMoney(amount)}</span>
              <span class="analytics-percent">${pct}%</span>
              <div class="progress-bar-wrap">
                <div class="progress-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ========================================================
// ИНИЦИАЛИЗАЦИЯ
// ========================================================

/** Инициализировать приложение при загрузке страницы */
function init() {
  // Применить сохранённую тему
  const savedTheme = localStorage.getItem('financeflow_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);

  // Навигация: sidebar кнопки
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.section));
  });

  // Навигация: bottom nav кнопки
  document.querySelectorAll('.bottom-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.section));
  });

  // Переключатели темы
  document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('themeToggleMobile')?.addEventListener('click', toggleTheme);

  // FAB — открыть модал
  document.getElementById('fabBtn').addEventListener('click', openAddModal);

  // Закрыть модал по крестику
  document.getElementById('modalClose').addEventListener('click', closeModal);

  // Закрыть модал по клику на оверлей (не на сам модал)
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });

  // Табы типа транзакции
  document.querySelectorAll('.type-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      currentType = btn.dataset.type;
      selectedCategory = '';
      setActiveTypeTab(currentType);
      renderCategoryGrid(currentType);
      validateSaveBtn();
    });
  });

  // Поле суммы — валидация
  document.getElementById('amountInput').addEventListener('input', validateSaveBtn);

  // Кнопка «Сохранить»
  document.getElementById('saveBtn').addEventListener('click', saveForm);

  // Диалог удаления
  document.getElementById('confirmDelete').addEventListener('click', executeDelete);
  document.getElementById('confirmCancel').addEventListener('click', closeConfirmDialog);
  document.getElementById('confirmOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('confirmOverlay')) closeConfirmDialog();
  });

  // Фильтры Transactions
  document.querySelectorAll('#periodFilter .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#periodFilter .tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterPeriod = btn.dataset.period;
      renderTransactionsList();
    });
  });

  document.querySelectorAll('#typeFilter .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#typeFilter .tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterType = btn.dataset.type;
      renderTransactionsList();
    });
  });

  document.getElementById('categoryFilter').addEventListener('change', e => {
    filterCategory = e.target.value;
    renderTransactionsList();
  });

  document.getElementById('searchFilter').addEventListener('input', e => {
    filterSearch = e.target.value;
    renderTransactionsList();
  });

  // Фильтры Analytics
  document.querySelectorAll('#analyticsFilter .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#analyticsFilter .tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      analyticsPeriod = btn.dataset.analytics;
      updateAnalytics();
    });
  });

  // Экспорт
  document.getElementById('exportCSV').addEventListener('click', () => {
    exportToCSV(getTransactions());
    showToast('Экспорт в CSV выполнен', 'info');
  });

  document.getElementById('exportJSON').addEventListener('click', () => {
    exportToJSON(getTransactions());
    showToast('Экспорт в JSON выполнен', 'info');
  });

  // Показать Dashboard по умолчанию
  navigateTo('dashboard');
}

// Запускаем приложение когда DOM готов
document.addEventListener('DOMContentLoaded', init);
