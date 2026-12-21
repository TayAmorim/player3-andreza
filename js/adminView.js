import { DIAPER_QUOTAS, GOOGLE_FORMS_CONFIG } from './config.js';
import {
  fetchRsvps,
  fetchSummaryMetrics,
  getCustomSheetCsvUrl,
  saveCustomSheetCsvUrl,
} from './googleForms.js';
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
 * Inicializa o Painel dos Papais: estatísticas, fraldas, filtros, lista de recados e sincronização.
 * @returns {{ refresh: (showFeedback?: boolean) => Promise<void> }}
 */
export function initAdminView() {
  let allGuests = [];
  let rsvpSource = 'local';
  let summaryMetrics = null;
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

  function renderCsvConnectorForm(messageHtml, showDisconnect = false) {
    if (!noticeEl) return;

    const savedUrl = escapeHtml(getCustomSheetCsvUrl());
    noticeEl.innerHTML = `
      <div>${messageHtml}</div>
      <form id="admin-csv-form" class="admin-csv-form">
        <input
          type="url"
          id="admin-csv-input"
          class="form-control"
          placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv"
          value="${savedUrl}"
          aria-label="Link CSV da aba de respostas da Planilha Google"
        >
        <button type="submit" class="btn-pixel btn-pixel--pink btn-pixel--sm">
          💾 Conectar
        </button>
        ${
          showDisconnect
            ? `<button type="button" id="admin-csv-clear-btn" class="btn-pixel btn-pixel--white btn-pixel--sm">Desconectar</button>`
            : ''
        }
      </form>
    `;
    noticeEl.classList.remove('hidden');

    const csvForm = document.getElementById('admin-csv-form');
    const csvInput = document.getElementById('admin-csv-input');
    const clearBtn = document.getElementById('admin-csv-clear-btn');

    csvForm?.addEventListener('submit', (event) => {
      event.preventDefault();
      const url = csvInput?.value.trim() || '';
      if (!url) {
        showToast('Cole o link CSV publicado da aba de respostas.', '⚠️');
        return;
      }
      saveCustomSheetCsvUrl(url);
      showToast('Planilha salva neste navegador! Atualizando...', '📊');
      refresh(false);
    });

    clearBtn?.addEventListener('click', () => {
      saveCustomSheetCsvUrl('');
      showToast('Link da planilha removido deste navegador.', '🧹');
      refresh(false);
    });
  }

  function updateSyncStatus(source, hasSummaryCsv) {
    if (!syncBadgeEl) return;

    syncBadgeEl.classList.remove('badge--sync-live');

    if (source === 'google-sheets') {
      syncBadgeEl.textContent = '● Planilha Completa (ao vivo)';
      syncBadgeEl.classList.add('badge--sync-live');

      const hasHardcodedUrl = Boolean(String(GOOGLE_FORMS_CONFIG.sheetCsvUrl || '').trim());
      if (hasHardcodedUrl) {
        noticeEl?.classList.add('hidden');
      } else {
        renderCsvConnectorForm(
          'Planilha de respostas conectada neste navegador. Você pode atualizar ou remover o link abaixo:',
          true
        );
      }
      return;
    }

    if (source === 'error') {
      syncBadgeEl.textContent = hasSummaryCsv
        ? '● Planilha Resumo (erro nas respostas)'
        : 'Erro ao ler Planilha';
      if (hasSummaryCsv) {
        syncBadgeEl.classList.add('badge--sync-live');
      }
      renderCsvConnectorForm(
        'Não foi possível ler o CSV da aba de respostas. Verifique se a aba foi publicada na web em formato CSV e cole o link abaixo:',
        Boolean(getCustomSheetCsvUrl())
      );
      return;
    }

    if (hasSummaryCsv) {
      syncBadgeEl.textContent = '● Planilha Resumo (ao vivo)';
      syncBadgeEl.classList.add('badge--sync-live');
      renderCsvConnectorForm(
        'Os números acima já estão sincronizados em tempo real com a aba <strong>Resumo</strong> da Planilha Google. Para exibir também os <strong>nomes e recados</strong> de todos os convidados aqui, publique a aba de respostas em CSV e cole o link abaixo (fica salvo só neste aparelho) ou em <code>js/config.js</code> (<code>sheetCsvUrl</code>):',
        false
      );
      return;
    }

    if (source === 'google-forms-only') {
      syncBadgeEl.textContent = '● Google Forms (envio ativo)';
      syncBadgeEl.classList.add('badge--sync-live');
      renderCsvConnectorForm(
        'As confirmações já estão sendo enviadas para o seu <strong>Google Forms</strong>. Para listar aqui respostas de outros celulares, publique a Planilha vinculada em CSV e cole o link abaixo:',
        false
      );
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
    let localPeople = 0;
    let localNo = 0;
    let localP = 0;
    let localM = 0;
    let localG = 0;
    let localOther = 0;

    allGuests.forEach((item) => {
      if (item.attendance === 'Sim') {
        const comp = Math.max(0, parseInt(item.companions, 10) || 0);
        localPeople += 1 + comp;

        if (item.diaper === 'P') localP += 1;
        else if (item.diaper === 'M') localM += 1;
        else if (item.diaper === 'G') localG += 1;
        else localOther += 1;
      } else {
        localNo += 1;
      }
    });

    let pCount = localP;
    let mCount = localM;
    let gCount = localG;
    let otherCount = localOther;
    let totalPeople = localPeople;
    let totalNo = localNo;
    let totalDiapers = localP + localM + localG + localOther;

    if (rsvpSource !== 'google-sheets' && summaryMetrics) {
      pCount = summaryMetrics.counts.P;
      mCount = summaryMetrics.counts.M;
      gCount = summaryMetrics.counts.G;
      otherCount = summaryMetrics.counts.other;
      totalDiapers = pCount + mCount + gCount + otherCount;
      totalPeople =
        summaryMetrics.totals.people !== null
          ? summaryMetrics.totals.people
          : summaryMetrics.totals.yes !== null
            ? summaryMetrics.totals.yes
            : Math.max(localPeople, totalDiapers);
      totalNo =
        summaryMetrics.totals.no !== null
          ? summaryMetrics.totals.no
          : localNo > 0
            ? localNo
            : '—';
    }

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };

    setText('stat-total-people', totalPeople);
    setText('stat-total-diapers', totalDiapers);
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
      if (rsvpSource !== 'google-sheets' && summaryMetrics && totalPeople > 0) {
        listEl.innerHTML =
          '<p class="guests-empty">Os totais acima já refletem a Planilha Resumo! Conecte abaixo o CSV da aba de respostas para ver cada nome, acompanhantes anteriores e recados aqui. 💖</p>';
        return;
      }
      listEl.innerHTML =
        '<p class="guests-empty">Nenhuma resposta encontrada para este filtro. 💖</p>';
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const isYes = item.attendance === 'Sim';
        const comp = Math.max(0, parseInt(item.companions, 10) || 0);
        const compLabel = comp === 1 ? 'acompanhante' : 'acompanhantes';
        const compNames = Array.isArray(item.companionNames)
          ? item.companionNames.map((n) => String(n || '').trim()).filter(Boolean)
          : [];
        const compNamesText =
          compNames.length > 0 ? `: ${escapeHtml(compNames.join(', '))}` : '';
        const badgeClass = isYes ? 'badge--confirmed' : 'badge--declined';
        const badgeText = isYes ? '✓ Confirmado' : 'Não poderá ir';
        const safeName = escapeHtml(item.name || 'Convidado(a)');
        const safeMsg = item.message ? escapeHtml(item.message) : '';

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
                ${
                  comp > 0
                    ? `<span class="guest-tag guest-tag--lilac">👥 +${comp} ${compLabel}${compNamesText} (total: ${comp + 1})</span>`
                    : ''
                }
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

  let isRefreshing = false;

  async function refresh(showFeedback = false) {
    if (isRefreshing) return;
    isRefreshing = true;

    if (syncBadgeEl) {
      syncBadgeEl.textContent = 'Atualizando...';
    }
    if (refreshBtn) {
      refreshBtn.disabled = true;
    }

    try {
      const rsvpResult = await fetchRsvps();
      rsvpSource = rsvpResult.source;
      allGuests = rsvpResult.items;

      if (rsvpSource !== 'google-sheets') {
        const summaryResult = await fetchSummaryMetrics();
        summaryMetrics = summaryResult.source === 'summary-csv' ? summaryResult : null;
      } else {
        summaryMetrics = null;
      }

      updateSyncStatus(rsvpSource, Boolean(summaryMetrics));
      renderGuests();

      if (showFeedback) {
        showToast('Painel atualizado!', '🔄');
      }
    } finally {
      isRefreshing = false;
      if (refreshBtn) {
        refreshBtn.disabled = false;
      }
    }
  }

  refreshBtn?.addEventListener('click', () => {
    refresh(true);
  });

  document.addEventListener('visibilitychange', () => {
    const viewAdmin = document.getElementById('view-admin');
    if (document.visibilityState === 'visible' && viewAdmin && !viewAdmin.classList.contains('hidden')) {
      refresh(false);
    }
  });

  return { refresh };
}
