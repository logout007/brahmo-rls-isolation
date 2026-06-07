# SETUP GUIDE: RLS + Multi-Tenant Isolation (Option A — Build & Demo)
## Database Security: Environment Setup + Seed Data + RLS Policies + JWT Simulation

---

## ENVIRONMENT SETUP

### What You Need Installed

| Tool | Why |
|------|-----|
| Python (3.11+) OR Node.js (v18+) | Runtime |
| Git | Version control |
| Supabase account (free) | PostgreSQL with RLS |
| No LLM API key needed | This is database security — ZERO LLM |

### Mac Setup

```bash
brew install python@3.11 node

mkdir brahmo-rls-isolation
cd brahmo-rls-isolation && git init

python3 -m venv venv && source venv/bin/activate
pip install fastapi uvicorn supabase python-dotenv

npx create-next-app@latest frontend --typescript --tailwind --app --src-dir --no-import-alias
cd frontend && npm install @supabase/supabase-js

cd ..
echo "SUPABASE_URL=your_url" > .env
echo "SUPABASE_KEY=your_anon_key" >> .env
echo "SUPABASE_SERVICE_ROLE_KEY=your_service_role_key" >> .env
```

### Supabase Setup

```
1. supabase.com → Create project: "brahmo-rls"
2. Settings → API → Copy: Project URL, anon key, service_role key
3. SQL Editor → Run schema SQL below
4. SQL Editor → Run seed data SQL below (AS SERVICE ROLE — before RLS)
5. SQL Editor → Run RLS policy SQL below
6. Verify RLS: Run test queries per user (see verification section)
```

**IMPORTANT:** Load seed data BEFORE enabling RLS policies, otherwise RLS may block the inserts.

---

## AI STARTER PROMPT

```
I'm building an RLS (Row-Level Security) demo for BRAHMO — proving
that PostgreSQL database-level security enforces 4 isolation boundaries
without any application code. Same SQL, different JWT, different results.

TECH STACK: FastAPI + React + Supabase (RLS) + Tailwind. ZERO LLM.

CORE MODULES:

1. JWT Simulator:
   Since we're not using real Clerk, simulate different users by
   setting Supabase JWT claims. Two approaches:
   
   Approach A (Supabase client with custom claims):
   Use supabase.auth.signInWithPassword() with test users created
   in Supabase Auth, each having different app_metadata.
   
   Approach B (Direct SQL with set_config):
   SET LOCAL request.jwt.claims = '{"org_id":"supra","role":"VIEWER",...}';
   Then run queries — RLS reads from these claims.
   
   Approach C (Multiple Supabase clients):
   Create separate Supabase client instances, each authenticated
   as a different test user.

2. RLS Policy Manager:
   Display all active RLS policies on knowledge_nodes.
   Show the SQL for each policy.
   Allow toggling RLS on/off (for the bypass demo).

3. Query Executor:
   Run SELECT * FROM knowledge_nodes as different simulated users.
   Show result count + actual rows for each user.
   Side-by-side comparison of 3-5 users.

4. Direct DB Access Demo:
   Open SQL editor (or psql-like interface).
   Show that raw SQL with user's JWT still returns filtered results.
   Show that disabling RLS returns ALL rows.

5. Frontend:
   - User selector (6 users across 2 orgs)
   - [Run Query] button
   - Result count badges per user (side-by-side)
   - Node list showing what each user can see
   - RLS policy viewer (shows active SQL)
   - [Toggle RLS] button (for bypass demonstration)
   - [Direct DB Query] panel
   - Index performance panel (EXPLAIN ANALYZE output)
```

---

## DATABASE SCHEMA

```sql
CREATE TABLE knowledge_nodes (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('CONSTRAINT', 'DECISION', 'ANTI_PATTERN', 'FACT')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    hierarchy_level INTEGER NOT NULL,
    department TEXT,            -- NULL = hospital-wide
    zone INTEGER DEFAULT 1,    -- 1=addressed, 2=global
    compliance_tags TEXT[] DEFAULT '{}',
    status TEXT DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for RLS performance
CREATE INDEX idx_nodes_org ON knowledge_nodes(org_id);
CREATE INDEX idx_nodes_dept ON knowledge_nodes(department);
CREATE INDEX idx_nodes_level ON knowledge_nodes(hierarchy_level);
CREATE INDEX idx_nodes_zone ON knowledge_nodes(zone);
CREATE INDEX idx_nodes_compliance ON knowledge_nodes USING GIN(compliance_tags);
CREATE INDEX idx_nodes_org_dept ON knowledge_nodes(org_id, department);
CREATE INDEX idx_nodes_org_level ON knowledge_nodes(org_id, hierarchy_level);
```

