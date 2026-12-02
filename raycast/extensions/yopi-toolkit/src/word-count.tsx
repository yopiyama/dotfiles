import { Action, ActionPanel, Clipboard, Form } from "@raycast/api";
import { useEffect, useMemo, useState } from "react";
import { countText } from "./lib/text";

export default function Command() {
  const [text, setText] = useState("");

  // クリップボードの文字列を初期値にする。読み込み前に入力が始まっていれば上書きしない。
  useEffect(() => {
    Clipboard.readText().then((clipboard) => {
      if (clipboard) setText((current) => current || clipboard);
    });
  }, []);

  const rows = useMemo(() => {
    const counts = countText(text);
    return [
      ["文字数", counts.characters],
      ["文字数 (空白・改行除く)", counts.charactersWithoutWhitespace],
      ["単語数", counts.words],
      ["行数", counts.lines],
      ["バイト数 (UTF-8)", counts.bytes],
    ] as const;
  }, [text]);
  const summary = rows.map(([title, count]) => `${title}: ${count}`).join("\n");

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="集計をコピー" content={summary} />
        </ActionPanel>
      }
    >
      <Form.TextArea id="text" title="Text" value={text} onChange={setText} />
      {rows.map(([title, count]) => (
        <Form.Description key={title} title={title} text={count.toLocaleString()} />
      ))}
    </Form>
  );
}
