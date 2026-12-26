import type { Metadata } from "next";
import { Navbar } from "@/components/ui/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "TileHunt — 1v1 & Solo Word Grid",
  description: "4x4 word hunt game",
};

const themeInitScript = `
  try {
    var key = "tilehunt:theme:v1";
    var saved = localStorage.getItem(key);
    var prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    var theme = (saved === "light" || saved === "dark") ? saved : (prefersLight ? "light" : "dark");
    var root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased selection:bg-[var(--accent-primary)]/30 selection:text-white">
        <div className="min-h-screen flex flex-col tilehunt-grid-bg">
          <Navbar />
          <div className="flex-1">{children}</div>
        </div>
      </body>
    </html>
  );
}