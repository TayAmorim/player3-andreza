import { DIAPER_QUOTAS, GOOGLE_FORMS_CONFIG } from './config.js';
import { fetchRsvps } from './googleForms.js';
import { showToast } from './toast.js';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Inicializa o Painel da Mamãe: estatísticas, fraldas, filtros, lista de recados e sincronização.
 * @returns {{ refresh: (showFeedback?: boolean) => Promise<void> }}
 */
export function initAdminView() {
  let allGuests = [];
  let currentFilter = 'all';

  const listEl = document.getElementById('guests-list');
  const syncBadgeEl = document.getElementById('sync-badge');
  const noticeEl = document.getElementById('admin-config-notice');
  const refreshBtn = document.getElementById('admin-refresh-btn');
  const responsesLinkEl = document.getElementById('admin-responses-link');
  const filterButtons = document.querySelectorAll('.filter-btn[data-filter]');

  // Link direto opcional para a Planilha / Respostas do Google Forms
  const adminUrl = String(GOOGLE_FORMS_CONFIG.responsesAdminUrl || '').trim();
  if (responsesLinkEl && adminUrl) {
    responsesLinkEl.href = adminUrl;
    responsesLinkEl.classList.remove('hidden');
  }

  function updateSyncStatus(source) {
    if (!syncBadgeEl) return;

    syncBadgeEl.classList.remove('badge--sync-live');

    if (source === 'google-sheets') {
      syncBadgeEl.textContent = '● Google Forms + Planilha';
      syncBadgeEl.classList.add('badge--sync-live');
      noticeEl?.classList.add('hidden');
      return;
    }

    if (source === 'google-forms-only') {
      syncBadgeEl.textContent = '● Google Forms (envio ativo)';
      syncBadgeEl.classList.add('badge--sync-live');
      if (noticeEl) {
        noticeEl.innerHTML =
          'As confirmações já estão sendo enviadas para o seu <strong>Google Forms</strong>. Para listar aqui respostas de outros celulares, publique a Planilha vinculada em CSV e cole o link em <code>js/config.js</code> (<code>sheetCsvUrl</code>).';
        noticeEl.classList.remove('hidden');
      }
      return;
    }

    if (source === 'error') {
      syncBadgeEl.textContent = 'Erro ao ler Planilha';
      if (noticeEl) {
        noticeEl.innerHTML =
          'Não foi possível ler o CSV da Planilha Google. Verifique se a planilha está publicada na web em formato CSV (<code>sheetCsvUrl</code> em <code>js/config.js</code>). Exibindo registros locais.';
        noticeEl.classList.remove('hidden');
      }
      return;
    }

    syncBadgeEl.textContent = 'Modo local';
    if (noticeEl) {
      noticeEl.innerHTML =
        'Configure o formulário em <code>js/config.js</code> para salvar as confirmações no <strong>Google Forms</strong>.';
      noticeEl.classList.remove('hidden');
    }
  }

  function renderGuests() {
    let totalPeople = 0;
    let totalYes = 0;
    let totalNo = 0;
    let pCount = 0;
    let mCount = 0;
    let gCount = 0;
    let otherCount = 0;

    allGuests.forEach((item) => {
      if (item.attendance === 'Sim') {
        totalYes += 1;
        totalPeople += 1 + (parseInt(item.companions, 10) || 0);

        if (item.diaper === 'P') pCount += 1;
        else if (item.diaper === 'M') mCount += 1;
        else if (item.diaper === 'G') gCount += 1;
        else otherCount += 1;
      } else {
        totalNo += 1;
      }
    });

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };

    setText('stat-total-people', totalPeople);
    setText('stat-total-yes', totalYes);
    setText('stat-total-no', totalNo);
    setText('diaper-p', `${pCount}/${DIAPER_QUOTAS.P.limit}`);
    setText('diaper-m', `${mCount}/${DIAPER_QUOTAS.M.limit}`);
    setText('diaper-g', `${gCount}/${DIAPER_QUOTAS.G.limit}`);
    setText('diaper-other', otherCount);

    if (!listEl) return;

    const filtered = [...allGuests]
      .filter((item) =>
        currentFilter === 'all' ? true : item.attendance === currentFilter
      )
      .sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0));

    if (filtered.length === 0) {
      listEl.innerHTML =
        '<p class="guests-empty">Nenhuma resposta encontrada para este filtro. 💖</p>';
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const isYes = item.attendance === 'Sim';
        const comp = parseInt(item.companions, 10) || 0;
        const badgeClass = isYes ? 'badge--confirmed' : 'badge--declined';
        const badgeText = isYes ? '✓ Confirmado' : 'Não poderá ir';
        const safeName = escapeHtml(item.name || 'Convidado(a)');
        const safeMsg = item.message ? escapeHtml(item.message) : '';
        const compLabel = comp === 1 ? 'acompanhante' : 'acompanhantes';

        return `
          <article class="guest-card animate-fade-in">
            <div class="guest-card__header">
              <div class="guest-card__name">${safeName}</div>
              <span class="badge ${badgeClass}">${badgeText}</span>
            </div>
            ${
              isYes
                ? `
              <div class="guest-card__tags">
                <span class="guest-tag guest-tag--lilac">👥 +${comp} ${compLabel} (total: ${comp + 1})</span>
                <span class="guest-tag guest-tag--pink">🍼 Fralda: ${escapeHtml(item.diaper || 'M')}</span>
              </div>
            `
                : ''
            }
            ${
              safeMsg
                ? `
              <p class="guest-card__message">"${safeMsg}"</p>
            `
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  function setFilter(nextFilter) {
    currentFilter = nextFilter;
    filterButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === nextFilter);
    });
    renderGuests();
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setFilter(btn.dataset.filter || 'all');
    });
  });

  async function refresh(showFeedback = false) {
    if (syncBadgeEl) {
      syncBadgeEl.textContent = 'Atualizando...';
    }
    if (refreshBtn) {
      refreshBtn.disabled = true;
    }

    const { source, items } = await fetchRsvps();
    allGuests = items;
    updateSyncStatus(source);
    renderGuests();

    if (refreshBtn) {
      refreshBtn.disabled = false;
    }

    if (showFeedback) {
      showToast('Lista atualizada!', '🔄');
    }
  }

  refreshBtn?.addEventListener('click', () => {
    refresh(true);
  });

  return { refresh };
}
