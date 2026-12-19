import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bus SideSense",
  description:
    "A smarter way to choose the shadier side of the bus. Bus SideSense analyses your route and the sun’s position to help make your journey more comfortable.",
  icons: { icon: "/sidesense-icon.png", apple: "/sidesense-icon.png" },
  openGraph: {
    title: "Bus SideSense",
    description: "Find the shadier side of your bus journey.",
    images: ["/logo_Transparent.png"],
  },
};

// No webfont is loaded on purpose: the UI uses the system sans stack, which
// removes a build-time network fetch and a render-blocking request.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
