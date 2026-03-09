/**
 * storage.js — Работа с данными в localStorage
 * Все транзакции хранятся в ключе 'financeflow_transactions'
 */

const STORAGE_KEY = 'financeflow_transactions';

/**
 * Получить все транзакции из localStorage
 * @returns {Array} массив транзакций
 */
export function getTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Сохранить массив транзакций в localStorage
 * @param {Array} transactions
 */
function persistTransactions(transactions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

/**
 * Добавить транзакцию в хранилище
 * @param {Object} tx — объект транзакции
 */
export function saveTransaction(tx) {
  const transactions = getTransactions();
  transactions.push(tx);
  persistTransactions(transactions);
}

/**
 * Удалить транзакцию по id
 * @param {string} id
 */
export function deleteTransaction(id) {
  const transactions = getTransactions().filter(tx => tx.id !== id);
  persistTransactions(transactions);
}

/**
 * Обновить поля транзакции
 * @param {string} id
 * @param {Object} data — поля для обновления
 */
export function updateTransaction(id, data) {
  const transactions = getTransactions().map(tx =>
    tx.id === id ? { ...tx, ...data } : tx
  );
  persistTransactions(transactions);
}

/**
 * Вычислить текущий баланс (доходы - расходы, переводы не учитываются)
 * @returns {number}
 */
export function getBalance() {
  return getTransactions().reduce((sum, tx) => {
    if (tx.type === 'income')  return sum + tx.amount;
    if (tx.type === 'expense') return sum - tx.amount;
    return sum; // transfer не влияет на баланс
  }, 0);
}

/**
 * Получить текущий год и месяц в формате 'YYYY-MM'
 * @returns {string}
 */
function currentYearMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Сумма доходов за текущий месяц
 * @returns {number}
 */
export function getMonthlyIncome() {
  const ym = currentYearMonth();
  return getTransactions()
    .filter(tx => tx.type === 'income' && tx.date.startsWith(ym))
    .reduce((sum, tx) => sum + tx.amount, 0);
}

/**
 * Сумма расходов за текущий месяц
 * @returns {number}
 */
export function getMonthlyExpenses() {
  const ym = currentYearMonth();
  return getTransactions()
    .filter(tx => tx.type === 'expense' && tx.date.startsWith(ym))
    .reduce((sum, tx) => sum + tx.amount, 0);
}
