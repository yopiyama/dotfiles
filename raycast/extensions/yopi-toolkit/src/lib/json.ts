// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。

/**
 * JSON の空白だけを組み替える。JSON.parse → stringify と違い、
 * 2^53 を超える整数・数値の表記 (1.0, 1e5)・キー順・重複キーを入力のまま保つ。
 * indent が空文字なら最小化する。不正な JSON は JSON.parse の SyntaxError を投げる。
 */
export function formatJson(text: string, indent: string): string {
  JSON.parse(text);

  const newline = (depth: number) => (indent ? "\n" + indent.repeat(depth) : "");
  let out = "";
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    switch (char) {
      case '"': {
        // 検証済みなので、エスケープを読み飛ばせば必ず閉じ引用符が見つかる。
        let end = i + 1;
        while (text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
        out += text.slice(i, end + 1);
        i = end;
        break;
      }
      case "{":
      case "[": {
        let next = i + 1;
        while (/\s/.test(text[next])) next++;
        if (text[next] === (char === "{" ? "}" : "]")) {
          out += char + text[next];
          i = next;
        } else {
          depth++;
          out += char + newline(depth);
        }
        break;
      }
      case "}":
      case "]":
        depth--;
        out += newline(depth) + char;
        break;
      case ",":
        out += "," + newline(depth);
        break;
      case ":":
        out += indent ? ": " : ":";
        break;
      case " ":
      case "\t":
      case "\n":
      case "\r":
        break;
      default:
        out += char;
    }
  }
  return out;
}