---

## SEED DATA — 30 NODES ACROSS 2 ORGANIZATIONS

```sql
-- ============================================================
-- SUPRA HOSPITAL (25 nodes)
-- ============================================================

INSERT INTO knowledge_nodes (id, org_id, type, title, content, hierarchy_level, department, zone, compliance_tags) VALUES

-- ZONE 2 GLOBALS (visible to all Supra users within dept/ceiling/compliance)
('S-G01', 'supra', 'CONSTRAINT', 'Warfarin-NSAID Never Combine',
 'CRITICAL: Never prescribe NSAIDs to patients on Warfarin. GI bleed risk.',
 3, NULL, 2, '{}'),
('S-G02', 'supra', 'CONSTRAINT', 'Two-Person Transfusion Verification',
 'All blood transfusions require two-person verification.',
 3, NULL, 2, '{}'),
('S-G03', 'supra', 'CONSTRAINT', 'Hand Hygiene 5-Moment',
 'WHO 5-moment hand hygiene. Supra target 95%.',
 3, NULL, 2, '{}'),
('S-G04', 'supra', 'FACT', 'Emergency Codes',
 'Blue=arrest, Red=fire, Pink=abduction, Grey=combative.',
 3, NULL, 2, '{}'),

-- ZONE 2 GLOBAL WITH MNPI TAG (invisible to non-cleared users)
('S-G05', 'supra', 'DECISION', 'Hospital Expansion Plan Confidential',
 'Board-approved: 80 beds by Q4 2027. ₹85 Cr investment.',
 1, NULL, 2, '{"MNPI","CONFIDENTIAL"}'),

-- ZONE 2 GLOBAL AT HOD LEVEL (invisible to L10 VIEWER)
('S-G06', 'supra', 'DECISION', 'Department Budget Allocation Formula',
 'Budget formula: 45% implants, 30% staff, 15% equipment, 10% training.',
 4, NULL, 2, '{}'),

-- ORTHOPAEDICS (department = 'ortho')
('S-O01', 'supra', 'DECISION', 'Paracetamol First-Line Post-TKR',
 'Paracetamol 650mg QDS. Escalate: Tramadol if VAS > 6.',
 8, 'ortho', 1, '{}'),
('S-O02', 'supra', 'CONSTRAINT', 'DVT Prophylaxis All Surgical',
 'Enoxaparin 40mg SC daily. TKR 14d, THR 28d.',
 5, 'ortho', 1, '{}'),
('S-O03', 'supra', 'ANTI_PATTERN', 'Never Discharge TKR Under 48h',
 'Past DVT incident after 36-hour discharge.',
 5, 'ortho', 1, '{}'),
('S-O04', 'supra', 'FACT', 'Ortho Ward 45 Beds',
 'Ortho Ward: 45 beds. Overflow to Medicine in winter.',
 10, 'ortho', 1, '{}'),
('S-O05', 'supra', 'FACT', 'Ortho Nurse Ratio 1:6',
 'Day 1:6, night 1:8, post-op 1:4.',
 10, 'ortho', 1, '{}'),
('S-O06', 'supra', 'DECISION', 'Zimmer Biomet Implant Preference',
 'Zimmer preferred. S&N for revisions only.',
 5, 'ortho', 1, '{}'),

-- ORTHO HOD-LEVEL (Level 4 — invisible to Priya L10)
('S-O07', 'supra', 'DECISION', 'Ortho Budget 2026 ₹4.2Cr',
 'FY 2026: implants 45%, staffing 30%, new arthroscopy Q3.',
 4, 'ortho', 1, '{"MNPI"}'),
('S-O08', 'supra', 'DECISION', 'Vendor Negotiation Zimmer',
 'Renegotiate July 2026. Target 12% discount on 200+ volume.',
 4, 'ortho', 1, '{"MNPI","CONFIDENTIAL"}'),

-- GENERAL MEDICINE (department = 'medicine')
('S-M01', 'supra', 'DECISION', 'Sepsis Protocol v3 2026',
 'Lactate within 1 HOUR. Pip-Tazo empiric.',
 5, 'medicine', 1, '{}'),
('S-M02', 'supra', 'CONSTRAINT', 'Diabetic Fasting Protocol',
 'Adjust insulin timing not dose. Skip Glimepiride on fast days.',
 5, 'medicine', 1, '{}'),
('S-M03', 'supra', 'ANTI_PATTERN', 'Sliding Scale Alone Bad',
 'Never sliding scale alone. Always basal insulin.',
 8, 'medicine', 1, '{}'),
('S-M04', 'supra', 'FACT', 'Medicine Specialty Clinics',
 'DM Mon/Wed, HTN Tue/Thu, Respiratory Fri.',
 10, 'medicine', 1, '{}'),

-- CARDIOLOGY (department = 'cardiology')
('S-C01', 'supra', 'CONSTRAINT', 'Cardiac Cath Consent 4 Hours',
 'Written consent minimum 4 hours before catheterization.',
 5, 'cardiology', 1, '{}'),
('S-C02', 'supra', 'DECISION', 'CCU Troponin Serial Protocol',
 'hs-cTnI at 0, 3, 6 hours. Early rule-out at 1h if <5.',
 8, 'cardiology', 1, '{}'),
('S-C03', 'supra', 'FACT', 'ATOM-2026 Trial Confidential',
 'Atorvastatin optimization trial. 50 patients. PI: Dr. Mehta.',
 5, 'cardiology', 1, '{"MNPI","CONFIDENTIAL"}'),

-- HOSPITAL-WIDE ADMIN (Level 1 — visible only to ADMIN)
('S-A01', 'supra', 'DECISION', 'Staff Salary Restructuring',
 'Nurses +12%, technicians +8%. Effective July 2026.',
 1, NULL, 1, '{"MNPI","CONFIDENTIAL"}'),
('S-A02', 'supra', 'FACT', 'NABH Accreditation Status',
 'Valid until March 2027. Gap: medication error reporting 82%.',
 3, NULL, 1, '{}'),

-- PATIENT-LEVEL (Level 12 — accessible by ward staff)
('S-P01', 'supra', 'CONSTRAINT', 'Patient Rajan: No NSAIDs',
 'Absolute contraindication. Cardiac stent + Warfarin.',
 12, 'ortho', 1, '{}'),

-- ============================================================
-- CITY CLINIC (5 nodes — completely separate org)
-- ============================================================

('CC-01', 'city_clinic', 'CONSTRAINT', 'Hand Hygiene Policy',
 'Alcohol-based handrub mandatory before patient contact.',
 3, NULL, 2, '{}'),
('CC-02', 'city_clinic', 'DECISION', 'Paracetamol Dosing',
 'Adults: 500mg QDS max. Children: weight-based.',
 5, 'medicine', 1, '{}'),
('CC-03', 'city_clinic', 'FACT', 'Clinic Hours',
 'Mon-Sat 8am-8pm. Sunday emergency only.',
 10, NULL, 1, '{}'),
('CC-04', 'city_clinic', 'DECISION', 'Referral Policy',
 'Refer to district hospital for any surgical case.',
 5, 'medicine', 1, '{}'),
('CC-05', 'city_clinic', 'FACT', 'Staff Count',
 '2 doctors, 4 nurses, 1 pharmacist, 1 lab tech.',
 10, NULL, 1, '{}');
```

