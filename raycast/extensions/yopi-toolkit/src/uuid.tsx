import { Action, Icon, Keyboard, List } from "@raycast/api";
import { randomUUID } from "node:crypto";
import { useState } from "react";
import { ConversionItem } from "./components/conversion-list";

export default function Command() {
  const [uuid, setUuid] = useState(() => randomUUID());
  const regenerate = (
    <Action
      title="再生成"
      icon={Icon.ArrowClockwise}
      shortcut={Keyboard.Shortcut.Common.Refresh}
      onAction={() => setUuid(randomUUID())}
    />
  );
  const items = [
    { title: "UUID v4", value: uuid },
    { title: "UUID v4 (ハイフンなし)", value: uuid.replaceAll("-", "") },
  ];

  return (
    <List>
      {items.map((item) => (
        <ConversionItem key={item.title} item={item} showDetail={false} extraActions={regenerate} />
      ))}
    </List>
  );
}
