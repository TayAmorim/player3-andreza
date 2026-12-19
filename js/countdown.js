/**
 * Inicializa a contagem regressiva até a data do evento.
 * @param {string} targetDateISO - Data ISO com fuso horário (ex.: '2027-02-13T16:30:00-03:00').
 * @returns {number} ID do intervalo criado.
 */
export function initCountdown(targetDateISO) {
  const daysEl = document.getElementById('cd-days');
  const hoursEl = document.getElementById('cd-hours');
  const minsEl = document.getElementById('cd-mins');
  const secsEl = document.getElementById('cd-secs');

  if (!daysEl || !hoursEl || !minsEl || !secsEl) return -1;

  const targetTime = new Date(targetDateISO).getTime();

  function render() {
    const diff = targetTime - Date.now();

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
