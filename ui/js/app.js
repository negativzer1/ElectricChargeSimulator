// js/app.js
(() => {
  const form = document.getElementById('simulation-form');
  const btnCalc = document.getElementById('btn-calculate');
  const btnReset = document.getElementById('btn-reset');
  const useTestData = document.getElementById('use-test-data'); // Вернет null, так как в HTML её нет
  const errorBox = document.getElementById('error-message');
  const canvas = document.getElementById('trajectory-canvas');
  const energyDiv = 'energy-chart';

  // Храним "слепок" последних успешно рассчитанных данных
  let lastCalculatedState = null;

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function clearError() {
    errorBox.textContent = '';
    errorBox.hidden = true;
  }

  // Строгая проверка числа: разрешает минус, точку и экспоненту (e/E), но блокирует мусор
  function parseStrictNumber(value, fieldName, allowNegative = true) {
    const str = String(value).trim();

    const numberRegex = allowNegative
      ? /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/
      : /^\+?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

    if (!numberRegex.test(str)) {
      throw new Error(
        `Поле "${fieldName}" содержит недопустимые символы или имеет неверный формат. Используйте точку (.) и букву E для экспоненты.`,
      );
    }

    const num = Number(str);
    if (!Number.isFinite(num)) {
      throw new Error(`Поле "${fieldName}" должно быть конечным числом (без Infinity).`);
    }
    return num;
  }

  // Получаем строковое представление текущих данных формы для сравнения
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

  // Проверяем, изменились ли данные, и меняем текст кнопки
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

    // Читаем значения в тех единицах, которые видит пользователь
    const massGrams = parseStrictNumber(fd.get('mass'), 'Масса', false);
    const q1Micro = parseStrictNumber(fd.get('q1'), 'Заряд 1');
    const q2Micro = parseStrictNumber(fd.get('q2'), 'Заряд 2');
    const initialX = parseStrictNumber(fd.get('initialX'), 'Начальная координата X');
    const initialY = parseStrictNumber(fd.get('initialY'), 'Начальная координата Y');
    const initialVx = parseStrictNumber(fd.get('initialVx'), 'Начальная скорость X');
    const initialVy = parseStrictNumber(fd.get('initialVy'), 'Начальная скорость Y');
    const duration = parseStrictNumber(fd.get('duration'), 'Время моделирования', false);
    const steps = parseStrictNumber(fd.get('stepsPerCharacteristicTime'), 'Шагов', false);

    if (!Number.isInteger(steps) || steps <= 0) {
      throw new Error('"Шагов на характерное время" — целое положительное число.');
    }
    if (massGrams <= 0) {
      throw new Error('Масса должна быть строго больше нуля.');
    }
    if (duration <= 0) {
      throw new Error('Время моделирования должно быть больше нуля.');
    }

    // ПЕРЕВОД В СИ ДЛЯ СЕРВЕРА
    return {
      mass: massGrams * 1e-3, // граммы -> кг
      q1: q1Micro * 1e-6, // мкКл -> Кл
      q2: q2Micro * 1e-6, // мкКл -> Кл
      initialX,
      initialY,
      initialVx,
      initialVy,
      duration,
      stepsPerCharacteristicTime: steps,
      maxSteps: 10000, // Ограничиваем для UI, чтобы сервер отвечал моментально
    };
  }

  function fillResults(data, payload) {
    document.getElementById('res-points').textContent = data.points.length;
    document.getElementById('res-duration').textContent = payload.duration;
    document.getElementById('res-timestep').textContent = data.timeStep.toExponential(2);
    document.getElementById('res-initenergy').textContent = data.initialEnergy.toExponential(3);
    document.getElementById('res-maxerror').textContent = data.maxRelativeEnergyError.toExponential(2);
  }

  async function runCalculation() {
    clearError();
    btnCalc.disabled = true;
    btnCalc.textContent = 'Расчёт…';

    try {
      const payload = readForm();

      // Если галочка тестового JSON когда-нибудь вернется, этот код сработает
      const data = useTestData?.checked ? await loadExampleResponse() : await calculateSimulation(payload);

      drawTrajectory(canvas, data.points, { q1: payload.q1, q2: payload.q2 });

      // Передаем начальную энергию третьим аргументом для красивого заголовка
      drawEnergyChart(energyDiv, data.points, data.initialEnergy);

      fillResults(data, payload);

      // РАСЧЕТ УСПЕШЕН! Запоминаем "слепок" данных
      lastCalculatedState = getFormStateString();
    } catch (e) {
      showError(e.message || 'Неизвестная ошибка');
    } finally {
      btnCalc.disabled = false;
      // Восстанавливаем текст в зависимости от того, совпадают ли данные с последним расчетом
      updateButtonState();
    }
  }

  function resetAll() {
    form.reset();
    clearError();
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    clearEnergyChart(energyDiv);

    ['res-points', 'res-duration', 'res-timestep', 'res-initenergy', 'res-maxerror'].forEach((id) => {
      document.getElementById(id).textContent = '—';
    });

    // Сбрасываем "слепок", чтобы кнопка снова стала "Рассчитать"
    lastCalculatedState = null;
    updateButtonState();
  }

  // Слушаем каждое нажатие клавиши в полях формы
  form.addEventListener('input', updateButtonState);

  // Оператор void нужен, чтобы Biome не ругался на "висящий" Promise
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void runCalculation();
  });

  btnReset.addEventListener('click', resetAll);
})();
