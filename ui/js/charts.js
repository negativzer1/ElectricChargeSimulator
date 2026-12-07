// js/charts.js
function drawEnergyChart(containerId, allPoints, initialEnergy, currentIndex = -1) {
  // Если передан индекс, берем часть данных
  const points = currentIndex === -1 ? allPoints : allPoints.slice(0, currentIndex + 1);

  const x = points.map((p) => p.time);
  const kinetic = points.map((p) => p.kineticEnergy);
  const potential = points.map((p) => p.potentialEnergy);

  const energyStr = initialEnergy.toExponential(2).replace('e', ' × 10^') + ' Дж';
  const titleText = `<b>E = K + U</b> = ${energyStr}`;

  // Рассчитываем фиксированные границы по ВСЕМУ массиву
  const maxTime = allPoints[allPoints.length - 1].time;
  const maxEnergy = Math.max(...allPoints.map((p) => Math.max(p.kineticEnergy, p.potentialEnergy))) * 1.1;
  const minEnergy = Math.min(...allPoints.map((p) => Math.min(p.kineticEnergy, p.potentialEnergy))) * 0.9;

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
      margin: { t: 60, r: 20, b: 100, l: 100 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { color: '#94a3b8' },
      xaxis: {
        title: { text: 'Время, с', standoff: 15 },
        automargin: true,
        gridcolor: '#1e293b',
        zerolinecolor: '#1e293b',
        range: [0, maxTime], // Фиксируем ось X
      },
      yaxis: {
        title: { text: 'Энергия, Дж', standoff: 15 },
        tickformat: '.2e',
        exponentformat: 'e',
        automargin: true,
        gridcolor: '#1e293b',
        zerolinecolor: '#1e293b',
        range: [minEnergy, maxEnergy], // Фиксируем ось Y
      },
      legend: { orientation: 'h', y: -0.4, x: 0.5, xanchor: 'center' },
    },
    { responsive: true },
  );
}

function clearEnergyChart(containerId) {
  Plotly.purge(containerId);
}