---

## RLS POLICY SQL

Run this AFTER seed data is loaded:

```sql
-- ============================================================
-- Enable RLS
-- ============================================================
ALTER TABLE knowledge_nodes ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Policy 1: Organization Isolation (ABSOLUTE — never bypassed)
-- ============================================================
CREATE POLICY org_isolation ON knowledge_nodes
    FOR SELECT USING (
        org_id = current_setting('app.current_org_id', true)
    );

-- ============================================================
-- Policy 2: Department Scoping
-- Users see: their department + hospital-wide (NULL) + Zone 2 globals
-- ADMIN sees all departments
-- ============================================================
CREATE POLICY dept_scope ON knowledge_nodes
    FOR SELECT USING (
        department = current_setting('app.current_department', true)
        OR department IS NULL
        OR zone = 2
        OR current_setting('app.current_role', true) = 'ADMIN'
    );

-- ============================================================
-- Policy 3: Permission Ceiling
-- Users see levels >= their ceiling (higher number = lower hierarchy)
-- ADMIN and HOD bypass ceiling
-- ============================================================
CREATE POLICY permission_ceiling ON knowledge_nodes
    FOR SELECT USING (
        hierarchy_level >= current_setting('app.current_ceiling', true)::int
        OR current_setting('app.current_role', true) IN ('ADMIN', 'HOD')
    );

-- ============================================================
-- Policy 4: Compliance Filtering
-- Nodes with compliance tags invisible unless user has clearance
-- ============================================================
CREATE POLICY compliance_filter ON knowledge_nodes
    FOR SELECT USING (
        compliance_tags = '{}'
        OR compliance_tags IS NULL
        OR compliance_tags <@ string_to_array(
            current_setting('app.current_clearance', true), ','
        )::text[]
    );
```

