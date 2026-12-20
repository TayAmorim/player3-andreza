import { DIAPER_QUOTAS } from './config.js';

export const DIAPER_SIZES = ['P', 'M', 'G'];
export const FALLBACK_DIAPER_VALUE = 'Outro/Ainda não sei';

/**
 * Conta quantos pacotes confirmados existem para cada tamanho (P, M, G).
 * @param {Array<{ attendance?: string, diaper?: string }>} items
 * @returns {{ P: number, M: number, G: number }}
 */
export function countDiapersFromRsvps(items = []) {
  const counts = { P: 0, M: 0, G: 0 };

  items.forEach((item) => {
    if (item?.attendance !== 'Sim') return;
    const size = normalizeQuotaDiaper(item.diaper);
    if (size && Object.prototype.hasOwnProperty.call(counts, size)) {
      counts[size] += 1;
    }
  });

  return counts;
}

/**
 * Normaliza rótulos de fralda ("Fralda P", "Tamanho M", "G") para 'P' | 'M' | 'G' | null.
 * @param {string} raw
 * @returns {'P'|'M'|'G'|null}
 */
export function normalizeQuotaDiaper(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/^FRALDA\s+/, '')
    .replace(/^TAM(?:ANHO)?\.?\s*/, '');

  if (cleaned === 'P' || cleaned === 'M' || cleaned === 'G') {
    return cleaned;
  }
  return null;
}

/**
 * Calcula o estado de disponibilidade e preenchimento de cada tamanho de fralda.
 * @param {{ P?: number, M?: number, G?: number }} counts
 * @returns {Array<{ size: 'P'|'M'|'G', label: string, count: number, limit: number, remaining: number, isFull: boolean, fillRatio: number, weight: number }>}
 */
export function getDiaperAvailability(counts = {}) {
  return DIAPER_SIZES.map((size) => {
    const quota = DIAPER_QUOTAS[size];
    const count = Math.max(0, parseInt(counts[size], 10) || 0);
    const limit = quota.limit;
    const remaining = Math.max(0, limit - count);
    const isFull = count >= limit;
    const fillRatio = limit > 0 ? count / limit : 1;

    return {
      size,
      label: quota.label,
      count,
      limit,
      remaining,
      isFull,
      fillRatio,
      weight: quota.weight,
    };
  });
}

/**
 * Seleciona automaticamente o tamanho recomendado seguindo as metas proporcionais:
 * P (20% — 5 un.), M (45% — 12 un.), G (35% — 9 un.).
 * Escolhe o tamanho ainda disponível com menor percentual de meta preenchida,
 * desempatando pela maior prioridade de proporção (M → G → P).
 * Quando todos atingem a meta, seleciona "Outro/Ainda não sei".
 *
 * @param {{ P?: number, M?: number, G?: number }} counts
 * @returns {'P'|'M'|'G'|'Outro/Ainda não sei'}
 */
export function getRecommendedDiaper(counts = {}) {
  const available = getDiaperAvailability(counts).filter((entry) => !entry.isFull);

  if (available.length === 0) {
    return FALLBACK_DIAPER_VALUE;
  }

  available.sort((a, b) => {
    const ratioDiff = a.fillRatio - b.fillRatio;
    if (Math.abs(ratioDiff) > 1e-9) {
      return ratioDiff;
    }
    return b.weight - a.weight;
  });

  return available[0].size;
}

/**
 * Verifica se o tamanho escolhido ainda está disponível (não atingiu o limite estipulado).
 * @param {string} diaperValue
 * @param {{ P?: number, M?: number, G?: number }} counts
 * @returns {boolean}
 */
export function isDiaperAvailable(diaperValue, counts = {}) {
  const size = normalizeQuotaDiaper(diaperValue);
  if (!size) return true; // "Outro/Ainda não sei" permanece sempre disponível

  const quota = DIAPER_QUOTAS[size];
  const count = Math.max(0, parseInt(counts[size], 10) || 0);
  return count < quota.limit;
}
