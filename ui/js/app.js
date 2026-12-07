// js/app.js
(() => {
  const form = document.getElementById('simulation-form');
  const btnCalc = document.getElementById('btn-calculate');
  const btnReset = document.getElementById('btn-reset');
  const useTestData = document.getElementById('use-test-data');
  const errorBox = document.getElementById('error-message');
  const canvas = document.getElementById('trajectory-canvas');
  const energyDiv = 'energy-chart';

  // Элементы управления анимацией
  const btnPlayPause = document.getElementById('btn-play-pause');
  const btnRestartAnim = document.getElementById('btn-restart-anim');
  const animSpeedSelect = document.getElementById('anim-speed');
  const iconPause = document.getElementById('icon-pause');
  const iconPlay = document.getElementById('icon-play');

  let lastCalculatedState = null;

  // --- СОСТОЯНИЕ АНИМАЦИИ ---
  let animationId = null;
  let isPaused = false;
  let animationSpeed = 1;
  let baseDurationMs = 0;
  let startTime = 0;
  let elapsedOffset = 0;
  let currentData = null;
  let currentPayload = null;

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function clearError() {
    errorBox.textContent = '';
    errorBox.hidden = true;
  }

  function parseStrictNumber(value, fieldName, allowNegative = true) {
    const str = String(value).trim();
    const numberRegex = allowNegative
      ? /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/
      : /^\+?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
    if (!numberRegex.test(str)) {
      throw new Error(`Поле "${fieldName}" содержит недопустимые символы.`);
    }
    const num = Number(str);
    if (!Number.isFinite(num)) {
      throw new Error(`Поле "${fieldName}" должно быть конечным числом.`);
    }
    return num;
  }

  function getFormStateString() {
    const fd = new FormData(form);
    const fields = [
      'mass',
      'q1',
      'q2',
      'initialX',
      'initialY',
      'initialVx',
      'initialVy',
      'duration',
      'stepsPerCharacteristicTime',
    ];
    return fields.map((f) => String(fd.get(f)).trim()).join('|');
  }

  function updateButtonState() {
    const currentState = getFormStateString();
    if (currentState === lastCalculatedState) {
      btnCalc.textContent = 'Повторить расчёт';
    } else {
      btnCalc.textContent = 'Рассчитать';
    }
  }

  function readForm() {
    const fd = new FormData(form);
    const massGrams = parseStrictNumber(fd.get('mass'), 'Масса', false);
    const q1Micro = parseStrictNumber(fd.get('q1'), 'Заряд 1');
    const q2Micro = parseStrictNumber(fd.get('q2'), 'Заряд 2');
    const initialX = parseStrictNumber(fd.get('initialX'), 'Начальная координата X');
    const initialY = parseStrictNumber(fd.get('initialY'), 'Начальная координата Y');
    const initialVx = parseStrictNumber(fd.get('initialVx'), 'Начальная скорость X');
    const initialVy = parseStrictNumber(fd.get('initialVy'), 'Начальная скорость Y');
    const duration = parseStrictNumber(fd.get('duration'), 'Время моделирования', false);
    const steps = parseStrictNumber(fd.get('stepsPerCharacteristicTime'), 'Шагов', false);

    if (!Number.isInteger(steps) || steps <= 0) throw new Error('"Шагов" — целое положительное число.');
    if (massGrams <= 0) throw new Error('Масса должна быть больше нуля.');
    if (duration <= 0) throw new Error('Время моделирования должно быть больше нуля.');

    return {
      mass: massGrams * 1e-3,
      q1: q1Micro * 1e-6,
      q2: q2Micro * 1e-6,
      initialX,
      initialY,
      initialVx,
      initialVy,
      duration,
      stepsPerCharacteristicTime: steps,
      maxSteps: 10000,
    };
  }

  function fillResults(data, payload) {
    document.getElementById('res-points').textContent = data.points.length;
    document.getElementById('res-duration').textContent = payload.duration;
    document.getElementById('res-timestep').textContent = data.timeStep.toExponential(2);
    document.getElementById('res-initenergy').textContent = data.initialEnergy.toExponential(3);
    document.getElementById('res-maxerror').textContent = data.maxRelativeEnergyError.toExponential(2);
  }

  // --- АНИМАЦИЯ ---
  function updatePlayPauseIcon() {
    if (isPaused) {
      iconPause.style.display = 'none';
      iconPlay.style.display = 'block';
    } else {
      iconPause.style.display = 'block';
      iconPlay.style.display = 'none';
    }
  }

  function frame(currentTime) {
    if (isPaused) return;

    const totalPoints = currentData.points.length;
    const currentDurationMs = baseDurationMs / animationSpeed;

    // Время, прошедшее с учетом пауз
    const elapsed = elapsedOffset + (currentTime - startTime);
    let progress = elapsed / currentDurationMs;
    if (progress >= 1) progress = 1;

    const currentIndex = Math.min(Math.floor(progress * totalPoints), totalPoints - 1);

    drawTrajectory(canvas, currentData.points, { q1: currentPayload.q1, q2: currentPayload.q2 }, currentIndex);
    drawEnergyChart(energyDiv, currentData.points, currentData.initialEnergy, currentIndex);

    if (progress < 1) {
      animationId = requestAnimationFrame(frame);
    } else {
      animationId = null;
      isPaused = true; // По завершении останавливаемся
      updatePlayPauseIcon();
    }
  }

  function startAnimation(resume = false) {
    if (animationId) cancelAnimationFrame(animationId);

    if (!resume) {
      elapsedOffset = 0;
      isPaused = false;
      updatePlayPauseIcon();
    }

    startTime = performance.now();
    animationId = requestAnimationFrame(frame);
  }

  function stopAnimation() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  // Слушатели для кнопок анимации
  btnPlayPause.addEventListener('click', () => {
    if (!currentData) return;

    if (isPaused) {
      // Продолжаем с того же места
      isPaused = false;
      startAnimation(true);
    } else {
      // Ставим на паузу
      isPaused = true;
      elapsedOffset += performance.now() - startTime;
      stopAnimation();
    }
    updatePlayPauseIcon();
  });

  btnRestartAnim.addEventListener('click', () => {
    if (!currentData) return;
    startAnimation(false);
  });

  animSpeedSelect.addEventListener('change', (e) => {
    const newSpeed = Number(e.target.value);

    if (currentData && !isPaused) {
      // Пересчитываем прошедшее время, чтобы анимация не прыгала при смене скорости
      const currentDurationMs = baseDurationMs / animationSpeed;
      const elapsed = elapsedOffset + (performance.now() - startTime);
      const currentProgress = elapsed / currentDurationMs;

      animationSpeed = newSpeed;
      const newDurationMs = baseDurationMs / animationSpeed;

      // Обновляем смещение и время старта
      elapsedOffset = currentProgress * newDurationMs;
      startTime = performance.now();
    } else {
      animationSpeed = newSpeed;
    }
  });

  async function runCalculation() {
    clearError();
    btnCalc.disabled = true;
    btnCalc.textContent = 'Расчёт…';

    // Останавливаем предыдущую анимацию
    stopAnimation();
    isPaused = false;
    updatePlayPauseIcon();
    btnPlayPause.disabled = true;
    btnRestartAnim.disabled = true;
    animSpeedSelect.disabled = true;

    try {
      const payload = readForm();
      const data = useTestData?.checked ? await loadExampleResponse() : await calculateSimulation(payload);

      fillResults(data, payload);

      currentData = data;
      currentPayload = payload;
      baseDurationMs = payload.duration * 1000;
      animationSpeed = Number(animSpeedSelect.value);

      // Включаем кнопки
      btnPlayPause.disabled = false;
      btnRestartAnim.disabled = false;
      animSpeedSelect.disabled = false;

      // Автоматически запускаем анимацию
      startAnimation(false);

      lastCalculatedState = getFormStateString();
      btnCalc.disabled = false;
      updateButtonState();
    } catch (e) {
      showError(e.message || 'Неизвестная ошибка');
      btnCalc.disabled = false;
      updateButtonState();
    }
  }

  function resetAll() {
    stopAnimation();
    isPaused = false;
    updatePlayPauseIcon();
    currentData = null;
    currentPayload = null;

    btnPlayPause.disabled = true;
    btnRestartAnim.disabled = true;
    animSpeedSelect.disabled = true;

    form.reset();
    clearError();
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    clearEnergyChart(energyDiv);

    ['res-points', 'res-duration', 'res-timestep', 'res-initenergy', 'res-maxerror'].forEach((id) => {
      document.getElementById(id).textContent = '—';
    });

    lastCalculatedState = null;
    updateButtonState();
    btnCalc.disabled = false;
  }

  form.addEventListener('input', updateButtonState);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void runCalculation();
  });

  btnReset.addEventListener('click', resetAll);
})();
