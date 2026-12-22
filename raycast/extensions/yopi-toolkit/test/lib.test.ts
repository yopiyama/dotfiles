import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeBase64, decodeHex, encodeHex } from "../src/lib/codec.ts";
import { parseTimeInput, toLocalIsoString } from "../src/lib/datetime.ts";
import { generateEmail } from "../src/lib/email.ts";
import { formatJson } from "../src/lib/json.ts";
import { decodeJwt, signJwt, verifyJwt } from "../src/lib/jwt.ts";
import { countText } from "../src/lib/text.ts";

// https://jwt.io の初期表示のトークン
const JWT_IO_TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

test("signJwt は jwt.io と同じ HS256 トークンを生成する", () => {
  const payload = { sub: "1234567890", name: "John Doe", iat: 1516239022 };
  assert.equal(signJwt(payload, "your-256-bit-secret", "HS256"), JWT_IO_TOKEN);
});

test("verifyJwt は正しい秘密鍵でのみ true", () => {
  const decoded = decodeJwt(JWT_IO_TOKEN);
  assert.equal(verifyJwt(decoded, "your-256-bit-secret"), true);
  assert.equal(verifyJwt(decoded, "wrong"), false);
  assert.equal(verifyJwt(decodeJwt(signJwt({ a: 1 }, "k", "HS512")), "k"), true);
});

test("verifyJwt は HS 系以外の alg を拒否する", () => {
  const none = decodeJwt(`${Buffer.from('{"alg":"none"}').toString("base64url")}.e30.`);
  assert.throws(() => verifyJwt(none, ""), /未対応/);
});

test("decodeBase64 は標準・URL-safe・パディング省略を受け付ける", () => {
  assert.equal(decodeBase64("Pj4+Pw=="), ">>>?");
  assert.equal(decodeBase64("Pj4-Pw"), ">>>?");
  assert.equal(decodeBase64("aGVsbG8"), "hello");
  assert.equal(decodeBase64("aGVs bG8=\n"), "hello");
  assert.throws(() => decodeBase64("aGVsb"), /不正/);
  assert.throws(() => decodeBase64("//79"), /UTF-8/);
});

test("decodeHex は区切り文字と 0x を許容し、奇数桁を拒否する", () => {
  assert.equal(decodeHex("0x48,0x69 e3:81:82"), "Hiあ");
  assert.equal(decodeHex(encodeHex("日本語", " ")), "日本語");
  assert.throws(() => decodeHex("486"), /不正/);
});

test("parseTimeInput は桁数で秒とミリ秒以下を判別する", () => {
  const now = new Date(0);
  assert.equal(parseTimeInput("1700000000", now).date.toISOString(), "2023-11-14T22:13:20.000Z");
  assert.equal(parseTimeInput("1700000000123", now).date.toISOString(), "2023-11-14T22:13:20.123Z");
  assert.equal(parseTimeInput("1700000000123456", now).date.toISOString(), "2023-11-14T22:13:20.123Z");
  assert.equal(parseTimeInput("1700000000123456789", now).date.toISOString(), "2023-11-14T22:13:20.123Z");
  assert.equal(parseTimeInput("", now).date, now);
  assert.throws(() => parseTimeInput("yesterday-ish", now), /解釈できません/);
});

test("toLocalIsoString は同じ時刻を指す", () => {
  const date = new Date("2026-12-01T00:30:45.678Z");
  assert.equal(Date.parse(toLocalIsoString(date)), date.getTime());
});

test("formatJson は数値表記・キー順・文字列内の記号を保つ", () => {
  const input = '{"b":12345678901234567890,"2":1.0,"s":"a,\\"{}[]:","e":{},"l":[ ]}';
  assert.equal(
    formatJson(input, "  "),
    '{\n  "b": 12345678901234567890,\n  "2": 1.0,\n  "s": "a,\\"{}[]:",\n  "e": {},\n  "l": []\n}',
  );
  assert.equal(formatJson(formatJson(input, "  "), ""), input.replace("[ ]", "[]"));
  assert.throws(() => formatJson("{,}", "  "), SyntaxError);
});

test("generateEmail は User part + ランダム英数字 + Domain を返す", () => {
  assert.match(generateEmail("yopiyama+", "@example.com", "8"), /^yopiyama\+[a-z0-9]{8}@example\.com$/);
  assert.match(generateEmail("yopiyama+", "example.com", "1"), /^yopiyama\+[a-z0-9]@example\.com$/);
  assert.notEqual(generateEmail("a", "example.com", "32"), generateEmail("a", "example.com", "32"));
});

test("generateEmail はローカル部 64 文字・全体 254 文字を超える長さを拒否する", () => {
  assert.equal(generateEmail("yopiyama+", "example.com", "55").indexOf("@"), 64);
  assert.throws(() => generateEmail("yopiyama+", "example.com", "56"), /1〜55/);
  assert.throws(() => generateEmail("a".repeat(64), "example.com", "1"), /長すぎます/);

  const longDomain = `${"d".repeat(63)}.${"d".repeat(63)}.${"d".repeat(63)}.${"d".repeat(8)}`; // 200 文字
  assert.equal(generateEmail("abc", longDomain, "50").length, 254);
  assert.throws(() => generateEmail("abc", longDomain, "51"), /1〜50/);
});

test("generateEmail は不正な設定値を拒否する", () => {
  for (const length of ["", "0", "-1", "1.5", "1e1", "abc"]) {
    assert.throws(() => generateEmail("yopiyama+", "example.com", length), /整数/, length);
  }
  assert.throws(() => generateEmail("a b", "example.com", "8"), /User part/);
  assert.throws(() => generateEmail("a@b", "example.com", "8"), /User part/);
  assert.throws(() => generateEmail("a", "exa mple.com", "8"), /Domain/);
  assert.throws(() => generateEmail("a", "@", "8"), /Domain/);
});

test("countText は書記素・単語・行・バイトを数える", () => {
  assert.deepEqual(countText(""), { characters: 0, charactersWithoutWhitespace: 0, words: 0, lines: 0, bytes: 0 });
  // CRLF・ZWJ 絵文字・結合文字 (e + U+0301) はそれぞれ 1 文字
  assert.deepEqual(countText("Hello, world!\r\n👨‍👩‍👧 e\u0301"), {
    characters: 17,
    charactersWithoutWhitespace: 14,
    words: 3,
    lines: 2,
    bytes: 37,
  });
  assert.equal(countText("日本語の文章を数える").words > 1, true);
});
