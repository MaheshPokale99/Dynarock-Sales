import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
    title: { default: "Dynarock Sales", template: "%s · Dynarock Sales" },
    description: "The Dynarock sales team's shared inbox, AI follow-ups and growth dashboard.",
    robots: { index: false, follow: false },
};

export const viewport: Viewport = {
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#ffffff" },
        { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
    ],
};

const APPLY_APPEARANCE = `try{var a=JSON.parse(localStorage.getItem("dynarock.appearance")||"{}"),d=document.documentElement.dataset;if(a.textSize)d.textSize=a.textSize;if(a.density)d.density=a.density}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full bg-background font-sans text-foreground">
                <script dangerouslySetInnerHTML={{ __html: APPLY_APPEARANCE }} />
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
