// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。
import { randomInt } from "node:crypto";

/** RFC 5321 4.5.3.1.1: ローカル部は 64 オクテットまで */
const MAX_LOCAL_LENGTH = 64;
/** RFC 5321 4.5.3.1.3: パスは 256 オクテットまで。前後の <> を除くと 254 */
const MAX_ADDRESS_LENGTH = 254;

// 大文字小文字を区別しないメールサービスでも衝突しにくいよう、小文字と数字だけを使う
const SUFFIX_CHARACTERS = "abcdefghijklmnopqrstuvwxyz0123456789";

// 後ろに必ず英数字が続くため、末尾の "." は許容する
const USER_PART = /^[\w!#$%&'*+/=?^`{|}~-]+(\.[\w!#$%&'*+/=?^`{|}~-]+)*\.?$/;
const DOMAIN = /^[a-z\d]([a-z\d-]{0,61}[a-z\d])?(\.[a-z\d]([a-z\d-]{0,61}[a-z\d])?)*$/i;

/** domain は先頭の "@" があってもなくてもよい。設定値が不正なら例外を投げる。 */
export function generateEmail(userPart: string, domain: string, suffixLength: string): string {
  const user = userPart.trim();
  const host = domain.trim().replace(/^@/, "");
  if (!USER_PART.test(user)) throw new Error("User part に使えない文字が含まれています");
  if (!DOMAIN.test(host)) throw new Error("Domain の形式が不正です");

  const maxLength = Math.min(MAX_LOCAL_LENGTH - user.length, MAX_ADDRESS_LENGTH - user.length - 1 - host.length);
  if (maxLength < 1) throw new Error("User part または Domain が長すぎます");

  const length = /^\d+$/.test(suffixLength.trim()) ? Number(suffixLength) : 0;
  if (length < 1 || length > maxLength) {
    throw new Error(`ランダム部分の長さは 1〜${maxLength} の整数にしてください`);
  }

  const suffix = Array.from({ length }, () => SUFFIX_CHARACTERS[randomInt(SUFFIX_CHARACTERS.length)]).join("");
  return `${user}${suffix}@${host}`;
}
