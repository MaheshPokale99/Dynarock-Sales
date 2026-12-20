# Product checklist

What the December 2026 audit found, what was done about it and what is still open. Update this file when an item changes.

**State:** Done, Open, or Needs you (an account, a certificate or a decision outside the code).

## Email

| Found | Now | State |
| --- | --- | --- |
| New mail was checked every 2 minutes, not every minute: each check started slightly under a minute after the last one finished and was skipped | Every check runs | Done |
| A changed `ENCRYPTION_KEY` stopped mail with no message, and the mailbox couldn't be disconnected | Shown as an error with "Reconnect Gmail"; disconnect always works | Done |
| Opening an email marked it read for the whole team | Read and unread are personal; replying marks it read only for the person who replied | Done |
| After a long disconnection only the last 7 days of mail were read | Reads back to the last successful check | Done |
| A retry could send an email twice, and one interrupted by a restart stayed on "sending" | A repeated request returns the first result; an interrupted one is marked so a person checks Sent | Done |
| Ctrl+Enter sent at once with no way back | Undo send, with the delay set in Settings | Done |
| Edits made just before closing a draft were lost; failed saves were silent; a fourth window dropped the oldest draft | Saves on close, shows save state, recovers unsaved text | Done |
| Reply drafts lost the quoted message and reply address | Kept | Done |
| The preview left out the quote and attachments | Preview is built by the same server code that sends | Done |
| Quoted replies nested one branded layout inside another | One layout; earlier messages quoted plainly | Done |
| Addresses such as `Dr John Smith <a@b.com>` were split wrongly | Parsed correctly | Done |
| People never emailed before were missing from suggestions | Contacts are searched first | Done |
| Received emails lost their styling, and inline pictures didn't load | Shown in an isolated frame with inline pictures; remote pictures can be blocked | Done |
| In dark mode, plain emails were white text on white | Follows the theme | Done |
| Bounces weren't recognised | The contact is marked bounced and follow-ups stop | Done |

## Sales

| Found | Now | State |
| --- | --- | --- |
| "Last emailed" always said Never on a college | Real dates | Done |
| Colleges load in one list (up to 2,000) | Fine at today's size; add server paging before the list grows past that | Open |
| No import, export, bulk changes, notes, tags, reminders or duplicate merging | Added; export, merge and delete are admin only | Done |
| No search across the app | Ctrl+K searches mail, people, colleges and templates | Done |
| Dashboard showed results but not what to do next | A "today" section comes first | Done |
| Dashboard queries got much slower as mail grew | Rewritten to work in the database | Done |

## Design

| Found | Now | State |
| --- | --- | --- |
| Colours and spacing varied by page | One set of tokens in `frontend/src/app/globals.css`, matching PrepDynarock: white canvas, near-black buttons, light grey sidebar, blue only as an accent | Done |
| Laptop screens wasted space and some pages overflowed | Checked from 390 to 1920 pixels wide | Done |
| Settings were a single page, and many options existed only as server variables | A settings centre with personal and workspace sections | Done |

## Windows app

| Found | Now | State |
| --- | --- | --- |
| Clicking a notification reloaded the page and lost open drafts | Opens the conversation in place | Done |
| The window was too large for small, scaled screens | Fits the screen and remembers its position | Done |
| A second copy could open; no offline page | Single window, offline page, reconnects by itself | Done |
| The app, tray and installer used a different logo from the website | The same logo everywhere: white and light blue on dark, black and light blue on light. The tray and window icons follow the Windows theme | Done |
| No updates | Built in, off until an update address is chosen | Needs you |
| The installer isn't signed, so SmartScreen warns | Needs a code signing certificate | Needs you |

## Security and operation

| Found | Now | State |
| --- | --- | --- |
| No record of who changed what | Activity log for admins | Done |
| Nobody could see or end their other sign-ins | Settings → Password and devices | Done |
| Unused uploads were kept for ever | Cleaned up | Done |
| Each open window made 5 to 6 background requests a minute | One small request a minute, none while hidden unless alerts are on; lists reload only when something changed | Done |
| No backup or recovery steps | In [deployment.md](deployment.md#backup-and-recovery) | Done |
| A backup actually running, and a practised restore | Set up on the live database | Needs you |
| The every-minute Gmail check skipped some runs, so mail could take about 2 minutes | Every run checks Gmail. Fixed in the code, live after the next deploy | Done |
| Google Cloud has no deploy trigger for this repo, so every deploy is started by hand | Run `deploy/gcp/trigger.sh` (see [deploy/gcp](../deploy/gcp/README.md)) | Needs you |
| Google client secret and database password were shared during setup | Replace both before going live | Needs you |

## Before calling it live

These can't be proven on a development computer:

- [ ] Send, receive and follow up with the real `sales@dynarock.in` mailbox, using your own addresses
- [ ] AI replies and follow-ups with the real Gemini key
- [ ] Branded email checked in Gmail, Outlook and a phone
- [ ] A Windows notification seen on a PC with the installed app
- [ ] The [production checklist](deployment.md#production-checklist)
