// js/charts.js
function drawEnergyChart(containerId, points, initialEnergy) {
  const x = points.map((p) => p.time);
  const kinetic = points.map((p) => p.kineticEnergy);
  const potential = points.map((p) => p.potentialEnergy);

  // Форматируем начальную энергию для красивого заголовка
  const energyStr = initialEnergy.toExponential(2).replace('e', ' × 10^') + ' Дж';
  const titleText = `<b>E = K + U</b> = ${energyStr}`;

  Plotly.react(
    containerId,
    [
      {
        x,
        y: kinetic,
        type: 'scatter',
        mode: 'lines',
        name: 'Кинетическая (K)',
        line: { color: '#1e88e5', dash: 'dot', width: 2 },
      },
      {
        x,
        y: potential,
        type: 'scatter',
        mode: 'lines',
        name: 'Потенциальная (U)',
        line: { color: '#e53935', dash: 'dot', width: 2 },
      },
    ],
    {
      title: {
        text: titleText,
        font: { size: 14, color: '#e2e8f0', family: 'Inter, sans-serif' },
        x: 0.5,
        xanchor: 'center',
      },
      // Увеличили нижний отступ (b) до 100, чтобы легенде и оси хватило места
      margin: { t: 60, r: 20, b: 100, l: 100 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { color: '#94a3b8' },
      xaxis: {
        title: {
          text: 'Время, с',
          standoff: 15, // Отодвигаем подпись оси от цифр
        },
        automargin: true,
        gridcolor: '#1e293b',
        zerolinecolor: '#1e293b',
      },
      yaxis: {
        title: {
          text: 'Энергия, Дж',
          standoff: 15, // Отодвигаем подпись оси от цифр
        },
        tickformat: '.2e',
        exponentformat: 'e',
        automargin: true,
        gridcolor: '#1e293b',
        zerolinecolor: '#1e293b',
      },
      legend: {
        orientation: 'h',
        y: -0.4, // Опускаем легенду еще ниже
        x: 0.5,
        xanchor: 'center',
      },
    },
    { responsive: true },
  );
}

function clearEnergyChart(containerId) {
  Plotly.purge(containerId);
}
