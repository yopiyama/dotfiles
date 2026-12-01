import { LaunchProps } from "@raycast/api";
import { ConversionList, convertWith } from "./components/conversion-list";
import { decodeHex, encodeHex } from "./lib/codec";

function convert(input: string) {
  return {
    items: [
      convertWith("Hex", () => encodeHex(input)),
      convertWith("Hex (スペース区切り)", () => encodeHex(input, " ")),
      convertWith("Decoded", () => decodeHex(input)),
    ],
  };
}

export default function Command(props: LaunchProps<{ arguments: Arguments.Hex }>) {
  return <ConversionList initialInput={props.arguments.input} placeholder="テキストまたは 16 進数" convert={convert} />;
}
