const { pool } = require('./query_executor');

/**
 * Toggles RLS on the knowledge_nodes table.
 * @param {boolean} enable - True to enable, false to disable.
 */
async function toggleRLS(enable) {
  const action = enable ? 'ENABLE' : 'DISABLE';
  const query = `ALTER TABLE knowledge_nodes ${action} ROW LEVEL SECURITY;`;
  
  try {
    await pool.query(query);
    return {
      success: true,
      message: `Row-Level Security has been ${enable ? 'enabled' : 'disabled'} successfully.`
    };
  } catch (err) {
    console.error(`Error toggling RLS to ${action}:`, err);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Checks if Row-Level Security is currently enabled on the table.
 */
async function checkRLSStatus() {
  const query = `
    SELECT relrowsecurity 
    FROM pg_class 
    WHERE oid = 'knowledge_nodes'::regclass;
  `;
  try {
    const result = await pool.query(query);
    if (result.rows.length > 0) {
      return {
        success: true,
        enabled: result.rows[0].relrowsecurity
      };
    }
    return {
      success: false,
      error: 'Table knowledge_nodes not found.'
    };
  } catch (err) {
    console.error('Error checking RLS status:', err);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Fetches the active policies on the knowledge_nodes table from pg_policy catalog.
 */
async function getRLSPolicies() {
  const query = `
    SELECT 
        polname AS name,
        pg_get_expr(polqual, polrelid) AS definition,
        polcmd AS command
    FROM 
        pg_policy
    WHERE 
        polrelid = 'knowledge_nodes'::regclass;
  `;
  try {
    const result = await pool.query(query);
    const policies = result.rows.map(row => {
      let cmd = 'ALL';
      if (row.command === 'r') cmd = 'SELECT';
      else if (row.command === 'a') cmd = 'INSERT';
      else if (row.command === 'w') cmd = 'UPDATE';
      else if (row.command === 'd') cmd = 'DELETE';
      
      return {
        name: row.name,
        definition: row.definition,
        command: cmd
      };
    });
    
    return {
      success: true,
      policies
    };
  } catch (err) {
    console.error('Error fetching RLS policies:', err);
    return {
      success: false,
      error: err.message
    };
  }
}

module.exports = {
  toggleRLS,
  checkRLSStatus,
  getRLSPolicies
};
