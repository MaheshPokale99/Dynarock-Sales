import { API_BASE, ApiError, patch, post, request, toApiError } from "./client";
import type {
    Draft,
    Health,
    AuditEntry,
    BulkContactChange,
    ContactFilters,
    DuplicateGroups,
    EmailPreviewResult,
    ImportResult,
    ImportRow,
    Preferences,
    ProfileInput,
    Reminder,
    SearchResults,
    Session,
    ThreadFilters,
    ThreadPatch,
    Today,
    Workspace,
    WorkspacePatch,
    EmailFormat,
    Invitation,
    InviteDetails,
    MailboxStatus,
    SendInput,
    Pulse,
    StoredFile,
    TeamMember,
    ThreadCounts,
    ThreadDetail,
    ThreadPage,
    Thread,
    User,
    UserRole,
    Address,
    Contact,
    ContactDetail,
    ContactInput,
    ContactPage,
    Organization,
    OrganizationDetail,
    OrganizationInput,
    OrganizationType,
    Pipeline,
    AiDraft,
    ContentUpdates,
    KnowledgeEntry,
    KnowledgeInput,
    RewriteAction,
    Suggestion,
    SuggestionStatus,
    Tone,
    AutomationSettings,
    ScheduledCounts,
    ScheduledEmail,
    ScheduledStatus,
    SendResult,
    Sequence,
    SequenceInput,
    ThreadAutomation,
    Dashboard,
    EmailTemplate,
    TemplateInput,
} from "./types";

type UserResponse = { user: User };

export interface SuggestionSend {
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    format?: EmailFormat;
    signatureId?: string | null;
    includeQuote?: boolean;
}

const qs = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
    const s = q.toString();
    return s ? `?${s}` : "";
};

function upload(file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<StoredFile> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const form = new FormData();
        form.append("file", file);
        xhr.open("POST", `${API_BASE}/files`);
        xhr.withCredentials = true;
        xhr.responseType = "json";
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
        xhr.onload = () =>
            xhr.status < 400 ? resolve(xhr.response as StoredFile) : reject(toApiError(xhr.status, xhr.response));
        xhr.onerror = () =>
            reject(new ApiError("Cannot reach the server. Check your connection and try again.", 0, "network_error"));
        xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
        signal?.addEventListener("abort", () => xhr.abort());
        xhr.send(form);
    });
}

async function blob(path: string): Promise<Blob> {
    let res: Response;
    try {
        res = await fetch(`${API_BASE}${path}`, { credentials: "include" });
    } catch {
        throw new ApiError("Cannot reach the server. Check your connection and try again.", 0, "network_error");
    }
    if (!res.ok) throw toApiError(res.status, await res.json().catch(() => null));
    return res.blob();
}

