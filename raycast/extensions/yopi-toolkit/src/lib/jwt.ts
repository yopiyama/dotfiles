// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。
import { createHmac, timingSafeEqual } from "node:crypto";

export const JWT_ALGORITHMS = ["HS256", "HS384", "HS512"] as const;
export type JwtAlgorithm = (typeof JWT_ALGORITHMS)[number];

const HASH_OF: Record<JwtAlgorithm, string> = { HS256: "sha256", HS384: "sha384", HS512: "sha512" };

function isJwtAlgorithm(value: unknown): value is JwtAlgorithm {
  return typeof value === "string" && (JWT_ALGORITHMS as readonly string[]).includes(value);
}

function hmac(algorithm: JwtAlgorithm, secret: string, data: string): Buffer {
  return createHmac(HASH_OF[algorithm], secret).update(data).digest();
}

function encodePart(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

export function signJwt(payload: object, secret: string, algorithm: JwtAlgorithm): string {
  const signingInput = `${encodePart({ alg: algorithm, typ: "JWT" })}.${encodePart(payload)}`;
  return `${signingInput}.${hmac(algorithm, secret, signingInput).toString("base64url")}`;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: unknown;
  /** デコード済み JSON の元の文字列。整形表示で数値などを崩さないために持つ。 */
  headerJson: string;
  payloadJson: string;
  signature: string;
  signingInput: string;
}

function decodePart(part: string, name: string): { json: string; value: unknown } {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) {
    throw new Error(`${name} が Base64URL として不正です`);
  }
  const json = Buffer.from(part, "base64url").toString("utf8");
  try {
    return { json, value: JSON.parse(json) };
  } catch {
    throw new Error(`${name} が JSON ではありません`);
  }
}

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("JWT は '.' で区切られた 3 つのパートからなります");
  }
  const [headerPart, payloadPart, signature] = parts;
  const header = decodePart(headerPart, "Header");
  if (header.value === null || typeof header.value !== "object" || Array.isArray(header.value)) {
    throw new Error("Header が JSON オブジェクトではありません");
  }
  const payload = decodePart(payloadPart, "Payload");
  return {
    header: header.value as Record<string, unknown>,
    payload: payload.value,
    headerJson: header.json,
    payloadJson: payload.json,
    signature,
    signingInput: `${headerPart}.${payloadPart}`,
  };
}

/** 署名が一致すれば true。HS256/384/512 以外の alg は例外。 */
export function verifyJwt(decoded: DecodedJwt, secret: string): boolean {
  const algorithm = decoded.header.alg;
  if (!isJwtAlgorithm(algorithm)) {
    throw new Error(`未対応のアルゴリズムです: ${String(algorithm)}`);
  }
  const expected = hmac(algorithm, secret, decoded.signingInput);
  const actual = Buffer.from(decoded.signature, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
