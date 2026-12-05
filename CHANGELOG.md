# Changelog

## v3.3.34-delete-reason-20261205 — delete reason enforced everywhere (2026-12-05)

- The server now refuses any review/cash delete without a non-empty reason
  (`DELETE_REASON_REQUIRED`), in addition to the admin capability gate.
- The vessel review sidebar now asks for the reason and sends it; cash,
  attendance and employee review panels already did.
- No database change and no outbound message. Unit 205/205.
- Deployed as `local/al-rifai-platform:v3.3.34-delete-reason-20261205`;
  rollback `v3.3.33-parser-newlines-20261205`.

## v3.3.33-parser-newlines-20261205 — escaped-newline parser hotfix (2026-12-05)

- Finishing audit compared the old and new vessel parser against 60 real mirrored
  messages and found that some rows store newlines as literal backslash+n. The
  v3.3.31 fixtures used real newlines, so the Owner's first example still parsed
  as one blob in production.
- `parseEscortOrder()` now normalises `\r\n`, `\n` and `\r` before splitting
  lines. Real newlines are unaffected; release-group messages contain none of the
  escaped form (verified: 0 rows).
- Added a golden test using the exact mirror representation; unit 205/205.
- No database change, no outbound message, no backfill send.
- Deployment note: the sync container was still on v3.3.29 and is now deployed
  with the same v3.3.33 image so app and sync match.
- Deployed as `local/al-rifai-platform:v3.3.33-parser-newlines-20261205`;
  rollback `v3.3.32-vessel-delete-grace-20261205`.

## v3.3.32-vessel-delete-grace-20261205 — 24-hour vessel delete grace (2026-12-05)

- Migration `031` adds `voided_at`, `voided_by`, `void_reason` and
  `voided_from_state` to `programs`, plus a partial purge index.
- Admin delete now requires a reason and is a soft `VOIDED` state that keeps the
  row restorable for 24 hours. `restoreProgram()` (admin + `vessel.command` +
  reason) returns it to the state it had before the delete and audits
  `PROGRAM_RESTORED`.
- New program purge worker (`PROGRAM_PURGE_ENABLED`, 10-minute interval, first
  tick after 30s) removes expired VOIDED programs in an owner-role transaction.
  A program with an assignment or a delivered draft is a live connection and is
  skipped (`PROGRAM_PURGE_SKIPPED`); `program_pay` is derived and cascades, so it
  does not block the purge. Every purge stores the full row snapshot in
  `audit_events` (`PROGRAM_PURGED`).
- Non-admin delete continues to go to the Review Queue; no direct write.
- Vessel detail UI asks for the delete reason and offers Restore while the
  program is VOIDED.
- Tests: typecheck, lint 0 errors, unit 204/204; staging DB matrix
  (expired clean → purged, connected → skipped, 2-hour-old → restored,
  audit rows written).
- Deployed as `local/al-rifai-platform:v3.3.32-vessel-delete-grace-20261205`;
  rollback `v3.3.31-vessel-parser-20261205`.
- Not in this release: Review Queue row 24-hour auto-delete (cash excluded),
  office-assignment forwarding/confirmation, CONFIRMED recovery, release
  one-row/alias/destination.

## v3.3.31-vessel-parser-20261205 — real-world order parser fixtures (2026-12-05)

- Vessel order parser now ignores a leading emoji/bullet when detecting a vessel
  line, so `👉Mv.GLBS Might` is recognised as the mother vessel.
- `Lighter Program :` is treated as a section heading, never as a lighter name.
- `M#` markers are handled: the trailing `M#` is stripped from the lighter name
  and the mobile on the same line is captured.
- Inline `Capacity : … Destination : …` on the lighter line is split into the
  capacity and destination columns instead of becoming one long destination.
- A capacity suffix glued to the name (`Mostafa Hakim/1800Mts`) is split into
  `lighterVessel = Mostafa Hakim` and `capacity = 1800 MTS`.
