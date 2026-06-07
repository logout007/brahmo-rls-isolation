CREATE TABLE IF NOT EXISTS knowledge_nodes (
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
CREATE INDEX IF NOT EXISTS idx_nodes_org ON knowledge_nodes(org_id);
CREATE INDEX IF NOT EXISTS idx_nodes_dept ON knowledge_nodes(department);
CREATE INDEX IF NOT EXISTS idx_nodes_level ON knowledge_nodes(hierarchy_level);
CREATE INDEX IF NOT EXISTS idx_nodes_zone ON knowledge_nodes(zone);
CREATE INDEX IF NOT EXISTS idx_nodes_compliance ON knowledge_nodes USING GIN(compliance_tags);
CREATE INDEX IF NOT EXISTS idx_nodes_org_dept ON knowledge_nodes(org_id, department);
CREATE INDEX IF NOT EXISTS idx_nodes_org_level ON knowledge_nodes(org_id, hierarchy_level);
