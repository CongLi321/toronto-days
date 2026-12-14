import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { favicon } from "./siteBrand";
import "./globals.css";
import "./phone-fit.css";
import "./posterGallery.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Toronto Days · Toronto Life",
  description: "A 3D city-life game set in Toronto: explore the city map, work and hustle, rent or buy a home, make friends",
  applicationName: "Toronto Days",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }, favicon],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Toronto Days", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

// 这是个游戏：不让双击、双指把整个页面放大（3D 画面里的缩放由游戏自己处理）；刘海屏铺满
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#2b2540",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
