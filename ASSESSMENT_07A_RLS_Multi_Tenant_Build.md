# DEVELOPER ASSESSMENT 7 — OPTION A (Build & Demo)
# Make the Database Enforce Security, Not the Application
## RLS + Multi-Tenant Isolation — Take-Home Build Assessment
### BRAHMO — Full-Stack Developer Assessment

**Time:** 5-8 hours | **Demo:** 20-25 minutes | **Deadline:** 72 hours
**Stack:** Supabase + Python (FastAPI) OR Node.js + React + Tailwind CSS
**Tools:** Use ANY AI tool — no paid subscriptions required (see Setup Guide)
**Deliverables:** Working demo + source code + architecture notes

---

## THE STORY THAT STARTED THIS (Why This Matters)

Supra Hospital and City Clinic are two separate organizations using BRAHMO. Supra has 842 knowledge nodes — drug safety protocols, clinical decisions, patient records. City Clinic has 320 nodes. If a doctor at City Clinic opens an AI session and sees even ONE node from Supra — a patient record, a budget number, a vendor negotiation — that's a data breach. Not a bug. A breach.

Within Supra itself, isolation isn't one-size-fits-all. Nurse Priya (VIEWER, ceiling Level 10, Ortho Ward) should see Ortho Ward protocols and hospital-wide drug safety. She should NOT see Cardiology's experimental trial data (department scoping), the HOD's budget decisions (permission ceiling), or MNPI-tagged financial plans (compliance filtering). And none of these restrictions should produce error messages — Priya should have no indication these nodes even exist.

Every enterprise AI tool today enforces permissions in application code. The application fetches everything, then filters in Python/Node. This means: if a developer writes a bug, if someone bypasses the API, if an admin opens a SQL console — they see everything. BRAHMO enforces at the DATABASE level. Supabase RLS policies read JWT claims and filter rows BEFORE they leave PostgreSQL. Even a direct database connection with Priya's JWT only returns Priya's authorized rows.

**Your job:** Write the actual RLS policy SQL that enforces four isolation boundaries — organization, department, permission ceiling, and compliance — at the database level. Demonstrate that the same SQL query returns DIFFERENT results for different users, and that bypassing the application doesn't bypass security.

---

## WHAT YOU'RE BUILDING (2-minute read)

A complete Row-Level Security implementation with four isolation boundaries, JWT claim extraction, and silent exclusion — all enforced at PostgreSQL, not application code.

**The data flow:**
```
Nurse Priya authenticates via Clerk:
  → JWT contains: {org_id: "supra", role: "VIEWER", department: "ortho",
                    ceiling_level: 10, compliance_clearance: []}

  → Priya queries: SELECT * FROM knowledge_nodes
  → RLS Policy 1 (Org Isolation):
    WHERE org_id = auth.jwt()->'app_metadata'->>'org_id'
    → Supra's 842 nodes pass. City Clinic's 320 → INVISIBLE.

  → RLS Policy 2 (Department Scoping):
    WHERE department = jwt_department OR department IS NULL OR zone = 2
    → Ortho + hospital-wide + Zone 2 globals pass.
    → Cardiology, Paediatrics, ICU → INVISIBLE.

  → RLS Policy 3 (Permission Ceiling):
    WHERE hierarchy_level >= jwt_ceiling_level
    → Level 10+ nodes pass. Level 4 HOD decisions → INVISIBLE.

  → RLS Policy 4 (Compliance Filtering):
    WHERE NOT (compliance_tags && jwt_blocked_tags)
    → Non-MNPI nodes pass. MNPI budget plans → INVISIBLE.

  → Result: ~28 nodes. No errors. No "access denied." No indication
    that 814 other nodes exist. This is SILENT EXCLUSION.

Dr. Vikram runs the SAME query with HIS JWT:
  → {org_id: "supra", role: "HOD", department: "ortho",
      ceiling_level: 4, compliance_clearance: []}
  → Result: ~74 nodes. Same SQL. Different JWT. Different results.

Admin Suresh with MNPI clearance:
  → {org_id: "supra", role: "ADMIN", department: "admin",
      ceiling_level: 1, compliance_clearance: ["MNPI"]}
  → Result: ~298 nodes. Sees MNPI. Sees everything.

Someone bypasses the API, opens SQL console with Priya's JWT:
  → Result: STILL 28 nodes. RLS enforces at DATABASE level.
```

