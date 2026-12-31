import type { Metadata } from "next";
import { AccountSettingsView } from "@/components/modules/account-settings-view";

export const metadata: Metadata = {
  title: "Account & Security",
};

export default function AccountPage() {
  return <AccountSettingsView />;
}
