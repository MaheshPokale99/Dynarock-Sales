"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorState } from "@/components/common/page-header";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/hooks/use-auth";
import { errorMessage } from "@/lib/api";

export default function Page() {
    const router = useRouter();
    const { data: me, isPending, isError, error, refetch } = useMe();

    useEffect(() => {
        if (isPending || isError) return;
        router.replace(me ? me.preferences.landingPage : "/login");
    }, [me, isPending, isError, router]);

    if (isError) {
        return (
            <main className="mx-auto max-w-lg p-6">
                <ErrorState
                    title="Can’t reach Dynarock Sales"
                    message={errorMessage(error)}
                    onRetry={() => void refetch()}
                />
            </main>
        );
    }
    return (
        <main className="flex min-h-svh items-center justify-center" role="status" aria-label="Loading">
            <Spinner />
        </main>
    );
}