**What we provide:** 30 seed nodes across 2 orgs, 6 user profiles with different roles/departments/ceilings, JWT simulation setup, RLS policy templates — all in Setup Guide.

**What you figure out (25-30%):** How to handle Zone 2 globals in RLS, admin override logic, multi-department nodes, index strategy for RLS performance, how RLS interacts with append-only constraints.

---

## HOW TO THINK ABOUT THIS (Read Before You Code)

### Mental Model

RLS policies are like security checkpoints at a building entrance — not security guards inside each room. The application code never touches restricted data because the DATABASE never returns it.

**Four concentric boundaries (outer → inner):**

**Boundary 1 — Organization (the building):** Supra and City Clinic are in completely separate buildings. Priya's keycard doesn't open City Clinic's door. This is the `org_id` filter — the absolute outer boundary.

**Boundary 2 — Department (the floor):** Within Supra, Priya's keycard accesses Ortho (her floor) and the lobby (Zone 2 globals). She can't access Cardiology's floor. But hospital-wide nodes (department IS NULL) are in the lobby — everyone can access them.

**Boundary 3 — Permission Ceiling (the room):** Within Ortho, Priya can access rooms at Level 10 and above (ward-level). She can't access the HOD's office (Level 4). Dr. Vikram can access both.

**Boundary 4 — Compliance (the safe):** Some rooms have safes (MNPI, PHI, CONFIDENTIAL). Only users with compliance clearance can open them. Priya has no clearance. Admin Suresh has MNPI clearance.

**Silent exclusion means:** Priya's query returns 28 rows. Not 28 rows + 814 "access denied" errors. Not 28 rows + a count of hidden rows. Just 28 rows. She has NO WAY to know the other 814 exist. This is enforced by the database, not by the application stripping results.

### Decision Priority

| Priority | Component | Why | Time Allocation |
|---|---|---|---|
| 1 | RLS policies (4 boundaries) | The CORE — database-level security | 30% |
| 2 | JWT claim extraction and simulation | Policies need claims to enforce | 20% |
| 3 | Same-query-different-results demo | THE proof that RLS works | 20% |
| 4 | Direct DB access still enforced | THE proof it's not application-level | 15% |
| 5 | Innovation | Your 25-30% | 15% |

### What NOT to Overthink

- Don't build real Clerk authentication — simulate JWTs via Supabase `set_config` or service role with custom claims
- Don't build the full Rules Engine — RLS policies ARE the first 4 checks; demonstrate them directly
- Don't build a full UI — a simple query panel showing results per user is sufficient
- Don't build real-time streaming chat — showing filtered node counts is the deliverable

---

## WHAT YOUR FINISHED PRODUCT LOOKS LIKE

**Main View — RLS Comparison Panel:**
```
┌──────────────────────────────────────────────────────────────────┐
│  BRAHMO RLS — Multi-Tenant Isolation                              │
│                                                                  │
│  SELECT * FROM knowledge_nodes;  ← SAME query for all users     │
│                                                                  │
├──────────┬──────────┬──────────┬──────────┬──────────────────────┤
│ Priya    │ Vikram   │ Suresh   │ Ananya   │ City Clinic Dr.      │
│ VIEWER   │ HOD      │ ADMIN    │ EDITOR   │ EDITOR               │
│ L10,Ortho│ L4,Ortho │ L1,Admin │ L8,Med   │ L8,Medicine          │
├──────────┼──────────┼──────────┼──────────┼──────────────────────┤
│ 28 nodes │ 74 nodes │ 298 nodes│ 45 nodes │ 18 nodes             │
│          │          │          │          │ (City Clinic ONLY)    │
│ ✗ Cardio │ ✗ Cardio │ ✓ Cardio │ ✗ Ortho  │ ✗ ANY Supra node     │
│ ✗ MNPI   │ ✗ MNPI   │ ✓ MNPI   │ ✗ MNPI   │ ✗ ANY Supra node     │
│ ✗ L4 HOD │ ✓ L4 HOD │ ✓ L1 all │ ✗ L4 HOD │ ✗ ANY Supra node     │
│ ✓ Zone 2 │ ✓ Zone 2 │ ✓ Zone 2 │ ✓ Zone 2 │ ✓ City Clinic Zone2  │
│          │          │          │          │                      │
│ 0 errors │ 0 errors │ 0 errors │ 0 errors │ 0 errors             │
│ 0 denied │ 0 denied │ 0 denied │ 0 denied │ 0 denied             │
└──────────┴──────────┴──────────┴──────────┴──────────────────────┘
│  SILENT EXCLUSION: No errors. No "access denied." Just results.  │
│  Same SQL. Different JWT. Different results. Database enforced.   │
└──────────────────────────────────────────────────────────────────┘
```

