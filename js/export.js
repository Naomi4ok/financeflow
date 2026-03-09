/**
 * export.js — Экспорт транзакций в CSV и JSON
 */

/**
 * Инициировать скачивание файла через браузер
 * @param {string} content — содержимое файла
 * @param {string} filename — имя файла
 * @param {string} mimeType — MIME-тип
 */
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Экранировать значение для CSV (оборачивает в кавычки при необходимости)
 * @param {*} value
 * @returns {string}
 */
function escapeCSV(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Экспорт списка транзакций в CSV
 * Файл: financeflow-export.csv
 * @param {Array} transactions
 */
export function exportToCSV(transactions) {
  const header = 'ID,Тип,Сумма,Категория,Дата,Комментарий';
  const rows = transactions.map(tx => [
    escapeCSV(tx.id),
    escapeCSV(tx.type),
    escapeCSV(tx.amount),
    escapeCSV(tx.category),
    escapeCSV(tx.date),
    escapeCSV(tx.comment),
  ].join(','));

  const csv = [header, ...rows].join('\n');
  downloadFile('\uFEFF' + csv, 'financeflow-export.csv', 'text/csv;charset=utf-8;');
}

/**
 * Экспорт списка транзакций в JSON
 * Файл: financeflow-export.json
 * @param {Array} transactions
 */
export function exportToJSON(transactions) {
  const json = JSON.stringify(transactions, null, 2);
  downloadFile(json, 'financeflow-export.json', 'application/json');
}
