import { EVENT_CONFIG } from './config.js';
import { submitRsvp } from './googleForms.js';
import { showToast } from './toast.js';

/**
 * Copia um texto para a área de transferência usando a Clipboard API com fallback seguro.
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Continua para o fallback abaixo
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }

  document.body.removeChild(textarea);
  return copied;
}

/**
 * Inicializa a Visão do Convidado: detalhes do evento, copiar endereço e envio do formulário RSVP.
 * @param {object} [options]
 * @param {() => void} [options.onRsvpSaved] - Callback disparado após salvar uma confirmação.
 */
export function initGuestView({ onRsvpSaved } = {}) {
  // Sincroniza detalhes do evento com EVENT_CONFIG
  const titleEl = document.getElementById('header-title');
  const dateEl = document.getElementById('event-date-label');
  const timeEl = document.getElementById('event-time-label');
  const venueEl = document.getElementById('event-venue-name');
  const addressEl = document.getElementById('event-address');
  const mapsLinkEl = document.getElementById('event-maps-link');

  if (titleEl) titleEl.textContent = EVENT_CONFIG.title;
  if (dateEl) dateEl.textContent = EVENT_CONFIG.dateLabel;
  if (timeEl) timeEl.textContent = EVENT_CONFIG.timeLabel;
  if (venueEl) venueEl.textContent = EVENT_CONFIG.venueName;
  if (addressEl) addressEl.textContent = EVENT_CONFIG.address;
  if (mapsLinkEl) mapsLinkEl.href = EVENT_CONFIG.mapsUrl;

  // Botão Copiar Endereço
  const copyBtn = document.getElementById('copy-address-btn');
  copyBtn?.addEventListener('click', async () => {
    const ok = await copyToClipboard(EVENT_CONFIG.address);
    if (ok) {
      showToast('Endereço copiado!', '📋');
    } else {
      showToast('Não foi possível copiar automaticamente.', '⚠️');
    }
  });

  // Alternar campos extras conforme presença ("Sim" / "Não")
  const form = document.getElementById('rsvp-form');
  const attendingDetails = document.getElementById('attending-details');
  const attendanceRadios = form?.querySelectorAll('input[name="attendance"]') ?? [];

  function syncAttendanceFields() {
    const checked = form?.querySelector('input[name="attendance"]:checked');
    const isAttending = !checked || checked.value === 'Sim';
    attendingDetails?.classList.toggle('hidden', !isAttending);
  }

  attendanceRadios.forEach((radio) => {
    radio.addEventListener('change', syncAttendanceFields);
  });
  syncAttendanceFields();

  // Envio do Formulário RSVP
  const submitBtn = document.getElementById('submit-btn');
  const successBox = document.getElementById('rsvp-success');
  const successText = document.getElementById('rsvp-success-text');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const nameInput = document.getElementById('guest-name');
    const companionsInput = document.getElementById('guest-companions');
    const diaperInput = document.getElementById('guest-diaper');
    const messageInput = document.getElementById('guest-message');
    const checkedAttendance = form.querySelector('input[name="attendance"]:checked');

    const name = nameInput?.value.trim() || '';
    const attendance = checkedAttendance?.value === 'Não' ? 'Não' : 'Sim';
    const companions =
      attendance === 'Sim' ? parseInt(companionsInput?.value || '0', 10) || 0 : 0;
    const diaper = attendance === 'Sim' ? diaperInput?.value || 'M' : '-';
    const message = messageInput?.value.trim() || '';

    if (!name) {
      showToast('Por favor, informe seu nome e sobrenome.', '⚠️');
      nameInput?.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>⏳ SALVANDO...</span>';
    }

    try {
      await submitRsvp({ name, attendance, companions, diaper, message });

      form.reset();
      syncAttendanceFields();

      if (successText) {
        if (attendance === 'Sim') {
          successText.innerHTML =
            'Muito obrigada por responder! Sua confirmação foi salva com sucesso. Nos vemos lá para celebrar a chegada da <strong>Player 3</strong>!';
        } else {
          successText.innerHTML =
            'Muito obrigada por nos avisar! Vamos sentir sua falta, mas guardaremos todo o carinho para a chegada da <strong>Player 3</strong>!';
        }
      }

      successBox?.classList.remove('hidden');
      successBox?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      showToast(
        attendance === 'Sim'
          ? 'Presença confirmada com sucesso!'
          : 'Resposta registrada com carinho!',
        '🎉'
      );

      onRsvpSaved?.();
    } catch (error) {
      console.error('Erro ao enviar confirmação:', error);
      showToast('Erro ao salvar. Tente novamente.', '❌');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>🚀 ENVIAR CONFIRMAÇÃO</span>';
      }
    }
  });
}
