import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const viewport = { themeColor: "#00654d" };

export const metadata = {
  referrer: "no-referrer",
  appleWebApp: { capable: true, title: "CourtSplit" },
  title: "CourtSplit | Badminton expense splitter",
  description:
    "Split court fees and shuttle costs, calculate fair shares and settle up with UPI.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
