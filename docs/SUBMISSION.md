# ContextCon submission: Recall Notice

Closes 17 Jan 2027, 11:59 PM PT, which is **18 Jan, 13:29 IST**.
Page: https://www.hackerearth.com/challenges/hackathon/contextcon-remember-everything/

## Steps only you can do

1. Register on HackerEarth. A listing site says the form asks for name, email, company, LinkedIn and GitHub.
2. Open the "Read the full brief" link for "Best auditability" and check the extra deliverables. The page text we could read did not include them.
3. Install Meko on your laptop (Linux x64 or arm64) and run the README steps once.
4. Try it with real agents: add the MCP server to two Claude Code sessions with different `AGENT_NAME`s, give one the wrong fact, then recall it. This is untested and judges will ask about it. Update "Limits" in the README afterwards.
5. Make the GitHub repository public (required).
6. Record the video, under 5 minutes. `docs/demo-draft.mp4` is a 92-second captioned draft to follow; add the real agents from step 4.
7. Submit.

## Text for the form

**Name:** Recall Notice

**One line:** When a fact your agents share turns out wrong, find every decision that rests on it.

**Description:**
A supplier's sheet says a curry paste has no nuts. One agent plans a menu on it, a second prints 60 "No nuts" labels, a third loads 14 boxes for a school's nut-free table. Then the sheet turns out to be wrong. Correcting shared memory fixes the next answer, but the labels are still on the boxes.

Recall Notice records what each decision rests on. Recall a fact and every agent gets its own list: what to redo, in what order, and what only needs a look. Nothing new can be built on the recalled fact, and any decision can be traced to its first source.

Meko is the only thing the agents share. Facts and decisions are Meko memories, and a Meko conversation is the ledger of who decided what and why. There is no other database.

**Built with:** Meko, Model Context Protocol, Node.js, Claude Code

**Theme:** Best auditability
