"use client";

import { BellRing, ChevronsUpDown, LogOut, Monitor, Moon, PenLine, Sun, SunMoon, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { UserAvatar } from "@/components/common/user-avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton, useSidebar } from "@/components/ui/sidebar";
import { useLogout } from "@/hooks/use-auth";
import type { User } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/labels";

export function UserMenu({ user }: { user: User }) {
    const router = useRouter();
    const { isMobile } = useSidebar();
    const { theme, setTheme } = useTheme();
    const logout = useLogout();

    const signOut = () => logout.mutate(undefined, { onSettled: () => router.replace("/login") });

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <SidebarMenuButton
                        size="lg"
                        className="h-11 data-popup-open:bg-sidebar-accent"
                        aria-label="Account menu"
                    />
                }
            >
                <UserAvatar
                    name={user.name}
                    image={user.avatar}
                    className="size-8 *:data-[slot=avatar-fallback]:bg-primary *:data-[slot=avatar-fallback]:text-primary-foreground"
                />
                <span className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                        {user.designation || ROLE_LABELS[user.role]}
                    </span>
                </span>
                <ChevronsUpDown className="ml-auto size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" className="min-w-60">
                <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex items-center gap-2.5 font-normal">
                        <UserAvatar name={user.name} image={user.avatar} className="size-9" />
                        <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">{user.name}</div>
                            <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                        </div>
                    </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/settings?s=profile" />}>
                    <UserRound aria-hidden />
                    Profile
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/settings?s=signatures" />}>
                    <PenLine aria-hidden />
                    Signatures
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/settings?s=notifications" />}>
                    <BellRing aria-hidden />
                    Notifications
                </DropdownMenuItem>
                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <SunMoon aria-hidden />
                        Theme
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
                            <DropdownMenuRadioItem value="light">
                                <Sun aria-hidden />
                                Light
                            </DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="dark">
                                <Moon aria-hidden />
                                Dark
                            </DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="system">
                                <Monitor aria-hidden />
                                System
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                    </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} disabled={logout.isPending}>
                    <LogOut aria-hidden />
                    Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
