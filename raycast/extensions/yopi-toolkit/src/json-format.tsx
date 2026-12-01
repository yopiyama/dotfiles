import { Action, ActionPanel, Clipboard, Detail, Form, Icon, Keyboard, useNavigation } from "@raycast/api";
import { useEffect, useState } from "react";
import { formatJson } from "./lib/json";
import { codeBlock, errorMessage } from "./lib/util";

function FormattedJson({ json }: { json: string }) {
  const pretty = formatJson(json, "  ");
  const minified = formatJson(json, "");
  return (
    <Detail
      navigationTitle="Formatted JSON"
      markdown={codeBlock(pretty, "json")}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="整形済みをコピー" content={pretty} />
          <Action.Paste title="整形済みを貼り付け" content={pretty} />
          <Action.CopyToClipboard
            title="最小化してコピー"
            content={minified}
            shortcut={Keyboard.Shortcut.Common.Copy}
          />
          <Action.Paste
            title="最小化して貼り付け"
            content={minified}
            shortcut={{
              macOS: { modifiers: ["cmd", "shift"], key: "v" },
              Windows: { modifiers: ["ctrl", "shift"], key: "v" },
            }}
          />
        </ActionPanel>
      }
    />
  );
}

export default function Command() {
  const { push } = useNavigation();
  const [json, setJson] = useState("");
  const [error, setError] = useState<string>();

  // クリップボードが JSON ならそれを初期値にする。読み込み前に入力が始まっていれば上書きしない。
  useEffect(() => {
    Clipboard.readText().then((text) => {
      if (!text) return;
      try {
        JSON.parse(text);
      } catch {
        return;
      }
      setJson((current) => current || text);
    });
  }, []);

  function format() {
    try {
      JSON.parse(json);
    } catch (parseError) {
      setError(errorMessage(parseError));
      return;
    }
    push(<FormattedJson json={json} />);
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="整形" icon={Icon.Code} onSubmit={format} />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="json"
        title="JSON"
        value={json}
        error={error}
        onChange={(text) => {
          setJson(text);
          setError(undefined);
        }}
      />
    </Form>
  );
}
