import type { Metadata } from "next";
import { Fredoka, IBM_Plex_Mono } from "next/font/google";
import { Wifi, BatteryFull, SignalHigh } from "lucide-react";
import AccessibilityPanel from "@/components/AccessibilityPanel";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

// Kuno's signature detail — timestamps/call-log metadata only (screen 3).
// See docs/ui-brief-v2.md: "don't use the mono face anywhere else."
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kuno",
  description: "Kuno — Juno notices. Kuno acts.",
};

const FONT_SCALE_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("kuno-font-scale");
    if (stored) {
      document.documentElement.style.setProperty("--font-scale", stored);
    }
  } catch (e) {}
})();
`;

const COLOR_INTENSITY_INIT_SCRIPT = `
(function () {
  try {
    var steps = [
      { s: 1, b: 1 },
      { s: 0.85, b: 0.98 },
      { s: 0.7, b: 0.96 },
      { s: 0.55, b: 0.94 },
      { s: 0.4, b: 0.92 }
    ];
    var stored = localStorage.getItem("kuno-color-intensity");
    var index = stored !== null ? parseInt(stored, 10) : -1;
    var step = steps[index] || steps[0];
    var root = document.documentElement;
    root.style.setProperty("--color-saturate", String(step.s));
    root.style.setProperty("--color-brightness", String(step.b));
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: FONT_SCALE_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: COLOR_INTENSITY_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <div className="phone-stage">
          <div className="phone-frame">
            {/* Side buttons — pseudo-realism only, purely decorative */}
            <div className="phone-button phone-button-mute" aria-hidden="true" />
            <div className="phone-button phone-button-volume-up" aria-hidden="true" />
            <div className="phone-button phone-button-volume-down" aria-hidden="true" />
            <div className="phone-button phone-button-power" aria-hidden="true" />

            <div className="phone-screen">
              <div className="phone-status-bar" aria-hidden="true">
                <span>9:41</span>
                <div className="phone-dynamic-island" />
                <span className="phone-status-icons">
                  <SignalHigh size={14} strokeWidth={2.5} />
                  <Wifi size={14} strokeWidth={2.5} />
                  <BatteryFull size={16} strokeWidth={2} />
                </span>
              </div>
              <div className="app-shell flex flex-1 flex-col">
                {children}
                <AccessibilityPanel />
              </div>
              <div className="phone-home-indicator" aria-hidden="true" />
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
