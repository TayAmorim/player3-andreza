/**
 * Utilitários para salvar o evento no Google Calendar e baixar arquivo .ics (iPhone / Apple / Outlook).
 */

/**
 * Formata um objeto Date em formato UTC compacto usado por Google Calendar e iCalendar (YYYYMMDDTHHMMSSZ).
 * @param {Date} date
 * @returns {string}
 */
function formatUtcCalendarDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Escapa caracteres especiais para valores de texto RFC 5545 (.ics).
 * @param {string} value
 * @returns {string}
 */
function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Calcula datas de início e fim do evento.
 * @param {object} eventConfig
 * @returns {{ start: Date, end: Date, location: string, summary: string, description: string }}
 */
function resolveEventDetails(eventConfig) {
  const start = new Date(eventConfig.dateISO);
  const durationHours = Number(eventConfig.durationHours) || 4;
  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  const summary = `${eventConfig.title} • Player 3`;
  const location = `${eventConfig.venueName}, ${eventConfig.address}`;
  const description =
    eventConfig.calendarDescription ||
    `Missão especial: ${eventConfig.title}! ${eventConfig.subtitle}`;

  return { start, end, location, summary, description };
}

/**
 * Gera a URL oficial do Google Calendar com os dados do evento pré-preenchidos.
 * @param {object} eventConfig
 * @returns {string}
 */
export function buildGoogleCalendarUrl(eventConfig) {
  const { start, end, location, summary, description } = resolveEventDetails(eventConfig);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: `${formatUtcCalendarDate(start)}/${formatUtcCalendarDate(end)}`,
    details: description,
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Gera o conteúdo RFC 5545 (.ics) compatível com iPhone (Apple Calendar), Android e Outlook.
 * @param {object} eventConfig
 * @returns {string}
 */
export function buildIcsContent(eventConfig) {
  const { start, end, location, summary, description } = resolveEventDetails(eventConfig);
  const nowUtc = formatUtcCalendarDate(new Date());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Player 3 Andreza//Convite RSVP//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:cha-de-bebe-andreza-player3-2027@player3-andreza',
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${formatUtcCalendarDate(start)}`,
    `DTEND:${formatUtcCalendarDate(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Amanhã é o ${summary}!`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Dispara o download do arquivo .ics para importar no iPhone / Apple Calendar / Outlook.
 * @param {object} eventConfig
 */
export function downloadIcsFile(eventConfig) {
  const icsContent = buildIcsContent(eventConfig);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'cha-de-bebe-andreza-player3.ics';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1500);
}
