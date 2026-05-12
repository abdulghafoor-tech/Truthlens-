import type { Metadata } from "next";
import "./globals.css";
import HealthBanner from "./components/HealthBanner";

export const metadata: Metadata = {
  title: "TruthLens — AI Video Detector",
  description: "Detect AI-generated or manipulated videos with forensic analysis",
  openGraph: {
    title: "TruthLens — AI Video Detector",
    description: "Upload any video or image to detect AI generation and deepfakes.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <HealthBanner />
        {children}
      </body>
    </html>
  );
}
