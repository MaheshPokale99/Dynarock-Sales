import type { KnowledgeCategory } from "./knowledge.model.js";

const FEATURES_URL = "https://www.dynarock.in/features";
const CORE = "Core workflow, included from day one.";
const OPTIONAL = "Optional module: switched on per college and named in the proposal.";

export interface KnowledgeSeed {
    name: string;
    previousName?: string;
    category: KnowledgeCategory;
    summary: string;
    details?: string;
    pitchByRole?: Record<string, string>;
    url?: string;
}

export const KNOWLEDGE_SEED: KnowledgeSeed[] = [
    {
        name: "Dynarock, the operating system for your campus",
        previousName: "Dynarock, the AI-Powered Campus Operating System",
        category: "company",
        summary:
            "One secure platform for academics, administration and campus life, so every department works from the same records.",
        details:
            "Built by Dynarock Systems. Most campuses juggle a different tool for every office; Dynarock replaces them with one system. Core workflows come standard and optional modules are enabled per college.",
        pitchByRole: {
            principal: "One system every department works from, instead of a different tool for every office.",
            trustee: "One source of truth, and a proposal that covers only the modules you choose.",
            director: "Academics, administration and campus services running on the same records.",
        },
        url: FEATURES_URL,
    },
    {
        name: "Pricing and proposal",
        previousName: "Free plan and demo",
        category: "offer",
        summary:
            "Each institution gets its own written proposal. It covers the modules chosen, student and staff volumes, hosting and data retention, onboarding, imports, training and support.",
        details:
            "Optional modules that are not selected are not charged. There is no free plan and no free trial. There is no public price list, so never quote a price. Custom integrations, work beyond the agreed scope and third-party provider charges are extra unless the proposal includes them. To prepare a quote, ask for the approximate student and staff count, the modules of interest and any hosting needs.",
        pitchByRole: {
            trustee: "The written proposal names the modules, usage and service scope, so you know what you pay for.",
        },
        url: `${FEATURES_URL}#pricing`,
    },
    {
        name: "How a college gets started",
        category: "offer",
        summary:
            "Three steps: a demo with the college's team and a proposal, then importing students, staff and courses from existing spreadsheets, then going live with training for each role.",
        details: "Support continues as the college switches more modules on.",
        pitchByRole: {
            principal: "Start with the core workflows and add modules when the college is ready.",
        },
    },
    {
        name: "Role-based dashboards",
        category: "module",
        summary:
            "Admins, HODs, faculty, clerks, librarians and students each get their own dashboard, with the summaries, queues and shortcuts for their work.",
        details: CORE,
    },
    {
        name: "Academic structure and student records",
        category: "module",
        summary:
            "Departments, divisions, batches and courses (regular, elective, minor, major, honours) set up once and used by every module, with one record per student through every year.",
        details: `${CORE} Includes assigning faculty to courses, elective choice forms, promoting whole years with a preview first, and marking graduating batches as passed out.`,
        pitchByRole: {
            registrar: "One student record from registration to passing out, and bulk promotion with a preview.",
            dean: "Teaching assignments and elective choices in one place.",
        },
    },
    {
        name: "Student registration links",
        previousName: "Admissions",
        category: "module",
        summary:
            "Public registration links that collect verified student registrations and place them into the right batch, with an optional registration fee that can be marked refundable.",
        details: `${OPTIONAL} It is for registrations, not for managing admission enquiries.`,
        pitchByRole: { registrar: "Students register themselves and verified records go straight into their batch." },
    },
    {
        name: "Student attendance",
        previousName: "Attendance",
        category: "module",
        summary:
            "Faculty mark scheduled sessions; records can be reviewed by student, class or course, and weekly attendance reports are emailed to students and parents.",
        details: CORE,
        pitchByRole: {
            principal: "Parents and students get a weekly attendance email without extra work for staff.",
        },
    },
    {
        name: "Faculty attendance",
        category: "module",
        summary:
            "Staff check in and out with their campus location verified, with weekly off days, history and daily summaries.",
        details: `${OPTIONAL} The college sets the coordinates and the permitted distance.`,
        pitchByRole: { principal: "Staff attendance checked against the campus location, with daily summaries." },
    },
    {
        name: "Quizzes and assignments",
        category: "module",
        summary:
            "Timed course quizzes with results and statistics, and assignments with due dates, submission and review.",
        details: "Quizzes are a core workflow. Assignments and submissions are an optional module.",
        pitchByRole: { dean: "Quizzes, submissions and reviews kept with the course they belong to." },
    },
    {
        name: "Exams and result cards",
        category: "module",
        summary:
            "Exam application forms, seat roster and marks imports, hall tickets and result publication for students to view and download.",
        details: `${CORE} Unmatched, duplicate or invalid rows in an import are shown for review before anything is published.`,
        pitchByRole: { registrar: "From exam forms to hall tickets and results, with import errors shown row by row." },
    },
    {
        name: "University results",
        category: "module",
        summary:
            "Upload the result PDF the university sends; students find their own result by seat number and the name on their hall ticket.",
        details: `${OPTIONAL} Staff can preview it and download it as an Excel sheet before publishing.`,
        pitchByRole: { registrar: "Publish the university's result PDF once and students look up their own result." },
    },
    {
        name: "Fees and student ledger",
        category: "module",
        summary:
            "Fee heads, structures, demands, fines, receipts and defaulter reports, with a ledger for every student.",
        details: `${OPTIONAL} Payment proofs can be approved or rejected, a second approver can be required, and payments can be reversed with a recorded reason. This module does not process payments itself; online fee payments is a separate module.`,
        pitchByRole: {
            trustee: "Dues, receipts and defaulters per student, with a second approver on payments if you want one.",
            principal: "Every student's fee position in one ledger.",
        },
    },
    {
        name: "Online fee payments",
        category: "module",
        summary:
            "Students pay fees online through the college's own Razorpay account. Money settles directly to the college's bank account and the student ledger is credited automatically.",
        details: `${OPTIONAL} Third-party charges are confirmed in the proposal. If asked which payment methods work, such as UPI or cards, offer to confirm it instead of listing them.`,
        pitchByRole: {
            trustee: "Fees go straight to the college's bank account and the ledger updates itself.",
        },
    },
    {
        name: "Timetable generator",
        previousName: "Smart timetable engine",
        category: "module",
        summary:
            "Generates editable weekly timetable drafts that each department can revise and publish, with drafts available as Word files.",
        details: OPTIONAL,
        pitchByRole: { dean: "Start from a generated draft, revise it and publish it per department." },
    },
    {
        name: "Training and placement",
        previousName: "Placements cell",
        category: "module",
        summary:
            "Student placement profiles, company openings, eligible applications, placement policies and filtered exports.",
        details: OPTIONAL,
        pitchByRole: { director: "Openings, eligibility and applications tracked in one place." },
    },
    {
        name: "Leave management",
        category: "module",
        summary: "Staff apply for leave, the request goes to the HOD or admin, and email updates follow the decision.",
        details: `${OPTIONAL} AI can turn quick notes into a clear leave reason without inventing facts.`,
    },
    {
        name: "Inventory and procurement",
        category: "module",
        summary: "Stock, resource requests, allocations, purchase orders and inventory reports.",
        details: OPTIONAL,
    },
    {
        name: "Library",
        category: "module",
        summary:
            "Library catalogue with student requests, issues and returns, and a printable barcode for every physical copy so books are issued and traced by scanning.",
        details: `${OPTIONAL} Barcodes are a separate optional module.`,
    },
    {
        name: "Hostel management",
        category: "module",
        summary:
            "Boys' and girls' hostels, rooms, beds and wardens; residents are admitted, transferred and vacated, and check in and out by QR scan.",
        details: OPTIONAL,
    },
    {
        name: "Document requests",
        category: "module",
        summary: "Students request certificates and track them; clerks process every request in one queue.",
        details: CORE,
        pitchByRole: { registrar: "Every certificate request tracked, with its status visible to the student." },
    },
    {
        name: "Forms and feedback",
        previousName: "AI course feedback",
        category: "module",
        summary:
            "Custom forms with dates and target audiences, plus faculty and course feedback with response analysis.",
        details: CORE,
        pitchByRole: { dean: "Faculty and course feedback collected and analysed in the same system." },
    },
    {
        name: "Calendar, files and notifications",
        previousName: "Calendar, notifications and messaging",
        category: "module",
        summary:
            "Academic calendar, shared study material and documents, a personal notification centre, and college magazine issues on the dashboard.",
        details: CORE,
    },
    {
        name: "Dynarock Assistant",
        category: "ai_feature",
        summary:
            "People ask questions in plain words about attendance, courses, quizzes, exams and more, or how to do something in the product.",
        details: `${CORE} Answers stay within what the signed-in person's role and institution may see.`,
        pitchByRole: { principal: "Ask a question and get the answer, instead of waiting for an export." },
    },
    {
        name: "AI quiz and form drafts",
        previousName: "AI quiz generator",
        category: "ai_feature",
        summary:
            "Drafts quiz questions from text, PDFs or images, and custom form fields from a prompt. Staff review and edit before use.",
        details: OPTIONAL,
        pitchByRole: { dean: "Faculty start from a draft instead of a blank page, and stay in control of the result." },
    },
    {
        name: "Student performance reports",
        previousName: "AI performance insights",
        category: "ai_feature",
        summary:
            "AI-assisted student performance reports that show lagging areas and suggested actions, as private PDFs for authorised staff.",
        details: `${OPTIONAL} Called institutional intelligence reports in the feature list.`,
        pitchByRole: { principal: "See which students need support, with suggested actions." },
    },
    {
        name: "Analytics dashboard",
        category: "module",
        summary:
            "Charts and trends for attendance, academics, office and library, shown according to the person's role.",
        details: OPTIONAL,
        pitchByRole: { director: "Attendance, academic and office trends on one page." },
    },
    {
        name: "Security and access control",
        category: "faq",
        summary:
            "Access is scoped to each person's role and institution. Important actions are recorded in audit logs, sign-in is rate limited, passwords are hashed, connections are encrypted and passkey sign-in works on supported devices.",
        details: "Personal information is not sold. The AI assistant answers within the same permissions.",
        pitchByRole: { it_head: "Role-scoped data, audit logs, rate-limited sign-in and passkeys." },
        url: "https://www.dynarock.in/privacy-policy",
    },
    {
        name: "Moving existing data",
        previousName: "Migration from legacy software",
        category: "faq",
        summary:
            "Students, staff, departments, batches and courses can be imported from CSV or Excel, and the Dynarock team helps migrate existing data at no extra cost.",
        details: "Import issues are shown row by row, so nothing is silently skipped.",
        pitchByRole: {
            it_head: "CSV and Excel imports with row-level errors, and our team helps with the migration.",
            registrar: "Your current spreadsheets can be imported; you don't start again from zero.",
        },
    },
    {
        name: "Starting small",
        category: "faq",
        summary: "A college can begin with the core workflows and switch optional modules on whenever it needs them.",
    },
    {
        name: "Phones and devices",
        category: "faq",
        summary:
            "Dynarock runs in any modern browser on desktop, tablet or phone, with biometric sign-in on supported devices.",
        details: "A native Android app is in progress and not released yet. Do not promise a date.",
    },
    {
        name: "Training and support",
        category: "faq",
        summary:
            "Onboarding and role-by-role training are part of every rollout, and support continues as more modules are enabled.",
        details: "Contact: sales@dynarock.in or +91 97638 12968, Monday to Saturday, 8am to 5pm.",
    },
];
