# EmDash upgrade work order

This file is the handoff for upgrading the project at `/mnt/shared/pauls folder/development/xcj-rebuild` to the npm `latest` release. The updater resolved the direct packages, changed and installed them where needed, refreshed the project EmDash skills, and compared the installed core migration manifests. It did not edit application code, apply a database migration, or deploy the site.

## Package changes

- `@emdash-cms/cloudflare`: `1.7.0` → `1.8.0` (`^1.7.0` → `^1.8.0`)
- `emdash`: `1.7.0` → `1.8.0` (`^1.7.0` → `^1.8.0`)
- `@emdash-cms/gutenberg-to-portable-text`: `1.7.0` → `1.8.0` (`1.7.0` → `1.8.0`)

## Release entries to assess

These are the complete authored major, minor, and patch entries crossed by the direct EmDash packages in this project. Changesets dependency-bump entries and attribution wrappers have been removed. Check whether each entry affects code or configuration in this project. Do not adopt an unrelated feature merely because it appears here.

### Change 1

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch)  
Source: [#5480](https://github.com/emdash-cms/emdash/pull/5480)

Fixes `GET /_image` skipping canonical URL redirects and `emdash:media:*` route cache tagging in dev when `@astrojs/cloudflare` 14.4+ exports its `@astrojs/cloudflare/image-service-binding` entrypoint (or when a split `{ build, runtime }` image service config is passed). Sites with a custom runtime image service continue to skip canonical redirects and media route cache tagging.

### Change 2

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5387](https://github.com/emdash-cms/emdash/pull/5387)

Fixes API request size limits being bypassed by chunked or understated-`Content-Length` bodies: EmDash now counts the bytes a request actually sends and answers `413` once a route's limit is passed, instead of reading the body into memory in full.
  
  API routes that take a JSON, text or form body accept up to 10 MiB, the limit JSON routes already applied when a request declared its length. Routes with their own limits keep them, now counted on actual bytes:
  
  - Media uploads and replacements: the configured `maxUploadSize`, plus 64 KiB for multipart framing and form fields. Uploads to a media provider now follow the same body limit; before, only the file inside the body was checked, after the whole body had been read.
  - Direct media uploads to a pending item and site import package files still stream to storage and are limited by their declared size, as before.
  - Site import manifests: 8 MiB, as before.
  - Plugin routes that declare a request body: their declared `maxBytes` (1 MiB by default, at most 8 MiB), as before.
  
  These routes had no limit before and now have one:
  
  - Plugin routes without a request declaration: 100 MiB. This leaves room for form submissions from `@emdash-cms/plugin-forms`, which send each attached file of up to 10 MiB base64-encoded in the JSON body; a submission with seven files at that size still fits.
  - The MCP endpoint: room for a base64-encoded file of `maxUploadSize`, plus 10 MiB (about 77 MiB with the default 50 MB upload limit).
  - WordPress import analysis and execution: 256 MiB.
  - OAuth token, client registration and consent, theme preview, and the AI Search snippet endpoint in `@emdash-cms/cloudflare`: 10 MiB.
  
  These limits are fixed and cannot be changed in configuration; only the MCP and media limits follow `maxUploadSize`. A WordPress site whose export is larger than 256 MiB can be imported with the EmDash Exporter plugin instead of a WXR upload.
  
  An oversized body returns `PAYLOAD_TOO_LARGE`, the code JSON routes already used, with status `413`. Endpoints with their own error format keep it: plugin routes return `INVALID_PLUGIN_REQUEST`, media provider uploads `FILE_TOO_LARGE`, site import manifests `TRANSFER_LIMIT_EXCEEDED`, the OAuth token and client registration endpoints an OAuth error (`invalid_request` and `invalid_client_metadata`), the OAuth consent form an error page, the MCP endpoint a JSON-RPC error, and the AI Search snippet endpoint `{ "success": false, "error": "Request body too large" }`.

### Change 3

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5498](https://github.com/emdash-cms/emdash/pull/5498)

Fixes D1 deployment migration target resolution for sites configured with `cloudflare.config.ts` (such as projects on `@astrojs/cloudflare` 15). `emdash migrate` now accepts `--cloudflare-config <path>` and `--cloudflare-mode <name>` (defaulting to `production`) alongside existing Wrangler config support, and `@emdash-cms/cloudflare` reads D1 bindings and `accountId` from the Cloudflare config file. Config-only targeting requires a database UUID (`id`) on the D1 binding in `cloudflare.config.ts`; otherwise pass `--d1 <database-uuid>` explicitly.

### Change 4

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5313](https://github.com/emdash-cms/emdash/pull/5313)

Improves cold-start latency on Cloudflare D1 sites with read replication: new Worker isolates now read startup state from the nearest D1 read replica under `session: "auto"` instead of always routing to the primary. Under `session: "auto"`, an isolate can load plugin status, hook selections, and setup flags from a slightly lagging replica for its lifetime; use `session: "primary-first"` if startup state must come from the primary. Post-migration retries and post-seed refreshes still read from the primary.

### Change 5

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Fixes framing and caching headers on responses EmDash serves, so its own pages and API cannot be framed, and a response that depends on who is signed in is not stored by a shared cache.
  
  #### Framing under `/_emdash/`
  
  Responses under `/_emdash/` (the admin, the API, the OAuth consent page, and plugin routes) now send `frame-ancestors 'none'` in their Content-Security-Policy and `X-Frame-Options: DENY`. This now also covers public API routes, plugin routes, and the admin under `astro dev`, which could previously be framed by the same origin or, with a route's own policy, by any origin. A `frame-ancestors` directive a route sets is replaced with `'none'`.
  
  Media files served from `/_emdash/api/media/file/` keep the framing headers they had. Your site's own pages are unchanged: they get `X-Frame-Options: SAMEORIGIN` when they send no Content-Security-Policy, as before.
  
  #### Content-Security-Policy on admin responses
  
  Admin and API responses that sandbox themselves, such as plugin registry artifacts, marketplace images, and media asset downloads, now keep their own `sandbox` policy instead of having it replaced by the admin policy.
  
  A response that sends `X-Content-Type-Options` with a value other than `nosniff` now gets `nosniff`.
  
  #### Caching
  
  A response is now sent with `Cache-Control: private, no-store`, without `CDN-Cache-Control` or similar shared-cache headers, when it could otherwise be stored by a shared cache and either:
  
  - the request is signed in, through a session, an API or OAuth token, or an external auth provider; or
  - EmDash sets or clears its session, sign-in, setup, preview, or playground cookie on it.
  
  This applies to every path, including the image endpoint and media files when a response there sets one of these cookies, and to the playground and preview responses from `@emdash-cms/cloudflare`. A response that already sends an unqualified `private`, or `no-store`, keeps its own `Cache-Control`; a field-qualified `private="…"` does not count. For signed-in requests that set no EmDash cookie, the image endpoint, `/_emdash/api/media/file/`, and the OAuth consent page's versioned script keep their caching, because those bytes are the same for every visitor. Pages rendered with draft access, in edit mode or with a preview link, are sent `private, no-store` as before.
  
  Signed-in editors and API clients are affected: their responses are no longer stored by browsers or CDNs that follow `Cache-Control`. Anonymous visitors see no change, including on pages where your site sets its own cookies.

### Change 6

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5388](https://github.com/emdash-cms/emdash/pull/5388)

Updates outbound HTTP requests made by the server so they follow one set of address, redirect and size rules. This covers:
  
  - plugin HTTP access
  - WordPress and seed imports
  - the plugin registry and marketplace
  - update checks
  - Turnstile verification
  - custom-domain checks
  - remote images
  - AT Protocol sign-in
  - the Cloudflare Images, Stream, D1, Access and preview integrations
  - the forms and AI Search plugins
  - the Bluesky embed
  
  #### Addresses
  
  URLs that come from content, plugins, publishers or other sites must reach a public address. Loopback, private, link-local and other non-public addresses are refused, as imports and plugin HTTP access already did.
  
  Names ending in `.localhost`, `.local` or `.internal` are now refused for these URLs even when they resolve to a public address. So are `localhost.localdomain`, `ip6-localhost` and `ip6-loopback`.
  
  URLs you configure yourself keep working on private and loopback addresses. These include a marketplace, a registry aggregator, an S3 or image endpoint, and a Cloudflare Access team domain.
  
  Under `astro dev`, AT Protocol sign-in and the Cloudflare preview source may also reach loopback addresses, so a local PDS keeps working.
  
  When the forms plugin cannot load a form definition in-process, it requests it from the site's configured origin (`siteUrl`, `EMDASH_SITE_URL` or `SITE_URL`). With no configured origin it uses the page's request URL, which must then reach a public address. Plugins can read the same origin with the new `getConfiguredSiteOrigin(locals)` from `emdash/plugin-utils`.
  
  #### Plugin host allowlists
  
  An `allowedHosts` entry now allows a host only when it is a hostname, an IP address, `*.` followed by a hostname, or `*`. A malformed entry matches no host instead of being reduced to a pattern; previously `*.` was read as `*` and allowed every host. This includes entries with a scheme, path, port or whitespace, and an empty entry. Manifests with such entries still load, and their valid entries keep working. To keep a host reachable, list it as a bare hostname, such as `api.example.com`. The same rule decides which image hosts a sandboxed plugin's Block Kit pages and widgets may load.
  
  #### Redirects
  
  - **Checks on every hop.** Every redirect target gets the same checks as the first URL.
  - **Fixed service hosts.** Requests to a fixed service host must stay on that host's origin when redirected. These are the npm registry, Turnstile, the Cloudflare API, the DNS-over-HTTPS resolver, the PLC directory and Bluesky's oEmbed endpoint.
  - **Credentials.** `Authorization`, `Cookie` and `Proxy-Authorization` are dropped when a redirect changes origin.
  - **Method changes.** A 303 response, or a 301 or 302 after a POST, continues as a GET without the body.
  
  #### Connections on Node.js
  
  On Node.js, a request to a public host connects only to the addresses that passed the checks. Another address is tried only when the connection could not be opened, never after the request was sent. Each address gets 10 seconds to connect.
  
  When Node.js sends `fetch` through a forward proxy, requests keep going through the proxy, with the address check before each request. This covers `NODE_USE_ENV_PROXY=1` or `--use-env-proxy` with `HTTPS_PROXY` or `HTTP_PROXY` set, and a proxy dispatcher installed with undici's `setGlobalDispatcher`.
  
  Hosts that `NO_PROXY` sends around the proxy are still checked, but the connection is not limited to the checked addresses. A global dispatcher that is a plain undici `Agent`, for example one with its own CA certificates, is not detected, and requests to public hosts open their own connections without its settings.
  
  Requests that did not check addresses before now use the operating system's DNS resolver for the check. These are AT Protocol sign-in, Stream uploads and the preview source. The others keep using DNS over HTTPS. Through a proxy, the operating system's answer is still checked, and a name that does not resolve locally is left for the proxy to resolve. On Cloudflare Workers, every address check is a DNS-over-HTTPS lookup: two subrequests per request and per redirect.
  
  #### Limits
  
  Requests that already had limits keep them. Requests that had none now get these defaults:
  
  | Limit                 | Default    |
  | --------------------- | ---------- |
  | Redirects followed    | 20         |
  | Response body size    | 1 GiB      |
  | Total time, with body | 15 minutes |
  
  These requests have their own limits:
  
  - **Imports:** at most 5 redirects, as before.
  - **Cloudflare Stream uploads:** no time limit, as before.
  - **Marketplace catalogue and download requests:** no time limit, as before. Marketplace install reports get the 15-minute default.
  
  On Node.js, a response whose `Content-Encoding` lists more than five codings is refused, as `fetch` refuses it.
  
  Plain `http://` URLs keep working wherever they worked before. No new configuration is needed.
  
  #### Package requirements
  
  `@emdash-cms/auth-atproto`, `@emdash-cms/plugin-forms`, `@emdash-cms/plugin-ai-search` and `@emdash-cms/plugin-embeds` now require `emdash` 1.8.0 or later. Upgrade `emdash` together with them.

### Change 7

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch)  
Source: [#5198](https://github.com/emdash-cms/emdash/pull/5198)

Fixes Cloudflare image endpoint error logs to include the media storage key, error code, and message alongside the original error, so operators can distinguish quota and billing limits from invalid images in Workers Observability.

### Change 8

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#4725](https://github.com/emdash-cms/emdash/pull/4725)

Fixes sandboxed plugins on Cloudflare to use the site's configured D1, Hyperdrive, or Durable Objects SQL database instead of always using the `DB` D1 binding. Sandboxed plugins now work on Hyperdrive deployments, reading and writing the same database as the rest of the site without reusing connections across events.
  
  Updates `@emdash-cms/plugin-test` so the workerd test host supplies the database adapter required by sandbox bridge calls.

### Change 9

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Renames sign-in, setup, preview, and playground cookies with the `__Host-` prefix, which browsers accept only with `Secure`, `Path=/`, and no `Domain`, so a sibling subdomain or a plain-HTTP response cannot set or replace a cookie under the new name:
  
  | Cookie                                | Old name                                  | New name                                                | Renamed when                                                                                                 |
  | ------------------------------------- | ----------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
  | Session                               | `astro-session`                           | `__Host-astro-session`                                  | In a production build. Astro already marks this cookie `Secure` there. Under `astro dev` it keeps its name.  |
  | OAuth sign-in state                   | `emdash_oauth_state_*`                    | `__Host-emdash_oauth_state_*`                           | `siteUrl`, `EMDASH_SITE_URL`, or `SITE_URL` is `https://`, or none is set and the request URL is `https://`. |
  | Setup nonce                           | `emdash_setup_nonce`                      | `__Host-emdash_setup_nonce`                             | As for OAuth sign-in state.                                                                                  |
  | Preview (`@emdash-cms/cloudflare`)    | `emdash_preview`, `emdash_preview_params` | `__Host-emdash_preview`, `__Host-emdash_preview_params` | The request URL is `https://`.                                                                               |
  | Playground (`@emdash-cms/cloudflare`) | `emdash_playground`                       | `__Host-emdash_playground`                              | The request URL is `https://`.                                                                               |
  
  Otherwise each cookie keeps its old name. Behind a proxy that terminates TLS, set `siteUrl` so the OAuth and setup cookies get the `__Host-` name. The WordPress import cookies (`emdash_wp_auth`, `emdash_wp_auth_state`) are unchanged.
  
  The session cookie keeps its name if your Astro config sets `session.cookie` to a name, a `domain`, a `path` other than `/`, or `secure: false`. A custom preview `cookieName` gets the prefix too. The OAuth and setup cookies now use `Path=/` instead of a path under `/_emdash/` when renamed. The preview params cookie is now `HttpOnly`.
  
  Nobody is signed out by upgrading. On the first request after the upgrade, a browser holding only `astro-session` gets the same session under `__Host-astro-session`, and its `astro-session` cookie is left in place. Signing out clears both. A sign-in or setup started before the upgrade finishes after it.
  
  In this release EmDash still reads the old names when the browser has no `__Host-` cookie, and copies an old `astro-session` to the new name, so a sibling subdomain that can set cookies for your domain can still set the old names. The next minor release stops reading the old names; from then on, only a cookie under the `__Host-` name is accepted.
  
  #### Rolling back
  
  If you roll back to the previous version, sessions that existed before the upgrade keep working, because the browser still holds `astro-session`. Users who first signed in after the upgrade hold only `__Host-astro-session`, which the previous version does not read, so they must sign in again.
  
  #### What should I do?
  
  Update anything that matches these cookies by name, such as a CDN cache bypass rule, a WAF rule, a reverse proxy, or a test, so it also matches `__Host-astro-session`, `__Host-emdash_oauth_state_*`, `__Host-emdash_setup_nonce`, `__Host-emdash_preview`, `__Host-emdash_preview_params`, and `__Host-emdash_playground`.

### Change 10

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5370](https://github.com/emdash-cms/emdash/pull/5370)

Fixes requests from `EmDashClient` and the visual editor for items whose identifiers contain `$ & + , : ; = @`, such as a term slug `c++`. These requests now reach their route unchanged. In the admin, `EmDashClient`, the visual editor and server-side requests, each identifier now fills exactly one path segment and cannot change which route a request addresses. URLs sent to the plugin marketplace and the Cloudflare APIs keep the encoding they already had, and configured delivery domains are used as written.
  
  Some values cannot fill one path segment: an empty value, `.` or `..`, or a value that contains a backslash or a control character. These values are now refused before any request is sent:
  
  - A client call made with such a value throws a `TypeError`.
  - The marketplace icon and thumbnail routes respond with 404.
  - Where the value comes from stored data, no URL is built. Media items returned to plugins have an empty `url`, and the admin shows no media preview, backup or export download, marketplace thumbnail or licence link.
  
  To restore these URLs, upload the affected media files again under plain filenames.
  
  `@emdash-cms/admin` adds these exports for building API paths:
  
  - `apiPath`
  - `pathSegments`
  - `withQuery`
  - the `ApiPath` type
  
  The `apiFetch` it exports, and the `optionsEndpoint` and `verifyEndpoint` props of `PasskeyLogin` and `PasskeyRegistration`, accept an `ApiPath` as well as a string.
  
  A route still receives an encoded `/`, `?` or `#` in an identifier as `%2F`, `%3F` or `%23`. Items whose identifiers contain those characters, such as scoped plugin IDs like `@scope/name`, are still not found.

### Change 11

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5385](https://github.com/emdash-cms/emdash/pull/5385)

Updates sandboxed plugins so every plugin operation has one implementation, and plugins behave the same on the Cloudflare and workerd runtimes. Plugin content writes now go through the same save path as the admin and REST API on both runtimes.
  
  #### What changes for plugin authors
  
  - `ctx.content.create()` accepts only the collection's fields and `seo` in `data`. `ctx.content.update()` accepts only the collection's fields and `slug`, so it rejects `seo` unless the collection has a field named `seo`. Both methods ignore `author_id` and `primary_byline_id`, which the host sets. Other keys, including `status` and `slug` on create, `authorId` and timestamps, are rejected with a `VALIDATION_ERROR`. Previously `update()` ignored system columns such as `created_at`. To publish, unpublish or schedule an entry, prefer `ctx.content.publish()`, `unpublish()` or `schedule()`, which need the `content:publish` capability.
  - `ctx.content.update()` and `ctx.content.delete()` take an entry's ID. `update()` reports `NOT_FOUND` and `delete()` returns `false` when no entry has that ID.
  - `ctx.content.delete()` runs the `content:beforeDelete` hooks. A handler that returns `false` stops the delete, and `delete()` fails with `DELETE_BLOCKED`. It doesn't run `content:afterDelete`, so a plugin with `content:write` can't trigger other plugins' delete actions, such as removing a syndicated copy or sending a webhook. A delete made from inside a `content:beforeDelete` or `content:afterDelete` handler runs no delete hooks.
  - `ctx.content.create()` skips the content save hooks only when it is called from inside a `content:beforeSave` or `content:afterSave` handler that the host invoked. The host decides this from its own record of the running invocation, and ignores any origin a plugin sends with the call.
  - `ctx.content.update()` replies with the entry's actual `authorId`, `translationGroup`, `liveRevisionId`, `draftRevisionId` and `version`.
  - `ctx.content.update()` and `ctx.content.delete()` report `NOT_FOUND`, `CONFLICT` and `VALIDATION_ERROR` failures with their codes on Cloudflare, as `create()` already did.
  - `ctx.content.list()` filters by `status`, `locale` and `fieldFilters` in `where` on both runtimes. On Cloudflare, other `where` keys are now ignored.
  - `ctx.comments.list()` and `ctx.bylines.list()` reject a `limit` outside 1–100 on Cloudflare, as they already did on workerd.
  - Removes `ctx.content.createMany()`, `updateMany()` and `deleteMany()`, which existed only on Node.js and were never part of the typed or documented API. Call `ctx.content.create()`, `update()` and `delete()` for each entry instead.
  - `ctx.http.fetch()` on Cloudflare applies the same host allowlist, redirect and private-address checks as the other runtimes, and reports refusals with the same messages. It resolves each hostname through DNS over HTTPS before connecting, which adds two subrequests per request and per redirect, and refuses a host with no public DNS record.
  - `ctx.http.fetch()` refuses `*.localhost` hostnames, such as `app.localhost`, on every runtime.
  - `ctx.storage` writes on Cloudflare record `created_at` and `updated_at` as ISO 8601 timestamps, as on workerd.
  - Invalid arguments, such as a malformed `orderBy` in `ctx.content.list()`, are rejected with the same message on both runtimes. When a call has several invalid arguments, the error names the same one as before, with these exceptions:
    - `ctx.content.create()` with an invalid locale and a non-string `translationOf` reports `translationOf`.
    - A non-string `invocationId` is rejected even when the runtime supplies the invocation, where it was ignored.
    - `ctx.media.delete()` rejects a non-string `invocationId` before deleting anything. Previously it deleted the media, then rejected the argument only for cached images.
  - `ctx.comments.list()` and `ctx.comments.count()` on Cloudflare treat options that are not an object, such as `null`, as no options. Previously `null` threw a `TypeError`.
  - Every plugin operation declares its arguments. Arguments and option keys an operation does not declare are still ignored, and they no longer reach the host's handlers. In development, the host logs a warning naming the plugin, the operation and the ignored argument, once for each. Production logs no warning.
  - `ctx.email.send()` passes on only `to`, `cc`, `replyTo`, `subject`, `text` and `html`. Other keys in the message no longer reach `email:beforeSend` hooks or the email provider.
  
  #### What should I do?
  
  If a plugin sets `status` through `data` in `ctx.content.create()` or `update()`, save the entry without `status`, then call `ctx.content.publish()`, `unpublish()` or `schedule()` for the state you want. Remove `authorId` and timestamps from `data`. Set an entry's slug with `ctx.content.update()` after creating it, and address entries by ID in `update()` and `delete()`.

### Change 12

Applies to: `@emdash-cms/cloudflare@1.8.0` (patch), `emdash@1.8.0` (patch)  
Source: [#5363](https://github.com/emdash-cms/emdash/pull/5363)

Updates the Cloudflare and workerd sandbox bridges to check plugin capabilities in one place. No change for plugins: the same calls are allowed or refused, with the same error messages.

### Change 13

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch)  
Source: [#5296](https://github.com/emdash-cms/emdash/pull/5296)

Fixes Cloudflare AI Search returning scheduled content once its scheduled time passed, even if it had not been published yet. Scheduled entries now appear in search results only after they are published. If you upgrade with scheduled entries already indexed, they appear once publication re-indexes them; reindex from the AI Search settings page if a published entry is missing.

### Change 14

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch)  
Source: [#5025](https://github.com/emdash-cms/emdash/pull/5025)

Fixes the `durableObjects()` database adapter retrying every coalesced read one by one after the Durable Object rejects the batch as overloaded, which added load to an object that was already overloaded. Those reads now fail with the original overload error.

### Change 15

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch), `emdash@1.7.1` (patch)  
Source: [#2449](https://github.com/emdash-cms/emdash/pull/2449)

Fixes Cloudflare image renditions ignoring Astro's `fit` and single-keyword `position` options. Images requested with `fit="cover"` now crop to fill their box, and `cover`, `contain`, and `inside` never enlarge small sources. `fill` uses Cloudflare's `squeeze` mode, which can enlarge small sources.
  
  Cached renditions that revalidate by ETag refresh after upgrading, and renditions with different crop positions no longer share an ETag. Image requests with a `fit` value that is not valid in an HTTP header no longer fail with a 500 error, and on Cloudflare the same holds for `position`.

### Change 16

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch)  
Source: [#5311](https://github.com/emdash-cms/emdash/pull/5311)

Speeds up sandboxed plugin storage `putMany()` on Cloudflare D1 by writing records in batches instead of making a separate request for every record.
  
  Failure recovery changes: writes commit in chunks of up to 100 items. Previously, each successful item remained committed when a later item failed. A failed write now rolls back the entire failing chunk, including earlier writes and revision changes in that chunk. Completed chunks remain committed, and later chunks are not attempted. After a rejection, read stored values before deciding what to retry. Use sequential individual `put()` calls if recovery depends on per-item commits.

### Change 17

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch), `emdash@1.7.1` (patch)  
Source: [#5299](https://github.com/emdash-cms/emdash/pull/5299)

Fixes site settings and redirect rules on requests that use a per-session database, such as playground sessions and Durable Object preview sessions created with `createPreviewMiddleware()`. Each session now reads its own `getSiteSettings()` values and redirect rules. Previously, sessions that shared a Worker isolate could receive the title, tagline and other settings, or the redirects, of a different session.

### Change 18

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch)  
Source: [#5299](https://github.com/emdash-cms/emdash/pull/5299)

Updates the playground reset endpoint, `/_playground/reset`, to start a new session only on a `POST` request that sends the `X-EmDash-Request: 1` header. Following a link to the endpoint no longer clears the current playground session. The playground toolbar's reset button and the loading page's retry button send the new request, and the toolbar shows "Reset failed" when the reset does not complete.

### Change 19

Applies to: `@emdash-cms/cloudflare@1.7.1` (patch)  
Source: [#5296](https://github.com/emdash-cms/emdash/pull/5296)

Updates the Cloudflare Stream media provider to hide videos that require signed URLs, matching how the Cloudflare Images provider treats signed-only images. These videos no longer appear in the media picker, and looking one up by ID returns nothing. Entries that already reference such a video keep their saved media value.

### Change 20

Applies to: `emdash@1.8.0` (minor)  
Source: [#5364](https://github.com/emdash-cms/emdash/pull/5364)

Adds a declared contract for every plugin hook. Native and sandboxed plugins receive the same event: the fields documented for the hook, filtered by the capabilities the plugin declares. EmDash reads each handler's return value against the shape the hook accepts.
  
  - A content entry's `byline` and `bylines` in content hook events need the `bylines:read` capability. Entry IDs, revision IDs, other entry metadata, and `actor` are delivered as before.
  - In `media:afterUpload` events, `media.url` for a plugin without the `media:bytes:read` capability is the authenticated asset URL that `ctx.media.get()` returns, `/_emdash/api/media/asset/{id}/{filename}`. Plugins with `media:bytes:read` receive the file URL the host stores, which can name the file's storage key.
  - `page:metadata` and `page:fragments` events gain `page.preview`, which is `true` when the page renders a draft through a preview link. `page.url` keeps its query string. The `_preview` parameter keeps its name and loses its value.
  - Each plugin receives its own copy of the page context, so a handler that changes it does not affect other plugins or the rendered page.
  - `content:beforeSave` applies a returned string `slug` along with the field values. Other keys that are not collection fields, such as `status` or `authorId`, are ignored and no longer fail the save.
  - Properties a hook does not accept are dropped from a handler's return value. In development, EmDash logs one warning per plugin and hook that names them. Invalid `page:metadata` and `page:fragments` contributions are dropped one by one.
  - `content:beforeDelete`, `email:beforeSend`, and `comment:beforeCreate` ignore a return value of the wrong type. Other hooks with a return value fail on one, and the hook's `errorPolicy` decides what happens next.
  - The `PageMetadataEvent` and `PageFragmentEvent` types gain the required `page.preview` field. Code that builds these events, such as tests, must set it.
  
  #### What should I do?
  
  If your plugin reads `byline` or `bylines` from an entry in a content hook, add `bylines:read` to its `capabilities`.
  
  If a `content:beforeSave` handler returns `status` to publish an entry, call `ctx.content.publish()` instead. It needs the `content:publish` capability.

### Change 21

Applies to: `emdash@1.8.0` (minor)  
Source: [#5240](https://github.com/emdash-cms/emdash/pull/5240)

Adds a generator meta tag to every page that renders `<EmDashHead>`, so the page's HTML names the CMS that made it. The tag shows EmDash's major version only:
  
  ```html
  <meta name="generator" content="EmDash 1" />
  ```
  
  After upgrading, sites using `<EmDashHead>` include the tag with no configuration. To leave it out, set `generator: false`:
  
  ```js title="astro.config.mjs"
  emdash({
  	generator: false,
  });
  ```

### Change 22

Applies to: `emdash@1.8.0` (minor)  
Source: [#5473](https://github.com/emdash-cms/emdash/pull/5473)

Adds manual cache invalidation across the REST API (`POST /_emdash/api/settings/cache/invalidate`), `EmDashClient.invalidateCache()`, and the `emdash cache invalidate` CLI command so administrators and scripts can refresh cached pages and object cache entries after changes made outside EmDash.
  
  Run the CLI with your site URL (`--url` or `EMDASH_URL`) and an API token holding `settings:manage` (plus `content:read` when targeting `--entry`) to invalidate entries, exact paths, custom tags, or all EmDash content and chrome caches:
  
  ```sh
  npx emdash cache invalidate --url https://example.com --entry posts/hello-world
  npx emdash cache invalidate --url https://example.com --path /blog
  npx emdash cache invalidate --url https://example.com --tag all
  npx emdash cache invalidate --url https://example.com --all
  ```
  
  Prefer `--entry` in scripts because `--all` costs several purge requests. Requests are capped at 100 targets and, when route caching is enabled, 10 purge requests per call. When no route cache provider is configured (including `astro dev`), `routeCache` reports `not_configured` while object cache invalidation still applies when an object cache is active. EmDash attempts to record a `cache_invalidate` audit entry for each successful request; audit write failures are logged without failing the completed invalidation. The CLI exits with status `1` on validation, authentication, or provider errors.

### Change 23

Applies to: `emdash@1.8.0` (minor)  
Source: [#5159](https://github.com/emdash-cms/emdash/pull/5159)

Lets a menu item update change what the item links to. `PUT /_emdash/api/menus/{name}/items/{id}` now accepts `type`, `referenceCollection` and `referenceId`, and accepts `null` for `referenceCollection`, `referenceId` and `customUrl`. Sending `type` replaces the item's whole link: any of `referenceCollection`, `referenceId` and `customUrl` that the update leaves out is cleared. For example, `{ "type": "page", "referenceCollection": "pages", "referenceId": "…" }` turns a custom link into a link to a page. Send `type` whenever you send `referenceCollection` or `referenceId`, and a `type` other than `custom` needs the reference it links through: `referenceId` for `page`, `post` and `taxonomy`, or `referenceCollection` for `collection`. Updates that leave these fields out behave as before.

### Change 24

Applies to: `emdash@1.8.0` (minor)  
Source: [#5472](https://github.com/emdash-cms/emdash/pull/5472)

Adds a dark mode variant for images in Portable Text fields. Set `options: { darkVariant: true }` on a `portableText` field, or switch on **Dark mode variant** when you edit the field, and the image settings panel offers **Add dark mode variant** for each image in the text. The option also works on `portableText` fields in block types, and rich text inside a block now has the image settings panel. The variant is stored on the image node as `darkVariant: { asset, width?, height?, blurhash?, dominantColor? }`, in the same shape as the node's own asset, and shares the image's alt text, caption, link, alignment, and display size.
  
  `PortableText` renders both images with the `emdash-image--light` and `emdash-image--dark` classes that `Image` uses, so templates need no change. Seed files can give the variant's `asset` a `$media` reference, and media usage records the variant at `<path>.darkVariant`. Image nodes without a variant are stored and rendered as before.

### Change 25

Applies to: `emdash@1.8.0` (minor)  
Source: [#5266](https://github.com/emdash-cms/emdash/pull/5266)

Adds a `notFoundLog` option that stops EmDash from recording requests that end in a 404 response. Sites that track 404s elsewhere, or must not store visitors' referrer and user-agent strings, can turn the log off:
  
  ```js
  emdash({
  	notFoundLog: false,
  });
  ```
  
  With `notFoundLog: false`, a 404 response no longer writes a row to the 404 log, so it no longer causes a database write. Redirect and gone rules still match, and redirect hit counts still update. Paths logged earlier stay in the **404 Errors** tab on the **Redirects** page. Sites that leave the option out keep logging as before.

### Change 26

Applies to: `emdash@1.8.0` (minor)  
Source: [#5470](https://github.com/emdash-cms/emdash/pull/5470)

Adds an opt-in dark mode variant to `image` sub-fields in repeaters, so editors can pick a second image for dark color schemes in each row, such as a logo strip. Set `darkVariant: true` on the sub-field, next to its `type`, or switch on **Dark mode variant** for the sub-field in the field editor:
  
  ```json
  { "slug": "logo", "label": "Logo", "type": "image", "darkVariant": true }
  ```
  
  It works in collection repeaters and in repeaters inside block types. The variant is stored under the row's image value as `darkVariant`, the same shape as top-level image fields, so `<Image image={row.logo} />` renders both images with no template change. The schema API, block type validation, and seed validation reject `darkVariant` on a sub-field that is not an `image`, or with a non-boolean value. In a block type, a list whose image sub-field sets `darkVariant` opens its items to edit them instead of showing a table.

### Change 27

Applies to: `emdash@1.8.0` (patch)  
Source: [#5399](https://github.com/emdash-cms/emdash/pull/5399)

Adds `@emdash-cms/internal-utils`, a new internal dependency of `emdash` and `@emdash-cms/admin` that holds the slug, HTML block, table, video block, editorial anchor and co-editing helpers both packages share. It installs automatically, and existing imports from `@emdash-cms/admin/slugify`, `@emdash-cms/admin/html-block`, `@emdash-cms/admin/portable-text-table` and `@emdash-cms/admin/internal/*` keep working. `@emdash-cms/internal-utils` is not a public API: do not import it directly, because its exports may change without notice.

### Change 28

Applies to: `emdash@1.8.0` (patch)  
Source: [#5480](https://github.com/emdash-cms/emdash/pull/5480)

Updates `GET /_image` for compatibility with Astro 7.5's split `{ build, runtime }` `AstroConfig["image"]["service"]` type and optional `service.config`. The endpoint now resolves the runtime image service and defaults omitted `service.config` to `{}` before invoking `parseURL` and `transform`, preserving stock Sharp detection, safe crop-position fallback, canonical URL redirects, media cache tagging, and custom runtime services across both flattened and split service configs.

### Change 29

Applies to: `emdash@1.8.0` (patch)  
Source: [#5413](https://github.com/emdash-cms/emdash/pull/5413)

Fixes `emdash media repair-usage` stalling on a large collection on D1. After a run stops with `CONTENT_USAGE_QUERY_LIMIT`, running it again now gets further each time instead of stopping at the same entry, so collections that could not finish before can finish. Repair still starts from the first entry on every run and has no cursor, so a collection too large to re-check within one request still needs [incremental maintenance recovery](https://docs.emdashcms.com/guides/media-library/#recover-an-interrupted-usage-repair).

### Change 30

Applies to: `emdash@1.8.0` (patch)  
Source: [#4985](https://github.com/emdash-cms/emdash/pull/4985)

Fixes the blurhash placeholder never showing on `<Image>`, Portable Text images and galleries while the image loads. The inline style used invalid `background` shorthand, so browsers dropped it and the image box stayed blank until the file arrived. The placeholder is now removed once the image loads or fails, so it never shows through the transparent areas of PNGs. To do this, pages that render these components now load a small client-side script, even with `placeholder={false}`. Without JavaScript, the placeholder stays behind the image. If your site has a strict Content Security Policy, check that it allows this script.

### Change 31

Applies to: `emdash@1.8.0` (patch)  
Source: [#5461](https://github.com/emdash-cms/emdash/pull/5461)

Fixes missing user attribution in `@emdash-cms/plugin-audit-log`: `delete` (trash and permanent) and `media:upload` entries now record the `userId` of the user who made the change, like create and update entries already do. Upload attribution also covers replacing an existing media file.
  
  Plugin hooks `content:beforeDelete`, `content:afterDelete`, `content:afterPublish`, `content:afterUnpublish`, `content:afterRestore`, `content:afterSchedule`, `content:afterUnschedule`, and `media:afterUpload` now receive an optional `event.actor` (`{ id, role, source? }`) when an authenticated user triggers the action through the REST API or MCP. Scheduled, imported, and other internal actions omit it.

### Change 32

Applies to: `emdash@1.8.0` (patch)  
Source: [#5458](https://github.com/emdash-cms/emdash/pull/5458)

Reduces database reads on public pages by loading taxonomy term lists only when a page requests them, rather than prefetching every taxonomy on HTML navigations. Assigning or removing terms from entries now preserves cached count-free term lists; term edits still refresh those lists, and assignment-dependent counts and entry terms still refresh on assignment changes. `getTaxonomyTerms()` continues to return complete lists. No migration or configuration change is required.
  
  For rolling deployments, complete the upgrade before editing taxonomy terms: older instances cannot invalidate the new list cache on upgraded instances, so those edits may take up to the configured object-cache TTL to appear. See the [rolling-deployment freshness guidance](https://docs.emdashcms.com/deployment/object-cache/#rolling-deployments).

### Change 33

Applies to: `emdash@1.8.0` (patch)  
Source: [#5356](https://github.com/emdash-cms/emdash/pull/5356)

Fixes broken images on image-heavy Node pages when the image transform queue fills up. For media served through `/_emdash/api/media/file/…`, the `/_image` endpoint streams the stored original instead of returning 503 for overflow requests, without caching it as the requested rendition. Transform concurrency limits and overload responses for remote images, `publicUrl` media, and bundled assets are unchanged.

### Change 34

Applies to: `emdash@1.8.0` (patch)  
Source: [#5498](https://github.com/emdash-cms/emdash/pull/5498)

Fixes `emdash doctor`, `emdash export-seed`, and the Vite dev watcher for Cloudflare sites using `cloudflare.config.ts` and `.cloudflare/` local state (such as projects on `@astrojs/cloudflare` 15):
  
  - `emdash doctor` inspects `cloudflare.config.ts` (requires `@cloudflare/config` in the project, defaulting to `production` mode with an optional `--cloudflare-mode <name>` override) and prints `cloudflare.config.ts`-formatted fixes for missing Worker entrypoints and Cron Triggers.
  - `emdash export-seed` discovers local D1 SQLite files in `.cloudflare/state/v3/d1/miniflare-D1DatabaseObject` alongside `.wrangler/state/v3/d1/miniflare-D1DatabaseObject`. If local D1 SQLite files exist in both directories, `emdash export-seed` stops and lists both paths so you can select one explicitly with `--database <path>`.
  - The Astro integration ignores `**/.cloudflare/**` in Vite's dev file watcher alongside `**/.wrangler/**`.

### Change 35

Applies to: `emdash@1.8.0` (patch)  
Source: [#5367](https://github.com/emdash-cms/emdash/pull/5367)

Updates the EmDash integration to inject only the routes that apply to the site's configuration. A request to a route that is not injected gets the same response as any other unknown path: usually 404, or the sign-in requirement first where the path is under an authenticated prefix.
  
  - Builds no longer contain the development endpoints `/_emdash/api/typegen`, `/_emdash/api/setup/dev-bypass`, `/_emdash/api/auth/dev-bypass`, `/_emdash/api/setup/dev-reset` and `/_emdash/api/dev/emails`. They now exist only under `astro dev`. In a build, a signed-in request to one now gets 404 instead of 403.
  - Sites that set `auth` (for example Cloudflare Access) no longer have `/_emdash/api/setup/admin` and `/_emdash/api/setup/admin/verify` in their builds. Those sites create the first admin when the provider signs someone in, and both routes already answered `NOT_SUPPORTED`.
  - Sites that do not set `marketplace` no longer have the deprecated marketplace browse, detail, icon, install and theme endpoints under `/_emdash/api/admin/plugins/marketplace` and `/_emdash/api/admin/themes/marketplace`. A signed-in request to one now gets 404 instead of `MARKETPLACE_NOT_CONFIGURED`. Updating and uninstalling installed plugins is unchanged.
  - Once a server process has seen that setup is complete, which happens on the first admin page load or setup status check, `POST /_emdash/api/setup`, `/_emdash/api/setup/admin` and `/_emdash/api/setup/admin/verify` answer 404 instead of an "already complete" error. `/_emdash/api/setup/status` still answers. If setup is marked complete but the site has no users, the admin step stays available so the wizard can create one, and the routes reopen if a later check finds setup incomplete.
  
  Two development checks now also require `astro dev`, not only `import.meta.env.DEV`: the setup wizard's use of the loopback request origin as the site URL, and the registry artifact proxy's acceptance of `http://localhost` artifact URLs. On Node.js, a build made with `NODE_ENV` other than `production` now needs `siteUrl` in the integration config, or the `EMDASH_SITE_URL` or `SITE_URL` environment variable, to run setup. On Cloudflare Workers, setup still uses the request's HTTPS origin when none of these is set.
  
  If a script or test calls one of the development endpoints, run it against `astro dev`. If you still have plugins installed from the legacy marketplace, keep `marketplace` set until you replace or uninstall them.

### Change 36

Applies to: `emdash@1.8.0` (patch)  
Source: [#5391](https://github.com/emdash-cms/emdash/pull/5391)

Reduces server chunk hash churn across unchanged Astro rebuilds, keeps admin locale UI and server translation modules off the Cloudflare Worker startup path, and loads visual editing toolbar translations on demand in request middleware only when inserting a new server toolbar.

### Change 37

Applies to: `emdash@1.8.0` (patch)  
Source: [#5496](https://github.com/emdash-cms/emdash/pull/5496)

Reduces Astro server bundle size for sites using `emdash/ui` components or EmDash's built-in `.astro` routes by deduplicating shared runtime modules during `astro build`.

### Change 38

Applies to: `emdash@1.8.0` (patch)  
Source: [#5357](https://github.com/emdash-cms/emdash/pull/5357)

Fixes `<PortableText components>` mark and inline component overrides being dropped inside multi-paragraph blockquotes and tables, and preserves component overrides in Columns and Cover content. Table cells also apply the site's block-style overrides. `<WidgetArea>` accepts a `components` prop to apply the same overrides to content widgets.

### Change 39

Applies to: `emdash@1.8.0` (patch)  
Source: [#5394](https://github.com/emdash-cms/emdash/pull/5394)

Fixes broken sharing and sitemap images when a completed upload's media ID is saved as `seo.image` through REST, MCP, or plugins. Saves now resolve ready media IDs to storage-key URLs. Existing published entries are not repaired automatically; resave their media ID to convert it to a URL. Pending or failed upload IDs, unknown IDs, and legacy storage keys remain unchanged. Complete an upload before saving its SEO image, or resave the ID after confirmation, so SEO never captures a temporary upload key.

### Change 40

Applies to: `emdash@1.8.0` (patch)  
Source: [#5406](https://github.com/emdash-cms/emdash/pull/5406)

Reduces the server-side bundle for the EmDash admin page by excluding client-only UI and locale provider modules that translation loading does not need.

### Change 41

Applies to: `emdash@1.8.0` (patch)  
Source: [#5373](https://github.com/emdash-cms/emdash/pull/5373)

Fixes slug-only updates through the content API and MCP bypassing draft revisions and save hooks. In collections with revisions, slug changes now leave the live URL and redirects unchanged until publication. API clients and MCP agents must publish after saving to move the URL; the PUT response's `item.slug` remains the live slug, and conflicting slugs are rejected at publish time.
  
  Slug-only REST and MCP saves now run `content:beforeSave` in every collection with an empty `content` object; the submitted slug itself is not part of that hook's field patch. Collections without revisions still update the slug immediately after save hooks run.
  
  In revision-enabled collections, explicit `slug: null` updates also stay in the draft until publication. Publishing clears the slug for non-routable collections and rejects a cleared slug for routable collections, rather than silently ignoring it.
  
  This also applies to drafts that already contain a staged null slug before upgrading. To retain the current slug, save it explicitly before publishing. Scheduled publication refuses a cleared slug in a routable collection and clears its schedule; save a valid slug and schedule the entry again.

### Change 42

Applies to: `emdash@1.8.0` (patch)  
Source: [#5463](https://github.com/emdash-cms/emdash/pull/5463)

Fixes search result snippets to highlight matches in the most relevant searchable field instead of always repeating the first field, usually the title.

### Change 43

Applies to: `emdash@1.8.0` (patch)  
Source: [#5418](https://github.com/emdash-cms/emdash/pull/5418)

Removes the `emdash` server dependency on `@emdash-cms/admin/api-path` by moving the shared URL path encoding helpers into `@emdash-cms/internal-utils/api-path`, reducing cross-package coupling during server and Cloudflare Workers bundling. Existing imports from `@emdash-cms/admin/api-path` and `emdash/internal/api-path` continue to work unchanged.

### Change 44

Applies to: `emdash@1.8.0` (patch)  
Source: [#5398](https://github.com/emdash-cms/emdash/pull/5398)

Fixes `emdash export-seed` failing to find the local database in Cloudflare starter projects. When `--database` is omitted and `data.db` is absent, the command uses the single SQLite database in Wrangler's default local D1 storage directory. If multiple databases exist, it lists their paths and asks you to select one with `--database`.

### Change 45

Applies to: `emdash@1.8.0` (patch)  
Source: [#5083](https://github.com/emdash-cms/emdash/pull/5083)

Fixes the admin boot loader and initial page title to render in the active admin locale instead of hardcoded English before the React app hydrates.

### Change 46

Applies to: `emdash@1.8.0` (patch)  
Source: [#5471](https://github.com/emdash-cms/emdash/pull/5471)

Adds an opt-in `dark_action_id` option to the Block Kit `media_picker` element (`mediaPicker("logo", "Logo", { darkActionId: "logo_dark" })`), so editors can add a dark mode image to a picked image in a plugin's Portable Text block. Setting `dark_action_id` enables the dark mode variant slot and stores the variant's URL beside the primary value under that key, so existing values stay plain URL strings and existing plugins can keep their own key names. Render both with `<Image image={node.logo} darkVariant={node.logo_dark} />`.

### Change 47

Applies to: `emdash@1.8.0` (patch)  
Source: [#5110](https://github.com/emdash-cms/emdash/pull/5110)

Fixes saving or publishing an entry on PostgreSQL sometimes failing with "Failed to update content" or "Failed to publish content" because of a database deadlock, when media usage tracking was processing that entry at the same time.

### Change 48

Applies to: `emdash@1.8.0` (patch)  
Source: [#5462](https://github.com/emdash-cms/emdash/pull/5462)

Improves `getEmDashCollection` performance when `where` combines taxonomy and content-field filters, avoiding a full collection scan for selective terms. When several taxonomy filters have the same estimated size, the order of keys in `where` no longer changes which taxonomy is looked up first.

### Change 49

Applies to: `emdash@1.8.0` (patch)  
Source: [#5315](https://github.com/emdash-cms/emdash/pull/5315)

Fixes `/_image` requests on Node for EmDash media and fetched remote images failing with a 500 error when `position` is a value sharp does not recognise, such as `top left` (sharp spells it `left top`). The image is now cropped from the centre instead.

### Change 50

Applies to: `emdash@1.8.0` (patch)  
Source: [#5320](https://github.com/emdash-cms/emdash/pull/5320)

Fixes passkey registration, including the first admin's passkey during setup, failing when the browser reports a transport EmDash doesn't know, such as `smart-card` from Chrome on Linux with a YubiKey. Unknown transports are now ignored, as WebAuthn requires.

### Change 51

Applies to: `emdash@1.8.0` (patch)  
Source: [#5342](https://github.com/emdash-cms/emdash/pull/5342)

Fixes editing, deleting, and translating taxonomy terms whose slugs contain `/`, `?`, `#`, or literal percent escapes, including terms already saved with these slugs.

### Change 52

Applies to: `emdash@1.8.0` (patch)  
Source: [#4922](https://github.com/emdash-cms/emdash/pull/4922)

Fixes the visual-editing toolbar appearing unstyled and unresponsive on sites using Astro's hash-based Content Security Policy. EmDash now registers stable toolbar script and stylesheet hashes when Astro CSP is enabled, and toolbar markup no longer needs inline style attributes. Sites managing their own CSP can allow the toolbar script with a hash that stays stable across sessions and languages for a given EmDash version. Update those hashes when upgrading EmDash.

### Change 53

Applies to: `emdash@1.8.0` (patch)  
Source: [#5055](https://github.com/emdash-cms/emdash/pull/5055)

Fixes unpublished drafts appearing on the last page of the admin content list on SQLite and D1 when a collection uses `dateField: "publishedAt"`. When the admin list or the content API sorts by published date, entries without a publication date now come first in descending order and last in ascending order on every database, matching PostgreSQL. Other sort fields and frontend `getEmDashCollection` ordering are unchanged.
  
  On SQLite and D1, API clients paging with a published-date cursor should discard in-progress cursors and restart from the first page after upgrading, because the position of entries without a publication date has changed.

### Change 54

Applies to: `emdash@1.8.0` (patch)  
Source: [#5434](https://github.com/emdash-cms/emdash/pull/5434)

Fixes LiveSearch and MCP search failing with a SQL parser error on hosted Turso libSQL databases.

### Change 55

Applies to: `emdash@1.8.0` (patch)  
Source: [#5454](https://github.com/emdash-cms/emdash/pull/5454)

Speeds up `<EmDashHead>` on multilingual sites when plugins provide alternate links for every configured locale (including any Astro locale `codes`) and `x-default`, avoiding redundant database lookups. Partial plugin overrides still receive core-generated links for missing locales.

### Change 56

Applies to: `emdash@1.8.0` (patch)  
Source: [#5324](https://github.com/emdash-cms/emdash/pull/5324)

Fixes the `<CommentForm>` Name field not offering browser or password-manager autofill until the visitor had filled the Email field. The Name and Email fields now identify themselves as the commenter's name and email address.

### Change 57

Applies to: `emdash@1.8.0` (patch)  
Source: [#5326](https://github.com/emdash-cms/emdash/pull/5326)

Fixes the Vite warning about an unresolved `emdash > sanitize-html > parse5` dependency when starting `astro dev` with the Cloudflare adapter.

### Change 58

Applies to: `emdash@1.8.0` (patch)  
Source: [#5457](https://github.com/emdash-cms/emdash/pull/5457)

Reduces database work on cold starts and idle scheduler ticks, especially on Cloudflare Workers with a per-minute Cron Trigger. Migration readiness uses a single indexed lookup instead of counting the full migration history, and plugin storage index checks share one registry read per synchronization pass. Scheduler heartbeats are written at most once every two minutes while retaining the five-minute stale threshold.

### Change 59

Applies to: `emdash@1.8.0` (patch)  
Source: [#5506](https://github.com/emdash-cms/emdash/pull/5506)

Fixes long-running `emdash site export` attempts failing with `TRANSFER_EXPORT_CONCURRENT_WRITES` when a signed-in editor leaves the visual editing toolbar open, even though no content changes.

### Change 60

Applies to: `emdash@1.8.0` (patch)  
Source: [#5481](https://github.com/emdash-cms/emdash/pull/5481)

Fixes content saves accepting media of any type in a repeater `image` sub-field that sets `validation.allowedMimeTypes`, including repeaters inside block types. A save that submits such a sub-field now checks its image, and the image's dark mode variant, against that list. It fails with `INVALID_MIME_FOR_FIELD` when either one is a disallowed type, a deleted media item, or an external URL without a known type. Replace or clear the image or its dark mode variant to save it. If a save fails on a dark mode variant the editor no longer shows, switch the sub-field's `darkVariant` option back on to replace or remove it.

### Change 61

Applies to: `emdash@1.8.0` (patch)  
Source: [#5268](https://github.com/emdash-cms/emdash/pull/5268)

Fixes `emdash export-seed` dropping translation links between taxonomy terms in different locales, so seeding an export preserves their shared translation groups.

### Change 62

Applies to: `emdash@1.8.0` (patch)  
Source: [#5210](https://github.com/emdash-cms/emdash/pull/5210)

Fixes `emdash seed` storing content that violates collection field rules, and makes `emdash seed --validate` reject violations against collections declared in the seed. Errors now identify entry and field paths for invalid types, required values, ranges, select options, and unknown fields.
  
  - Programmatic `validateSeed()` now checks content field values by default. Call `validateSeed(seed, { validateContent: false })` for the previous structural-only checks. Application already performs its own database-aware validation, so a separate `validateSeed()` pre-check is unnecessary for schema-only application or partial updates. Standalone validation still needs collection definitions in the seed to check content-only entries.
  - When content is included, `applySeed()` checks it against the effective database and seed field definitions before writing seed data. The setup wizard and development setup bypass reject invalid included sample content with HTTP 400 `INVALID_SEED` and field paths rather than inserting it. Schema-only seeding and environment type generation ignore excluded sample content, and updates to existing entries may still omit required fields that are not being changed.
  - Development setup bypass now reports structurally invalid seeds instead of silently skipping them and creating a session.
  
  Correct invalid values in existing seeds before reapplying them. New seed translations must include required non-translatable values too: unlike runtime translation creation, seeding does not inherit these values from the source entry.

### Change 63

Applies to: `emdash@1.8.0` (patch)  
Source: [#5359](https://github.com/emdash-cms/emdash/pull/5359)

Fixes `emdash export-seed` and seed apply dropping an image's dark mode variant. Exported seeds now carry the variant as a `darkVariant` `$media` reference next to the image's `$media`, and applying a seed restores it with the primary image. This covers image fields, repeater image sub-fields, and image fields in blocks.

### Change 64

Applies to: `emdash@1.8.0` (patch)  
Source: [#5489](https://github.com/emdash-cms/emdash/pull/5489)

Reduces the server bundle size of EmDash sites by stopping SSR builds from bundling all full admin UI locale catalogs (net reduction of about 9.2 MiB raw / 3.0 MiB gzipped in the Cloudflare demo) and adds `loadServerMessages()` to `@emdash-cms/admin/locales/server` to load compact per-locale catalogs containing only server-rendered strings (admin loading shell, visual editing toolbar, and system emails).
  
  - `loadVisualEditingToolbarLabels()` and the `@emdash-cms/admin/locales/emails` helpers now load the compact server catalogs instead of the full admin UI catalog, and `admin.locales` filters those server catalogs as well.
  - The admin UI now loads its active full translation catalog in the browser on open instead of receiving a serialized catalog in the admin page HTML. If both the requested and English fallback catalogs fail to load, or plugin admin modules fail to load, the admin shows a localized message with a reload button instead of hanging on the boot loader.

### Change 65

Applies to: `emdash@1.8.0` (patch)  
Source: [#5475](https://github.com/emdash-cms/emdash/pull/5475)

Fixes Astro server island requests being intercepted by catch-all EmDash redirect rules or logged as 404s. Redirect matching and 404 logging now skip Astro's internal server islands route (`/_server-islands/[name]` by default, or the custom route resolved from `serverIslands.routePrefix`).

### Change 66

Applies to: `emdash@1.8.0` (patch)  
Source: [#5065](https://github.com/emdash-cms/emdash/pull/5065)

Fixes new automatic slug-change redirects on sites with an Astro `base`, so the old URL returns a 301 to the new URL under the same base path. Existing rules and manually entered redirect paths are unchanged; edit any previously generated base-free rules to include the base in both paths.

### Change 67

Applies to: `emdash@1.8.0` (patch)  
Source: [#5340](https://github.com/emdash-cms/emdash/pull/5340)

Fixes `PUT /_emdash/api/admin/bylines/:id` clearing the bio, avatar, website, and linked user when those fields are omitted. Partial updates now preserve existing values; send an explicit `null` to clear a field.

### Change 68

Applies to: `emdash@1.8.0` (patch)  
Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Fixes page metadata from `<EmDashHead>` (SEO panel URLs, the default social image, JSON-LD site identifiers) using the address the request was sent to on a site with `siteUrl`, `EMDASH_SITE_URL`, or `SITE_URL` set. The order is otherwise unchanged: a `siteUrl` passed to `createPublicPageContext()` and the **Site URL** in **Settings > General** still come first, and a site with no configured origin still falls back to the request's address.
  
  No other URL changes. Auth, OAuth and MCP discovery, passkeys, and the cross-origin checks on form and API requests still use `siteUrl` or its environment variables, otherwise the request's address; the **Site URL** does not change them. Emails, `ctx.site.url`, sitemaps, and `robots.txt` keep their existing order.

### Change 69

Applies to: `emdash@1.8.0` (patch)  
Source: [#4860](https://github.com/emdash-cms/emdash/pull/4860)

Fixes `Image` from `emdash/ui` and the Portable Text image and gallery blocks so SVG media without `formats` renders as a plain `<img>` with the original media URL. On Astro 6.4 and later, each SVG previously got a `srcset` of `/_image` URLs, one per width, that all returned the same unchanged SVG file, so browsers and caches fetched it under several URLs. SVGs rendered with `formats` are still sent to the image service.

### Change 70

Applies to: `emdash@1.8.0` (patch)  
Source: [#5369](https://github.com/emdash-cms/emdash/pull/5369)

Fixes revision listing by content slug in MCP `revision_list` and `GET /_emdash/api/content/{collection}/{id}/revisions`. Both accept an optional `locale` to select a translated entry. An unknown entry ID or slug, or an ID from another collection, now returns `NOT_FOUND` (HTTP 404 for REST) instead of an empty history; an existing entry with no revisions still returns an empty list.

### Change 71

Applies to: `emdash@1.8.0` (patch)  
Source: [#5137](https://github.com/emdash-cms/emdash/pull/5137)

Fixes redirect rules dropping request query strings, preserving campaign parameters such as `utm_source` and `gclid` on short and legacy URLs. Request parameters are passed through before any destination fragment unless the destination specifies its own query string (including an empty `?`), which takes precedence without merging. To discard incoming parameters for a rule, end its destination path with `?` before any fragment. With Astro's `memoryCache()`, redirect responses opt out of route caching because its default keys omit tracking parameters. Other providers, including Cloudflare, retain redirect response caching; their cache keys (including Cloudflare zone cache-key settings) must distinguish full query strings to avoid sharing visitors' parameters. Terminal 410 and 451 responses remain unchanged.

### Change 72

Applies to: `emdash@1.8.0` (patch)  
Source: [#5455](https://github.com/emdash-cms/emdash/pull/5455)

Adds `emdash/ui/hooks` for importing `EmDashHead`, `EmDashBodyStart`, and `EmDashBodyEnd` in layouts without pulling in the Portable Text stylesheet. Change hook-only imports from `emdash/ui` to `emdash/ui/hooks`; existing imports remain supported. Continue importing content renderers such as `PortableText` from `emdash/ui` where needed.

### Change 73

Applies to: `emdash@1.8.0` (patch)  
Source: [#5024](https://github.com/emdash-cms/emdash/pull/5024)

Fixes media usage indexing on large D1 sites reading far more rows than it needs, which could overload the database and fail other requests. Picking up, finishing, retrying and publishing indexing work now reads rows in proportion to the batch instead of the whole queue or many times the batch. Failure logs now include the underlying cause and PostgreSQL's error code and detail, and keep the original error when scheduling its retry also fails. On PostgreSQL, a failed media usage update now reports its own error instead of a follow-up cleanup error.

### Change 74

Applies to: `emdash@1.8.0` (patch)  
Source: [#5411](https://github.com/emdash-cms/emdash/pull/5411)

Fixes `page:metadata` and `page:fragments` hooks running three times instead of once when rendering a page with SEO panel data, avoiding repeated plugin work and database reads.

### Change 75

Applies to: `emdash@1.8.0` (patch)  
Source: [#5456](https://github.com/emdash-cms/emdash/pull/5456)

Reduces database rows read by `getEmDashCollection()` and `getEmDashEntry()` when hydrating taxonomy terms for default-locale entries, without changing translated-term fallback behavior.

### Change 76

Applies to: `emdash@1.8.0` (patch)  
Source: [#5501](https://github.com/emdash-cms/emdash/pull/5501)

Fixes excessive database reads when listing public comments on SQLite and D1. Fetching one entry's comments could scan every approved comment on the site, making D1 rows read grow with the site's total comment count even for entries with no comments. The returned comments are unchanged. The fix takes effect after the new database migration runs, automatically in the default `auto` migration mode or through `emdash migrate`.

### Change 77

Applies to: `emdash@1.8.0` (patch)  
Source: [#5355](https://github.com/emdash-cms/emdash/pull/5355)

Fixes excessive memory use for streamed media uploads on Node with local storage by writing incoming bytes to disk without buffering the whole file. Failed uploads leave existing files unchanged. Multipart upload and image replacement routes still buffer file data before passing it to storage.

### Change 78

Applies to: `emdash@1.8.0` (patch)  
Source: [#5148](https://github.com/emdash-cms/emdash/pull/5148)

Fixes users staying unverified after they prove they own their email address. Signing in with an emailed magic link or recovery link now marks the address verified. So does signing in through, or linking, a GitHub, Google, or Microsoft account whose provider has verified the same address. Links from `createMagicLinkUrl()`, such as sign-in handover links, are not emailed, so using one does not verify the address.
  
  The owner created through passkey setup now starts with a verified address, so comment notifications reach them.
  
  Includes database migration `101_verify_setup_owner_email`, which runs with your site's other migrations. It changes no schema. It marks the owner of an existing site verified: the first user created on the site, if they are still an admin, have a passkey, and have no linked provider account. It changes at most one row and is safe to rerun. Rolling it back does not unverify the owner.
  
  Other existing users, including owners who don't match those conditions, stay unverified after upgrading until they next sign in with a magic link, a recovery link, or a provider account. Signing in with a passkey does not verify an address.
  
  Custom `AuthAdapter` implementations can add the optional `markEmailVerified(id, email)` method, which marks the address verified only if it still matches. Without it, EmDash falls back to `updateUser()`.

### Change 79

Applies to: `emdash@1.8.0` (patch)  
Source: [#5221](https://github.com/emdash-cms/emdash/pull/5221)

Limits site import, analysis, verification, and export steps by elapsed time as well as queries and bytes on all platforms, including Node.js and Cloudflare Workers. After five seconds, a step finishes its current unit and saves progress rather than starting more work. This can increase the number of requests on slow databases or storage, while reducing the risk of Workers CPU-limit failures during long transfers. A single unit can still exceed the platform limit; use Workers Paid and configure the deployed Worker's CPU limit for transfer workloads. This does not shorten the five-minute lease left by a platform-terminated request.

### Change 80

Applies to: `emdash@1.7.1` (patch)  
Source: [#5259](https://github.com/emdash-cms/emdash/pull/5259)

Fixes admin text resizing when Noto Sans finishes loading. The system-font fallback the admin shows first is now sized from the upright Latin face of Noto Sans rather than an italic Cyrillic one, so it closely matches the web font and text barely reflows when the font arrives.

### Change 81

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes the EmDash CLI sharing one stored login between every local dev server in the same project. Credentials saved by `emdash login` for a `localhost`, `127.0.0.1`, or `[::1]` URL now apply only to that exact scheme, host, and port, so dev servers on different ports keep separate logins.
  
  Existing local logins keep working: the first command you run against a local URL after upgrading moves the stored login to that URL. To use another local URL from the same project, run `emdash login --url <url>` for it.

### Change 82

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Updates the EmDash CLI and `EmDashClient` from `emdash/client` to follow HTTP redirects only when they stay on the same origin. A redirect to a different scheme, host, or port, or a 307 or 308 redirect for a request with a body, is no longer followed with your stored token, refresh token, or `--header` values; the command reports the redirect status instead, and `emdash login` names the origin the site redirects to.
  
  If your site URL redirects elsewhere, for example from `http://` to `https://` or from `example.com` to `www.example.com`, pass the final URL with `--url` or `EMDASH_URL`, then run `emdash login` again for that URL.

### Change 83

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes EmDash CLI commands printing raw control characters from site responses in interactive terminal output. Line breaks, escape sequences, and other control characters in keys, values, and cursors now appear as visible escapes such as `\n` and `\x1b`, as do the site name, user details, and verification URL and code shown by `emdash login` and `emdash whoami`. Output with `--json`, or when stdout is not a terminal, is unchanged.

### Change 84

Applies to: `emdash@1.7.1` (patch)  
Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Updates client IP resolution on Cloudflare so EmDash no longer reads `X-Forwarded-For` implicitly when `CF-Connecting-IP` is absent. The IP used by auth rate limits, comment rate limits, comment reactions and plugin request metadata now comes from `CF-Connecting-IP` or from a header you list in `trustedProxyHeaders`.
  
  Requests from Cloudflare's edge always carry `CF-Connecting-IP`, so most sites see no change. If your Worker receives requests without it, for example through another proxy you control, add that proxy's header to `trustedProxyHeaders`, such as `trustedProxyHeaders: ["x-forwarded-for"]`.

### Change 85

Applies to: `emdash@1.7.1` (patch)  
Source: [#5220](https://github.com/emdash-cms/emdash/pull/5220)

Fixes long-running CLI commands failing when a stored login token expires. The CLI refreshes the token during the command and reuses it for later requests. If an import execution step still fails, the error includes the `emdash site import resume` command to continue it.

### Change 86

Applies to: `emdash@1.7.1` (patch)  
Source: [#5292](https://github.com/emdash-cms/emdash/pull/5292)

Decodes HTML entities (such as `&amp;` and `&#039;`) in WordPress site titles and taglines during WordPress plugin imports instead of storing them literally.

### Change 87

Applies to: `emdash@1.7.1` (patch)  
Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Fixes content saves by users who can edit only their own drafts, such as Contributors, so a save sent with an empty `_rev` fails with `409 CONFLICT` when the entry is published before the write, instead of changing the published entry's slug.

### Change 88

Applies to: `emdash@1.7.1` (patch)  
Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Fixes `POST /_emdash/api/content/{collection}/{id}/terms/{taxonomy}` for users who can edit only their own drafts, such as Contributors, so the request fails with `409 CONFLICT` when the entry is published while the request is in progress, instead of changing the published entry's terms.

### Change 89

Applies to: `emdash@1.7.1` (patch)  
Source: [#5285](https://github.com/emdash-cms/emdash/pull/5285)

Reduces server bundle size for sites that do not use the inline Portable Text editor or co-editing by keeping TipTap and ProseMirror out of the server build (for example, the Cloudflare blog template shrinks by about 240 KiB gzipped).

### Change 90

Applies to: `emdash@1.7.1` (patch)  
Source: [#5294](https://github.com/emdash-cms/emdash/pull/5294)

Fixes redundant layout-data reads on Cloudflare sites using both the object cache and Astro's route cache. Layout prefetch now reads fresh data in the page render's cache scope instead of reading the object cache and forcing the render to load the same data again.

### Change 91

Applies to: `emdash@1.7.1` (patch)  
Source: [#5242](https://github.com/emdash-cms/emdash/pull/5242)

Fixes dashboard Recent Activity showing an entry's slug instead of its title when the collection's `titleField` is set to a field other than `title`.

### Change 92

Applies to: `emdash@1.7.1` (patch)  
Source: [#5291](https://github.com/emdash-cms/emdash/pull/5291)

Fixes `getComments()` silently stopping at 100 approved comments on posts with larger threads by walking cursor pages up to the 500-comment cap.

### Change 93

Applies to: `emdash@1.7.1` (patch)  
Source: [#5018](https://github.com/emdash-cms/emdash/pull/5018)

Reduces SQLite and D1 rows read when listing plugin settings and other options by prefix, avoiding full-table scans while preserving existing prefix matching.
  
  Adds an index through a database migration. Sites using `check` migration mode must apply pending migrations before the upgraded application can initialize. Sites using `manual` mode can continue without the migration, but must apply it to benefit from the index.

### Change 94

Applies to: `emdash@1.7.1` (patch)  
Source: [#5287](https://github.com/emdash-cms/emdash/pull/5287)

Defers loading `sanitize-html` in `Embed` and `HtmlBlock` until raw HTML sanitization is needed. Pages rendering Portable Text without inline HTML or provider embed HTML no longer load the HTML sanitizer on cold start.

### Change 95

Applies to: `emdash@1.7.1` (patch)  
Source: [#5275](https://github.com/emdash-cms/emdash/pull/5275)

Reduces database work when loading dashboard content counts on large sites. On SQLite and D1, counts can use existing indexes without reading every full content row. Counts remain current on each load.

### Change 96

Applies to: `emdash@1.7.1` (patch)  
Source: [#5257](https://github.com/emdash-cms/emdash/pull/5257)

Adds each collection's `description` to the admin manifest, so the admin can size the Content Types list's loading rows before the full schema arrives. The field is present only when a collection has a description.

### Change 97

Applies to: `emdash@1.7.1` (patch)  
Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits marketplace plugin bundle downloads to 512 KB. Installing or updating a plugin from the marketplace now stops downloading a larger bundle and fails with `INVALID_BUNDLE`, instead of reading the whole response into memory before checking it. Bundles that unpack to more than 256 KB were already refused, so valid plugins are not affected.

### Change 98

Applies to: `emdash@1.7.1` (patch)  
Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Applies `maxUploadSize` to the whole request body of media uploads (`POST /_emdash/api/media`) and media replacements (`PUT /_emdash/api/media/{id}/replace`), including requests sent without a `Content-Length` header. The server now stops reading a multipart body once it exceeds `maxUploadSize` plus a 64 KB allowance for form fields and multipart framing, and responds with `413 PAYLOAD_TOO_LARGE`. Previously such a body was read in full before the file size was checked, and extra form fields were not counted. Clients that send larger bodies need a higher `maxUploadSize` in the EmDash integration options.

### Change 99

Applies to: `emdash@1.7.1` (patch)  
Source: [#5312](https://github.com/emdash-cms/emdash/pull/5312)

Returns mutable `no-store` `302` responses from `/_emdash/oauth/authorize` instead of `Response.redirect()`, so custom Astro middleware can add response headers without throwing `Can't modify immutable headers`.

### Change 100

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes rich text read through the CLI, MCP content tools, `EmDashClient`, or `portableTextToMarkdown` from `emdash/client` ending a preserved block's `<!--ec:block ... -->` comment early when the block's data contains `-->`. Markdown output now writes `<` and `>` in preserved block data as the JSON escapes `\u003c` and `\u003e`, which read back to the same block. Markdown written by earlier versions still reads back unchanged.

### Change 101

Applies to: `emdash@1.7.1` (patch)  
Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes reference field limits on PostgreSQL so that two entries saved at the same moment can no longer both take the last slot on a relation limited by `maxParentsPerChild` or `maxChildrenPerParent`. The save that comes second is refused in the same way as a save made after the slot was taken. SQLite, libSQL and D1 already held the limit and are unaffected.

### Change 102

Applies to: `emdash@1.7.1` (patch)  
Source: [#5286](https://github.com/emdash-cms/emdash/pull/5286)

Omits client-only `react-day-picker/locale/*` calendar locales from SSR server bundles, and prunes excluded `react-day-picker/locale/*` chunks from client builds when `admin.locales` is configured.

### Change 103

Applies to: `emdash@1.7.1` (patch)  
Source: [#4917](https://github.com/emdash-cms/emdash/pull/4917)

Speeds up content saves, including admin autosave, on collections with revisions. Also fixes a save with a stale `_rev` that could store its draft over a schedule or unschedule landing at the same moment; it now returns `CONFLICT`.

### Change 104

Applies to: `emdash@1.7.1` (patch)  
Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits the size of remote images the Node.js image endpoint fetches for transformation to the site's `maxUploadSize` (50 MB by default). The endpoint now stops downloading a source image once it exceeds the limit and responds with `404`, instead of reading the whole response into memory. Sites that transform larger remote images can raise `maxUploadSize` in the EmDash integration options.

### Change 105

Applies to: `emdash@1.7.1` (patch)  
Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Updates co-editing presence so a user with no display name appears to others in the room as "Unnamed user", in each viewer's admin language, instead of by their email address. Give users a display name to have them shown by name.

### Change 106

Applies to: `emdash@1.7.1` (patch)  
Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes co-editing on Node.js so a room socket that stops reading is disconnected once 8 MB of output is waiting to be sent to it, instead of the server holding an ever-growing queue in memory. The editor reconnects and resyncs as it does after any dropped connection.

### Change 107

Applies to: `emdash@1.7.1` (patch)  
Source: [#5264](https://github.com/emdash-cms/emdash/pull/5264)

Fixes content updates publishing draft edits when a collection schema read fails. The save now returns an error without changing content or revisions, rather than bypassing draft staging and field normalization.

### Change 108

Applies to: `emdash@1.7.1` (patch)  
Source: [#5271](https://github.com/emdash-cms/emdash/pull/5271)

Fixes local `$media.file` imports in the setup wizard and dev-bypass on Cloudflare Workers, including `astro dev`. Astro embeds referenced files from the seed directory so setup does not need runtime filesystem access. Embedded media increases the server bundle size and can exceed Cloudflare Workers script-size limits; use public URLs for large media collections.

### Change 109

Applies to: `emdash@1.7.1` (patch)  
Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes the Node.js cron scheduler so that scheduling or cancelling several plugin cron tasks at once, or while a scheduled run is in progress, leaves a single wake-up. Previously, overlapping changes could leave extra timers that kept running cron and maintenance work more often than intended until the server restarted.

### Change 110

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes `emdash site export` accepting an export whose file index lists the same record chunk content under more than one path. Such an index never comes from a valid export. The command now stops with `TRANSFER_MANIFEST_INVALID` before downloading any files. A media file whose bytes match a record chunk is still downloaded once and written under both paths.

### Change 111

Applies to: `emdash@1.7.1` (patch)  
Source: [#5217](https://github.com/emdash-cms/emdash/pull/5217)

Fixes duplicate entries in revision history when publishing an unmodified draft. **Publish now** in the admin no longer saves first when there are no unsaved edits, and a content update (`PUT /_emdash/api/content/:collection/:id`) whose fields, slug, and reference selections match the current draft no longer creates a revision or stages a draft on a published entry. A manual save that matches an existing autosave now keeps that autosave revision instead of adding a copy.

### Change 112

Applies to: `emdash@1.7.1` (patch)  
Source: [#5216](https://github.com/emdash-cms/emdash/pull/5216)

Fixes media-usage maintenance getting stuck after an interrupted bulk repair, such as one that exceeded Cloudflare D1's per-invocation request limit. Maintenance can resume incremental reindexing 15 minutes after the last bulk repair attempt, allowing collection readiness and media usage counts to recover. Starting another bulk repair restarts that wait and can restart the maintenance scan from the first entry. A manual repair still running after 15 minutes can also be superseded by maintenance, including unbounded repairs on Node.js.

### Change 113

Applies to: `emdash@1.7.1` (patch)  
Source: [#5279](https://github.com/emdash-cms/emdash/pull/5279)

Fixes `emdash export-seed` leaving images in rich text, galleries, and content blocks pointing at the source database. Nested media now exports as `$media` references so seeding the export imports those images into the destination site.

### Change 114

Applies to: `emdash@1.7.1` (patch)  
Source: [#5204](https://github.com/emdash-cms/emdash/pull/5204)

Fixes JPEG image requests using Astro's `f=jpg` parameter falling back to the full-size original on Cloudflare. Both `jpg` and `jpeg` now select JPEG output for image transformations.

### Change 115

Applies to: `emdash@1.7.1` (patch)  
Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes how `emdash import wordpress --execute` applies custom field mappings. A custom field mapped to `status`, or to a nested field under `status`, no longer replaces the `draft` status of a post that is password-protected in WordPress. Custom field names that contain a `__proto__`, `constructor`, or `prototype` segment, such as `section.__proto__.title`, are now skipped.

### Change 116

Applies to: `emdash@1.7.1` (patch)  
Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits the size of each attachment the WordPress importer downloads to the site's `maxUploadSize` (50 MB by default). An attachment over the limit is now reported as failed with "File exceeds the upload size limit", and the importer stops downloading it, instead of reading the whole file into memory. To import larger attachments, raise `maxUploadSize` in the EmDash integration options before running the import.

### Change 117

Applies to: `emdash@1.7.1` (patch)  
Source: [#5289](https://github.com/emdash-cms/emdash/pull/5289)

Removes a redundant redirect and settings freshness check on cacheable page requests to cold Workers, reducing database round trips before the response is returned.

## Agent skills

The updater ran:

```sh
npx --yes skills@1.7.0 add emdash-cms/skills -y
```

Use the refreshed `upgrading-emdash` skill for this work order. If the skills command reported a conflict or failure, resolve that before continuing.

## Core database migrations

Installed EmDash changed from `1.7.0` to `1.8.0`.

The target package adds these core migrations:

- `100_options_prefix_index`
- `101_verify_setup_owner_email`
- `102_comments_content_order_index`

Do not apply migrations until the application changes compile and the target build has generated `.emdash/migrations.json`. Before starting or deploying the upgraded build, follow [Backups and recovery](https://docs.emdashcms.com/guides/backups/) to create a restorable database backup, back up media storage separately, and retain the `EMDASH_ENCRYPTION_KEY` rotation list. A JSON backup is not a recovery point. Apply migrations from the same build artifact that will be deployed.

Build the upgraded project and inspect the exact database target:

```sh
pnpm build
pnpm exec emdash migrate --status
```

After a human has reviewed the target and backup, apply pending migrations:

```sh
pnpm exec emdash migrate
```

The command shows the target and asks for confirmation. In a non-interactive shell, add `--expected-target-fingerprint` with the target fingerprint that the status command printed for the reviewed database.

Deploy the same build artifact with the project's deployment workflow, without rebuilding it. On Cloudflare Workers, run `pnpm exec cf deploy --prebuilt` (or `pnpm exec wrangler deploy` on `@astrojs/cloudflare` 14).

Verify the deployed database against that artifact:

```sh
pnpm exec emdash migrate --check
```

Do not run migration `down()` functions or delete migration records to roll back. Restore the matching pre-migration database, media, keys, and application artifact together if recovery is required.

## Verification

1. Assess every release entry above and make the project changes it requires.
2. Run the project's format, tests, typecheck, and build commands.
3. Inspect the migration target and pending names before applying them.
4. Verify the public site, admin sign-in, content editing, media reads, and encrypted plugin settings after deployment.