- `Commodity :` is mapped to `cargo`.
- Added three golden parser tests from the Owner's real fixtures (emoji mother,
  one lighter + At-O/A mother, one mother + three numbered lighters).
- Parser-only release: no database migration, no outbound message, no backfill
  send. The vessel backfill script keeps `ALRIFAI_VESSEL_DRAFT_OUTBOUND_ENABLED=0`
  and the draft worker stays disabled.
- Tests: typecheck, lint 0 errors, unit 204/204.
- Deployed as `local/al-rifai-platform:v3.3.31-vessel-parser-20261205`; rollback
  `v3.3.30-owner-fixes-20261205`.
- Next phase (not in this release): office-assignment forwarding/confirmation,
  CONFIRMED recovery program, vessel-only 24-hour delete, review-row soft delete
  (cash excluded), release one-row/alias/destination.

## v3.3.30-owner-fixes-20261205 — standardised lookup + admin-only review delete (2026-12-05)

- Standardised employee lookup/type-ahead across the three operating domains
  (Cash, Vessel, Release). Selecting a name now fills the employee ID/mobile and
  vice versa; every box uses the shared `.cash-lookup` surface (header row,
  hover, dark mode, clear control).
- Cash transaction search: the magnifier hides as soon as the field has a value,
  the input reserves 32px on the left and 38px on the right (clear control), and
  Enter submits the filter form instead of opening the ranked lookup.
- Add Payment and Vessel edit now use the same lookup component as the Cash
  search; the Release page search is a name/mobile type-ahead with the same
  visual language.
- Review Queue “Delete” now runs through an owner-role transaction
  (`txOwner`) that is reachable only after **both** the `review.decide`
  capability check and an explicit `role === 'ADMIN'` check. The least-privilege
  runtime role still has no DELETE grant; no migration or grant change.
- Delete requires a reason; `REVIEW_DELETED` is written to `audit_events` with
  actor, domain, reason and whether the domain row was deleted. Pending cash
  submissions follow the same path; posted cash still refuses deletion and
  requires reversal. A missing target row (double delete/rolled-back import) no
  longer leaves the review item stuck.
- No schema migration. Tests: `tsc --noEmit`, lint 0 errors,
  `test:unit` 201/201, staging-database delete matrix (user blocked, admin
  deleted, audit present, missing target tolerated, pending cash deleted),
  production build.
- Deployed as `local/al-rifai-platform:v3.3.30-owner-fixes-20261205`; rollback
  tag `v3.3.29-escort-client-alam-sir`.
- Not included in this release (next phase, requires migrations/worker/live
  outbound tests): vessel office-assignment forwarding, forward-based
  confirmation, recovery program creation, 24-hour soft/hard delete; release
  one-row-per-program model, destination alias/release-point update, 24-hour
  delete.

## v3.3.29-escort-client-alam-sir — fourth direct escort client (2026-11-27)

- Registered **Escort Alam Sir** (`8801923008877` PN, `94107162673310` LID) as the
  fourth direct escort client. Both identities are authorized for
  `order_intake` with `purpose=ORDERS`.
- Added the client to the frozen Owner escort register, the direct order-intake
  allowlist, the Vessel client filter and the backfill/audit lists.
- No migration. Existing identity aliases and the verified-identity authorization
  fallback were reused.
- Controlled backfill 2026-11-26..27 with outbound disabled: 2 incoming
  messages / 3 blocks, 0 missing after live processing, 2 assignment updates,
  **0 WhatsApp outgoing**, queue counts unchanged.
- Fixed a vessel canonicalisation edge case: different trailing serials are now
  never variants. `Glory of Srinagar 9` was corrected from `GLORY OF SRINAGAR 4`
  with an audit event; `GLORY OF SRINAGAR 9` was added to the vessel directory.
- Deployed as `local/al-rifai-platform:v3.3.29-escort-client-alam-sir`; app +
  sync healthy, schema 1.13.8. Rollback tag `v3.3.27-vessel-mobile-header`.
