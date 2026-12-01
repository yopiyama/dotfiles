import { LaunchProps } from "@raycast/api";
import { createHash } from "node:crypto";
import { ConversionList, convertWith } from "./components/conversion-list";

const ALGORITHMS = [
  ["MD5", "md5"],
  ["SHA-1", "sha1"],
  ["SHA-256", "sha256"],
  ["SHA-384", "sha384"],
  ["SHA-512", "sha512"],
] as const;

function convert(input: string) {
  return {
    items: ALGORITHMS.map(([title, algorithm]) =>
      convertWith(title, () => createHash(algorithm).update(input, "utf8").digest("hex")),
    ),
  };
}

export default function Command(props: LaunchProps<{ arguments: Arguments.Hash }>) {
  return <ConversionList initialInput={props.arguments.input} placeholder="ハッシュ化するテキスト" convert={convert} />;
}