export const api = {
    health: () => request<Health>("/health"),

    auth: {
        me: () => request<UserResponse>("/auth/me").then((r) => r.user),
        login: (email: string, password: string) =>
            post<UserResponse>("/auth/login", { email, password }).then((r) => r.user),
        logout: () => post<{ ok: true }>("/auth/logout"),
        updateProfile: (body: ProfileInput) => patch<UserResponse>("/auth/me", body).then((r) => r.user),
        updatePreferences: (body: Partial<Preferences>) =>
            patch<UserResponse>("/auth/preferences", body).then((r) => r.user),
        sessions: () => request<Session[]>("/auth/sessions"),
        endSession: (id: string) => request<{ ok: true }>(`/auth/sessions/${id}`, { method: "DELETE" }),
        endOtherSessions: () => request<{ ok: true }>("/auth/sessions", { method: "DELETE" }),
        changePassword: (currentPassword: string, newPassword: string) =>
            post<{ ok: true }>("/auth/change-password", { currentPassword, newPassword }),
        inviteDetails: (token: string) => request<InviteDetails>(`/auth/invites/${encodeURIComponent(token)}`),
        acceptInvite: (token: string, password: string) =>
            post<UserResponse>("/auth/accept-invite", { token, password }).then((r) => r.user),
    },

    users: {
        list: () => request<TeamMember[]>("/users"),
        invite: (body: { name: string; email: string; role: UserRole }) => post<Invitation>("/users/invite", body),
        resendInvite: (id: string) => post<Invitation>(`/users/${id}/resend-invite`),
        update: (id: string, body: { name?: string; role?: UserRole; status?: "active" | "disabled" }) =>
            patch<User>(`/users/${id}`, body),
    },

    mailbox: {
        status: () => request<MailboxStatus>("/mailbox"),
        connectUrl: () => request<{ url: string }>("/mailbox/connect").then((r) => r.url),
        disconnect: () => post<MailboxStatus>("/mailbox/disconnect"),
        sync: () => post<{ added: number }>("/mailbox/sync"),
    },

    threads: {
        list: (p: ThreadFilters & { before?: string; beforeId?: string }) =>
            request<ThreadPage>(`/threads${qs({ ...p })}`),
        counts: () => request<ThreadCounts>("/threads/counts"),
        get: (id: string) => request<ThreadDetail>(`/threads/${id}`),
        update: (id: string, body: ThreadPatch) => patch<Thread>(`/threads/${id}`, body),
        bulk: (ids: string[], body: ThreadPatch) =>
            post<{ updated: number; failed: number }>("/threads/bulk", { ids, patch: body }),
    },

    pulse: () => request<Pulse>("/pulse"),

    emails: {
        send: (body: SendInput) => post<SendResult>("/emails/send", body),
        preview: (body: SendInput) => post<EmailPreviewResult>("/emails/preview", body),
        attachment: (messageId: string, index: number) => blob(`/messages/${messageId}/attachments/${index}`),
        attachmentUrl: (messageId: string, index: number) => `${API_BASE}/messages/${messageId}/attachments/${index}`,
    },

    recipients: (q: string) => request<Address[]>(`/recipients${qs({ q })}`),

    drafts: {
        list: () => request<Draft[]>("/drafts"),
        create: (body: Partial<Omit<Draft, "id" | "updatedAt">>) => post<Draft>("/drafts", body),
        update: (id: string, body: Partial<Omit<Draft, "id" | "updatedAt">>) => patch<Draft>(`/drafts/${id}`, body),
        remove: (id: string) => request<{ ok: true }>(`/drafts/${id}`, { method: "DELETE" }),
    },

    files: { upload },

    contacts: {
        list: (p: ContactFilters & { organizationId?: string; page?: number }) =>
            request<ContactPage>(`/contacts${qs({ ...p, page: p.page ? String(p.page) : undefined })}`),
        tags: () => request<string[]>("/contacts/tags"),
        bulk: (ids: string[], change: BulkContactChange) =>
            post<{ updated: number; errors: string[] }>("/contacts/bulk", { ids, change }),
        import: (rows: ImportRow[], options: { updateExisting: boolean; createColleges: boolean }) =>
            post<ImportResult>("/contacts/import", { rows, ...options }),
        export: (p: ContactFilters) => blob(`/contacts/export${qs({ ...p })}`),
        duplicates: () => request<DuplicateGroups>("/contacts/duplicates"),
        merge: (keepId: string, mergeId: string) => post<Contact>("/contacts/merge", { keepId, mergeId }),
        note: (id: string, text: string) => post<{ ok: true }>(`/contacts/${id}/notes`, { text }),
        remove: (id: string) => request<{ ok: true }>(`/contacts/${id}`, { method: "DELETE" }),
        get: (id: string) => request<ContactDetail>(`/contacts/${id}`),
        create: (body: ContactInput & { email: string }) => post<Contact>("/contacts", body),
        update: (id: string, body: ContactInput) => patch<Contact>(`/contacts/${id}`, body),
    },

    pipeline: (p: { q?: string; ownerId?: string }) => request<Pipeline>(`/pipeline${qs(p)}`),

    ai: {
        status: () => request<{ enabled: boolean }>("/ai/status"),
        compose: (body: { instruction: string; to: string[]; threadId?: string; tone: Tone }) =>
            post<AiDraft & { subject: string }>("/ai/compose", body),
        rewrite: (body: { html: string; action: RewriteAction; instruction?: string }) =>
            post<AiDraft>("/ai/rewrite", body),
        suggestReply: (threadId: string) => post<Suggestion>(`/threads/${threadId}/ai/suggest-reply`),
        suggestions: (p: { status?: SuggestionStatus; threadId?: string } = {}) =>
            request<Suggestion[]>(`/ai/suggestions${qs(p)}`),
        counts: () => request<{ pending: number }>("/ai/suggestions/counts"),
        send: (id: string, body: SuggestionSend) =>
            post<{ threadId: string; messageId: string }>(`/ai/suggestions/${id}/send`, body),
        reject: (id: string, reason: string) => post<{ ok: true }>(`/ai/suggestions/${id}/reject`, { reason }),
    },

    automation: {
        settings: () => request<AutomationSettings>("/automation/settings"),
        updateSettings: (body: Partial<AutomationSettings>) => patch<AutomationSettings>("/automation/settings", body),
        sequences: () => request<Sequence[]>("/sequences"),
        createSequence: (body: SequenceInput) => post<Sequence>("/sequences", body),
        updateSequence: (id: string, body: Partial<SequenceInput>) => patch<Sequence>(`/sequences/${id}`, body),
        deleteSequence: (id: string) => request<{ ok: true }>(`/sequences/${id}`, { method: "DELETE" }),
        forThread: (threadId: string) => request<ThreadAutomation>(`/threads/${threadId}/automation`),
        enroll: (threadId: string, sequenceId: string) =>
            post<ThreadAutomation>(`/threads/${threadId}/enroll`, { sequenceId }),
        enrollment: (id: string, action: "stop" | "pause" | "resume") =>
            post<ThreadAutomation>(`/enrollments/${id}/${action}`),
        scheduled: (p: { status?: ScheduledStatus; kind?: "follow_up" | "send_later"; threadId?: string } = {}) =>
            request<ScheduledEmail[]>(`/scheduled-emails${qs(p)}`),
        counts: () => request<ScheduledCounts>("/scheduled-emails/counts"),
        edit: (id: string, body: { subject?: string; html?: string; to?: string[]; cc?: string[]; sendAt?: string }) =>
            patch<ScheduledEmail>(`/scheduled-emails/${id}`, body),
        cancel: (id: string) => post<{ ok: true }>(`/scheduled-emails/${id}/cancel`),
        dispatch: (id: string) =>
            post<{ status: ScheduledStatus; reason: string; threadId: string | null }>(
                `/scheduled-emails/${id}/dispatch`,
            ),
        sendNow: (id: string) => post<ScheduledEmail>(`/scheduled-emails/${id}/send-now`),
        approve: (id: string) => post<ScheduledEmail>(`/scheduled-emails/${id}/approve`),
        regenerate: (id: string) => post<ScheduledEmail & { warnings: string[] }>(`/scheduled-emails/${id}/regenerate`),
    },

    analytics: {
        dashboard: (days: 7 | 30 | 90) => request<Dashboard>(`/analytics/dashboard?days=${days}`),
        today: () => request<Today>("/analytics/today"),
    },

    templates: {
        list: () => request<EmailTemplate[]>("/templates"),
        create: (body: TemplateInput) => post<EmailTemplate>("/templates", body),
        update: (id: string, body: Partial<TemplateInput>) => patch<EmailTemplate>(`/templates/${id}`, body),
        remove: (id: string) => request<{ ok: true }>(`/templates/${id}`, { method: "DELETE" }),
        render: (id: string, to: string[], track = true) =>
            post<{ subject: string; html: string }>(`/templates/${id}/render`, { to, track }),
        addStarters: () => post<{ added: number }>("/templates/starters"),
    },

    search: (q: string) => request<SearchResults>(`/search${qs({ q })}`),

    reminders: {
        list: (p: { scope?: "mine" | "all"; contactId?: string; done?: "true" | "false" } = {}) =>
            request<Reminder[]>(`/reminders${qs(p)}`),
        create: (body: { title: string; dueAt: string; contactId?: string | null; threadId?: string | null }) =>
            post<Reminder>("/reminders", body),
        update: (id: string, body: { title?: string; dueAt?: string; done?: boolean }) =>
            patch<Reminder>(`/reminders/${id}`, body),
        remove: (id: string) => request<{ ok: true }>(`/reminders/${id}`, { method: "DELETE" }),
    },

    workspace: {
        get: () => request<Workspace>("/workspace"),
        update: (body: WorkspacePatch) => patch<Workspace>("/workspace", body),
        setLogo: (dataUrl: string | null) =>
            request<Workspace>("/workspace/logo", { method: "PUT", body: JSON.stringify({ dataUrl }) }),
        preview: (body: WorkspacePatch) => post<{ branded: string; simple: string }>("/workspace/preview", body),
    },

    audit: (p: { userId?: string; area?: string; before?: string }) =>
        request<{ items: AuditEntry[]; nextBefore: string | null }>(`/activities${qs(p)}`),

    content: {
        updates: () => request<ContentUpdates>("/content/updates"),
        apply: () => post<ContentUpdates>("/content/updates"),
    },

    knowledge: {
        list: () => request<KnowledgeEntry[]>("/knowledge"),
        create: (body: KnowledgeInput) => post<KnowledgeEntry>("/knowledge", body),
        update: (id: string, body: Partial<KnowledgeInput>) => patch<KnowledgeEntry>(`/knowledge/${id}`, body),
        remove: (id: string) => request<{ ok: true }>(`/knowledge/${id}`, { method: "DELETE" }),
    },

    organizations: {
        list: (p: { q?: string; type?: OrganizationType } = {}) => request<Organization[]>(`/organizations${qs(p)}`),
        get: (id: string) => request<OrganizationDetail>(`/organizations/${id}`),
        create: (body: OrganizationInput & { name: string }) => post<Organization>("/organizations", body),
        update: (id: string, body: OrganizationInput) => patch<Organization>(`/organizations/${id}`, body),
    },
};
