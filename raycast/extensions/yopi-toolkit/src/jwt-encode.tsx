import { Action, ActionPanel, Detail, Form, Icon, useNavigation } from "@raycast/api";
import { useState } from "react";
import { toUnixSeconds } from "./lib/datetime";
import { JWT_ALGORITHMS, JwtAlgorithm, signJwt } from "./lib/jwt";
import { codeBlock, errorMessage } from "./lib/util";

interface Values {
  algorithm: JwtAlgorithm;
  payload: string;
  secret: string;
}

function TokenDetail({ token }: { token: string }) {
  return (
    <Detail
      navigationTitle="JWT"
      markdown={codeBlock(token)}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard content={token} />
          <Action.Paste content={token} />
        </ActionPanel>
      }
    />
  );
}

export default function Command() {
  const { push } = useNavigation();
  const [payloadError, setPayloadError] = useState<string>();

  function sign({ algorithm, payload, secret }: Values) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(payload);
    } catch (error) {
      setPayloadError(errorMessage(error));
      return;
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      setPayloadError("JSON オブジェクトを入力してください");
      return;
    }
    push(<TokenDetail token={signJwt(parsed, secret, algorithm)} />);
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="署名" icon={Icon.Key} onSubmit={sign} />
        </ActionPanel>
      }
    >
      <Form.Dropdown id="algorithm" title="Algorithm" defaultValue="HS256">
        {JWT_ALGORITHMS.map((algorithm) => (
          <Form.Dropdown.Item key={algorithm} value={algorithm} title={algorithm} />
        ))}
      </Form.Dropdown>
      <Form.TextArea
        id="payload"
        title="Payload"
        defaultValue={JSON.stringify({ sub: "1234567890", iat: toUnixSeconds(new Date()) }, null, 2)}
        error={payloadError}
        onChange={() => setPayloadError(undefined)}
      />
      <Form.PasswordField id="secret" title="Secret" />
    </Form>
  );
}
