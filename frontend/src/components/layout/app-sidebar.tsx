"use client";

import { PenSquare } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandMark } from "@/components/common/brand";
import { UserMenu } from "@/components/layout/user-menu";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    SidebarRail,
    useSidebar,
} from "@/components/ui/sidebar";
import { APP_NAME, NAV_SECTIONS, isNavActive } from "@/config/navigation";
import { useCompose } from "@/features/compose/compose-provider";
import { FOLDERS, folderFor, type InboxFolder } from "@/features/inbox/folders";
import { useSuggestionCounts } from "@/hooks/use-ai";
import { useScheduledCounts } from "@/hooks/use-automation";
import { useThreadCounts } from "@/hooks/use-mail";
import { useWorkspace } from "@/hooks/use-workspace";
import type { User } from "@/lib/api";
import { cn } from "@/lib/utils";

function FolderLinks({ onNavigate }: { onNavigate: () => void }) {
    const params = useSearchParams();
    const { data: counts } = useThreadCounts();
    const active = folderFor(params.get("f")).value;
    const countOf: Partial<Record<InboxFolder, number>> = {
        needs_reply: counts?.needs_reply,
        unread: counts?.unread,
        snoozed: counts?.snoozed,
    };
    return (
        <SidebarMenuSub className="mx-3 my-0.5 gap-0 border-sidebar-border px-1.5 py-0">
            {FOLDERS.map(({ value, label }) => (
                <SidebarMenuSubItem key={value}>
                    <SidebarMenuSubButton
                        isActive={active === value}
                        render={
                            <Link href={`/inbox?f=${value}`} aria-current={active === value ? "page" : undefined} />
                        }
                        onClick={onNavigate}
                        className="text-sidebar-foreground/75"
                    >
                        <span className="flex-1">{label}</span>
                        {(countOf[value] ?? 0) > 0 && (
                            <span
                                className={cn(
                                    "text-xs tabular-nums",
                                    value === "snoozed" ? "opacity-70" : "font-medium text-brand-strong",
                                )}
                            >
                                {countOf[value]}
                            </span>
                        )}
                    </SidebarMenuSubButton>
                </SidebarMenuSubItem>
            ))}
        </SidebarMenuSub>
    );
}

export function AppSidebar({ user }: { user: User }) {
    const pathname = usePathname();
    const { isMobile, setOpenMobile } = useSidebar();
    const close = () => {
        if (isMobile) setOpenMobile(false);
    };
    const compose = useCompose();
    const { data: workspace } = useWorkspace();
    const { data: counts } = useThreadCounts();
    const { data: approvals } = useSuggestionCounts();
    const { data: scheduled } = useScheduledCounts();

    const badges: Record<string, { count: number; label: string } | undefined> = {
        "/inbox": { count: counts?.needs_reply ?? 0, label: "need a reply" },
        "/approvals": { count: approvals?.pending ?? 0, label: "waiting for approval" },
        "/follow-ups": { count: scheduled?.today ?? 0, label: "due today" },
    };

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="gap-2 pb-1">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            tooltip={APP_NAME}
                            className="h-10 hover:bg-transparent active:bg-transparent"
                            render={<Link href={user.preferences.landingPage} />}
                            onClick={close}
                        >
                            <span className="flex size-8 shrink-0 items-center justify-center text-foreground">
                                <BrandMark className="size-6!" />
                            </span>
                            <span className="grid flex-1 text-left leading-tight">
                                <span className="truncate text-sm font-semibold tracking-tight">
                                    {workspace?.company.name || "Dynarock"}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">Sales workspace</span>
                            </span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem className="mt-1">
                        <SidebarMenuButton
                            tooltip="Compose (C)"
                            className="justify-center bg-sidebar-primary font-medium text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground active:bg-sidebar-primary/90 active:text-sidebar-primary-foreground"
                            onClick={() => {
                                close();
                                compose.open();
                            }}
                        >
                            <PenSquare aria-hidden />
                            <span>Compose</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-0">
                {NAV_SECTIONS.map((section) => {
                    const items = section.items.filter((i) => !i.adminOnly || user.role === "admin");
                    if (items.length === 0) return null;
                    return (
                        <SidebarGroup key={section.label} className="py-1">
                            <SidebarGroupLabel className="h-6 text-muted-foreground">{section.label}</SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu className="gap-0.5">
                                    {items.map(({ href, label, icon: Icon }) => {
                                        const active = isNavActive(pathname, href);
                                        const badge = badges[href];
                                        const expanded = href === "/inbox" && active;
                                        return (
                                            <SidebarMenuItem key={href}>
                                                <SidebarMenuButton
                                                    tooltip={label}
                                                    isActive={active}
                                                    className="relative text-sidebar-foreground/80 group-data-[collapsible=icon]:before:hidden data-active:before:absolute data-active:before:inset-y-2 data-active:before:left-0 data-active:before:w-[3px] data-active:before:rounded-r-full data-active:before:bg-brand"
                                                    render={
                                                        <Link href={href} aria-current={active ? "page" : undefined} />
                                                    }
                                                    onClick={close}
                                                >
                                                    <Icon aria-hidden className={cn(!active && "opacity-80")} />
                                                    <span>{label}</span>
                                                </SidebarMenuButton>
                                                {badge && badge.count > 0 && !expanded && (
                                                    <SidebarMenuBadge
                                                        aria-label={`${badge.count} ${badge.label}`}
                                                        className="text-brand-strong!"
                                                    >
                                                        {badge.count}
                                                    </SidebarMenuBadge>
                                                )}
                                                {expanded && <FolderLinks onNavigate={close} />}
                                            </SidebarMenuItem>
                                        );
                                    })}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    );
                })}
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <UserMenu user={user} />
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    );
}
