# Admin search indexing

The staff application is excluded from search through server metadata in
`apps/admin/app/layout.tsx`. The policy includes both `robots` and `googlebot`
`noindex` directives, including on the public sign-in and sign-up pages. Admin
pages do not declare a public canonical URL or Open Graph URL.

## Why the robots endpoint stays public

The November 30, 2026 review found that the reported duplicate URL was
`https://admin.lodgeflow.app/sign-in`. Its server response had no indexing policy.
Requests to the admin robots file were redirected through authentication instead
of receiving a crawler policy.

`apps/admin/app/robots.ts` now serves:

```text
User-Agent: *
Allow: /
Disallow: /api/
```

The exported proxy in `apps/admin/proxy.ts` handles the exact `/robots.txt`
pathname before invoking Clerk middleware, preventing an authentication handshake
from redirecting that endpoint. Query strings do not change that pathname.
Neighboring paths and staff API routes retain their existing authentication and
authorization checks.

Allowing the public HTML pages to be crawled lets Google read their `noindex`
metadata. A blanket `Disallow: /` would prevent that. The dashboard and APIs
continue to enforce authentication independently of crawler instructions.

This policy applies to `admin.lodgeflow.app`. The customer site and Clerk-hosted
account and Frontend API domains have separate policies.

## Verification

- `apps/admin/__tests__/unit/search-indexing.test.ts` checks the root metadata and
  robots policy.
- `apps/admin/__tests__/unit/proxy-indexing.test.ts` exercises the exported proxy,
  its Clerk callback and the real route matcher with controlled identities. It
  checks that Clerk middleware never runs for the robots pathname or query
  variants, while neighboring paths, staff API access and authentication pages
  still delegate through Clerk.
- `scripts/http-smoke/run.mjs` checks rendered sign-in/up metadata and the public
  robots response using the existing disposable app, database and provider
  fixtures. Existing staff authorization checks remain in that gate.

After deployment, fetch `/sign-in`, `/sign-up` and `/robots.txt` without a session.
Both auth pages should return 200 with `noindex` and no canonical. The robots
endpoint should return 200 text without a redirect. Protected pages and APIs
should still require their existing credentials and permissions.

Use Search Console URL Inspection to check the newly crawled admin sign-in
response. An intentional noindex exclusion is the desired result; recrawling is
required before historical report rows reflect this policy.

## References

- [Google: noindex requires crawler access](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
- [Google: robots scope is specific to a host, protocol and port](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)
- [Google: Page indexing report statuses](https://support.google.com/webmasters/answer/7440203?hl=en)
