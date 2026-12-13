import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { AuthProvider } from "@/components/auth";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "جمعيتي | جمعيتك منظمة وقرعتها عادلة", template: "%s | جمعيتي" },
  description: "نظّم الجمعية من غير ورق ولا خناقات: مين دفع، ومين عليه الدور، وقرعة عادلة أي عضو يقدر يتحقق منها بنفسه.",
};

export const viewport: Viewport = { themeColor: "#066c4d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${arabic.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <AuthProvider>
          <SiteHeader />
          <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 sm:py-10">{children}</main>
        </AuthProvider>
        <footer className="text-center text-sm text-ink/50 py-6">
          جمعيتي بتسجّل وتنظّم بس. الفلوس نفسها مش بتعدّي من خلال التطبيق.
        </footer>
      </body>
    </html>
  );
}