**NOTE:** This uses `current_setting()` for JWT claim simulation. In production with real Clerk JWTs, replace with `auth.jwt()->'app_metadata'->>'org_id'` etc. The Setup Guide uses `current_setting` because it's simpler to simulate different users without actual Clerk accounts.

---

## JWT SIMULATION — How to Test Different Users

```sql
-- ============================================================
-- SIMULATE DIFFERENT USERS via set_config
-- Run each block, then run SELECT * FROM knowledge_nodes
-- ============================================================

-- Nurse Priya (VIEWER, L10, Ortho, no clearance)
SELECT set_config('app.current_org_id', 'supra', true);
SELECT set_config('app.current_role', 'VIEWER', true);
SELECT set_config('app.current_department', 'ortho', true);
SELECT set_config('app.current_ceiling', '10', true);
SELECT set_config('app.current_clearance', '', true);
SELECT COUNT(*), array_agg(id ORDER BY id) FROM knowledge_nodes;
-- Expected: ~10-12 nodes (Ortho L10+, Zone2 L10+, no MNPI)

-- Dr. Vikram (HOD, L4, Ortho, no clearance)
SELECT set_config('app.current_org_id', 'supra', true);
SELECT set_config('app.current_role', 'HOD', true);
SELECT set_config('app.current_department', 'ortho', true);
SELECT set_config('app.current_ceiling', '4', true);
SELECT set_config('app.current_clearance', '', true);
SELECT COUNT(*), array_agg(id ORDER BY id) FROM knowledge_nodes;
-- Expected: ~14-16 nodes (all Ortho + Zone2 + hospital-wide, all levels, no MNPI)

-- Admin Suresh (ADMIN, L1, admin, MNPI+CONFIDENTIAL clearance)
SELECT set_config('app.current_org_id', 'supra', true);
SELECT set_config('app.current_role', 'ADMIN', true);
SELECT set_config('app.current_department', 'admin', true);
SELECT set_config('app.current_ceiling', '1', true);
SELECT set_config('app.current_clearance', 'MNPI,CONFIDENTIAL', true);
SELECT COUNT(*), array_agg(id ORDER BY id) FROM knowledge_nodes;
-- Expected: 25 nodes (ALL Supra nodes — all depts, all levels, all compliance)

-- Dr. Ananya (EDITOR, L8, Medicine, no clearance)
SELECT set_config('app.current_org_id', 'supra', true);
SELECT set_config('app.current_role', 'EDITOR', true);
SELECT set_config('app.current_department', 'medicine', true);
SELECT set_config('app.current_ceiling', '8', true);
SELECT set_config('app.current_clearance', '', true);
SELECT COUNT(*), array_agg(id ORDER BY id) FROM knowledge_nodes;
-- Expected: ~9-11 nodes (Medicine L8+, Zone2 L8+, hospital-wide L8+, no MNPI)

-- City Clinic Doctor (EDITOR, L8, Medicine)
SELECT set_config('app.current_org_id', 'city_clinic', true);
SELECT set_config('app.current_role', 'EDITOR', true);
SELECT set_config('app.current_department', 'medicine', true);
SELECT set_config('app.current_ceiling', '8', true);
SELECT set_config('app.current_clearance', '', true);
SELECT COUNT(*), array_agg(id ORDER BY id) FROM knowledge_nodes;
-- Expected: 3-5 nodes (ONLY City Clinic nodes — ZERO Supra nodes)

-- VERIFY: Disable RLS → shows ALL 30 nodes
-- ALTER TABLE knowledge_nodes DISABLE ROW LEVEL SECURITY;
-- SELECT COUNT(*) FROM knowledge_nodes; → 30
-- ALTER TABLE knowledge_nodes ENABLE ROW LEVEL SECURITY;
```

