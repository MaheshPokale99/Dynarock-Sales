import type { TemplateDoc } from "./templates.js";

export interface StarterTemplate extends Pick<TemplateDoc, "name" | "category" | "subject" | "html"> {
    earlier?: string[];
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
    {
        name: "Intro to a principal",
        category: "intro",
        subject: "One platform for {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. Most campuses use a different tool for every office. Dynarock is one secure platform for academics, administration and campus life, so every department works from the same records.</p><p>Colleges start with the core workflows, such as attendance, exams, student records and document requests, and add modules like fees, library or hostel when they need them.</p><p>Would a 20-minute demo be useful for you and your team?</p>",
        earlier: ["5141a3ef895270f6"],
    },
    {
        name: "Demo invitation",
        category: "demo",
        subject: "A short Dynarock demo for {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you for your interest in Dynarock. I'd be happy to show you the platform in a 20-minute online demo, planned around the way {{organization.name}} works.</p><p>Which areas should we focus on: attendance, exams, fees, library, hostel or something else? And which day and time suits you this week or next?</p>",
        earlier: ["fb2a3c5dea329885"],
    },
    {
        name: "After the demo",
        category: "follow_up",
        subject: "Thank you for your time",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you for joining the demo. The next step is a written proposal for {{organization.name}}. It covers only the modules you choose, along with onboarding, data import, training and support.</p><p>To prepare it, could you please share:</p><ul><li>Your approximate number of students and staff</li><li>The modules you would like to start with</li><li>Any hosting requirements</li></ul><p>If you would like to see anything again first, just let me know.</p>",
        earlier: ["766ccae31548182d"],
    },
    {
        name: "Proposal sent",
        category: "proposal",
        subject: "Dynarock proposal for {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>Please find our proposal attached. It names the modules we discussed, the student and staff volumes, hosting, onboarding, training and support. Optional modules that are not listed are not charged, and you can add them later.</p><p>I'm happy to walk you through it on a short call whenever convenient.</p>",
        earlier: ["ea7c29fb49505305"],
    },
    {
        name: "Intro to an IT head",
        category: "intro",
        subject: "Fewer systems to maintain at {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. We bring a campus's academic and office work into one platform, with a single login per person.</p><ul><li>Access is limited by role and institution, and important actions are kept in audit logs</li><li>Sign-in is rate limited, with passkeys on supported devices</li><li>Students, staff and courses are imported from CSV or Excel, with any problems shown row by row</li></ul><p>Our team helps with the data migration. Could I show you how it would fit your current setup in a 20-minute call?</p>",
        earlier: ["7f1fb2c2880b376d"],
    },
    {
        name: "Intro to a registrar",
        category: "intro",
        subject: "Exams, results and certificates at {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. Our campus platform takes care of much of the work that reaches the registrar's office:</p><ul><li>Exam forms, seat rosters, marks imports, hall tickets and result publication</li><li>Certificate requests that students raise online and your clerks track</li><li>One record for each student, with a preview before a whole year is promoted</li></ul><p>Would you have 20 minutes for a short demo?</p>",
    },
    {
        name: "Intro to management",
        category: "intro",
        subject: "Fees and campus records in one place for {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock, a single platform for running a campus.</p><p>For management, the fee modules give every student a ledger with demands, fines, receipts and defaulter reports. Students can pay online through your college's own Razorpay account, so the money settles directly to your bank. A second approver can be required for payments.</p><p>You choose the modules, and the proposal covers only those. May I arrange a short demo for you and your team?</p>",
    },
    {
        name: "Intro to a placement officer",
        category: "intro",
        subject: "Placement work at {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. Our training and placement module keeps student profiles, company openings, eligible applications and placement policies in one place, and you can export filtered lists when you need them.</p><p>It works from the same student records the rest of the college uses. Could I show it to you in a 20-minute demo?</p>",
    },
    {
        name: "Gentle follow-up",
        category: "follow_up",
        subject: "Following up on my last email",
        html: "<p>Hi {{contact.firstName}},</p><p>I wanted to check whether you had a chance to look at my earlier email about Dynarock for {{organization.name}}.</p><p>If someone else handles campus software, I'd be grateful if you could point me to them.</p>",
    },
    {
        name: "Last follow-up",
        category: "follow_up",
        subject: "Should I close this for now?",
        html: "<p>Hi {{contact.firstName}},</p><p>I haven't heard back, so I'll assume the timing isn't right and won't keep writing.</p><p>If campus software comes up later at {{organization.name}}, just reply to this email and I'll pick it up from here.</p>",
    },
    {
        name: "Demo confirmation",
        category: "meeting",
        subject: "Confirmed: Dynarock demo for {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you, our demo is confirmed.</p><ul><li><strong>Date and time:</strong> [add date and time]</li><li><strong>Where:</strong> [add meeting link]</li><li><strong>Length:</strong> about 20 minutes, plus questions</li></ul><p>If a colleague from academics, exams, accounts or IT would like to join, please forward this email to them.</p>",
        earlier: ["856bcdbd6e4c517f"],
    },
    {
        name: "Reply: pricing question",
        category: "proposal",
        subject: "Pricing for {{organization.name}}",
        html: '<p>Dear {{contact.firstName}},</p><p>Thank you for asking. Each institution gets its own written proposal, because it depends on the modules you choose, your student and staff numbers, and hosting. Optional modules you don\'t select are not charged.</p><p>So that I can prepare it for you, could you please share:</p><ul><li>Your approximate number of students and staff</li><li>The modules you are interested in</li><li>Any hosting or rollout requirements</li></ul><p>You can see all the modules at <a href="https://www.dynarock.in/features">dynarock.in/features</a>.</p>',
    },
    {
        name: "Reply: we already have software",
        category: "other",
        subject: "Moving from your current software",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you for telling me. You don't have to change everything at once: a college can begin with the core workflows and switch on other modules whenever it needs them.</p><p>Students, staff, departments, batches and courses can be imported from CSV or Excel, with any problems shown row by row. Our team helps migrate your existing data at no extra cost.</p><p>Which software do you use today? I can focus a short demo on what matters most to you.</p>",
    },
    {
        name: "Reply: data and security question",
        category: "other",
        subject: "How Dynarock protects your data",
        html: '<p>Hi {{contact.firstName}},</p><p>Thank you for raising this. In short:</p><ul><li>People see only what their role and institution allow</li><li>Important actions are recorded in audit logs</li><li>Connections are encrypted, passwords are hashed and sign-in is rate limited</li><li>The AI assistant answers within the same permissions</li></ul><p>Our privacy policy is at <a href="https://www.dynarock.in/privacy-policy">dynarock.in/privacy-policy</a>. I\'m also happy to set up a call with your IT team.</p>',
    },
    {
        name: "Fees and online payments",
        category: "other",
        subject: "Fee collection at {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>Here is how fees work in Dynarock:</p><ul><li><strong>Fee management:</strong> fee heads, structures, demands, fines, receipts and defaulter reports, with a ledger for every student</li><li><strong>Online payments:</strong> students pay through your college's own Razorpay account, the money settles to your bank and the ledger updates itself</li><li><strong>Controls:</strong> review of payment proofs, an optional second approver, and reversals with a recorded reason</li></ul><p>Fee management and online payments are separate optional modules, and your proposal covers only what you choose. Shall I show you both in a short demo?</p>",
    },
    {
        name: "Migration plan",
        category: "onboarding",
        subject: "Getting {{organization.name}} started on Dynarock",
        html: "<p>Dear {{contact.firstName}},</p><p>Welcome to Dynarock. Here is how we get started:</p><ol><li>We set up your academic structure: departments, batches and courses.</li><li>You share your student, staff and course spreadsheets, and we help import them and check any problems with your team.</li><li>We train each role on the work they will do.</li><li>You go live, and we support you as you switch more modules on.</li></ol><p>Who should we work with on your side for the first step?</p>",
        earlier: ["d8dc3d361e1bc521"],
    },
    {
        name: "Training invitation",
        category: "onboarding",
        subject: "Dynarock training for your team",
        html: "<p>Hi {{contact.firstName}},</p><p>We are ready to train the team at {{organization.name}}. Training is done role by role, so each group learns the work they will do.</p><ul><li><strong>Group:</strong> [admins, faculty, clerks or librarians]</li><li><strong>Date and time:</strong> [add date and time]</li><li><strong>Where:</strong> [add meeting link or room]</li></ul><p>Could you please share this with the people who should join?</p>",
    },
    {
        name: "Thank you for choosing us",
        category: "thank_you",
        subject: "Thank you from the Dynarock team",
        html: "<p>Dear {{contact.firstName}},</p><p>Thank you for choosing Dynarock for {{organization.name}}. We look forward to working with you and your team.</p><p>Whenever you need anything, reply to this email and I'll take care of it.</p>",
    },
];
