/**
 * Configuração do Chá de Bebê da Andreza (Player 3).
 */

export const EVENT_CONFIG = {
  title: 'Chá de Bebê da Andreza',
  subtitle: 'Player 3 está chegando! ♥',
  dateISO: '2027-02-13T15:00:00-03:00',
  durationHours: 4,
  dateLabel: '13 de Fevereiro de 2027 (Sábado)',
  timeLabel: '15:00',
  venueName: 'Salão de Festas - Edifício Paradiso',
  address: 'R. Vitória Régia, 250 - Paiva, Cabo de Santo Agostinho - PE, 54522-170',
  calendarDescription:
    'Missão especial: Chá de Bebê da Andreza! Player 3 está chegando! ♥',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=R.+Vit%C3%B3ria+R%C3%A9gia,+250+-+Paiva,+Cabo+de+Santo+Agostinho+-+PE,+54522-170',
};

/**
 * Dados da gestação para a barra de progresso da Ficha da Player 3:
 * 22 semanas em 20/12/2026 com DPP em 20/04/2027 (40 semanas / 280 dias).
 */
export const GESTATION_CONFIG = {
  startISO: '2026-07-14T00:00:00-03:00',
  dppISO: '2027-04-20T00:00:00-03:00',
  dppLabel: '20/04/2027',
  totalWeeks: 40,
};

/**
 * Meta de pacotes por tamanho de fralda:
 * - P: ~20% dos convites (5 pacotes)
 * - M: ~45% dos convites (10 a 12 pacotes)
 * - G: ~35% dos convites (8 a 9 pacotes)
 */
export const DIAPER_QUOTAS = {
  P: {
    label: 'Fralda P',
    limit: 5,
    weight: 0.2,
  },
  M: {
    label: 'Fralda M',
    limit: 12,
    weight: 0.45,
  },
  G: {
    label: 'Fralda G',
    limit: 9,
    weight: 0.35,
  },
};

export const GOOGLE_FORMS_CONFIG = {
  /**
   * URL do endpoint de envio do Google Forms.
   */
  formResponseUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSdOildbPk5_UxRykZMg-XMDvsw0Oifs_dqCYKtWYVI_nFiPPg/formResponse',

  /**
   * IDs dos campos do Google Forms (obtidos via "Gerar link preenchido automaticamente").
   */
  fields: {
    name: 'entry.1668076398',
    attendance: 'entry.627019097',
    companions: 'entry.2059717325',
    diaper: 'entry.360420727',
    message: 'entry.881953951',
  },

  /**
   * (Opcional e seguro para repo público) URL CSV publicada apenas de uma aba "Resumo"
   * da Planilha Google contendo somente as quantidades (sem nomes/recados).
   * Formato esperado: Tamanho,Quantidade (ex.: P,2 / M,5 / G,3) e opcionalmente Outro, Pessoas, Sim/Confirmados, Não/Recusas.
   */
  diaperCountsCsvUrl:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vRCS_DmQHmYjMFmUkeD-9Qysr_7IS0FcLHxgBGkOiU5bLnAYtzvVZj506k8ieHQ7lvgoUeTMZyfGA22/pub?gid=1001&single=true&output=csv',

  /**
   * URL CSV publicada da aba de respostas da Planilha Google vinculada ao Google Forms.
   */
  sheetCsvUrl:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vRCS_DmQHmYjMFmUkeD-9Qysr_7IS0FcLHxgBGkOiU5bLnAYtzvVZj506k8ieHQ7lvgoUeTMZyfGA22/pub?gid=1869731159&single=true&output=csv',

  /**
   * (Opcional) Link direto para a aba de Respostas do Google Forms ou para a Planilha Google.
   */
  responsesAdminUrl: '',

  /**
   * Nomes de registros de teste que devem ser desconsiderados da contagem e da listagem.
   */
  ignoredNames: ['Tayanna teste'],

  /**
   * Trechos dos títulos das colunas na Planilha Google vinculada ao Forms.
   * Mantém `companions` para contabilizar acompanhantes informados em confirmações anteriores.
   */
  sheetColumns: {
    timestamp: 'Carimbo de data/hora',
    name: 'Nome',
    attendance: 'comparecer',
    companions: 'Acompanhantes',
    diaper: 'fralda',
    message: 'Recado',
  },
};

export const LOCAL_STORAGE_KEY = 'player3_andreza_rsvps_v1';
export const SHEET_CSV_STORAGE_KEY = 'player3_andreza_sheet_csv_url_v1';
