# ContextCon submission: Recall Notice

Submit by **17 Jan 2027, 23:00 IST**. HackerEarth's event page gives that time. Its landing page gives a later one (11:59 PM PT, 18 Jan 13:29 IST), so treat the earlier as the deadline.
Page: https://www.hackerearth.com/challenges/hackathon/contextcon-remember-everything/

Confirmed on HackerEarth's own page: 18 or over, solo or up to four, free, must use Meko as the context layer, build period from 7 Nov 2026, a video under 5 minutes, and a public repository with setup instructions. Registration asks for name, email, company, LinkedIn and GitHub. The submission asks for the theme, a video link, a presentation, a working demo link and the repository. No rule on AI-written code was found. The FAQ says "working professionals and early-career developers", but the landing page welcomes students.

## The form

**Name:** Recall Notice

**One line:** When a fact your agents share turns out wrong, find every decision that rests on it.

**Theme:** Best auditability, "Show Your Work"

**Description:**
A supplier's sheet says a curry paste has no nuts. One agent plans a menu on it, a second prints 60 "No nuts" labels, a third loads 14 boxes for a school's nut-free table. Then the sheet turns out to be wrong. Correcting shared memory fixes the next answer, but the labels are still on the boxes.

Recall Notice records what each decision rests on. Recall a fact and every agent gets its own list: what to redo, in what order, and what only needs a look. Nothing new can be built on the recalled fact, and any decision can be traced to its first source.

Meko is the only thing the agents share. Facts and decisions are Meko memories, and a Meko conversation is the ledger of who decided what and why. There is no other database.

**Built with:** Meko, Model Context Protocol, Node.js, Claude Code

**Code:** https://github.com/Jdsb06/recall-notice
**Working demo:** https://jdsb06.github.io/recall-notice/ (a recorded run to click through; the live version runs on your computer with Meko)
**Audit report:** https://jdsb06.github.io/recall-notice/report.html
**Presentation:** `docs/presentation.pdf`
**Video:** `docs/video.mp4`, 1 min 53 s, captioned, no sound. It needs a link, such as an unlisted YouTube upload.

## How it meets the theme

| The theme asks for | Where to see it |
|---|---|
| A multi-agent system that makes real decisions | Four agents run a kitchen: menu, labels, dispatch and buying |
| Traces for 10 or more decisions | The recorded run has 11 |
| "Explain this decision" for a non-technical reader | Pick a decision on the board, then "Explain this decision step by step" |
| An audit report generated from trace data | `report.html` |
| Encouraged: replay or resume a failed workflow | The board steps through every event; a new session calls `work` and gets what is still open |

## Before submitting

- Try it with real agents: two Claude Code sessions with different `AGENT_NAME`s (README, "Connect your own agents"). The demo agents are scripted. Update "Limits" in the README afterwards.
