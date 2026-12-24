# ContextCon submission: Recall Notice

Closes 17 Jan 2027, 11:59 PM PT, which is **18 Jan, 13:29 IST**.
Page: https://www.hackerearth.com/challenges/hackathon/contextcon-remember-everything/

Confirmed on HackerEarth's own page: 18 or over, solo or up to four, free, must use Meko as the context layer, build period from 7 Nov 2026, a video under 5 minutes, and a public repository with setup instructions. Registration asks for name, email, company, LinkedIn and GitHub.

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
**Recorded run to click through:** https://jdsb06.github.io/recall-notice/
**Video:** `docs/demo-draft.mp4`, 92 s, captioned, no sound

## How it meets the theme

| The theme asks for | Where to see it |
|---|---|
| Trace end to end | `why` follows a decision down to its first sources |
| Make it readable | The board: one lane per agent, one ticket per fact or decision |
| Span several agents | Four agents in separate processes share one ledger in Meko |
| Replay and resume | The board steps through every event; a new session calls `work` and gets what is still open |

## Before submitting

- Read "Read the full brief" on the theme card. It holds extra deliverables that we have not seen.
- Try it with real agents: two Claude Code sessions with different `AGENT_NAME`s (README, "Connect your own agents"). The demo agents are scripted. Update "Limits" in the README afterwards.
