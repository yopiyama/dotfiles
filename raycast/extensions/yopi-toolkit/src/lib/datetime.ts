// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。

export interface ParsedTime {
  date: Date;
  /** 入力をどう解釈したか */
  source: string;
}

/**
 * 空文字と "now" は現在時刻。数値は桁数で秒 / ミリ秒 / マイクロ秒 / ナノ秒を判別し、
 * それ以外は Date.parse に任せる (タイムゾーン指定のない日時はローカル時刻)。
 */
export function parseTimeInput(input: string, now: Date): ParsedTime {
  const text = input.trim();
  if (text === "" || text.toLowerCase() === "now") {
    return { date: now, source: "現在時刻" };
  }

  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const value = Number(text);
    const magnitude = Math.abs(value);
    const [ms, unit] =
      magnitude < 1e11
        ? [value * 1e3, "Unix 秒"]
        : magnitude < 1e14
          ? [value, "Unix ミリ秒"]
          : magnitude < 1e17
            ? [value / 1e3, "Unix マイクロ秒"]
            : [value / 1e6, "Unix ナノ秒"];
    return { date: validDate(ms), source: `${unit}として解釈` };
  }

  const parsed = Date.parse(text);
  if (Number.isNaN(parsed)) {
    throw new Error("日時として解釈できません");
  }
  return { date: validDate(parsed), source: "日時文字列として解釈" };
}

function validDate(ms: number): Date {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    throw new Error("扱える日時の範囲外です");
  }
  return date;
}

export function toUnixSeconds(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/** ローカルタイムゾーンのオフセット付き ISO 8601 (例: 2026-12-01T10:00:00.000+09:00) */
export function toLocalIsoString(date: Date): string {
  const pad = (n: number, width = 2) => String(Math.abs(n)).padStart(width, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  return (
    `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
];

const relativeFormat = new Intl.RelativeTimeFormat("ja", { numeric: "auto" });

export function formatRelative(date: Date, now: Date): string {
  const diffSeconds = (date.getTime() - now.getTime()) / 1000;
  const [unit, seconds] =
    RELATIVE_UNITS.find(([, unitSeconds]) => Math.abs(diffSeconds) >= unitSeconds) ?? RELATIVE_UNITS.at(-1)!;
  return relativeFormat.format(Math.round(diffSeconds / seconds), unit);
}
