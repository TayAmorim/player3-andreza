/**
 * Configuração do Chá de Bebê da Andreza (Player 3).
 */

export const EVENT_CONFIG = {
  title: 'Chá de Bebê da Andreza',
  subtitle: 'Player 3 está chegando! ♥',
  dateISO: '2027-02-13T16:00:00-03:00',
  dateLabel: '13 de Fevereiro de 2027 (Sábado)',
  timeLabel: '16:00',
  venueName: 'Salão de Festas - Edifício Paradiso',
  address: 'R. Vitória Régia, 250 - Paiva, Cabo de Santo Agostinho - PE, 54522-170',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=R.+Vit%C3%B3ria+R%C3%A9gia,+250+-+Paiva,+Cabo+de+Santo+Agostinho+-+PE,+54522-170',
};

export const GOOGLE_FORMS_CONFIG = {
  /**
   * URL do endpoint de envio do Google Forms.
   * Exemplo: 'https://docs.google.com/forms/d/e/1FAIpQLSeXXXXXXXXXXXXX/formResponse'
   * Deixe vazio ('') enquanto estiver testando localmente.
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
   * (Opcional) URL CSV publicada da Planilha Google vinculada ao Google Forms.
   * Permite que o Painel da Mamãe (?admin=true ou #mamae) liste todas as respostas reais.
   * Como gerar: na Planilha -> Arquivo -> Compartilhar -> Publicar na web -> CSV.
   * Exemplo: 'https://docs.google.com/spreadsheets/d/e/2PACX-XXXX/pub?output=csv'
   */
  sheetCsvUrl: '',

  /**
   * (Opcional) Link direto para a aba de Respostas do Google Forms ou para a Planilha Google.
   * Se preenchido, exibe um botão "📊 Planilha" no topo do Painel da Mamãe.
   */
  responsesAdminUrl: '',

  /**
   * Trechos dos títulos das colunas na Planilha Google vinculada ao Forms.
   * Usados para localizar cada coluna automaticamente ao ler o CSV.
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
