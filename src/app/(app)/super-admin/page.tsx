import type { Metadata } from "next";
import { SuperAdminView } from "@/components/modules/super-admin-view";

export const metadata: Metadata = {
  title: "Super Admin",
};

export default function SuperAdminPage() {
  return <SuperAdminView />;
}