**RLS Policy Viewer:**
```
┌──────────────────────────────────────────────────────────────────┐
│  ACTIVE RLS POLICIES on knowledge_nodes                           │
│                                                                  │
│  Policy 1: org_isolation                                         │
│  CREATE POLICY org_isolation ON knowledge_nodes                  │
│    FOR SELECT USING (                                            │
│      org_id = auth.jwt()->'app_metadata'->>'org_id'              │
│    );                                                            │
│                                                                  │
│  Policy 2: department_scoping                                    │
│  CREATE POLICY dept_scope ON knowledge_nodes                     │
│    FOR SELECT USING (                                            │
│      department = auth.jwt()->'app_metadata'->>'department'      │
│      OR department IS NULL                                       │
│      OR zone = 2                                                 │
│      OR auth.jwt()->'app_metadata'->>'role' = 'ADMIN'            │
│    );                                                            │
│                                                                  │
│  Policy 3: permission_ceiling                                    │
│  ... [shown in full]                                             │
│                                                                  │
│  Policy 4: compliance_filter                                     │
│  ... [shown in full]                                             │
│                                                                  │
│  [Test Direct DB Access] ← runs query without application layer  │
└──────────────────────────────────────────────────────────────────┘
```

---

## DEMO SCENARIOS (Run all 4)

### Scenario 1: "Same Query, Five Users" (The Core Proof)
**Action:** Run `SELECT * FROM knowledge_nodes` as 5 different users (Priya, Vikram, Suresh, Ananya, City Clinic doctor).
**What to show:** Each user gets a DIFFERENT result count from the SAME SQL. No application code involved — the database itself returns different rows based on JWT claims. Show the count for each user side by side. Highlight: City Clinic doctor sees ZERO Supra nodes. Priya sees ZERO Cardiology nodes. Suresh sees everything.

### Scenario 2: "Silent Exclusion" (No Errors, No Hints)
**Action:** Show Priya's result set in detail.
**What to show:** 28 nodes. No HTTP 403. No "3 nodes restricted" message. No empty placeholders where restricted nodes would be. The response looks COMPLETE — as if only 28 nodes exist in the entire system. Show: there's no metadata leaking the existence of hidden nodes. Compare with a typical API that returns `{data: [...], restricted_count: 12}` — BRAHMO returns `{data: [...]}` with no restricted_count.

### Scenario 3: "Bypass the Application" (Database-Level Proof)
**Action:** Open the Supabase SQL editor or psql. Run the query directly (not through the API).
**What to show:** Even without the application, the database returns ONLY Priya's authorized rows when using Priya's JWT. This proves the security is at the PostgreSQL level, not in application middleware. Show: if you remove RLS (`ALTER TABLE knowledge_nodes DISABLE ROW LEVEL SECURITY`), suddenly ALL rows appear — proving RLS was the enforcement mechanism.

### Scenario 4: "Zone 2 Globals in RLS" (The Edge Case)
**Action:** Show how Zone 2 (hospital-wide) nodes bypass department scoping but NOT other checks.
**What to show:** Priya (Ortho) sees Zone 2 drug safety nodes even though they have `department = NULL`. The RLS department policy includes `OR zone = 2` to allow this. But a Zone 2 node tagged MNPI is STILL invisible to Priya (compliance check applies). A Zone 2 node at Level 4 is STILL invisible to Priya (ceiling check applies). Show: Zone 2 bypasses ONE boundary (department) but NOT the others.

---

## SURPRISE TEST (CRITICAL — READ THIS)

After your 4 demos, we add a **NEW user profile** and ask you to predict the result BEFORE running the query:

**Example:** "Pharmacist Ravi — VIEWER, ceiling Level 12, department: pharmacy, compliance_clearance: ['CONTROLLED_SUBSTANCE']. How many nodes does he see?"

**What we're testing:**
- You can REASON about RLS policies without running the query
- You understand how the 4 policies interact (AND logic — all must pass)
- The new user works without code changes (RLS reads from JWT, not hardcoded)
- You can predict: "Ravi sees hospital-wide + Zone 2 + pharmacy-specific nodes at Level 12+, excluding MNPI but including CONTROLLED_SUBSTANCE tagged nodes"

