import type { Language } from "../i18n";

const MONTH_NAMES: Record<Language, string[]> = {
  es: [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

const SHORT_MONTHS: Record<Language, string[]> = {
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const WEEKDAY_NAMES: Record<Language, string[]> = {
  es: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

const SHORT_WEEKDAYS: Record<Language, string[]> = {
  es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export function getMonthName(monthIndex: number, lang: Language = "es"): string {
  return MONTH_NAMES[lang][monthIndex];
}

export function getShortWeekdays(lang: Language = "es"): string[] {
  return SHORT_WEEKDAYS[lang];
}

export function formatShortMonthDay(date: Date, lang: Language = "es"): string {
  const shortMonth = SHORT_MONTHS[lang][date.getMonth()];
  if (lang === "es") {
    return `${date.getDate()} ${shortMonth}`;
  }
  return `${shortMonth} ${date.getDate()}`;
}

export function getLocalTodayStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateStr(str: string): Date {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateStr(d);
}

export function formatHeaderDate(dateStr: string, lang: Language = "es"): string {
  const d = parseDateStr(dateStr);
  const weekday = WEEKDAY_NAMES[lang][d.getDay()];
  const monthDay = formatShortMonthDay(d, lang);
  if (lang === "es") {
    return `${weekday}, ${monthDay} de ${d.getFullYear()}`;
  }
  return `${weekday}, ${monthDay}, ${d.getFullYear()}`;
}

export function formatSelectedDayTitle(dateStr: string, lang: Language = "es"): string {
  const d = parseDateStr(dateStr);
  return `${WEEKDAY_NAMES[lang][d.getDay()]}, ${formatShortMonthDay(d, lang)}`;
}

export function getMonthGridDates(year: number, month: number): Date[] {
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const startOffset = firstOfMonth.getDay();
  const totalSlots = startOffset + lastOfMonth.getDate();
  const cellCount = totalSlots > 35 ? 42 : 35;

  const gridStart = new Date(year, month, 1 - startOffset);
  const dates: Date[] = [];
  for (let i = 0; i < cellCount; i++) {
    dates.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  }
  return dates;
}

export function getWeekGridDates(anchorDateStr: string): Date[] {
  const anchor = parseDateStr(anchorDateStr);
  const sunday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay());
  const dates: Date[] = [];
  for (let i = 0; i < 7; i++) {
    dates.push(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i));
  }
  return dates;
}

export function formatWeekRangeHeading(dates: Date[], lang: Language = "es"): string {
  const first = dates[0];
  const last = dates[dates.length - 1];
  const firstLabel = formatShortMonthDay(first, lang);
  const lastLabel = formatShortMonthDay(last, lang);
  if (first.getFullYear() !== last.getFullYear()) {
    return `${firstLabel}, ${first.getFullYear()} – ${lastLabel}, ${last.getFullYear()}`;
  }
  return `${firstLabel} – ${lastLabel}, ${last.getFullYear()}`;
}
