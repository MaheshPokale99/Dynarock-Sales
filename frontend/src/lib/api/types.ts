export type UserRole = "admin" | "sales_rep";
export type UserStatus = "invited" | "active" | "disabled";

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    signatureHtml: string;
    signatures: Signature[];
    defaultSignatureId: string | null;
    designation: string;
    phone: string;
    avatar: string;
    preferences: Preferences;
    invitedBy: string | null;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type EmailFormat = "simple" | "branded";

export interface Signature {
    id: string;
    name: string;
    html: string;
}

export interface Preferences {
    density: "comfortable" | "compact";
    textSize: "small" | "default" | "large";
    readingPane: "right" | "bottom" | "off";
    contactPanel: boolean;
    landingPage: "/inbox" | "/dashboard" | "/pipeline" | "/contacts" | "/follow-ups" | "/approvals";
    dateFormat: "dmy" | "mdy" | "ymd";
    timeFormat: "12h" | "24h";
    timeZone: string;
    emailFormat: "workspace" | EmailFormat;
    signatureOnReplies: boolean;
    replyBehaviour: "reply" | "reply_all";
    markReadDelay: -1 | 0 | 2 | 5;
    undoSeconds: 0 | 5 | 10 | 20 | 30;
    confirmSend: boolean;
    remindSubject: boolean;
    remindAttachment: boolean;
    followUpDefault: "on" | "off";
    scheduleHour: number;
    previewDevice: "desktop" | "mobile";
    remoteImages: "always" | "ask";
    messageOrder: "oldest" | "newest";
    notifyNewMail: boolean;
    notifyReplies: boolean;
    notifyBounces: boolean;
    notifyFollowUps: boolean;
    notifyApprovals: boolean;
    notifySound: "none" | "chime" | "ping" | "soft";
    notifyPreview: boolean;
    quietHours: { enabled: boolean; from: number; to: number };
}

export interface ProfileInput {
    name?: string;
    signatures?: Signature[];
    defaultSignatureId?: string | null;
    designation?: string;
    phone?: string;
    avatar?: string;
}

export interface Session {
    id: string;
    current: boolean;
    userAgent: string;
    ip: string;
    createdAt: string;
    expiresAt: string;
}

export interface Workspace {
    company: { name: string; tagline: string; websiteUrl: string; phone: string; address: string };
    brand: { color: string; logoUrl: string | null; logoHeight: number; logoUploaded: boolean };
    email: {
        defaultFormat: EmailFormat;
        demoUrl: string | null;
        demoLabel: string;
        footerNote: string;
        senderSuffix: string;
    };
    limits: { userDailySends: number; mailboxDailySends: number; aiDailyCalls: number };
    ai: { instructions: string; suggestReplies: boolean; defaultTone: Tone };
    sales: { staleDays: number };
    updatedAt: string | null;
}

export interface WorkspacePatch {
    company?: Partial<Workspace["company"]>;
    brand?: { color?: string; logoUrl?: string | null; logoHeight?: number };
    email?: Partial<Workspace["email"]>;
    limits?: { [K in keyof Workspace["limits"]]?: number | null };
    ai?: Partial<Workspace["ai"]>;
    sales?: Partial<Workspace["sales"]>;
}

export interface AuditEntry {
    id: string;
    action: string;
    actor: { type: "user" | "system" | "ai"; userId: string | null };
    contactId: string | null;
    threadId: string | null;
    meta: Record<string, unknown>;
    createdAt: string;
}

export interface Reminder {
    id: string;
    title: string;
    dueAt: string;
    overdue: boolean;
    doneAt: string | null;
    userId: string;
    contact: { id: string; name: string } | null;
    threadId: string | null;
}

export interface SearchResults {
    threads: { id: string; subject: string; participants: Address[]; lastMessageAt: string; unread: boolean }[];
    contacts: { id: string; name: string; email: string; designation: string; stage: ContactStage }[];
    organizations: { id: string; name: string; city: string; domain: string | null }[];
    templates: { id: string; name: string; subject: string }[];
}

export interface Today {
    needsReply: number;
    waiting: { id: string; subject: string; participants: Address[]; lastMessageAt: string; intent: Intent | null }[];
    unread: number;
    approvals: number;
    followUps: { dueToday: number; held: number; failed: number };
    reminders: { overdue: number; today: number };
}

export interface TeamMember extends Omit<User, "preferences" | "signatures"> {
    invite: { expiresAt: string; expired: boolean } | null;
}

