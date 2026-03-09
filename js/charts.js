/**
 * charts.js — Диаграммы на основе Chart.js
 * Экспортирует renderDoughnutChart и renderBarChart
 */

// Цветовая палитра для категорий
const PALETTE = [
  '#e94560', '#00b894', '#6c5ce7', '#fdcb6e',
  '#0984e3', '#e17055', '#00cec9', '#fd79a8',
  '#55efc4', '#a29bfe', '#fab1a0', '#74b9ff',
];

// Хранилище экземпляров Chart.js, чтобы уничтожать перед перерисовкой
const chartInstances = {};

/**
 * Получить или создать экземпляр Chart.js для canvas
 * Уничтожает предыдущий экземпляр перед созданием нового
 * @param {string} canvasId
 * @param {Object} config — конфигурация Chart.js
 * @returns {Chart}
 */
function createChart(canvasId, config) {
  // Проверяем, загружена ли библиотека Chart.js
  if (typeof Chart === 'undefined') {
    console.warn('Chart.js не загружен. Диаграммы недоступны.');
    return null;
  }
  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const chart = new Chart(canvas, config);
  chartInstances[canvasId] = chart;
  return chart;
}

/**
 * Отрисовать круговую диаграмму (Doughnut) расходов по категориям
 * @param {string} canvasId
 * @param {Object} data — { labels: string[], values: number[] }
 * @returns {Chart|null}
 */
export function renderDoughnutChart(canvasId, data) {
  const { labels, values } = data;
  const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);

  return createChart(canvasId, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderColor: 'transparent',
        borderWidth: 0,
        hoverOffset: 8,
      }],
    },
    options: {
      cutout: '65%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ₽ ${ctx.parsed.toLocaleString('ru-RU', { minimumFractionDigits: 2 })}`,
          },
        },
      },
      responsive: true,
      maintainAspectRatio: true,
    },
  });
}

/**
 * Отрисовать столбчатую диаграмму (Bar) расходов по периодам
 * @param {string} canvasId
 * @param {string[]} labels — подписи по оси X
 * @param {number[]} data — данные
 * @returns {Chart|null}
 */
export function renderBarChart(canvasId, labels, data) {
  return createChart(canvasId, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Расходы ₽',
        data,
        backgroundColor: PALETTE[0],
        borderRadius: 8,
        borderSkipped: false,
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ₽ ${ctx.parsed.y.toLocaleString('ru-RU', { minimumFractionDigits: 2 })}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: getComputedStyle(document.documentElement)
              .getPropertyValue('--text-secondary').trim() || '#a0a0b0',
          },
        },
        y: {
          grid: {
            color: 'rgba(255,255,255,0.06)',
          },
          ticks: {
            color: getComputedStyle(document.documentElement)
              .getPropertyValue('--text-secondary').trim() || '#a0a0b0',
            callback: v => `₽${v.toLocaleString('ru-RU')}`,
          },
        },
      },
      responsive: true,
      maintainAspectRatio: true,
    },
  });
}

/**
 * Получить цвет из палитры по индексу
 * @param {number} index
 * @returns {string}
 */
export function getPaletteColor(index) {
  return PALETTE[index % PALETTE.length];
}
