import {
  Action,
  ActionPanel,
  Color,
  Detail,
  Form,
  Icon,
  Keyboard,
  LaunchProps,
  List,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { useMemo, useState } from "react";
import { formatJson } from "./lib/json";
import { DecodedJwt, decodeJwt, verifyJwt } from "./lib/jwt";
import { toLocalIsoString } from "./lib/datetime";
import { codeBlock, errorMessage } from "./lib/util";

const TIME_CLAIMS = ["exp", "nbf", "iat"] as const;

function VerifySignatureForm({ decoded }: { decoded: DecodedJwt }) {
  async function verify({ secret }: { secret: string }) {
    try {
      const valid = verifyJwt(decoded, secret);
      await showToast(
        valid
          ? { style: Toast.Style.Success, title: "署名は有効です" }
          : { style: Toast.Style.Failure, title: "署名が一致しません" },
      );
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: "検証できません", message: errorMessage(error) });
    }
  }

  return (
    <Form
      navigationTitle="署名を検証"
      actions={
        <ActionPanel>
          <Action.SubmitForm title="検証" icon={Icon.CheckCircle} onSubmit={verify} />
        </ActionPanel>
      }
    >
      <Form.Description title="Algorithm" text={String(decoded.header.alg)} />
      <Form.PasswordField id="secret" title="Secret" />
    </Form>
  );
}

/**
 * 時刻クレームを JSON の上に表で出す。
 * List.Item.Detail の metadata は下部に固定されて JSON の表示領域を削るため使わない。
 */
function timeClaimsMarkdown(payload: unknown): string {
  if (payload === null || typeof payload !== "object") return "";
  const now = Date.now();
  const rows = TIME_CLAIMS.flatMap((name) => {
    const value = (payload as Record<string, unknown>)[name];
    if (typeof value !== "number") return [];
    const date = new Date(value * 1000);
    const expired = name === "exp" && date.getTime() <= now;
    return [`| ${name} | ${toLocalIsoString(date)}${expired ? " **(期限切れ)**" : ""} |`];
  });
  if (rows.length === 0) return "";
  return ["| Claim | 日時 |", "| --- | --- |", ...rows, "", ""].join("\n");
}

export default function Command(props: LaunchProps<{ arguments: Arguments.JwtDecode }>) {
  const [token, setToken] = useState(props.arguments.token ?? "");
  const { push } = useNavigation();
  const result = useMemo(() => {
    if (token.trim() === "") return undefined;
    try {
      return { decoded: decodeJwt(token) };
    } catch (error) {
      return { error: errorMessage(error) };
    }
  }, [token]);

  if (result === undefined || "error" in result) {
    return (
      <List searchText={token} onSearchTextChange={setToken} searchBarPlaceholder="JWT を貼り付け" filtering={false}>
        {result === undefined ? (
          <List.EmptyView icon={Icon.Key} title="JWT を入力してください" />
        ) : (
          <List.EmptyView icon={{ source: Icon.Warning, tintColor: Color.Red }} title={result.error} />
        )}
      </List>
    );
  }

  const { decoded } = result;
  const verifyAction = (
    <Action
      title="署名を検証"
      icon={Icon.CheckCircle}
      shortcut={{
        macOS: { modifiers: ["cmd", "shift"], key: "v" },
        Windows: { modifiers: ["ctrl", "shift"], key: "v" },
      }}
      onAction={() => push(<VerifySignatureForm decoded={decoded} />)}
    />
  );
  const parts = [
    { title: "Header", content: formatJson(decoded.headerJson, "  "), language: "json", prefix: "" },
    {
      title: "Payload",
      content: formatJson(decoded.payloadJson, "  "),
      language: "json",
      prefix: timeClaimsMarkdown(decoded.payload),
    },
    { title: "Signature", content: decoded.signature, language: "", prefix: "" },
  ];

  return (
    <List
      searchText={token}
      onSearchTextChange={setToken}
      searchBarPlaceholder="JWT を貼り付け"
      filtering={false}
      isShowingDetail
    >
      {parts.map(({ title, content, language, prefix }) => {
        const markdown = prefix + codeBlock(content, language);
        const copyActions = (
          <>
            <Action.CopyToClipboard content={content} />
            <Action.Paste content={content} />
          </>
        );
        return (
          <List.Item
            key={title}
            title={title}
            detail={<List.Item.Detail markdown={markdown} />}
            actions={
              <ActionPanel>
                {copyActions}
                <Action.Push
                  title="全画面で表示"
                  icon={Icon.Maximize}
                  shortcut={Keyboard.Shortcut.Common.Open}
                  target={
                    <Detail
                      navigationTitle={title}
                      markdown={markdown}
                      actions={
                        <ActionPanel>
                          {copyActions}
                          {verifyAction}
                        </ActionPanel>
                      }
                    />
                  }
                />
                {verifyAction}
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