export interface Invitation {
    user: User;
    inviteUrl: string;
    expiresAt: string;
}

export interface InviteDetails {
    name: string;
    email: string;
    expiresAt: string;
}

export interface Health {
    ok: boolean;
    gemini: { configured: boolean; model: string };
}

export interface MailboxStatus {
    configured: boolean;
    address: string;
    status: "not_configured" | "disconnected" | "connected" | "error";
    lastSyncAt: string | null;
    lastError: string | null;
    connectedAt: string | null;
    connectedBy: string | null;
}

export interface Address {
    email: string;
    name: string;
}

export type ThreadState = "needs_reply" | "awaiting_reply" | "closed";
export type ThreadFolder =
    "all" | "needs_reply" | "awaiting_reply" | "sent" | "unread" | "closed" | "starred" | "snoozed";

export interface Thread {
    id: string;
    subject: string;
    participants: Address[];
    snippet: string;
    messageCount: number;
    lastMessageAt: string;
    lastMessageDirection: "inbound" | "outbound";
    lastInboundAt: string | null;
    lastOutboundAt: string | null;
    state: ThreadState;
    unread: boolean;
    hasAttachments: boolean;
    senderIds: string[];
    startedBy: string | null;
    contactIds: string[];
    organizationId: string | null;
    latestIntent: Intent | null;
    aiSummary: string;
    starred: boolean;
    pinned: boolean;
    snoozedUntil: string | null;
    updatedAt: string;
}

export interface ThreadCounts {
    needs_reply: number;
    unread: number;
    snoozed: number;
    version: string | null;
}

export interface ThreadFilters {
    folder: ThreadFolder;
    q?: string;
    sentBy?: string;
    sort?: "newest" | "oldest";
    from?: string;
    after?: string;
    until?: string;
    attachments?: "true";
    intent?: Intent;
    unread?: "true";
}

export interface ThreadPatch {
    unread?: boolean;
    closed?: boolean;
    starred?: boolean;
    pinned?: boolean;
    snoozedUntil?: string | null;
}

export interface ThreadPage {
    threads: Thread[];
    nextBefore: string | null;
    nextBeforeId: string | null;
    counts: ThreadCounts;
}

export interface MessageAttachment {
    index: number;
    filename: string;
    mimeType: string;
    size: number;
    contentId: string | null;
}

export interface Message {
    id: string;
    direction: "inbound" | "outbound";
    from: Address;
    to: Address[];
    cc: Address[];
    bcc: Address[];
    subject: string;
    html: string;
    snippet: string;
    attachments: MessageAttachment[];
    sentAt: string;
    sentByUserId: string | null;
    origin:
        "app_compose" | "app_reply" | "app_forward" | "app_followup" | "app_scheduled" | "gmail_external" | "inbound";
    isAutoReply: boolean;
    classification: Classification | null;
}

export interface ThreadDetail {
    thread: Thread;
    messages: Message[];
    contacts: Contact[];
    version: string | null;
}

export type ComposeMode = "new" | "reply" | "reply_all" | "forward";

export interface StoredFile {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
}

export interface DraftAttachment {
    fileId: string;
    filename: string;
    mimeType: string;
    size: number;
}

export interface Draft {
    id: string;
    mode: ComposeMode;
    threadId: string | null;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    attachments: DraftAttachment[];
    replyToMessageId: string | null;
    format: EmailFormat | null;
    signatureId: string | null;
    includeQuote: boolean;
    forwardAttachments: number[];
    updatedAt: string;
}

export interface SendInput {
    mode: ComposeMode;
    threadId?: string;
    replyToMessageId?: string;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    attachmentFileIds: string[];
    draftId?: string;
    format?: EmailFormat;
    signatureId?: string | null;
    includeQuote?: boolean;
    forwardAttachments?: number[];
    followUp?: { sequenceId: string } | null;
    sendAt?: string;
    undoSeconds?: number;
    clientToken?: string;
}

export interface EmailPreviewResult {
    html: string;
    text: string;
    subject: string;
    format: EmailFormat;
    from: { name: string; email: string };
}

export interface SendResult {
    threadId: string | null;
    messageId: string | null;
    scheduled: boolean;
    undoable?: boolean;
    scheduledId?: string;
    sendAt?: string;
}

export interface SendWindow {
    days: number[];
    startHour: number;
    endHour: number;
    timezone: string;
}

