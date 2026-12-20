"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import "./globals.css";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <html lang="en">
            <body className="flex min-h-screen items-center justify-center bg-background p-6 font-sans text-foreground">
                <main role="alert" className="max-w-md space-y-4 text-center">
                    <h1 className="text-xl font-semibold tracking-tight">Something went wrong</h1>
                    <p className="text-sm text-muted-foreground">
                        The application failed to load. {error.digest ? `Reference: ${error.digest}.` : ""}
                    </p>
                    <Button size="lg" onClick={() => retry()}>
                        Try again
                    </Button>
                </main>
            </body>
        </html>
    );
}
