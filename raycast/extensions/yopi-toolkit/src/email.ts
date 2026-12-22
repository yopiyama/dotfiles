import {
  Clipboard,
  closeMainWindow,
  getPreferenceValues,
  openCommandPreferences,
  showHUD,
  showToast,
  Toast,
} from "@raycast/api";
import { generateEmail } from "./lib/email";
import { errorMessage } from "./lib/util";

export default async function Command() {
  const { userPart, domain, suffixLength } = getPreferenceValues<Preferences.Email>();

  let email: string;
  try {
    email = generateEmail(userPart, domain, suffixLength);
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Email を生成できません",
      message: errorMessage(error),
      primaryAction: { title: "設定を開く", onAction: () => openCommandPreferences() },
    });
    return;
  }

  // 貼り付け先がなくてもクリップボードに残るよう、先にコピーする
  await Clipboard.copy(email);
  await closeMainWindow();
  await Clipboard.paste(email);
  await showHUD(`${email} をコピーして貼り付けました`);
}
