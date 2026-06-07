# Architecture Notes: Row-Level Security & Multi-Tenant Isolation

This document outlines the architectural design decisions, isolation boundaries, performance considerations, and JWT claim structures implemented for the BRAHMO knowledge database (`knowledge_nodes`).

---

## 1. Security Boundaries (Concentric Layers)

To prevent data leaks and maintain strict enterprise compliance, BRAHMO enforces security boundaries at the database level rather than inside application code. Four concentric boundaries filter rows automatically:

```mermaid
graph TD
    A[Raw Database Table: 316 nodes] --> B[Boundary 1: Organization Isolation]
    B --> C[Boundary 2: Department Scoping]
    C --> D[Boundary 3: Permission Ceiling]
    D --> E[Boundary 4: Compliance Filtering]
    E --> F[Returned Rows: Silent Exclusion]
```

### Boundary 1: Organization Isolation (Absolute)
- **Rule:** Users can *only* see rows belonging to their own organization (`org_id`).
- **Implementation:** `org_id = current_setting('app.current_org_id', true)`
- **Security Priority:** High. There is NO bypass for this boundary. Even `ADMIN` and `HOD` roles are strictly bounded within their own organization. A Supra Hospital administrator cannot query City Clinic nodes.

### Boundary 2: Department Scoping
- **Rule:** Users see nodes belonging to their department, hospital-wide nodes (`department IS NULL`), or Zone 2 global nodes.
- **Implementation:**
  ```sql
  department = current_setting('app.current_department', true)
  OR department IS NULL
  OR zone = 2
  OR current_setting('app.current_role', true) = 'ADMIN'
  ```
- **Bypass:** The `ADMIN` role bypasses department scoping, granting access to all departments within the organization.

### Boundary 3: Permission Ceiling
- **Rule:** Users see nodes with `hierarchy_level` greater than or equal to their ceiling. (Note: in hierarchy levels, higher numbers represent lower privilege levels, e.g., Patient records are Level 12, Board records are Level 1).
- **Implementation:**
  ```sql
  hierarchy_level >= current_setting('app.current_ceiling', true)::int
  OR current_setting('app.current_role', true) IN ('ADMIN', 'HOD')
  ```
- **Bypass:** `ADMIN` and `HOD` roles bypass the ceiling check, allowing them to view highly sensitive Level 1-4 nodes.

### Boundary 4: Compliance Filtering
- **Rule:** If a node contains compliance tags (e.g., `{"MNPI"}`, `{"CONFIDENTIAL"}`), the user must have matching clearances in their token claims.
- **Implementation:**
  ```sql
  compliance_tags = '{}'
  OR compliance_tags IS NULL
  OR compliance_tags <@ string_to_array(
      current_setting('app.current_clearance', true), ','
  )::text[]
  ```
- **PG Operator:** `<@` is the array-is-contained-by operator, ensuring the node's compliance tags are a subset of the user's clearances.

---

## 2. JWT Claim Structure

Simulated JWT claims are extracted from tokens and applied to database session parameters:

| Claim Key | DB Session Parameter | Datatype | Example | Description |
|---|---|---|---|---|
| `org_id` | `app.current_org_id` | `text` | `'supra'` | Organization identifier |
| `role` | `app.current_role` | `text` | `'VIEWER'` | User role (`ADMIN`, `HOD`, `EDITOR`, `VIEWER`) |
| `department` | `app.current_department` | `text` | `'ortho'` | Department name or `null` for hospital-wide |
| `ceiling_level` | `app.current_ceiling` | `int` | `10` | Numeric ceiling constraint |
| `compliance_clearance` | `app.current_clearance` | `text[]` | `'MNPI,CONF'` | Clearances (comma-separated config) |

### Design Rationale: JWT vs User Lookup table
- **JWT Claims (Implemented):** Passing claims directly in the token makes database queries stateless and fast. The database doesn't need to perform secondary joins on a `user_profiles` table to fetch user roles or ceilings.
- **Security Check:** If a JWT secret is compromised, an attacker could forge claims. Thus, Supabase JWT signature verification must occur at the API Gateway level (handled automatically by Supabase Auth). In our simulation, claims are safely passed in transaction-scoped variables via `set_config(..., true)`.

---

## 3. Database Performance & Index Strategy

Since Row-Level Security adds implicit `WHERE` conditions to every database query, poor index design will degrade performance.

### Configured Indexes
```sql
CREATE INDEX idx_nodes_org ON knowledge_nodes(org_id);
CREATE INDEX idx_nodes_dept ON knowledge_nodes(department);
CREATE INDEX idx_nodes_level ON knowledge_nodes(hierarchy_level);
CREATE INDEX idx_nodes_zone ON knowledge_nodes(zone);
CREATE INDEX idx_nodes_compliance ON knowledge_nodes USING GIN(compliance_tags);
CREATE INDEX idx_nodes_org_dept ON knowledge_nodes(org_id, department);
CREATE INDEX idx_nodes_org_level ON knowledge_nodes(org_id, hierarchy_level);
```

### Analysis of Query Plans (`EXPLAIN ANALYZE`)
1. **Org Index (`idx_nodes_org`):** Filters out tenant rows immediately. For an organization with 1,000,000 nodes, querying as a tenant reduces the scanned rows to the tenant subset (e.g. 5,000 nodes) in $O(\log N)$ time.
2. **Composite Indexes:** `idx_nodes_org_dept` and `idx_nodes_org_level` allow the Postgres planner to combine tenant filtering and department/ceiling filtering in a single Index Scan, bypassing full index intersections.
3. **GIN Index (`idx_nodes_compliance`):** Compliance tags are stored in a text array (`text[]`). A Generalized Inverted Index (GIN) is required to optimize array containment (`<@`) lookups, preventing sequential table scans when validating clearances.

---

## 4. Open-ended Decisions & Insights

### Q: Why one combined policy instead of 4 separate policies?
PostgreSQL permissive policies combine with `OR` on the same table. If we wrote 4 separate permissive policies, any node satisfying *any* boundary would be visible. To enforce *concentric* filters (which combine with `AND`), we either had to use a single combined permissive policy, or declare the boundaries using `AS RESTRICTIVE` policies. We chose a single combined policy for maximum query planner optimization and compatibility.

### Q: How do RLS and SQL GRANT/REVOKE privileges interact?
SQL privileges (`GRANT/REVOKE`) act on the **table level** (e.g., prohibiting UPDATE/DELETE for certain database roles). RLS acts on the **row level** (filtering which rows are accessible for SELECT/UPDATE/DELETE). If a database role has table-level `REVOKE UPDATE` on `knowledge_nodes`, they can NEVER edit any row, even if an RLS policy has an `USING` clause that permits updates. The database role permissions are checked first; if they fail, RLS is never evaluated. Role privileges are more restrictive and always win.
