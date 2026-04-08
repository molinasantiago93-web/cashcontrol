import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import { OrgProvider } from "@/lib/org-context";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CashFlow",
  description: "Control de caja, ventas y stock para tu negocio",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} h-full antialiased`}>
      <body className="h-full flex bg-gray-50">
        <OrgProvider>
          <Sidebar />
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </OrgProvider>
      </body>
    </html>
  );
}
