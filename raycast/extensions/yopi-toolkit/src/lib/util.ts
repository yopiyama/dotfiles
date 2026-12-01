export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 本文にバッククォートの連続が含まれても閉じないよう、それより長いフェンスで囲む。 */
export function codeBlock(text: string, language = ""): string {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  return `${fence}${language}\n${text}\n${fence}`;
}
