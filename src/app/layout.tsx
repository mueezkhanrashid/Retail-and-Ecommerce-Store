import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

// Premium type system: Manrope for headings, Inter for body.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap", weight: ["500", "600", "700", "800"] });
import { ThemeProvider } from "@/components/theme-provider";
import { Providers } from "@/components/providers";
import { Toaster } from "sonner";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationLd, websiteLd } from "@/lib/seo";

const SITE_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "OmniRetail — Online Shopping in Pakistan",
    template: "%s · OmniRetail",
  },
  description:
    "Shop the latest tech, fashion, home & more at OmniRetail. Great prices, fast nationwide delivery, cash on delivery and easy returns.",
  applicationName: "OmniRetail",
  keywords: [
    "online shopping Pakistan", "buy electronics", "fashion", "cash on delivery",
    "Easypaisa", "JazzCash", "OmniRetail", "ecommerce Pakistan",
  ],
  authors: [{ name: "OmniRetail" }],
  openGraph: {
    type: "website",
    siteName: "OmniRetail",
    title: "OmniRetail — Online Shopping in Pakistan",
    description:
      "Thousands of quality products at great prices with fast nationwide delivery, cash on delivery and easy returns.",
    url: SITE_URL,
    locale: "en_PK",
    // Static, pre-rendered social card (avoids @vercel/og build-time issues,
    // fully cross-platform — Windows/Linux/macOS).
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "OmniRetail — Online Shopping in Pakistan" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "OmniRetail — Online Shopping in Pakistan",
    description:
      "Thousands of quality products at great prices with fast nationwide delivery and easy returns.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OmniRetail",
  },
  // Standard (Chrome/Android) installable-web-app hint. Next's `appleWebApp`
  // only emits the deprecated `apple-mobile-web-app-capable` tag; adding the
  // modern `mobile-web-app-capable` here silences that console warning.
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#020617",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${manrope.variable}`}>
      <head>
        <JsonLd data={organizationLd()} />
        <JsonLd data={websiteLd()} />
      </head>
      <body>
        {/* Accessibility: keyboard users can jump straight to the page content. */}
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <Providers>{children}</Providers>
          <Toaster
            position="top-right"
            theme="light"
            closeButton
            toastOptions={{
              classNames: {
                toast: "!bg-white !border-[hsl(var(--border))] !text-foreground !shadow-lg",
                closeButton: "!bg-muted !border-[hsl(var(--border))] !text-foreground",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
