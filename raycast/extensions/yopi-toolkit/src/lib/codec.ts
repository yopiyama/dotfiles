// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。

const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

function decodeUtf8(bytes: Uint8Array): string {
  try {
    return utf8Decoder.decode(bytes);
  } catch {
    throw new Error("UTF-8 の文字列として解釈できません");
  }
}

/** 標準の Base64 と Base64URL の両方を受け付け、パディングは省略可。 */
export function decodeBase64(input: string): string {
  const compact = input.replace(/\s+/g, "");
  const body = compact.replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/_-]*$/.test(body) || compact.length - body.length > 2 || body.length % 4 === 1) {
    throw new Error("Base64 として不正な文字列です");
  }
  return decodeUtf8(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64"));
}

export function encodeHex(text: string, separator = ""): string {
  const hex = Buffer.from(text, "utf8").toString("hex");
  return separator ? (hex.match(/../g) ?? []).join(separator) : hex;
}

/** `48656c6c6f`, `48 65 6c`, `0x48,0x65`, `48:65` のような表記を受け付ける。 */
export function decodeHex(input: string): string {
  const hex = input
    .split(/[\s,:]+/)
    .filter(Boolean)
    .map((token) => token.replace(/^0x/i, ""))
    .join("");
  if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2 !== 0) {
    throw new Error("16 進数として不正な文字列です");
  }
  return decodeUtf8(Buffer.from(hex, "hex"));
}
