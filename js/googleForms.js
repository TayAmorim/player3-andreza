import {
  GOOGLE_FORMS_CONFIG,
  LOCAL_STORAGE_KEY,
  SHEET_CSV_STORAGE_KEY,
} from './config.js';

/**
 * Normaliza a URL do Google Forms para o endpoint `/formResponse`.
 * Caso o usuário cole o link `/viewform`, converte automaticamente.
 * @param {string} rawUrl
 * @returns {string}
 */
export function normalizeFormResponseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  try {
    const url = new URL(trimmed);
    url.search = '';
    url.hash = '';
    url.pathname = url.pathname.replace(/\/viewform\/?$/i, '/formResponse');
    if (!/\/formResponse$/i.test(url.pathname)) {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/formResponse`;
    }
    return url.toString();
  } catch {
    return trimmed.replace(/\/viewform(\?.*)?$/i, '/formResponse');
  }
}

export function isGoogleFormsConfigured() {
  return Boolean(normalizeFormResponseUrl(GOOGLE_FORMS_CONFIG.formResponseUrl));
}

export function getCustomSheetCsvUrl() {
  try {
    return String(window.localStorage.getItem(SHEET_CSV_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveCustomSheetCsvUrl(url) {
  const trimmed = String(url || '').trim();
  try {
    if (trimmed) {
      window.localStorage.setItem(SHEET_CSV_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(SHEET_CSV_STORAGE_KEY);
    }
  } catch {
    // Ignora erros de quota/privacidade do localStorage
  }
}

export function getEffectiveSheetCsvUrl() {
  const configured = String(GOOGLE_FORMS_CONFIG.sheetCsvUrl || '').trim();
  return configured || getCustomSheetCsvUrl();
}

export function isSheetCsvConfigured() {
  return Boolean(getEffectiveSheetCsvUrl());
}

/**
 * Carrega confirmações salvas localmente no navegador (fallback/cache local).
 * @returns {Array<object>}
 */
export function loadLocalRsvps() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => !isIgnoredGuestName(item?.name))
      : [];
  } catch {
    return [];
  }
}

/**
 * Salva uma confirmação no armazenamento local do navegador.
 * @param {object} item
 */
function saveLocalRsvp(item) {
  try {
    const existing = loadLocalRsvps();
    existing.push(item);
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignora erros de quota/privacidade do localStorage
  }
}

/**
 * Formata acompanhantes + nomes para gravar no campo de texto "Acompanhantes" do Google Forms.
 * Ex.: 0 -> "0", 1 + ["João"] -> "1 (João)", 2 + ["João", "Ana"] -> "2 (João, Ana)".
 * @param {number} companions
 * @param {string[]} companionNames
 * @returns {string}
 */
function formatCompanionsForForm(companions, companionNames = []) {
  const count = Math.max(0, parseInt(companions, 10) || 0);
  if (count === 0) return '0';

  const cleanNames = companionNames
    .map((n) => String(n || '').trim())
    .filter(Boolean);

  return cleanNames.length > 0 ? `${count} (${cleanNames.join(', ')})` : String(count);
}

/**
 * Envia uma confirmação RSVP para o Google Forms (POST no-cors)
 * e guarda uma cópia local para visualização imediata em modo demonstração.
 * @param {object} payload
 * @param {string} payload.name
 * @param {'Sim'|'Não'} payload.attendance
 * @param {number} [payload.companions]
 * @param {string[]} [payload.companionNames]
 * @param {string} payload.diaper
 * @param {string} payload.message
 * @returns {Promise<{ mode: 'google-forms'|'local', item: object }>}
 */
export async function submitRsvp(payload) {
  const companions =
    payload.attendance === 'Sim' ? Math.max(0, parseInt(payload.companions, 10) || 0) : 0;
  const companionNames =
    companions > 0 && Array.isArray(payload.companionNames)
      ? payload.companionNames.map((n) => String(n || '').trim()).filter(Boolean)
      : [];

  const item = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: payload.name,
    attendance: payload.attendance,
    companions,
    companionNames,
    diaper: payload.diaper,
    message: payload.message,
    createdMs: Date.now(),
  };

  const endpoint = normalizeFormResponseUrl(GOOGLE_FORMS_CONFIG.formResponseUrl);

  if (endpoint) {
    const { fields } = GOOGLE_FORMS_CONFIG;
    const formBody = new URLSearchParams();
    // A opção de múltipla escolha no Google Forms está cadastrada como "Sim" / "Nao" (sem til).
    const formAttendanceValue = item.attendance === 'Não' ? 'Nao' : 'Sim';

    if (fields.name) formBody.append(fields.name, item.name);
    if (fields.attendance) formBody.append(fields.attendance, formAttendanceValue);
    if (fields.companions) {
      formBody.append(
        fields.companions,
        formatCompanionsForForm(item.companions, item.companionNames)
      );
    }
    if (fields.diaper && item.attendance === 'Sim' && item.diaper) {
      formBody.append(fields.diaper, item.diaper);
    }
    if (fields.message && item.message) {
      formBody.append(fields.message, item.message);
    }

    // Google Forms não retorna cabeçalhos CORS em /formResponse;
    // mode: 'no-cors' envia o POST normalmente e grava a resposta no Forms/Planilha.
    await fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: formBody.toString(),
    });

    saveLocalRsvp(item);
    return { mode: 'google-forms', item };
  }

  saveLocalRsvp(item);
  return { mode: 'local', item };
}

/**
 * Remove acentos e converte para minúsculas para facilitar correspondência de cabeçalhos CSV.
 * @param {string} value
 * @returns {string}
 */
function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Verifica se o nome informado está na lista de registros de teste ignorados.
 * @param {string} name
 * @returns {boolean}
 */
function isIgnoredGuestName(name) {
  const normalizedName = normalizeText(name);
  if (!normalizedName) return false;
  const ignored = GOOGLE_FORMS_CONFIG.ignoredNames || [];
  return ignored.some((entry) => normalizeText(entry) === normalizedName);
}

/**
 * Faz o parse de texto CSV (RFC 4180), lidando com aspas, vírgulas e quebras de linha em recados.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(current);
      current = '';
    } else if (char === '\r' && next === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += char;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/**
 * Converte data/hora do Google Forms (ex.: "13/02/2027 16:30:00" ou ISO) para timestamp em ms.
 * @param {string} raw
 * @returns {number}
 */
function parseTimestamp(raw) {
  const str = String(raw || '').trim();
  if (!str) return 0;

  // Formato brasileiro comum do Google Sheets: DD/MM/YYYY HH:mm:ss
  const brMatch = str.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (brMatch) {
    const [, day, month, year, hour = '0', min = '0', sec = '0'] = brMatch;
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(min),
      Number(sec)
    ).getTime();
  }

  const parsed = Date.parse(str);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Normaliza o valor de tamanho de fralda vindo da Planilha.
 * @param {string} raw
 * @returns {string}
 */
function normalizeDiaper(raw) {
  const cleaned = String(raw || '').trim();
  const upper = cleaned.toUpperCase();
  if (upper === 'P' || upper === 'FRALDA P') return 'P';
  if (upper === 'M' || upper === 'FRALDA M') return 'M';
  if (upper === 'G' || upper === 'FRALDA G') return 'G';
  return cleaned || 'Outro/Ainda não sei';
}

/**
 * Normaliza o status de presença ("Sim" ou "Não").
 * @param {string} raw
 * @returns {'Sim'|'Não'}
 */
function normalizeAttendance(raw) {
  const norm = normalizeText(raw);
  if (norm.startsWith('sim') || norm.includes('vou nessa')) {
    return 'Sim';
  }
  return 'Não';
}

/**
 * Localiza o índice da coluna pelo trecho configurado ou usa índice de fallback.
 * @param {string[]} normalizedHeaders
 * @param {string} keyword
 * @param {number} fallbackIndex
 * @returns {number}
 */
function findColumnIndex(normalizedHeaders, keyword, fallbackIndex) {
  const target = normalizeText(keyword);
  if (target) {
    const idx = normalizedHeaders.findIndex((h) => h.includes(target));
    if (idx !== -1) return idx;
  }
  return fallbackIndex;
}

/**
 * Busca a lista de confirmações:
 * - Se `sheetCsvUrl` (em config.js ou salva no Painel dos Papais) estiver configurada, lê da Planilha Google publicada em CSV.
 * - Caso contrário, exibe os registros salvos localmente no navegador.
 * @returns {Promise<{ source: 'google-sheets'|'google-forms-only'|'local'|'error', items: Array<object> }>}
 */
export async function fetchRsvps() {
  const csvUrl = getEffectiveSheetCsvUrl();

  if (!csvUrl) {
    return {
      source: isGoogleFormsConfigured() ? 'google-forms-only' : 'local',
      items: loadLocalRsvps(),
    };
  }

  try {
    const separator = csvUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${csvUrl}${separator}_t=${Date.now()}`, {
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const csvText = await response.text();
    const rows = parseCsv(csvText);

    if (rows.length <= 1) {
      return { source: 'google-sheets', items: [] };
    }

    const [headerRow, ...dataRows] = rows;
    const normalizedHeaders = headerRow.map(normalizeText);
    const cols = GOOGLE_FORMS_CONFIG.sheetColumns;
    const companionsTarget = normalizeText(cols.companions || 'acompanh');
    const idxCompanions = companionsTarget
      ? normalizedHeaders.findIndex((h) => h.includes(companionsTarget))
      : -1;
    const hasLegacyCompanionsColumn = idxCompanions !== -1;

    const idxTimestamp = findColumnIndex(normalizedHeaders, cols.timestamp, 0);
    const idxName = findColumnIndex(normalizedHeaders, cols.name, 1);
    const idxAttendance = findColumnIndex(normalizedHeaders, cols.attendance, 2);
    const idxDiaper = findColumnIndex(
      normalizedHeaders,
      cols.diaper,
      hasLegacyCompanionsColumn ? 4 : 3
    );
    const idxMessage = findColumnIndex(
      normalizedHeaders,
      cols.message,
      hasLegacyCompanionsColumn ? 5 : 4
    );

    const items = dataRows
      .map((row, index) => {
        const name = (row[idxName] || '').trim();
        if (!name || isIgnoredGuestName(name)) return null;

        const attendance = normalizeAttendance(row[idxAttendance]);
        const rawCompanionsCell = idxCompanions !== -1 ? String(row[idxCompanions] || '').trim() : '';
        const companionsRaw = parseInt(rawCompanionsCell || '0', 10);
        const companions =
          attendance === 'Sim' && !Number.isNaN(companionsRaw) && companionsRaw > 0
            ? companionsRaw
            : 0;
        const namesMatch = rawCompanionsCell.match(/^\d+\s*\((.+)\)$/);
        const companionNames =
          companions > 0 && namesMatch
            ? namesMatch[1]
                .split(',')
                .map((n) => n.trim())
                .filter(Boolean)
            : [];
        const diaper = attendance === 'Sim' ? normalizeDiaper(row[idxDiaper]) : '-';
        const message = (row[idxMessage] || '').trim();
        const createdMs = parseTimestamp(row[idxTimestamp]) || index + 1;

        return {
          id: `sheet-${index}`,
          name,
          attendance,
          companions,
          companionNames,
          diaper,
          message,
          createdMs,
        };
      })
      .filter(Boolean);

    return { source: 'google-sheets', items };
  } catch (err) {
    console.error('Erro ao ler Planilha Google (CSV):', err);
    return {
      source: 'error',
      items: loadLocalRsvps(),
    };
  }
}

/**
 * Lê um CSV de resumo contendo contagens de fraldas (P, M, G, Outro)
 * e, opcionalmente, totais de pessoas/confirmações (Pessoas, Confirmados/Sim e Não/Recusas).
 * @param {string} csvText
 * @returns {{ counts: { P: number, M: number, G: number, other: number }, totals: { people: number | null, yes: number | null, no: number | null } }}
 */
function parseSummaryMetricsCsv(csvText) {
  const counts = { P: 0, M: 0, G: 0, other: 0 };
  const totals = { people: null, yes: null, no: null };
  const normalizedInput = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .replace(/;/g, ',');
  const rows = parseCsv(normalizedInput);

  rows.forEach((row) => {
    const cells = row
      .map((cell) => String(cell || '').replace(/^\uFEFF/, '').trim())
      .filter((cell) => cell !== '');
    if (cells.length < 2) return;

    const numericVal = parseInt(cells[1], 10);
    if (Number.isNaN(numericVal) || numericVal < 0) return;

    const rawKey = cells[0]
      .toUpperCase()
      .replace(/^FRALDA\s+/, '')
      .replace(/^TAM(?:ANHO)?\.?\s*/, '');

    if (rawKey === 'P' || rawKey === 'M' || rawKey === 'G') {
      counts[rawKey] = numericVal;
      return;
    }

    const normKey = normalizeText(cells[0]);
    if (normKey === 'outro' || normKey === 'outros' || normKey.includes('outro')) {
      counts.other = numericVal;
    } else if (normKey.includes('pessoa')) {
      totals.people = numericVal;
    } else if (
      normKey === 'sim' ||
      normKey.includes('confirmad') ||
      normKey.includes('comparec')
    ) {
      totals.yes = numericVal;
    } else if (
      normKey === 'nao' ||
      normKey.includes('recusa') ||
      normKey.includes('nao podera') ||
      normKey.includes('nao vai')
    ) {
      totals.no = numericVal;
    }
  });

  return { counts, totals };
}

/**
 * Busca as métricas resumidas diretamente da aba "Resumo" publicada em CSV (`diaperCountsCsvUrl`).
 * @returns {Promise<{ source: 'summary-csv'|'none'|'error', counts: { P: number, M: number, G: number, other: number }, totals: { people: number | null, yes: number | null, no: number | null } }>}
 */
export async function fetchSummaryMetrics() {
  const summaryCsvUrl = String(GOOGLE_FORMS_CONFIG.diaperCountsCsvUrl || '').trim();
  if (!summaryCsvUrl) {
    return {
      source: 'none',
      counts: { P: 0, M: 0, G: 0, other: 0 },
      totals: { people: null, yes: null, no: null },
    };
  }

  try {
    const separator = summaryCsvUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${summaryCsvUrl}${separator}_t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const csvText = await response.text();
    const parsed = parseSummaryMetricsCsv(csvText);
    return {
      source: 'summary-csv',
      counts: parsed.counts,
      totals: parsed.totals,
    };
  } catch (err) {
    console.error('Erro ao ler resumo da Planilha (CSV):', err);
    return {
      source: 'error',
      counts: { P: 0, M: 0, G: 0, other: 0 },
      totals: { people: null, yes: null, no: null },
    };
  }
}

/**
 * Obtém a contagem atual de fraldas (P, M, G) para controlar o limite e a pré-seleção:
 * 1. Usa `sheetCsvUrl` (Planilha completa, já filtrando registros de teste), se configurada.
 * 2. Caso contrário, usa `diaperCountsCsvUrl` (aba Resumo só com números), se configurada.
 * 3. Como fallback, calcula a partir do histórico salvo localmente no navegador.
 * @returns {Promise<{ source: 'summary-csv'|'google-sheets'|'local', counts: { P: number, M: number, G: number } }>}
 */
export async function fetchDiaperCounts() {
  if (isSheetCsvConfigured()) {
    const { source, items } = await fetchRsvps();
    if (source === 'google-sheets') {
      const counts = { P: 0, M: 0, G: 0 };
      items.forEach((item) => {
        if (item.attendance !== 'Sim') return;
        if (item.diaper === 'P' || item.diaper === 'M' || item.diaper === 'G') {
          counts[item.diaper] += 1;
        }
      });
      return { source: 'google-sheets', counts };
    }
  }

  const summaryResult = await fetchSummaryMetrics();
  if (summaryResult.source === 'summary-csv') {
    const { P, M, G } = summaryResult.counts;
    return {
      source: 'summary-csv',
      counts: { P, M, G },
    };
  }

  const localItems = loadLocalRsvps();
  const localCounts = { P: 0, M: 0, G: 0 };
  localItems.forEach((item) => {
    if (item.attendance !== 'Sim') return;
    if (item.diaper === 'P' || item.diaper === 'M' || item.diaper === 'G') {
      localCounts[item.diaper] += 1;
    }
  });

  return { source: 'local', counts: localCounts };
}
