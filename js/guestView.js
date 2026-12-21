import { EVENT_CONFIG } from './config.js';
import { buildGoogleCalendarUrl, downloadIcsFile } from './calendar.js';
import { fetchDiaperCounts, submitRsvp } from './googleForms.js';
import {
  getDiaperAvailability,
  getRecommendedDiaper,
  isDiaperAvailable,
  normalizeQuotaDiaper,
} from './diaperQuotas.js';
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
 * Inicializa a Visão do Convidado: detalhes do evento, copiar endereço,
 * agenda, controle proporcional de fraldas e envio do formulário RSVP.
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
  const googleCalendarLinkEl = document.getElementById('google-calendar-link');
  const downloadIcsBtn = document.getElementById('download-ics-btn');

  if (titleEl) titleEl.textContent = EVENT_CONFIG.title;
  if (dateEl) dateEl.textContent = EVENT_CONFIG.dateLabel;
  if (timeEl) timeEl.textContent = EVENT_CONFIG.timeLabel;
  if (venueEl) venueEl.textContent = EVENT_CONFIG.venueName;
  if (addressEl) addressEl.textContent = EVENT_CONFIG.address;
  if (mapsLinkEl) mapsLinkEl.href = EVENT_CONFIG.mapsUrl;
  if (googleCalendarLinkEl) {
    googleCalendarLinkEl.href = buildGoogleCalendarUrl(EVENT_CONFIG);
  }

  downloadIcsBtn?.addEventListener('click', () => {
    downloadIcsFile(EVENT_CONFIG);
    showToast('Evento baixado! Abra o arquivo para salvar na agenda.', '🗓️');
  });

  // Botão Confirmar Presença no topo -> rola suavemente até o formulário RSVP
  const heroRsvpBtn = document.getElementById('hero-rsvp-btn');
  const rsvpSection = document.getElementById('confirmar-presenca');
  heroRsvpBtn?.addEventListener('click', (event) => {
    if (!rsvpSection) return;
    event.preventDefault();
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rsvpSection.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  });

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
  const diaperSelect = document.getElementById('guest-diaper');

  let diaperCounts = { P: 0, M: 0, G: 0 };
  let userPickedDiaperManually = false;

  diaperSelect?.addEventListener('change', () => {
    userPickedDiaperManually = true;
  });

  /**
   * Atualiza o select de fraldas:
   * - Desabilita tamanhos que atingiram a meta estipulada (P: 5, M: 12, G: 9)
   * - Pré-seleciona automaticamente o tamanho recomendado conforme a proporção (20% P, 45% M, 35% G)
   * @param {{ forceRecommended?: boolean }} [options]
   */
  function applyDiaperQuotas({ forceRecommended = false } = {}) {
    if (!diaperSelect) return;

    const availability = getDiaperAvailability(diaperCounts);
    const recommended = getRecommendedDiaper(diaperCounts);

    availability.forEach(({ size, label, isFull }) => {
      const option = diaperSelect.querySelector(`option[value="${size}"]`);
      if (!option) return;

      option.disabled = isFull;
      if (isFull) {
        option.textContent = `${label} (meta atingida ✓)`;
      } else if (size === recommended) {
        option.textContent = `${label} ★ sugerida`;
      } else {
        option.textContent = label;
      }
    });

    const currentValue = diaperSelect.value;
    const currentIsStillValid = isDiaperAvailable(currentValue, diaperCounts);

    if (forceRecommended || !userPickedDiaperManually || !currentIsStillValid) {
      diaperSelect.value = recommended;
    }
  }

  async function syncDiaperQuotas({ forceRecommended = false } = {}) {
    const { counts } = await fetchDiaperCounts();
    diaperCounts = { ...counts };
    applyDiaperQuotas({ forceRecommended });
  }

  // Aplica imediatamente com os valores iniciais e sincroniza com a fonte configurada
  applyDiaperQuotas({ forceRecommended: true });
  syncDiaperQuotas({ forceRecommended: false });

  const companionsSelect = document.getElementById('guest-companions');
  const companionNamesWrapper = document.getElementById('companion-names-wrapper');
  const companionLabel1 = document.getElementById('companion-label-1');
  const companionName1Input = document.getElementById('companion-name-1');
  const companion2Field = document.getElementById('companion-2-field');
  const companionName2Input = document.getElementById('companion-name-2');

  function isGuestAttending() {
    const checked = form?.querySelector('input[name="attendance"]:checked');
    return !checked || checked.value === 'Sim';
  }

  function syncCompanionNameFields() {
    const attending = isGuestAttending();
    const count = attending ? parseInt(companionsSelect?.value || '0', 10) || 0 : 0;
    const needFirst = count >= 1;
    const needSecond = count >= 2;

    companionNamesWrapper?.classList.toggle('hidden', !needFirst);
    companion2Field?.classList.toggle('hidden', !needSecond);

    if (companionLabel1) {
      companionLabel1.textContent = needSecond
        ? 'Nome do 1º acompanhante *'
        : 'Nome do acompanhante *';
    }
    if (companionName1Input) {
      companionName1Input.required = needFirst;
    }
    if (companionName2Input) {
      companionName2Input.required = needSecond;
    }
  }

  function syncAttendanceFields() {
    const attending = isGuestAttending();
    attendingDetails?.classList.toggle('hidden', !attending);
    syncCompanionNameFields();
  }

  attendanceRadios.forEach((radio) => {
    radio.addEventListener('change', syncAttendanceFields);
  });
  companionsSelect?.addEventListener('change', syncCompanionNameFields);
  syncAttendanceFields();

  // Envio do Formulário RSVP
  const submitBtn = document.getElementById('submit-btn');
  const successBox = document.getElementById('rsvp-success');
  const successText = document.getElementById('rsvp-success-text');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const nameInput = document.getElementById('guest-name');
    const messageInput = document.getElementById('guest-message');
    const checkedAttendance = form.querySelector('input[name="attendance"]:checked');

    const name = nameInput?.value.trim() || '';
    const attendance = checkedAttendance?.value === 'Não' ? 'Não' : 'Sim';
    const companions =
      attendance === 'Sim'
        ? Math.min(2, Math.max(0, parseInt(companionsSelect?.value || '0', 10) || 0))
        : 0;
    const diaper = attendance === 'Sim' ? diaperSelect?.value || getRecommendedDiaper(diaperCounts) : '-';
    const message = messageInput?.value.trim() || '';

    if (!name) {
      showToast('Por favor, informe seu nome e sobrenome.', '⚠️');
      nameInput?.focus();
      return;
    }

    const companionNames = [];
    if (attendance === 'Sim' && companions >= 1) {
      const comp1 = companionName1Input?.value.trim() || '';
      if (!comp1) {
        showToast(
          companions >= 2
            ? 'Por favor, informe o nome do 1º acompanhante.'
            : 'Por favor, informe o nome do acompanhante.',
          '⚠️'
        );
        companionName1Input?.focus();
        return;
      }
      companionNames.push(comp1);
    }

    if (attendance === 'Sim' && companions >= 2) {
      const comp2 = companionName2Input?.value.trim() || '';
      if (!comp2) {
        showToast('Por favor, informe o nome do 2º acompanhante.', '⚠️');
        companionName2Input?.focus();
        return;
      }
      companionNames.push(comp2);
    }

    if (attendance === 'Sim' && !isDiaperAvailable(diaper, diaperCounts)) {
      showToast('Esse tamanho de fralda já atingiu a meta! Escolha outro tamanho.', '🍼');
      userPickedDiaperManually = false;
      applyDiaperQuotas({ forceRecommended: true });
      diaperSelect?.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>⏳ SALVANDO...</span>';
    }

    try {
      await submitRsvp({ name, attendance, companions, companionNames, diaper, message });

      if (attendance === 'Sim') {
        const submittedSize = normalizeQuotaDiaper(diaper);
        if (submittedSize && Object.prototype.hasOwnProperty.call(diaperCounts, submittedSize)) {
          diaperCounts[submittedSize] += 1;
        }
      }

      form.reset();
      userPickedDiaperManually = false;
      syncAttendanceFields();
      applyDiaperQuotas({ forceRecommended: true });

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
