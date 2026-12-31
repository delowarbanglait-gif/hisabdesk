import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Plus_Jakarta_Sans, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { PwaRegister } from "@/components/pwa/pwa-register";

const anekBangla = Anek_Bangla({
  subsets: ["bengali", "latin"],
  variable: "--font-anek-bangla",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-noto-bengali",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HisabDesk · হিসাবডেস্ক",
    template: "%s | HisabDesk",
  },
  description:
    "Lightweight business management for Bangladeshi shops and online sellers — Dashboard, Products, Sales, Expenses, Orders, Reports & WhatsApp invoicing.",
  applicationName: "HisabDesk",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HisabDesk",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f6a4f",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${anekBangla.variable} ${plusJakarta.variable} ${notoBengali.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full antialiased">
        <AppProvider>
          <PwaRegister />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