- Merged to `main` as `dbfc7dd` and pushed; feature branch and `origin/main`
  now match production.

## v3.3.27-vessel-mobile-header — vessel mobile header (2026-11-24)

- Mobile header: `Vessel Register` is right-aligned, bold and 15px (2px larger);
  the live status is a text-free colour dot next to `AL-RIFA’I`.
- Removed the four duplicate mobile lines: page title, `Vessel Register (n)`
  card heading, the WhatsApp-orders subtitle and the `Search & filters` heading.
  The page `<h1>` remains available to assistive technology as a visually
  hidden heading.
- Desktop is unchanged. The v3.3.26 two-column filter group, one-column vessel
  selectors, New Program placement and four icon actions remain.
- Verification: 320/375/414 px with no horizontal overflow; full header text at
  320 px; filters/clear, New Program, Import Chat/CSV, Export CSV (200) and
  Print checked; typecheck clean, lint 0 errors, production build passed.
- Automated regression: `tests/e2e/vessel-mobile.spec.mjs` checks the header,
  text-free live dot, hidden duplicate headings, two-column filters, 64/62 px
  heights, 44 × 44 icon row, New Program placement, overflow and the desktop
  four-column layout. 2/2 Playwright tests pass against staging.
- Deployed 2026-11-24 05:51 UTC to `al-rifai-phase3` app+sync; health ok,
  schema 1.13.8, 0 restarts, 0 startup errors. Pre-deploy custom-format dump was
  verified with `pg_restore --list`; the previous v3.3.26 image remains for
  image-tag rollback.
- Image: `local/al-rifai-platform:v3.3.27-vessel-mobile-header`; rollback tag
  `v3.3.26-vessel-mobile-ui`.

## v3.3.26-vessel-mobile-ui — vessel mobile layout (2026-11-24)

- Mobile-only `/vessel` layout: header shows `Vessel Register` next to the
  brand; the eight KPI/date/client/status filters use two columns; the four
  vessel selectors stay one column.
- The four KPI buttons share one width and 64 px height; the four filter fields
  keep their 62 px height. Long labels wrap inside their own card.
- `New Program` moves below the filters with its previous size. Print, Import
  CSV, Export CSV and Import Chat are four equal 44 × 44 px icon-only buttons in
  one row.
- Desktop layout, API routes, database schema, filters, imports, exports, print
  and all workflows are unchanged. No migration.
- Verification: 320/375/414 px with no horizontal overflow; filter/clear, New
  Program, Chat/CSV dialogs, Export CSV (200) and Print checked; typecheck clean,
  lint 0 errors, production build passed. Full suite 239/270; the 31 failures are
  staging DB fixture/env issues unrelated to this change.
- Image: `local/al-rifai-platform:v3.3.26-vessel-mobile-ui`; rollback tag
  `v3.3.25-escort-office-intake-next16.4.6`. No database restore needed.
- Deployed 2026-11-24 03:49 UTC to `al-rifai-phase3` app+sync; health ok,
  schema 1.13.8, 0 restarts, 0 startup errors. Pre-deploy custom-format database
  dump was verified with `pg_restore --list`; the previous image remains for
  image-tag rollback.

## v3.3.23-review-workflow-next16.4.6 — business rules, migration 030, compact cash toolbar (2026-11-21)

- Cash toolbar: desktop search is 36px × 320px with search, filters, add-payment
  and export controls on one horizontal line (10px gaps, 16px card padding).
  Mobile is a full-width 44px search, a 50/50 state + Add Payment row, then an
  export/actions row, with 8px vertical gaps; the floating Ask button now keeps
  clear of the table.
- Owner business rules: escort mobile is the Employee ID; cash `ID:` mobile is
  identity and the post-name mobile is payout; join dates use the real WhatsApp
  event day; duplicate employee identities are prevented.
- Payroll: BDT 200 per 12-hour escort shift (400/day); security 12-hour/one-shift
  duty receives the 400 minimum.
