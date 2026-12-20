const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Inicializa a contagem regressiva até a data do evento
 * e atualiza a barra de progresso gestacional da Ficha da Player 3.
 * @param {string} targetDateISO - Data ISO do Chá de Bebê (ex.: '2027-02-13T15:00:00-03:00').
 * @param {{ startISO: string, dppISO: string, totalWeeks?: number }} [gestationConfig] - Configuração da gestação.
 * @returns {number} ID do intervalo criado.
 */
export function initCountdown(targetDateISO, gestationConfig) {
  const daysEl = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');
  const progressFillEl = document.getElementById('p3-progress-fill');
  const progressLabelEl = document.getElementById('p3-progress-label');
  const progressPctEl = document.getElementById('p3-progress-pct');
  const progressBarEl = document.getElementById('p3-progress-bar');

  if (!daysEl || !hoursEl || !minsEl || !secsEl) return -1;

  const targetTime = new Date(targetDateISO).getTime();
  const gestationStart = gestationConfig?.startISO
    ? new Date(gestationConfig.startISO).getTime()
    : NaN;
  const gestationDpp = gestationConfig?.dppISO
    ? new Date(gestationConfig.dppISO).getTime()
    : NaN;
  const totalWeeks = Number(gestationConfig?.totalWeeks) || 40;

  function renderGestationProgress(now) {
    if (!progressFillEl || !progressPctEl) return;
    if (Number.isNaN(gestationStart) || Number.isNaN(gestationDpp)) return;

    const totalDays = Math.max(1, (gestationDpp - gestationStart) / DAY_MS);
    const elapsedDays = Math.max(0, (now - gestationStart) / DAY_MS);
    const currentWeeks = Math.min(totalWeeks, Math.max(1, Math.floor(elapsedDays / 7)));
    const rawPct = Math.round((elapsedDays / totalDays) * 100);
    const pct = now >= gestationDpp ? 100 : Math.min(99, Math.max(1, rawPct));

    progressFillEl.style.width = `${pct}%`;
    progressPctEl.textContent = pct >= 100 ? '100% ★ READY!' : `${pct}%`;
    if (progressLabelEl) {
      progressLabelEl.textContent =
        pct >= 100
          ? 'Player 3 pronta para nascer! ♥'
          : `Loading Player 3 • ${currentWeeks} semanas`;
    }
    progressBarEl?.setAttribute('aria-valuenow', String(pct));
  }

  function render() {
    const now = Date.now();
    const diff = targetTime - now;

    renderGestationProgress(now);

    if (Number.isNaN(targetTime) || diff <= 0) {
      daysEl.textContent = '00';
      hoursEl.textContent = '00';
      minsEl.textContent = '00';
      secsEl.textContent = '00';
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    daysEl.textContent = String(days).padStart(2, '0');
    hoursEl.textContent = String(hours).padStart(2, '0');
    minsEl.textContent = String(mins).padStart(2, '0');
    secsEl.textContent = String(secs).padStart(2, '0');
  }

  render();
  return window.setInterval(render, 1000);
}