export interface AutomationSettings {
    automationPaused: boolean;
    dailySendCap: number;
    sendWindow: SendWindow;
    defaultSequenceId: string | null;
}

export interface SequenceStep {
    delayDays: number;
    instruction: string;
    fixedText: string;
}

export interface Sequence {
    id: string;
    name: string;
    description: string;
    active: boolean;
    steps: SequenceStep[];
    updatedAt: string;
}

export type SequenceInput = Omit<Sequence, "id" | "updatedAt">;

export type ScheduledStatus = "scheduled" | "sending" | "sent" | "cancelled" | "failed" | "skipped";

export interface ScheduledEmail {
    id: string;
    kind: "follow_up" | "send_later";
    mode: ComposeMode;
    threadId: string | null;
    thread: { subject: string; participants: Address[] } | null;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    attachmentCount: number;
    sendAt: string;
    status: ScheduledStatus;
    statusReason: string;
    step: number | null;
    totalSteps: number | null;
    sequenceName: string | null;
    aiGenerated: boolean;
    heldReason: string;
    createdBy: string;
    lastEditedBy: string | null;
    updatedAt: string;
}

export interface ThreadAutomation {
    enrollment: {
        id: string;
        status: "active" | "paused" | "completed" | "stopped";
        stopReason: "replied" | "unsubscribed" | "bounced" | "manual" | "failed" | null;
        currentStep: number;
        totalSteps: number;
        sequence: { id: string; name: string } | null;
    } | null;
    scheduled: ScheduledEmail[];
}

export interface ScheduledCounts {
    today: number;
    upcoming: number;
    held: number;
    failed: number;
    sentToday: number;
    dailyCap: number;
    paused: boolean;
}

export interface Pulse {
    threads: ThreadCounts;
    mailbox: MailboxStatus;
    approvals: { pending: number };
    scheduled: ScheduledCounts;
}

export type ContactStage =
    "new" | "contacted" | "replied" | "demo_scheduled" | "demo_done" | "proposal" | "negotiation" | "won" | "lost";
export type ContactRole =
    "principal" | "director" | "dean" | "registrar" | "it_head" | "trustee" | "faculty" | "admin_staff" | "other";
export type ContactStatus = "active" | "unsubscribed" | "bounced" | "do_not_contact";
export type OrganizationType =
    "university" | "engineering_college" | "degree_college" | "school" | "institute" | "other";