**The Architecture Question:**
"With 842 nodes, RLS adds overhead to every query. At 50,000 nodes across 100 organizations, what's the performance impact?"

**Right answer:** "RLS policies compile to WHERE clause additions. With proper indexes (org_id, department, hierarchy_level, compliance_tags GIN), the overhead is negligible — the query planner uses indexes for the RLS conditions just like any WHERE clause. At 50,000 nodes, the org_id index immediately reduces to ~500 nodes for one org. The department + ceiling further reduce. The actual scan is on the user's authorized subset, not the full table."

---

## WHAT 10/10 LOOKS LIKE

*"Opening the Supabase SQL editor and running the raw query — bypassing the entire application — and STILL getting filtered results was the moment I understood. This isn't application security. This is DATABASE security. The five-user comparison was dramatic: same SQL, five different result counts. The Zone 2 edge case was nuanced — globals bypass department scoping but still go through ceiling and compliance. And when I asked about a pharmacist they hadn't prepared for, they reasoned through the RLS policies and predicted the result count correctly before running the query. That's understanding, not memorization."*

---

## OPEN-ENDED THINKING GUIDE (Your 25-30%)

### Problem 1: "Multi-department nodes in RLS"
A "Post-TKR Protocol" node is relevant to BOTH Orthopaedics and General Surgery. It has `department = 'ortho'`. A Surgery nurse's RLS policy filters `department = 'surgery'` — she can't see it. But it's relevant to her. Options: (a) Array column `departments[]` with ANY overlap check, (b) Junction table `node_departments`, (c) Zone 2 for cross-department nodes. What's your approach and why?