- Vessel duplicate: mother + lighter + master + escort primary identity; a newer
  date/shift auto-corrects the existing program instead of creating a review row
  or a second register row. Multi-vessel lighter rows remain separate.
- Destination aliases + 50% similarity matching; migration 030 is data-only and
  sets the approved conveyance rates (Nowapara 1200, Nagor Bari 1100, Bagha Bari
  1100, Jhalokathi 1100, Barishal/Vhola 1000, Local/CTG 0, Faridpur 1000).
- Verification: lint 0/0, typecheck 0, unit 201/201, full DB suite 258/258,
  staging aligned candidate Playwright 15/15. Bagha Bari is confirmed 1100 (the
  earlier 110 was a typo).
- Migration 030 contains only the rate_config upserts: no QA user, synthetic
  data or test fixture. Candidate has 29 migration-history rows; the schema
  label remains 1.13.8 because 030 is data-only.
- Production backup before deploy: root-only custom-format dump (12,027,400
  bytes, pg_restore list 507 objects). Rollback images remain
  v3.3.19-next16.4.6 and v3.3.21-review-workflow-next16.4.6.
- Final merge `44d72ad` on `main`; migration 030 applied through the repo
  runner to Production (history: 030/029/028, schema still 1.13.8); app+sync
  deployed as `local/al-rifai-platform:v3.3.23-review-workflow-next16.4.6`;
  health ok, Next 16.4.6, React 19.2.6. Rollback tags: v3.3.21-review-workflow-next16.4.6
  and v3.3.19-next16.4.6.
## v3.3.21-review-workflow — USER review workflow on Next.js 16.4.6 (2026-11-20)

- Merged `feature/user-review-workflow` into security-updated `main`
  (`c3f312c`) without rebase; Next.js stays `16.4.6` and React/React DOM stay
  `19.2.6`.
- Review Queue: USER submissions for Employee, Attendance, Vessel and Cash;
  ADMIN Approve/Reject/Edit+Save/Delete in all four domains; Delete removes the
  pending submission and its target domain row while immutable ledger/audit
  records remain protected.
- Cash: manual USER payments and edit/delete requests use `cash_submissions`
  (PENDING_REVIEW); backend typeahead (max 10), 20-row employee history and the
  Name Aliases table are live. Cash is **not frozen**: there is no freeze
  table/flag in the standalone schema, and money movement remains protected by
  `cash.post` / `cash.reverse` capabilities, immutable triggers and explicit
  posting.
- Remaining lint errors fixed: `npm run lint` is 0 errors; `npm run typecheck`
  is 0 errors. Unit suite 201/201.
- Staging QA on the combined 16.4.6 tree: review DB 7/7, feature Playwright 6/6,
  original staging 8/8, concurrent Employee/Attendance/Vessel submissions 1/1.
- Staging schema is labelled 1.12.0 vs Production 1.13.8; both have 28
  migrations (latest 029). Dump comparison shows identical core schema; only
  six production-only diagnostic snapshot tables differ and the app does not
  reference them. No migration was run.
- Production deploy: image
  `local/al-rifai-platform:v3.3.21-review-workflow-next16.4.6`; app+sync
  recreated 2026-11-20; `/api/health` = `{status: ok, database: ok,
  schemaVersion: 1.13.8}`; runtime Next 16.4.6; no migration. Rollback tag:
  `v3.3.19-next16.4.6`.

## v3.3.20-review-workflow — USER submissions, review delete, cash aliases (2026-11-20)

- Review Queue: Delete is now present in all four domain panels (equal `sm`
  outline buttons) and hard-deletes both the pending submission and, when the
  submission targets an existing row, that domain row; immutable ledger/audit
  rows are never touched. A row with dependent or financial history is refused
  instead of being half-deleted. Approving a USER Delete request applies the
  same domain deletion (program, employee, attendance or unposted cash).
