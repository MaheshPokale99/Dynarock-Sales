import {
    BookOpen,
    Building2,
    CalendarClock,
    ChartLine,
    FileText,
    Inbox,
    Kanban,
    Settings,
    Sparkles,
    Users,
    UsersRound,
    type LucideIcon,
} from "lucide-react";

export interface NavItem {
    href: string;
    label: string;
    icon: LucideIcon;
    shortcut?: string;
    adminOnly?: boolean;
}

export interface NavSection {
    label: string;
    items: NavItem[];
}

export const APP_NAME = "Dynarock Sales";

export const NAV_SECTIONS: readonly NavSection[] = [
    {
        label: "Email",
        items: [
            { href: "/inbox", label: "Inbox", icon: Inbox, shortcut: "g i" },
            { href: "/approvals", label: "Approvals", icon: Sparkles, shortcut: "g a" },
            { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, shortcut: "g f" },
        ],
    },
    {
        label: "Sales",
        items: [
            { href: "/contacts", label: "Contacts", icon: UsersRound, shortcut: "g c" },
            { href: "/organizations", label: "Colleges", icon: Building2, shortcut: "g o" },
            { href: "/pipeline", label: "Pipeline", icon: Kanban, shortcut: "g p" },
            { href: "/dashboard", label: "Dashboard", icon: ChartLine, shortcut: "g d" },
        ],
    },
    {
        label: "Library",
        items: [
            { href: "/templates", label: "Templates", icon: FileText, shortcut: "g t" },
            { href: "/knowledge", label: "Knowledge", icon: BookOpen, shortcut: "g k" },
        ],
    },
    {
        label: "Workspace",
        items: [
            { href: "/team", label: "Team", icon: Users, adminOnly: true },
            { href: "/settings", label: "Settings", icon: Settings, shortcut: "g s" },
        ],
    },
];

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);

export const HOME_PATH = "/inbox";

export const isNavActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export const navItemFor = (pathname: string) => ALL_NAV_ITEMS.find((item) => isNavActive(pathname, item.href));
