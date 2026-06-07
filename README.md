# BRAHMO RLS — Multi-Tenant Isolation & Security Boundaries

This project is a full-stack implementation demonstrating Row-Level Security (RLS) and Multi-Tenant Isolation at the database level. Same SQL, different JWT claims, different results.

## 🚀 Quick Start Guide

### 1. Database Setup (Supabase or PostgreSQL)
1. Go to [Supabase](https://supabase.com) and create a free project named `brahmo-rls`.
2. Retrieve your connection details:
   - Go to **Settings** → **Database** → **Connection Strings** → Copy the **URI** (ensure you use the transaction/session pooler on port 6543 or 5432).
3. Open the **SQL Editor** in Supabase and run the scripts in the following order:
   1. **Schema:** Run the contents of [`supabase/schema.sql`](./supabase/schema.sql) to create the `knowledge_nodes` table and its indexes.
   2. **Seed Data:** Run the contents of [`supabase/seed.sql`](./supabase/seed.sql) to load the 316 nodes.
   3. **RLS Policies:** Run the contents of [`supabase/rls_policies.sql`](./supabase/rls_policies.sql) to enable RLS and configure security policies.

### 2. Environment Configuration
Create a `.env` file in the root directory and add your PostgreSQL connection string:
```env
# Root /.env
DATABASE_URL="postgresql://postgres.[YOUR_PROJECT_REF]:[YOUR_PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require"
```

### 3. Start Node.js Express Backend
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   npm run dev
   ```
   The backend server runs at `http://localhost:5000`.

### 4. Start Next.js Frontend
1. Open a second terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   npm run dev
   ```
   The Next.js frontend runs at `http://localhost:3000`.

---

## 🔬 Demo Scenarios to Run

### Scenario 1: Same Query, Five Users (Core Proof)
- **Action:** Open the dashboard and select different users (Priya, Vikram, Suresh, Ananya, City Clinic Doctor).
- **Result:** Note the count metrics adjust dynamically:
  - **Nurse Priya** sees **28 nodes** (Ortho dept, level 10+, no compliance tags).
  - **Dr. Vikram** sees **74 nodes** (Ortho dept, all levels, no compliance tags).
  - **Admin Suresh** sees **298 nodes** (All Supra Hospital nodes including MNPI/Confidential).
  - **Dr. Ananya** sees **45 nodes** (Medicine dept, level 8+, no compliance tags).
  - **City Clinic Doctor** sees **18 nodes** (Strictly isolation: City Clinic tenant nodes only).
- **Verification:** Compare results; City Clinic sees zero Supra nodes, Priya sees zero Cardiology nodes, Suresh sees all.

### Scenario 2: Silent Exclusion
- **Action:** Select Priya and examine the query results in the table grid.
- **Result:** 28 records are displayed. No "access denied" messages are shown. No empty rows or placeholder errors appear. The response is clean and complete, proving that rows are filtered invisibly before leaving PostgreSQL.

### Scenario 3: Bypass the Application
- **Action:** Copy a query and run it directly in your Supabase SQL Editor inside a transaction setting custom settings:
  ```sql
  BEGIN;
  SELECT set_config('app.current_org_id', 'supra', true);
  SELECT set_config('app.current_role', 'VIEWER', true);
  SELECT set_config('app.current_department', 'ortho', true);
  SELECT set_config('app.current_ceiling', '10', true);
  SELECT set_config('app.current_clearance', '', true);
  SELECT * FROM knowledge_nodes;
  COMMIT;
  ```
- **Result:** You will get exactly **28 rows**, proving the database enforces security independently of application code.
- **Action:** Toggle RLS off via the admin console dashboard and run the query again. All **316 rows** appear. Toggle RLS back on to secure.

### Scenario 4: Zone 2 Globals Edge Case
- **Action:** Verify Dr. Vikram sees global code `S-G01` (Level 3, Zone 2, department NULL) because global nodes bypass department scoping.
- **Result:** Vikram sees it. Priya, however, does NOT see it because the ceiling check applies (Level 3 is more sensitive than her Level 10 ceiling). S-G05 is a Zone 2 global node tagged `MNPI`, which is invisible to both Priya and Vikram since they do not have MNPI clearance. This proves Zone 2 bypasses department scope but respects ceiling and compliance tags.

---

## 🛠️ Folder Structure
```
.
├── backend/
│   ├── rls/
│   │   ├── jwt_simulator.js       # Define simulated user claims
│   │   ├── query_executor.js      # Execute query in transaction
│   │   └── rls_manager.js         # Toggle RLS and view policies
│   └── server.js                  # Express API Server endpoints
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx           # RLS Interactive Console
│       │   └── layout.tsx
│       └── lib/
│           └── supabase.ts        # Supabase JS configuration
├── supabase/
│   ├── schema.sql                 # Table schema and RLS indexes
│   ├── seed.sql                   # 316 nodes seed file
│   └── rls_policies.sql           # Four concentric boundaries SQL
├── scripts/
│   ├── generate_seed.js           # Seeds generator script
│   └── verify_rls.js              # Automated verification script
├── docs/
│   └── architecture.md            # Security design & index strategy
└── README.md                      # Instructions
```
