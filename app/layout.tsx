import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { InstallApp } from "@/components/install-app";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SuperApp V2", template: "%s | SuperApp V2" },
  description: "Inventory and billing for your shop.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SuperApp V2" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#1747a6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#content">Skip to content</a>
        <InstallApp />
        {children}
      </body>
    </html>
  );
}
