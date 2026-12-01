import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { ReactNode, useMemo, useState } from "react";
import { codeBlock, errorMessage } from "../lib/util";

export type Conversion = { title: string } & ({ value: string } | { error: string });

export interface ConversionResult {
  sectionTitle?: string;
  items: Conversion[];
}

/** 変換関数の例外をその行のエラー表示に変える。 */
export function convertWith(title: string, convert: () => string): Conversion {
  try {
    return { title, value: convert() };
  } catch (error) {
    return { title, error: errorMessage(error) };
  }
}

// 長い値や改行を含む値は 1 行の subtitle では読めないので、詳細ペインに全文を出す。
function needsDetail(items: Conversion[]): boolean {
  return items.some((item) => "value" in item && (item.value.length > 48 || item.value.includes("\n")));
}

export function ConversionItem({
  item,
  showDetail,
  extraActions,
}: {
  item: Conversion;
  showDetail: boolean;
  extraActions?: ReactNode;
}) {
  if ("error" in item) {
    return (
      <List.Item
        title={item.title}
        subtitle={showDetail ? undefined : item.error}
        icon={{ source: Icon.Warning, tintColor: Color.Red }}
        detail={<List.Item.Detail markdown={item.error} />}
        actions={extraActions ? <ActionPanel>{extraActions}</ActionPanel> : undefined}
      />
    );
  }
  return (
    <List.Item
      title={item.title}
      subtitle={showDetail ? undefined : item.value}
      detail={<List.Item.Detail markdown={codeBlock(item.value)} />}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard content={item.value} />
          <Action.Paste content={item.value} />
          {extraActions}
        </ActionPanel>
      }
    />
  );
}

/** 検索バーの入力を変換し、結果を 1 行ずつ表示する。 */
export function ConversionList({
  initialInput = "",
  placeholder,
  convert,
  allowEmptyInput = false,
}: {
  initialInput?: string;
  placeholder: string;
  convert: (input: string) => ConversionResult;
  allowEmptyInput?: boolean;
}) {
  const [input, setInput] = useState(initialInput);
  const result = useMemo((): ConversionResult | { error: string } | undefined => {
    if (input === "" && !allowEmptyInput) return undefined;
    try {
      return convert(input);
    } catch (error) {
      return { error: errorMessage(error) };
    }
  }, [input, convert, allowEmptyInput]);

  const items = result && "items" in result ? result.items : [];
  const showDetail = needsDetail(items);

  return (
    <List
      searchText={input}
      onSearchTextChange={setInput}
      searchBarPlaceholder={placeholder}
      filtering={false}
      isShowingDetail={showDetail}
    >
      {result === undefined ? (
        <List.EmptyView icon={Icon.Text} title="変換する文字列を入力してください" />
      ) : "error" in result ? (
        <List.EmptyView icon={{ source: Icon.Warning, tintColor: Color.Red }} title={result.error} />
      ) : (
        <List.Section title={result.sectionTitle}>
          {result.items.map((item) => (
            <ConversionItem key={item.title} item={item} showDetail={showDetail} />
          ))}
        </List.Section>
      )}
    </List>
  );
}
