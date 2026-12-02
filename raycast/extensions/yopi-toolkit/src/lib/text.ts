// node --test で直接読み込むため、このディレクトリのファイル同士で import しない。

export interface TextCounts {
  /** 書記素クラスタ単位 (絵文字や結合文字を 1 文字と数える) */
  characters: number;
  charactersWithoutWhitespace: number;
  /** 日本語は辞書ベースで単語に分割される */
  words: number;
  lines: number;
  bytes: number;
}

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });

export function countText(text: string): TextCounts {
  let characters = 0;
  let charactersWithoutWhitespace = 0;
  for (const { segment } of graphemeSegmenter.segment(text)) {
    characters++;
    if (!/^\s+$/.test(segment)) charactersWithoutWhitespace++;
  }
  let words = 0;
  for (const { isWordLike } of wordSegmenter.segment(text)) {
    if (isWordLike) words++;
  }
  return {
    characters,
    charactersWithoutWhitespace,
    words,
    lines: text === "" ? 0 : text.split(/\r\n|\r|\n/).length,
    bytes: Buffer.byteLength(text, "utf8"),
  };
}