### Problem 2: "Admin sees everything — how?"
The ADMIN role should bypass department scoping and permission ceiling but NOT org isolation (admin of Supra shouldn't see City Clinic). How do you write the RLS policy? `OR role = 'ADMIN'` in every policy? A separate policy for admins? A function `is_admin()` that returns true?

### Problem 3: "RLS + REVOKE interaction"
Assessment 6 showed REVOKE UPDATE/DELETE on knowledge_nodes. RLS controls which rows you can READ/WRITE. How do these interact? If REVOKE prevents all UPDATEs but RLS allows UPDATE on org_id-matching rows, which wins? (REVOKE wins — it's role-level, more restrictive than row-level.)

### Problem 4: "Performance — index strategy for RLS"
Every query on knowledge_nodes has 4 implicit WHERE conditions from RLS. Without indexes, that's 4 sequential scans. What indexes make RLS performant? Consider: composite index on (org_id, department, hierarchy_level) vs separate indexes. GIN index for compliance_tags array overlap. Analyze query plans.

### Problem 5: "JWT claim structure — what goes in the token?"
The JWT contains org_id, role, department, ceiling_level, compliance_clearance[]. More claims = richer RLS policies but larger tokens and more information in a potentially intercepted JWT. What's the right balance? Should ceiling_level be in the JWT or looked up from a users table using auth.uid()?

---

## EVALUATION CRITERIA

| Criteria | Weight | 10/10 looks like |
|----------|:------:|-----------------|
| **RLS policy correctness** | 30% | All 4 boundaries enforced at DB level. Policies use auth.jwt() for claim extraction. Silent exclusion — zero errors, zero hints. Org isolation absolute. |
| **Same-query-different-results** | 25% | 5 users, same SQL, dramatically different counts. The evaluator can SEE that Priya gets 28 and Vikram gets 74 from identical queries. |
| **Direct DB bypass proof** | 20% | Query runs without application layer and STILL returns filtered results. Disabling RLS shows all rows — proving RLS was the enforcement. |
| **Zone 2 + edge cases** | 15% | Zone 2 bypasses department but not ceiling/compliance. Admin bypasses department+ceiling but not org. Multi-department handled. |
| **Innovation** | 10% | Performance analysis with EXPLAIN ANALYZE. JWT claim design reasoning. Multi-department solution. RLS + REVOKE interaction understanding. |

---

## COMMON PITFALLS

- ❌ Application-level filtering instead of RLS → bypassed by direct DB access
- ❌ Returning HTTP 403 or "access denied" → must be silent exclusion (empty result, not error)
- ❌ Zone 2 nodes invisible to non-matching departments → must include `OR zone = 2`
- ❌ ADMIN can see other organizations' data → org isolation must apply even to ADMIN
- ❌ No indexes on RLS-filtered columns → performance degrades at scale
- ❌ Hardcoded user roles in RLS policies → must read from JWT dynamically
- ❌ MNPI nodes visible to all users → compliance_tags filtering missing
- ❌ Forgetting `department IS NULL` for hospital-wide nodes → global policies invisible
- ❌ Using a single combined policy instead of layered policies → harder to debug and test
- ❌ Not testing with RLS disabled → can't prove RLS is the enforcement mechanism

---

## PRE-DEMO CHECKLIST

```
□ 2 organizations loaded (Supra 25 nodes, City Clinic 5 nodes)
□ 6 user profiles with different roles/departments/ceilings/clearances
□ RLS enabled on knowledge_nodes table
□ Policy 1 (org_isolation) enforced — City Clinic sees ZERO Supra nodes
□ Policy 2 (dept_scoping) enforced — Priya sees ZERO Cardiology nodes
□ Policy 3 (permission_ceiling) enforced — Priya sees ZERO L4 HOD nodes
□ Policy 4 (compliance_filter) enforced — Priya sees ZERO MNPI nodes
□ Zone 2 globals visible to all users within org (bypass dept, not ceiling/compliance)
□ Admin sees all within org (bypass dept + ceiling, not org isolation)
□ Same SQL returns different counts per user (verified 5 users)
□ Direct DB access (Supabase SQL editor) still enforced by RLS
□ Disabling RLS shows all rows (proves RLS is enforcement)
□ Silent exclusion — zero error messages, zero restricted counts
□ Indexes on org_id, department, hierarchy_level, compliance_tags
□ EXPLAIN ANALYZE shows index usage on RLS conditions
□ docs/architecture.md explains RLS design + JWT claim structure
□ Clean git, README present
```

---

## FAQ

**Q: Do I need real Clerk authentication?**
A: No. Simulate JWTs by setting Supabase config variables or using service role with custom claims. The assessment tests RLS policies, not Clerk integration. See Setup Guide for JWT simulation approach.

**Q: How do I test different users without Clerk?**
A: Supabase allows setting JWT claims via `set_config('request.jwt.claims', '{"org_id": "supra", "role": "VIEWER", ...}')` in SQL, or by using different API keys with pre-configured claims.

**Q: Should I use one combined RLS policy or separate policies per boundary?**
A: Either approach is acceptable. Separate policies are easier to test and debug. Combined policy is more performant (single evaluation). Show your reasoning.

**Q: How does RLS handle INSERT and UPDATE, not just SELECT?**
A: RLS can enforce on all operations. For this assessment, focus on SELECT policies. If you ADD INSERT/UPDATE policies (e.g., preventing Priya from creating nodes above her ceiling), that's innovation.

---

## DAY-OF-DEMO

- **Format:** Video call. Screen share. App running before call starts.
- **Duration:** 20-25 minutes. Punctual.
- **Have ready:** 5 users loaded. Supabase SQL editor open. RLS policies visible.
- **The money moment:** Running `SELECT * FROM knowledge_nodes` in the Supabase SQL editor with Priya's JWT → 28 rows. Switching to Vikram's JWT → 74 rows. Same query, same table, different results. If the evaluator says "the database IS the security layer," you've succeeded.
- **Surprise test:** We give you a new user profile. Predict the result count before running.
- **Questions we'll ask:** "What if a node belongs to two departments?" "How does ADMIN bypass work?" "What's the query plan with RLS?" "What if someone gets the JWT secret?"

---

## DEMO STRUCTURE (20-25 minutes)

1. **[3 min]** Architecture: 4 concentric RLS boundaries. JWT claims. Silent exclusion. Database-level, not app-level.
2. **[5 min]** Scenario 1: Same query, 5 users. Show counts side by side. Narrate each boundary.
3. **[4 min]** Scenario 2: Silent exclusion. Priya's result looks complete. No errors, no hints.
4. **[4 min]** Scenario 3: Direct DB access. SQL editor with Priya's JWT → filtered. Disable RLS → all rows appear.
5. **[3 min]** Scenario 4: Zone 2 edge case. Globals bypass dept but not ceiling/compliance.
6. **[2 min]** Your innovation — performance analysis, multi-dept solution, or JWT design.
7. **[4 min]** Surprise user + our questions

---

*Version: 1.0 | BRAHMO Core — Knowledge Infrastructure*
*Seed data, RLS policy SQL, JWT simulation, and setup instructions are in the separate Setup Guide document.*
