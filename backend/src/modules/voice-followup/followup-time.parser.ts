import { FollowUpIntentType, TimeParseOptions, TimeParseResult } from './followup.types';

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  ravivar: 0,
  monday: 1,
  somvar: 1,
  tuesday: 2,
  mangalvar: 2,
  wednesday: 3,
  budhvar: 3,
  thursday: 4,
  guruvar: 4,
  friday: 5,
  shukravar: 5,
  saturday: 6,
  shanivar: 6,
};

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  let hour = Number(map.hour);
  if (hour === 24) hour = 0;

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    weekday: weekdayMap[map.weekday] ?? 0,
  };
}

function getTimezoneOffsetString(timeZone: string, refDate: Date): string {
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') {
    return '+05:30';
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'shortOffset',
  });
  const part = formatter.formatToParts(refDate).find((p) => p.type === 'timeZoneName')?.value;
  if (!part || part === 'GMT' || part === 'UTC') return '+00:00';
  const match = part.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return '+05:30';
  const sign = match[1];
  const hh = match[2].padStart(2, '0');
  const mm = (match[3] ?? '00').padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addCalendarDays(year: number, month: number, day: number, deltaDays: number): {
  year: number;
  month: number;
  day: number;
} {
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

function formatIsoWithOffset(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  offset: string
): string {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:00${offset}`;
}

function formatNormalizedSlot(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  offset: string
): string {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}${offset}`;
}

/**
 * Parses natural-language English/Hindi/Hinglish scheduling expressions into
 * timezone-aware ISO 8601 timestamps without ever inventing ambiguous dates or times.
 */
export function parseFollowUpTime(
  utterance: string,
  intentType: FollowUpIntentType,
  options?: TimeParseOptions
): TimeParseResult {
  const timezone = options?.timezone || DEFAULT_TIMEZONE;
  const referenceDate =
    options?.referenceTime instanceof Date
      ? options.referenceTime
      : options?.referenceTime
        ? new Date(options.referenceTime)
        : new Date();

  const text = (utterance ?? '').trim();
  const lower = text.toLowerCase();

  // Uncertain expressions without concrete date/time
  if (
    /\b(?:baad\s+mein|later|sometime|whenever|after\s+some\s+time|kuch\s+der\s+baad|thodi\s+der\s+mein)\b/i.test(
      lower
    ) &&
    !/\b\d{1,2}(?::\d{2})?\s*(?:am|pm|baje|o'clock)?\b/i.test(lower)
  ) {
    return {
      intentType,
      scheduledAt: null,
      normalizedSlot: null,
      timezone,
      timeUncertain: true,
      clarificationRequired: true,
      clarificationReason: 'UNCERTAIN_EXPRESSION',
    };
  }

  const refParts = getZonedParts(referenceDate, timezone);
  let targetYear = refParts.year;
  let targetMonth = refParts.month;
  let targetDay = refParts.day;
  let hasExplicitDate = false;

  // 1. Resolve date component
  if (/\b(?:parso|day\s+after\s+tomorrow)\b/i.test(lower)) {
    const next = addCalendarDays(refParts.year, refParts.month, refParts.day, 2);
    targetYear = next.year;
    targetMonth = next.month;
    targetDay = next.day;
    hasExplicitDate = true;
  } else if (/\b(?:kal|tomorrow)\b/i.test(lower)) {
    const next = addCalendarDays(refParts.year, refParts.month, refParts.day, 1);
    targetYear = next.year;
    targetMonth = next.month;
    targetDay = next.day;
    hasExplicitDate = true;
  } else if (/\b(?:aaj|today)\b/i.test(lower)) {
    hasExplicitDate = true;
  } else {
    // Check named weekday
    for (const [dayName, dayIdx] of Object.entries(WEEKDAYS)) {
      if (new RegExp(`\\b${dayName}\\b`, 'i').test(lower)) {
        let delta = (dayIdx - refParts.weekday + 7) % 7;
        if (delta === 0) delta = 7; // upcoming occurrence
        const next = addCalendarDays(refParts.year, refParts.month, refParts.day, delta);
        targetYear = next.year;
        targetMonth = next.month;
        targetDay = next.day;
        hasExplicitDate = true;
        break;
      }
    }
  }

  // 2. Resolve time component
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|o'?clock)?\b/i);
  if (!timeMatch) {
    // e.g. "Subah" or "Kal" without a specific numeric time
    return {
      intentType,
      scheduledAt: null,
      normalizedSlot: null,
      timezone,
      timeUncertain: true,
      clarificationRequired: true,
      clarificationReason: hasExplicitDate ? 'TIME_NOT_SPECIFIED' : 'DATE_UNCERTAIN',
    };
  }

  const rawHour = Number(timeMatch[1]);
  const minute = timeMatch[2] ? Number(timeMatch[2]) : 0;
  const meridiemToken = (timeMatch[3] || '').toLowerCase();

  if (rawHour < 0 || rawHour > 23 || minute < 0 || minute > 59) {
    return {
      intentType,
      scheduledAt: null,
      normalizedSlot: null,
      timezone,
      timeUncertain: true,
      clarificationRequired: true,
      clarificationReason: 'TIME_NOT_SPECIFIED',
    };
  }

  const hasMorningContext = /\b(?:subah|morning|savere|am)\b/i.test(lower);
  const hasEveningContext = /\b(?:shaam|sham|dopahar|afternoon|evening|raat|night|pm)\b/i.test(lower);

  let hour24 = rawHour;

  if (meridiemToken === 'pm' || (hasEveningContext && !hasMorningContext)) {
    if (rawHour >= 1 && rawHour <= 11) {
      hour24 = rawHour + 12;
    } else if (rawHour === 12) {
      hour24 = 12;
    }
  } else if (meridiemToken === 'am' || (hasMorningContext && !hasEveningContext)) {
    if (rawHour === 12) {
      hour24 = 0;
    }
  } else if (rawHour >= 1 && rawHour <= 12) {
    // Ambiguous hour like "5 o'clock" or "5 baje" without subah/shaam/AM/PM
    return {
      intentType,
      scheduledAt: null,
      normalizedSlot: null,
      timezone,
      timeUncertain: true,
      clarificationRequired: true,
      clarificationReason: 'AM_PM_AMBIGUOUS',
    };
  }

  // If no explicit date was mentioned, assume today if in future, else require clarification
  const offset = getTimezoneOffsetString(timezone, referenceDate);
  const isoTimestamp = formatIsoWithOffset(targetYear, targetMonth, targetDay, hour24, minute, offset);
  const parsedEpoch = new Date(isoTimestamp).getTime();

  if (Number.isNaN(parsedEpoch) || parsedEpoch <= referenceDate.getTime()) {
    return {
      intentType,
      scheduledAt: null,
      normalizedSlot: null,
      timezone,
      timeUncertain: true,
      clarificationRequired: true,
      clarificationReason: 'PAST_TIME',
    };
  }

  return {
    intentType,
    scheduledAt: isoTimestamp,
    normalizedSlot: formatNormalizedSlot(targetYear, targetMonth, targetDay, hour24, minute, offset),
    timezone,
    timeUncertain: false,
    clarificationRequired: false,
    clarificationReason: 'NONE',
    parsedComponents: {
      year: targetYear,
      month: targetMonth,
      day: targetDay,
      hour: hour24,
      minute,
    },
  };
}
