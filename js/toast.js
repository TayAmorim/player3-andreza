let toastTimeoutId = null;

/**
 * Exibe uma notificação toast temporária na parte inferior da tela.
 * @param {string} message - Texto da notificação.
 * @param {string} [icon='💖'] - Emoji ou ícone exibido ao lado da mensagem.
 * @param {number} [durationMs=3200] - Duração em milissegundos.
 */
export function showToast(message, icon = '💖', durationMs = 3200) {
  const toastEl = document.getElementById('toast');
  const msgEl = document.getElementById('toast-msg');
  const iconEl = document.getElementById('toast-icon');

  if (!toastEl || !msgEl || !iconEl) return;

  msgEl.textContent = message;
  iconEl.textContent = icon;
  toastEl.classList.remove('hidden');

  if (toastTimeoutId !== null) {
    window.clearTimeout(toastTimeoutId);
  }

  toastTimeoutId = window.setTimeout(() => {
    toastEl.classList.add('hidden');
    toastTimeoutId = null;
  }, durationMs);
}
