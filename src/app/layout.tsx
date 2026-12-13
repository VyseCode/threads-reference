import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Weave — Conversations, woven together",
    template: "%s | Weave",
  },
  description:
    "A fictional Threads-inspired reference clone: threaded posts, replies, reposts, quotes, follows, search, topics and activity — all local with invented data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="h-full antialiased">{children}</body>
    </html>
  );
}
