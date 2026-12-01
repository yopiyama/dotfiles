import { LaunchProps } from "@raycast/api";
import { useCallback, useEffect, useState } from "react";
import { ConversionList } from "./components/conversion-list";
import { formatRelative, parseTimeInput, toLocalIsoString, toUnixSeconds } from "./lib/datetime";

export default function Command(props: LaunchProps<{ arguments: Arguments.Datetime }>) {
  // 入力が空のとき現在時刻を表示し続けるため、1 秒ごとに更新する。
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const convert = useCallback(
    (input: string) => {
      const { date, source } = parseTimeInput(input, now);
      return {
        sectionTitle: source,
        items: [
          { title: "Unix (秒)", value: String(toUnixSeconds(date)) },
          { title: "Unix (ミリ秒)", value: String(date.getTime()) },
          { title: "ISO 8601 (UTC)", value: date.toISOString() },
          { title: "ISO 8601 (ローカル)", value: toLocalIsoString(date) },
          { title: "HTTP Date (RFC 9110)", value: date.toUTCString() },
          { title: "相対時間", value: formatRelative(date, now) },
        ],
      };
    },
    [now],
  );

  return (
    <ConversionList
      initialInput={props.arguments.input}
      placeholder="空欄で現在時刻 / Unix 時刻 / 2026-12-01 10:00 など"
      convert={convert}
      allowEmptyInput
    />
  );
}
