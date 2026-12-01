import { LaunchProps } from "@raycast/api";
import { ConversionList, convertWith } from "./components/conversion-list";
import { decodeBase64 } from "./lib/codec";

function convert(input: string) {
  const bytes = Buffer.from(input, "utf8");
  return {
    items: [
      convertWith("Base64", () => bytes.toString("base64")),
      convertWith("Base64URL", () => bytes.toString("base64url")),
      convertWith("Decoded", () => decodeBase64(input)),
    ],
  };
}

export default function Command(props: LaunchProps<{ arguments: Arguments.Base64 }>) {
  return <ConversionList initialInput={props.arguments.input} placeholder="テキストまたは Base64" convert={convert} />;
}
