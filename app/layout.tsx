import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "M/S Narayan Enterprises", description: "Business management platform" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