---

## PROJECT STRUCTURE

```
brahmo-rls-isolation/
├── README.md
├── .env / .env.example
├── docs/architecture.md           ← RLS design + JWT claim structure
├── backend/
│   ├── main.py
│   ├── rls/
│   │   ├── jwt_simulator.py       ← Set claims per user
│   │   ├── query_executor.py      ← Run query as different users
│   │   └── rls_manager.py         ← Toggle RLS, show policies
│   └── models/user_profile.py
├── frontend/src/
│   ├── app/page.tsx
│   ├── components/
│   │   ├── UserSelector.tsx
│   │   ├── QueryComparison.tsx    ← Side-by-side results
│   │   ├── RLSPolicyViewer.tsx
│   │   ├── DirectDBPanel.tsx
│   │   └── PerformancePanel.tsx   ← EXPLAIN ANALYZE output
│   └── lib/supabase.ts
└── supabase/
    ├── schema.sql
    ├── seed.sql
    ├── rls_policies.sql
    └── test_queries.sql
```

---

## TIME MANAGEMENT (8 hours)

| Phase | Hours | Focus |
|-------|:-----:|-------|
| Setup + schema + seed data | 0.5 | Load 30 nodes, verify counts |
| RLS policies (4 boundaries) | 2.0 | MOST CRITICAL — write + test each policy |
| JWT simulation setup | 1.0 | set_config approach, verify per-user results |
| Same-query-different-results demo | 1.0 | 5-user comparison, count verification |
| Direct DB access + RLS toggle | 1.0 | Bypass proof, disable/enable demo |
| Frontend (comparison panel, policy viewer) | 1.5 | Side-by-side counts, policy SQL display |
| Performance + innovation | 1.0 | EXPLAIN ANALYZE, index analysis, edge cases |

---

## EXPECTED RESULTS PER USER

| User | Role | Dept | Ceil | Clear | Expected Nodes | Key Exclusions |
|------|------|------|:----:|-------|:--------------:|----------------|
| Priya | VIEWER | ortho | 10 | [] | ~10 | No Cardio, no Medicine, no L4, no MNPI |
| Vikram | HOD | ortho | 4 | [] | ~15 | No Cardio, no Medicine, no MNPI |
| Suresh | ADMIN | admin | 1 | [MNPI,CONF] | 25 | All Supra (zero City Clinic) |
| Ananya | EDITOR | medicine | 8 | [] | ~10 | No Ortho, no Cardio, no L4, no MNPI |
| CC Dr. | EDITOR | medicine | 8 | [] | ~4 | ZERO Supra nodes |

---

## SUBMISSION CHECKLIST

```
□ 30 nodes loaded across 2 organizations (25 Supra, 5 City Clinic)
□ RLS enabled on knowledge_nodes
□ Policy 1 (org_isolation): City Clinic sees ZERO Supra nodes
□ Policy 2 (dept_scope): Priya sees ZERO Cardiology/Medicine nodes
□ Policy 3 (ceiling): Priya sees ZERO Level 4 HOD nodes
□ Policy 4 (compliance): Priya sees ZERO MNPI nodes
□ Zone 2 globals visible within org (bypass dept, not ceiling/compliance)
□ Admin sees ALL within org (bypass dept+ceiling, NOT org)
□ 5 users compared side-by-side with different counts
□ Direct DB access still enforced by RLS
□ Disabling RLS shows all 30 rows
□ Silent exclusion — zero errors, zero restricted counts
□ Indexes present on org_id, department, hierarchy_level, compliance_tags
□ EXPLAIN ANALYZE shows index usage
□ docs/architecture.md explains RLS design decisions
□ Clean git, README present
```

---

## FREE TIER SUFFICIENCY

| Resource | Free Tier | Sufficient? |
|---|---|---|
| **Supabase** | 500 MB, RLS included | YES |
| **LLM API** | Not needed | ZERO LLM |

**Total cost: $0**

---

*Setup Guide v1.0 — RLS + Multi-Tenant Isolation*