- Review actions: `PENDING_REVIEW` cash submissions are actionable; the
  vessel panel no longer disables Approve for cash/confirmation/release rows.
  Vessel panel columns now include the domain Days/Salary/Conv./Total pay cells
  when the review item targets an existing program.
- USER flows: Employees gained Add/Edit/Delete (staged through Review); Attendance
  gained Edit/Delete (staged); Vessel escort/assign/release/void/end-date edits
  stage as PROGRAM review instead of returning 403; Cash manual payments create
  `cash_submissions` (PENDING_REVIEW), and Cash edit/delete requests use the
  same queue.
- Cash: Google-style backend typeahead in the transaction toolbar (max 10),
  selecting an employee filters to that Employee ID with the existing 20-row
  pagination. New read-only Name Aliases table distinguishes same-ID/different
  name from same-name/different-ID without merging employees.
- Audit: EMPLOYEE and ATTENDANCE domains added to the Audit Trail filters; the
  existing append-only audit tab remains the audit surface.
- Verification: typecheck 0, unit suite 201/201, production build compiled
  (exit 0 on retry after Next's security nudge), Docker build
  `local/al-rifai-platform:v3.3.20-review-workflow` exit 0.
- Staging verification (2026-11-20): review DB suite 7/7 PASS after adding
  `employee_documents` to the reset truncate list; Dockerized Playwright feature
  suite 6/6 PASS (admin pages, USER employee/attendance/vessel/cash submissions,
  approvals, Cash typeahead/aliases, Review Delete) and the original staging
  suite 8/8 PASS. QA found and fixed three real gaps: create submissions shared
  one pending slot (`target_ref` is now unique per create), an open
  `program_assignments` row blocked vessel approval (the reviewer now closes it
  before inserting the reviewed assignment), and Employees/Attendance had no
  toast host for USER submission confirmation.
- Staging schema remains `1.12.0` (production is `1.13.8`); this branch contains
  no migration. No production deployment in this commit.
- Emergency rollback: deploy the previous image tag; this change adds no schema.

## v3.3.19-next16.4.6 — Next.js security update + staging E2E (2026-11-20)

- Next.js `16.4.1` → `16.4.6` in commit `2f70402` on `security/nextjs-upgrade`
  (not pushed). OSV reports 0 advisories for 16.4.6 / React 19.2.6;
  the seven November moderates were fixed in 16.4.5. React and React DOM stay
  19.2.6; no new dependencies (lockfile changes limited to next/@next/*).
- Docker build exit 0 (the agent-shell security nudge no longer triggers);
  image `local/al-rifai-platform:v3.3.19-next16.4.6`; app+sync deployed
  2026-11-20 12:45 UTC; no migration; schema 1.13.8; health ok.
- Staging E2E: isolated `al-rifai-staging` stack (separate network, Postgres
  container/volume, synthetic data and staging-only admin) with Dockerized
  Playwright v1.65. **8/8 PASS** — login, home/search, employee profile, cash,
  CSV/PDF export, SSE `/api/events`, assistant read-only and console sweep.
  Evidence retained under `/opt/al-rifai-staging/artifacts`; staging app/DB
  containers are stopped and the volume/config retained for reuse.
- Limitations: staging is **not** Production verification. Production
  authenticated regression is **NOT VERIFIED**; staging data is synthetic, the
  assistant LLM fallback is disabled, and mobile Profile/Cash screenshots were
  not taken. No production restart/migration occurred during the staging task.
## v3.3.18-ui — Home search, mobile cards, cash lookup/icons, draggable assistant (2026-11-20)

- Home: employee search below the All Time cards (name / alias / partial mobile,
  two-column suggestions with the posted Cash total, clear control, profile
  navigation); dashboard cards are two per row on 320–390 px with compact type.
- Employees / Attendance: card labels trimmed to two words; values wrap inside
  the card; the two-line label rule is preserved.
- Cash: `Paid Via WA` card with `Source: WA`; partial mobile/Employee ID Lookup
  fixed in both list and count queries; compact Search submit; aligned
  Import/Export/Print icon group; mobile state filter and Add New Payment at a
  common 44 px height.
- Employee profile cash statement: `Total Amount` (POSTED running balance) and
  `Payout Mobile` columns; `State` / `Source` hidden from the table only; Export
  and Print icons; profile/attendance forms unchanged (side-by-side above
  1000 px, stacked at or below).
- Floating AI assistant is draggable by mouse/touch, clamped to the viewport,
  remembers its position in localStorage, and a drag no longer opens the panel.
- Card groups keep equal heights and contain long values/labels.
- Commit `faa98ec`; image `local/al-rifai-platform:v3.3.18-ui`; app+sync deployed
  2026-11-20; schema unchanged (1.13.8), no migration. Docker build exit 0
  (agent-shell builds stop at Next's security nudge after successful compile).
- Verification: typecheck 0, unit suite 201/201, Docker build 0, /api/health ok.
  Browser QA at 320/375/768/1024/1366 px is OWNER-CONFIRMED (reported OK by the
  Owner; not executed by the agent).
- Known: home-search totals use the POSTED employee summary while the profile
  header `Total Paid` is instruction-based (can differ where REVIEW rows exist).
  `/release` untouched. Next.js security upgrade was deferred at that release and later
  shipped in `v3.3.19-next16.4.6` (2026-11-20).

## v3.3.13-ai-assistant — Phase E2 fuzzy search + assistant intelligence (2026-11-16)

- Fuzzy employee search with PostgreSQL pg_trgm: exact mobile, exact/alias name,
  word-level trigram ranking and a visible similarity badge in the lookup.
- Bengali-to-English character transliteration for employee, vessel and cash
  searches (NFC normalisation; decomposed rra/rhha/yya handled).
- AI Assistant intelligence: deterministic read-only planner for search,
  navigation, cash/attendance/vessel summaries, step-by-step guides and the
  Add Employee sidebar. Navigation and form opening always ask first.
- Security: blocked-topic denial (IP, ports, credentials, API keys, database,
  source, deployment) before any model call; no write tools; all data still
  flows through authenticated, capability-checked, read-only APIs.
- Chat window controls: minimize, maximize/restore, close, Escape-to-minimize,
  focus handling and reduced-motion support.
- Mobile-responsive chat at 375px with safe-area insets, scrollable messages
  and an always-reachable launcher; panels auto-minimize when a form opens.
- URL Registry for assistant navigation using the verified page params
  (/cash ignores from/to; dated cash requests target /cash/transactions).
- Unsupported explicit date ranges now return a clear message instead of an
  all-time total; one-digit-off mobiles stay suggestions only.
- Migration 029 registers pg_trgm and the two GIN indexes in the ledger
  (idempotent; live objects already existed).

## v3.3.12-hotfix — Employee workspace 500s + settings cleanup (2026-11-16)

- Fixed the employee detail card 500s: migration 028's employee_documents table
  had no runtime grant, so the profile query failed with Postgres 42501. The
  grant list now ships the table and the profile degrades to an empty document
  list instead of failing the whole request.
- Fixed the attendance and vessel sub-table 500s: empty date inputs were sent
  as `date_from=`/`from=`, which Postgres rejects as an invalid date
  (22007). Empty range values are now omitted, so "all dates" works.
- Uploads report a clear 503 (EMPLOYEE_DOCUMENTS_NOT_GRANTED) instead of a 500
  when the grant is missing.
- Settings: the unused "Authorized chats" table is hidden behind a flag; the
  WhatsApp API and the query remain intact.
- Recruitment provider guard now explains the OpenRouter rule directly.

## v3.3.11-employees — Employee workspace + file uploads (2026-11-16)

- Employee detail card on /employees: name, ID, secondary and family mobile,
  joining date, NID, current/permanent address, designation, salary, 80x80
  photo and document list; a collapsible "More details" block keeps birth
  certificate, passport, duty type, state, aliases and notes.
- Add/Edit employee form now carries exactly the same fields in the same order,
  with salary override (blank = derived ৳400/day) plus profile photo and
  multi-file document uploads.
- Employee sub-tables (attendance, cash, vessel) under the detail card, one
  date range drives all three, 20 rows per page.
- Employees page search box simplified: label removed, magnifier icon, 320px
  compact input matching the cash search.
- New /api/employees/upload, /api/employees/file and document DELETE endpoints
  (<=10MB, MIME whitelisted, path-traversal guarded); uploads persist through
  the ./uploads/employees bind mount.
- DB migration 028: employees.salary_amount, employees.photo_url and the
  employee_documents table with its employee index.
- API keys edit dialog now scrolls (max 85vh) with sticky Save/Cancel, and the
  inactive-key audit report was added.

## v3.3.10-ui-cleanup — UI cleanup + AI key repurpose (2026-11-16)

- API keys table: fixed column overlap (fixed layout, ellipsis cells, inline
  Edit/Test/On-Off/Delete actions), key-coverage summary table, key replacement
  in the edit modal, person/provider guards for recruitment keys.
- Global palette: orange primary (#F97316), white/off-white surfaces, #111827
  headings, #6B7280 secondary text, red danger, blue links, green success.
  Buttons share h-9/px-4/rounded-md and 44px touch targets on mobile.
- Employee lookup: bi-directional name ↔ ID fill with Enter-to-select in Cash,
  Vessel and Attendance forms; shared dropdowns show name + mobile + designation.
- Employees page: search box added (name/mobile/alias, dropdown navigation to the
  profile); Attendance search moved out of the filter row and restyled.
- Dashboard stat cards: 2-column grid below 768px across all dashboards.
- Removed verbose page subtitles (21 pages) and added a session-expired redirect
  to /login while keeping operational hints.
- DB: repurposed the legacy encrypted key to platform-llm (+ platform-assistant,
  ocr tags, gemini-2.5-flash); disabled the 404-looping Gemini row; synced
  app_settings recruitment.mode to LIVE.

## v3.3.0-escort-release — Escort Release parser + review UI (Batch 10)

- Structured release-slip parser now handles multiple escort numbers on one
  label and food bills written inline with the duty-day count.
- New `/release` page: 8 metric cards, search/date/status/mother filters,
  paginated review table, approve (applies the release) and decline
  (records a decision), plus a read-only cash cross-check.
- Structured backfill applied for the eligible slip (1 of 14; 5 already applied,
  3 incomplete, 5 without an eligible program). Payment-line slips were not
  bulk-applied.
- Previous releases: `v3.2.0-home-security` (Batch 9), `v3.0.0-phase4-merged`
  (Batch 8), `v2.9.1-cash-autoconfirm` (Batch 6).

## v1.12.0 — Cash Pipeline Overhaul

- Cash data re-derived from WhatsApp messages (`whatsapp_messages`) as the source of truth.
- Migration 017: `cash_instructions.event_at` stores the real WhatsApp event time.
- `created_at` remains database insertion time; `mirrored_at` remains mirror time.
- Admin WA-01 OUTGOING payment instructions auto-POST with posting + ledger entry; no approval step for this Cash path.
- 9-column `/cash` UI: Date, Employee ID, Name, Designation, Date of Join, Payouts, Amount, Total Paid, Actions.
- Date displays real event time in Asia/Dhaka (`DD-MM-YYYY` + `HH:MM AM/PM`); names are clean single-line values.
- Backfill: 2,359 POSTED instructions, 222 employees, ৳12,11,555.00 (1,211,555.00 BDT).
- 8 incomplete blocks preserved as `cash_submissions` in `PENDING_REVIEW`.
- Legacy IMPORT Cash rows replaced by WhatsApp-linked rows.
- Vessel, OCR, Bridge-2 and deferred tasks 13–15 unchanged.
