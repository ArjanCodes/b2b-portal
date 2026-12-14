# Roadmap

The order of the work, top first. Each item gets an issue when work on it
starts; its number goes after the title. Why the order is what it is, and
changes to it, are in [decisions.md](decisions.md).

## Next

- [ ] **Complete the public API.** (#429) The API (`/api/v0`) covers courses,
      seats and learners, but not what a customer does in the dashboard
      around money. Above all, add ordering course seats: one endpoint
      that takes what the order page takes (a course, a number of seats,
      a reference and a promo code) and either previews the order
      (`dryRun`: lines, prices in the organization's currency, tax and
      discount) or places it, returning the invoice id and its payment
      link. It may take the
      learners to assign once the seats exist, with a warning when the
      organization's seat access policy means they won't be assigned
      right away. Then read access to orders and invoices, quotes and
      their acceptance, and the organization itself, so a client can
      follow an order to its seats.
- [ ] **Complete the MCP server.** `ArjanCodes/b2b-portal-mcp` can list
      courses, read a course's seats and assign seats. Give an assistant
      everything the API can do: preview and place orders (always
      preview first, and confirm before placing), manage learners,
      unassign seats, and read invoices and quotes. Keep it in step with
      the API's OpenAPI document, so a new endpoint isn't forgotten
      there.
- [ ] **Better API keys.** An organization has one key with full
      access. Give it several named keys, each with its own permissions
      (read-only, or allowed to place orders), a last-used date, and a
      way to replace a key without downtime. This matters more once the
      API and the MCP server can spend money.
- [ ] **Webhooks for customers.** Tell a customer's own systems when
      seats are fulfilled or an invoice is paid, so an automation
      doesn't have to keep polling the API. Signed, retried, and set up
      by an organization admin in the dashboard.

## Later

- [ ] **Seat expiry and renewals.** Seats expire after a set number of
      days, without a warning. Email the organization admins some weeks
      ahead, with the seats that expire and a one-click order to renew
      them.
- [ ] **What larger companies need when buying.** An order takes one
      course and a free-text reference. Add one order for several
      courses, in the dashboard and the API, and approval: a member asks
      for seats and an organization admin approves.
- [ ] **Company sign-in and automatic user setup (SSO and SCIM).** Members
      sign in with their company's identity provider, and members and
      learners are added and removed from the company's own systems, so
      people who join or leave need no manual work.

## Waiting on the course platform

These need to know whether a learner started or finished a course, which
the portal can't read from the course platform today.

- [ ] **Show how learners are doing.** The portal ends at "seat
      assigned". Show organization admins who started, who finished and
      which seats go unused, per course and per learner, and add
      "learner finished a course" to the customer webhooks.
- [ ] **Move unused seats to someone else.** Let an organization take a
      seat back from a learner who never started and give it to another,
      with a clear rule for when that's allowed.
