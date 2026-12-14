# Decisions

Why the [roadmap](roadmap.md) is in its order, and changes to it. Newest
first.

## 2026-12-14: Start a roadmap, with the API and the MCP server first

The order of the work used to live only in the issues. It now lives in
`docs/roadmap.md`, with the issues holding the concrete work.

The API and the MCP server come first because automations need them:
customers who want to order seats from their own systems, and AI
assistants working on a customer's behalf, can today read courses and
assign seats but can't place an order. Ordering through the API comes
first, since the MCP server is built on the API.

After those two come the items that make the API safe and useful to
build on: API keys with their own permissions, since a key will be able
to spend money, and webhooks, so clients needn't poll. Renewals,
purchasing for larger companies and SSO follow; their order among
themselves is still open.

Learner progress and moving unused seats wait on the course platform.
Both depend on knowing whether a learner started or finished a course,
which the portal can't read from it today.
