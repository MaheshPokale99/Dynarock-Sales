import { Archive, Clock3, FilePen, Hourglass, Inbox, MailOpen, Reply, Send, Star, type LucideIcon } from "lucide-react";
import type { ThreadFolder } from "@/lib/api";

export type InboxFolder = ThreadFolder | "drafts";

export interface FolderInfo {
    value: InboxFolder;
    label: string;
    icon: LucideIcon;
    empty: { title: string; description: string };
}

export const FOLDERS: readonly FolderInfo[] = [
    {
        value: "needs_reply",
        label: "Needs reply",
        icon: Reply,
        empty: { title: "All caught up", description: "No client is waiting for an answer." },
    },
    {
        value: "unread",
        label: "Unread",
        icon: MailOpen,
        empty: { title: "No unread mail", description: "Everything has been read." },
    },
    {
        value: "starred",
        label: "Starred",
        icon: Star,
        empty: { title: "Nothing starred", description: "Star a conversation to keep it close at hand." },
    },
    {
        value: "snoozed",
        label: "Snoozed",
        icon: Clock3,
        empty: { title: "Nothing snoozed", description: "Snoozed conversations come back at the time you pick." },
    },
    {
        value: "awaiting_reply",
        label: "Awaiting reply",
        icon: Hourglass,
        empty: { title: "Nothing pending", description: "Emails you send wait here until the client replies." },
    },
    {
        value: "all",
        label: "All mail",
        icon: Inbox,
        empty: { title: "No conversations yet", description: "Send your first email with Compose." },
    },
    {
        value: "sent",
        label: "Sent",
        icon: Send,
        empty: { title: "Nothing sent yet", description: "Emails the team sends from the app show up here." },
    },
    {
        value: "drafts",
        label: "Drafts",
        icon: FilePen,
        empty: { title: "No drafts", description: "Unsent emails are saved here automatically." },
    },
    {
        value: "closed",
        label: "Closed",
        icon: Archive,
        empty: {
            title: "No closed conversations",
            description: "Close a conversation when there’s nothing left to do.",
        },
    },
];

export const folderFor = (value: string | null): FolderInfo => FOLDERS.find((f) => f.value === value) ?? FOLDERS[0]!;
