import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, DM_Sans, Dancing_Script, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "./context/ThemeContext";
import JsonLd from "@/components/JsonLd";
import AuthBootstrap from "./components/AuthBootstrap";
import NotificationPing from "./components/NotificationPing";
import { SITE } from "@/lib/site";

const jakartaSans = Plus_Jakarta_Sans({ 
  subsets: ["latin"],
  variable: '--font-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({ 
  subsets: ["latin"],
  variable: '--font-dm-sans',
  display: 'swap',
});

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: '--font-script',
  display: 'swap',
  weight: ['400', '700'],
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: '--font-bricolage',
  display: 'swap',
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
};

export const metadata: Metadata = {
  title: {
    default: "ShopSafeNG - Nigeria's Trusted Online Marketplace | Shop from Verified Vendors",
    template: "%s | ShopSafeNG"
  },
  description: "Discover quality products and services from trusted vendors across Nigeria. Shop fashion, food, beauty, home and more, and pay safely: your money is held until you confirm delivery.",
  keywords: [
    "online shopping Nigeria",
    "Nigerian marketplace",
    "buy products Nigeria",
    "trusted vendors Nigeria",
    "e-commerce Nigeria",
    "online store Nigeria",
    "shop electronics Nigeria",
    "fashion marketplace",
    "food delivery Nigeria",
    "beauty products Nigeria",
    "verified sellers",
    "ShopSafeNG",
    "ShopSafe",
    "social commerce",
    "vendor marketplace"
  ],
  authors: [{ name: "ShopSafeNG Team" }],
  creator: "ShopSafeNG",
  publisher: "ShopSafeNG",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(SITE.url),
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/images/shopsafe-icon.svg', type: 'image/svg+xml' },
      { url: '/images/Vector.png' },
    ],
    // /icon.png, /icon.svg and /apple-icon.png do not exist (404 on every page); add them to public/ to list them again.
    apple: [{ url: '/images/Vector.png' }],
  },
  openGraph: {
    title: "ShopSafeNG - Nigeria's Trusted Online Marketplace",
    description: "Shop from verified vendors across Nigeria. Your money is held until you confirm delivery.",
    url: SITE.url,
    siteName: 'ShopSafeNG',
    images: [
      {
        url: '/images/hero-3.jpg',
        width: 1200,
        height: 630,
        alt: 'ShopSafeNG - Shop n Get. Shopping Never Gets Stressful',
      },
    ],
    locale: 'en_NG',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "ShopSafeNG - Nigeria's Trusted Online Marketplace",
    description: "Shop from verified vendors across Nigeria. Pay safely.",
    images: ['/twitter-image.jpg'],
    creator: '@shopsafeng',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: 'your-google-verification-code',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakartaSans.variable} ${dmSans.variable} ${bricolage.variable} ${dancingScript.variable}`}>
      <head>
        <JsonLd />
      </head>
      <body className={jakartaSans.className}>
        <ThemeProvider>
          <AuthBootstrap />
          <NotificationPing />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}