export interface Contact {
    id: string;
    email: string;
    name: string;
    role: ContactRole;
    designation: string;
    phone: string;
    organizationId: string | null;
    organization: { id: string; name: string } | null;
    stage: ContactStage;
    lostReason: string;
    ownerId: string | null;
    status: ContactStatus;
    source: "compose" | "inbound" | "manual" | "import";
    tags: string[];
    aliases: string[];
    stale: boolean;
    notes: string;
    lastContactedAt: string | null;
    lastRepliedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type ContactSort = "updated" | "name" | "created" | "contacted" | "replied";

export interface ContactFilters {
    q?: string;
    stage?: ContactStage;
    status?: ContactStatus;
    role?: ContactRole;
    tag?: string;
    ownerId?: string;
    stale?: "true";
    sort?: ContactSort;
}

export interface ImportRow {
    email: string;
    name?: string;
    role?: ContactRole;
    designation?: string;
    phone?: string;
    college?: string;
    city?: string;
    tags?: string[];
    notes?: string;
}

export interface ImportResult {
    created: number;
    updated: number;
    skipped: number;
    collegesCreated: number;
    errors: string[];
}

export interface BulkContactChange {
    stage?: ContactStage;
    lostReason?: string;
    ownerId?: string | null;
    status?: ContactStatus;
    addTags?: string[];
}

export interface DuplicateGroups {
    total: number;
    groups: { reason: string; contacts: Contact[] }[];
}

export interface ContactPage {
    items: Contact[];
    total: number;
    page: number;
    pageSize: number;
}

export interface Activity {
    id: string;
    action: string;
    actor: { type: "user" | "system" | "ai"; userId: string | null };
    threadId: string | null;
    meta: Record<string, unknown>;
    createdAt: string;
}

export interface ContactDetail {
    contact: Contact;
    threads: Thread[];
    activities: Activity[];
}

export interface ContactInput {
    email?: string;
    name?: string;
    role?: ContactRole;
    designation?: string;
    phone?: string;
    organizationId?: string | null;
    stage?: ContactStage;
    lostReason?: string;
    ownerId?: string | null;
    status?: ContactStatus;
    tags?: string[];
    notes?: string;
}

export interface Organization {
    id: string;
    name: string;
    type: OrganizationType;
    domain: string | null;
    website: string;
    city: string;
    state: string;
    country: string;
    studentCount: number | null;
    currentSystems: string;
    notes: string;
    tags: string[];
    contactCount: number;
    lastContactedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type OrganizationInput = Partial<
    Omit<Organization, "id" | "contactCount" | "lastContactedAt" | "createdAt" | "updatedAt">
>;

export interface OrganizationDetail {
    organization: Organization;
    contacts: Contact[];
    threads: Thread[];
}

export interface Pipeline {
    stages: { stage: ContactStage; total: number; contacts: Contact[] }[];
}

export type Intent =
    | "interested"
    | "demo_request"
    | "question"
    | "pricing"
    | "objection"
    | "not_now"
    | "not_interested"
    | "out_of_office"
    | "unsubscribe"
    | "bounce"
    | "other";

export interface Classification {
    intent: Intent;
    confidence: number;
    sentiment: "positive" | "neutral" | "negative";
    summary: string;
    suggestedStage: ContactStage | null;
    meetingAt: string | null;
    returnDate: string | null;
}

export type Tone = "professional" | "friendly" | "formal" | "concise";
export type RewriteAction = "improve" | "shorten" | "formal" | "friendly" | "demo_cta" | "grammar" | "custom";

export interface AiDraft {
    html: string;
    warnings: string[];
}

export type SuggestionStatus = "pending" | "sending" | "sent" | "rejected" | "superseded";

export interface Suggestion {
    id: string;
    threadId: string;
    forMessageId: string;
    intent: Intent | null;
    subject: string;
    html: string;
    rationale: string;
    warnings: string[];
    status: SuggestionStatus;
    reviewedBy: string | null;
    reviewedAt: string | null;
    rejectionReason: string;
    editedBeforeSend: boolean;
    createdAt: string;
    thread: { id: string; subject: string; participants: Address[] } | null;
    forMessage: { from: Address; subject: string; text: string; sentAt: string; summary: string } | null;
}

export type KnowledgeCategory = "module" | "ai_feature" | "offer" | "company" | "faq" | "case_study";

export interface KnowledgeEntry {
    id: string;
    name: string;
    category: KnowledgeCategory;
    summary: string;
    details: string;
    pitchByRole: Record<string, string>;
    url: string;
    active: boolean;
    updatedAt: string;
}

export interface ContentChanges {
    updated: string[];
    added: string[];
    kept: string[];
}

export interface ContentUpdates {
    available: boolean;
    changes: Record<"facts" | "templates" | "plans", ContentChanges> | null;
}

export type KnowledgeInput = Omit<KnowledgeEntry, "id" | "updatedAt">;

export interface Metric {
    value: number | null;
    previous: number | null;
}

export interface Dashboard {
    range: { from: string; to: string; days: number; interval: "day" | "week" };
    kpis: {
        emailsSent: Metric;
        replies: Metric;
        replyRate: Metric;
        avgClientReplyHours: Metric;
        avgResponseHours: Metric;
        demosBooked: Metric;
        won: Metric;
        newContacts: Metric;
        followUpsSent: Metric;
    };
    series: { date: string; sent: number; replies: number; followUps: number }[];
    pipeline: { stage: ContactStage; count: number }[];
    followUpSteps: { step: number; sent: number; replied: number; replyRate: number | null }[];
    intents: { intent: Intent; count: number }[];
    ai: {
        suggestions: { sentAsIs: number; sentEdited: number; rejected: number; pending: number };
        calls: number;
        failedCalls: number;
        tokens: number;
    };
    team: {
        userId: string;
        name: string;
        disabled: boolean;
        emailsSent: number;
        followUpsSent: number;
        conversationsStarted: number;
        replyRate: number | null;
        demosBooked: number;
        won: number;
        aiRepliesApproved: number;
    }[];
}

export type TemplateCategory =
    "intro" | "follow_up" | "demo" | "proposal" | "meeting" | "onboarding" | "thank_you" | "other";

export interface EmailTemplate {
    id: string;
    name: string;
    category: TemplateCategory;
    subject: string;
    html: string;
    usageCount: number;
    createdBy: string | null;
    updatedAt: string;
}

export type TemplateInput = Pick<EmailTemplate, "name" | "category" | "subject" | "html">;
