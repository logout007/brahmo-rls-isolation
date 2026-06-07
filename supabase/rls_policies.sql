-- Enable Row-Level Security
ALTER TABLE knowledge_nodes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to prevent duplication
DROP POLICY IF EXISTS enforce_all_boundaries ON knowledge_nodes;

-- Single combined permissive policy enforcing the four concentric boundaries:
-- 1. Org Isolation: Strictly isolated by org_id (no admin bypass across orgs)
-- 2. Department Scoping: Users see their own dept, hospital-wide (NULL), or Zone 2 (global) nodes. ADMIN sees all.
-- 3. Permission Ceiling: Users see hierarchy levels >= their ceiling. ADMIN/HOD roles bypass the ceiling.
-- 4. Compliance Filtering: Nodes with compliance tags are invisible unless user has matching clearance tags.
CREATE POLICY enforce_all_boundaries ON knowledge_nodes
    FOR SELECT USING (
        -- Boundary 1: Organization Isolation (Absolute - no bypass, not even ADMIN)
        org_id = current_setting('app.current_org_id', true)
        
        -- Boundary 2: Department Scoping
        AND (
            department = current_setting('app.current_department', true)
            OR department IS NULL
            OR zone = 2
            OR current_setting('app.current_role', true) = 'ADMIN'
        )
        
        -- Boundary 3: Permission Ceiling (Note: higher level number = lower hierarchy/privilege)
        AND (
            hierarchy_level >= COALESCE(NULLIF(current_setting('app.current_ceiling', true), ''), '12')::int
            OR current_setting('app.current_role', true) IN ('ADMIN', 'HOD')
        )
        
        -- Boundary 4: Compliance Filtering (Clearance is comma-separated array of values)
        AND (
            compliance_tags = '{}'
            OR compliance_tags IS NULL
            -- Checks if all tags in compliance_tags are present in the user's clearances
            OR compliance_tags <@ string_to_array(
                COALESCE(current_setting('app.current_clearance', true), ''), ','
            )::text[]
        )
    );
