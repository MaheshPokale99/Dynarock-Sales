"use client";

import {
    Bell,
    Bot,
    Building2,
    CalendarClock,
    Gauge,
    History,
    Mail,
    MonitorDown,
    Paintbrush,
    PenLine,
    Send,
    ShieldCheck,
    UserRound,
    Users,
    type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { OptionSelect } from "@/components/common/option-select";
import { PageHeader } from "@/components/common/page-header";
import { useMe } from "@/hooks/use-auth";
import type { User } from "@/lib/api";
import { desktop } from "@/lib/desktop";
import { cn } from "@/lib/utils";
import { AutomationSection } from "../followups/automation-settings";
import { ActivitySection } from "./activity-section";
import { BrandingSection } from "./branding-section";
import { DesktopSection } from "./desktop-section";
import { MailboxSection } from "./mailbox-section";
import { AppearanceSection, EmailPreferencesSection } from "./preference-sections";
import { NotificationsSection } from "./notifications-section";
import { ProfileSection } from "./profile-section";
import { SecuritySection } from "./security-section";
import { SignaturesSection } from "./signatures-section";
import { AiSection, LimitsSection } from "./workspace-sections";

interface Section {
    id: string;
    label: string;
    icon: LucideIcon;
    admin?: boolean;
    desktopOnly?: boolean;
    render: (user: User) => React.ReactNode;
}

const GROUPS: { label: string; items: Section[] }[] = [
    {
        label: "Account",
        items: [
            { id: "profile", label: "Profile", icon: UserRound, render: (u) => <ProfileSection user={u} /> },
            { id: "signatures", label: "Signatures", icon: PenLine, render: (u) => <SignaturesSection user={u} /> },
            {
                id: "security",
                label: "Password and devices",
                icon: ShieldCheck,
                render: () => <SecuritySection />,
            },
        ],
    },
    {
        label: "Preferences",
        items: [
            { id: "appearance", label: "Appearance", icon: Paintbrush, render: () => <AppearanceSection /> },
            { id: "email", label: "Reading and writing", icon: Send, render: () => <EmailPreferencesSection /> },
            { id: "notifications", label: "Notifications", icon: Bell, render: () => <NotificationsSection /> },
            {
                id: "desktop",
                label: "Windows app",
                icon: MonitorDown,
                desktopOnly: true,
                render: () => <DesktopSection />,
            },
        ],
    },
    {
        label: "Workspace",
        items: [
            {
                id: "branding",
                label: "Company and branding",
                icon: Building2,
                admin: true,
                render: () => <BrandingSection />,
            },
            { id: "mailbox", label: "Shared mailbox", icon: Mail, admin: true, render: () => <MailboxSection /> },
            {
                id: "automation",
                label: "Follow-up automation",
                icon: CalendarClock,
                admin: true,
                render: () => <AutomationSection />,
            },
            { id: "ai", label: "AI assistant", icon: Bot, admin: true, render: () => <AiSection /> },
            { id: "limits", label: "Sending limits", icon: Gauge, admin: true, render: () => <LimitsSection /> },
            { id: "activity", label: "Activity log", icon: History, admin: true, render: () => <ActivitySection /> },
        ],
    },
];

const never = () => () => undefined;

export function SettingsPage() {
    const { data: me } = useMe();
    const params = useSearchParams();
    const router = useRouter();
    const isDesktop = useSyncExternalStore(
        never,
        () => Boolean(desktop()?.info),
        () => false,
    );
    if (!me) return null;

    const groups = GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((i) => (!i.admin || me.role === "admin") && (!i.desktopOnly || isDesktop)),
    })).filter((g) => g.items.length > 0);
    const items = groups.flatMap((g) => g.items);
    const wanted = params.has("mailbox") ? "mailbox" : params.get("s");
    const current = items.find((i) => i.id === wanted) ?? items[0]!;

    return (
        <>
            <PageHeader title="Settings" />
            <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
                <div className="lg:hidden">
                    <OptionSelect
                        label="Settings section"
                        className="w-full"
                        value={current.id}
                        onChange={(id) => router.push(`/settings?s=${id}`)}
                        options={items.map((i) => ({ value: i.id, label: i.label }))}
                    />
                </div>
                <nav aria-label="Settings" className="sticky top-4 hidden space-y-4 self-start lg:block">
                    {groups.map((g) => (
                        <div key={g.label}>
                            <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">{g.label}</div>
                            <ul className="space-y-0.5">
                                {g.items.map(({ id, label, icon: Icon }) => (
                                    <li key={id}>
                                        <Link
                                            href={`/settings?s=${id}`}
                                            aria-current={id === current.id ? "page" : undefined}
                                            className={cn(
                                                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                                                id === current.id && "bg-selected font-medium hover:bg-selected",
                                            )}
                                        >
                                            <Icon className="size-4 text-muted-foreground" aria-hidden />
                                            {label}
                                        </Link>
                                    </li>
                                ))}
                                {g.label === "Workspace" && (
                                    <li>
                                        <Link
                                            href="/team"
                                            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                                        >
                                            <Users className="size-4 text-muted-foreground" aria-hidden />
                                            Team and roles
                                        </Link>
                                    </li>
                                )}
                            </ul>
                        </div>
                    ))}
                </nav>
                <div className="max-w-4xl min-w-0">{current.render(me)}</div>
            </div>
        </>
    );
}
