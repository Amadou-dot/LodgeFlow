# Preserve public catalog IDs during demo resets

## Goal and selected design

The demo reset currently regenerates every catalog ObjectId, retiring published
customer links. Preserve the IDs of existing seed items across ordinary resets
for cabins, dining and experiences, while retaining the reset's transaction,
synthetic booking replacement, authentication and response contracts.

The implementation choice is an explicit immutable `seedKey` on each catalog
record, hidden from ordinary query results. Each fixture also has a frozen
`legacyName` used only to adopt an existing unkeyed record on the first revised
reset. Match by key first, then by a unique legacy name; reject ambiguity before
deleting data. Do not infer identity from array order or a changing display name.

Hardcoded ObjectIds alone would change today's URLs once more. A separate
identity registry would additionally restore the ID of a manually deleted or
removed/reintroduced fixture, but that broader lifetime policy is deferred.
This change preserves IDs while the corresponding catalog records exist.
Previously deleted IDs cannot be reconstructed without a trustworthy mapping.

## Data and transaction rules

- Add optional, immutable, non-selected seed keys and unique partial indexes to
  the three existing shared catalog models. Staff-created records remain valid.
- Keep keys and legacy names explicit in seed definitions; strip the legacy
  name from database documents. Never reuse a key for an unrelated offering.
- Resolve current identity inside each transaction callback, including retries.
  Keep session-bound queries and mutations sequential.
- Preserve `createdAt`, advance `__v` and existing reservation versions, and let
  explicitly refresh `updatedAt`. Construct synthetic bookings only
  after assigning the retained cabin IDs.
- Validate replacements before deletes. Any mapping, validation or write failure
  must leave the entire existing dataset intact.
- Cast defaults and set timestamps on model documents, validate them, then use
  lean catalog inserts so Mongoose does not reset the retained `__v` to zero.
- If a missing legacy fixture could correspond to an unmatched unkeyed record,
  abort instead of guessing. An explicit adoption decision is then required.
- A competing reset may retry or fail safely. This change is not a maintenance
  lock coordinating every ordinary application write with a demo reset.

## Implementation and verification

1. Add focused identity-resolver tests for adoption, key priority, rename/order,
   new keys, collisions, missing legacy identity and version/timestamp behavior.
2. Add integration regressions for repeated resets, current-ID adoption, new
   booking references, rollback, ambiguous adoption and concurrent resets.
3. Implement the pure resolver, fixture identities and model fields; integrate
   resolution into the existing transaction without changing the cron endpoint.
4. Verify internal seed metadata stays outside public serializers and default
   selection. Keep local seeding disabled and use only disposable test data.
5. Run focused tests, both app checks/builds, shared database checks, syntax,
   formatting and the required CI/HTTP gates. Obtain independent review.
6. Open a separate reviewable PR. Do not execute the live reset or merge this
   follow-up as part of the already approved customer SEO PR.
