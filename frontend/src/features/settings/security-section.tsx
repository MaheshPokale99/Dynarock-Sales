"use client";

import { Laptop, LogOut, Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/page-header";
import { PasswordInput } from "@/components/common/password-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useChangePassword, useEndSession, useSessions } from "@/hooks/use-auth";
import { ApiError, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { SettingsGroup, SettingsSection } from "./setting-row";

function deviceName(userAgent: string) {
    const system = /Windows/i.test(userAgent)
        ? "Windows"
        : /Android/i.test(userAgent)
          ? "Android"
          : /iPhone|iPad/i.test(userAgent)
            ? "iPhone or iPad"
            : /Mac OS/i.test(userAgent)
              ? "Mac"
              : /Linux/i.test(userAgent)
                ? "Linux"
                : "Unknown device";
    const app = /Electron/i.test(userAgent)
        ? "Dynarock app"
        : /Edg\//i.test(userAgent)
          ? "Edge"
          : /Firefox/i.test(userAgent)
            ? "Firefox"
            : /Chrome/i.test(userAgent)
              ? "Chrome"
              : /Safari/i.test(userAgent)
                ? "Safari"
                : "Browser";
    return `${app} on ${system}`;
}

export function SecuritySection() {
    return (
        <SettingsSection title="Password and devices" description="Keep your account yours.">
            <PasswordForm />
            <Sessions />
        </SettingsSection>
    );
}

function PasswordForm() {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [repeat, setRepeat] = useState("");
    const change = useChangePassword();
    const currentError = change.error instanceof ApiError ? change.error.fieldError("currentPassword") : undefined;
    const mismatch = repeat.length > 0 && repeat !== next;

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        change.mutate(
            { current, next },
            {
                onSuccess: () => {
                    setCurrent("");
                    setNext("");
                    setRepeat("");
                    toast.success("Password changed. Other devices were signed out.");
                },
                onError: (err) => {
                    if (!(err instanceof ApiError && err.fieldError("currentPassword"))) toast.error(errorMessage(err));
                },
            },
        );
    };

    return (
        <form onSubmit={save}>
            <SettingsGroup
                title="Change password"
                description="You stay signed in here. Every other device is signed out."
                footer={
                    <Button
                        type="submit"
                        size="sm"
                        disabled={!current || next.length < 8 || repeat !== next || change.isPending}
                    >
                        {change.isPending && <Spinner data-icon="inline-start" />}
                        Change password
                    </Button>
                }
            >
                <div className="grid gap-4 p-4 sm:grid-cols-3">
                    <Field data-invalid={Boolean(currentError)}>
                        <FieldLabel htmlFor="current-password">Current password</FieldLabel>
                        <PasswordInput
                            id="current-password"
                            autoComplete="current-password"
                            value={current}
                            onChange={(e) => setCurrent(e.target.value)}
                            aria-invalid={Boolean(currentError)}
                        />
                        {currentError && <FieldError>{currentError}</FieldError>}
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="new-password">New password</FieldLabel>
                        <PasswordInput
                            id="new-password"
                            autoComplete="new-password"
                            value={next}
                            onChange={(e) => setNext(e.target.value)}
                        />
                        <FieldDescription>At least 8 characters.</FieldDescription>
                    </Field>
                    <Field data-invalid={mismatch}>
                        <FieldLabel htmlFor="repeat-password">Repeat new password</FieldLabel>
                        <PasswordInput
                            id="repeat-password"
                            autoComplete="new-password"
                            value={repeat}
                            onChange={(e) => setRepeat(e.target.value)}
                            aria-invalid={mismatch}
                        />
                        {mismatch && <FieldError>The passwords don’t match.</FieldError>}
                    </Field>
                </div>
            </SettingsGroup>
        </form>
    );
}

function Sessions() {
    const sessions = useSessions();
    const end = useEndSession();
    const signOut = (id: string, done: string) =>
        end.mutate(id, { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) });

    if (sessions.isError)
        return <ErrorState message={errorMessage(sessions.error)} onRetry={() => void sessions.refetch()} />;
    if (sessions.isPending) return <Skeleton className="h-40 rounded-lg" />;
    const others = sessions.data.filter((s) => !s.current).length;

    return (
        <SettingsGroup
            title="Signed-in devices"
            description="If you don’t recognise one, sign it out and change your password."
            footer={
                others > 0 && (
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={end.isPending}
                        onClick={() => signOut("others", "Other devices signed out")}
                    >
                        <LogOut data-icon="inline-start" />
                        Sign out other devices
                    </Button>
                )
            }
        >
            {sessions.data.map((s) => {
                const Icon = /Mobile|Android|iPhone/i.test(s.userAgent) ? Smartphone : Laptop;
                return (
                    <div key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-sm font-medium">
                                {deviceName(s.userAgent)}
                                {s.current && <Badge variant="secondary">This device</Badge>}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                                Signed in {formatDateTime(s.createdAt)}
                                {s.ip ? ` from ${s.ip}` : ""}
                            </div>
                        </div>
                        {!s.current && (
                            <Button
                                variant="ghost"
                                size="sm"
                                disabled={end.isPending}
                                onClick={() => signOut(s.id, "Device signed out")}
                            >
                                Sign out
                            </Button>
                        )}
                    </div>
                );
            })}
        </SettingsGroup>
    );
}
