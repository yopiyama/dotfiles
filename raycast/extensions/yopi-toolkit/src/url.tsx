import { LaunchProps } from "@raycast/api";
import { ConversionList, convertWith } from "./components/conversion-list";

function convert(input: string) {
  return {
    items: [
      convertWith("encodeURIComponent", () => encodeURIComponent(input)),
      convertWith("encodeURI", () => encodeURI(input)),
      convertWith("Decoded", () => {
        try {
          return decodeURIComponent(input);
        } catch {
          throw new Error("不正なパーセントエンコーディングを含みます");
        }
      }),
    ],
  };
}

export default function Command(props: LaunchProps<{ arguments: Arguments.Url }>) {
  return <ConversionList initialInput={props.arguments.input} placeholder="テキストまたは URL" convert={convert} />;
}
