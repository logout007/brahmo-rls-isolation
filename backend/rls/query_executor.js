const { Pool } = require('pg');
const { getSimulatedClaims } = require('./jwt_simulator');

// Initialize Connection Pool
// It will attempt to read from DATABASE_URL in .env
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('supabase') 
    ? { rejectUnauthorized: false } 
    : false // Support local postgres without SSL easily
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle pg client', err);
});

/**
 * Executes a query as a specific user.
 * Wraps the execution in a transaction and runs set_config for the claims first.
 */
async function executeAsUser(userId, sqlQuery) {
  const client = await pool.connect();
  const claims = getSimulatedClaims(userId);

  try {
    await client.query('BEGIN');

    // Set config variables for the current transaction
    await client.query("SELECT set_config('app.current_org_id', $1, true)", [claims.org_id]);
    await client.query("SELECT set_config('app.current_role', $1, true)", [claims.role]);
    await client.query("SELECT set_config('app.current_department', $1, true)", [claims.department || '']);
    await client.query("SELECT set_config('app.current_ceiling', $1, true)", [claims.ceiling]);
    await client.query("SELECT set_config('app.current_clearance', $1, true)", [claims.clearance || '']);

    // Run the actual user query
    const result = await client.query(sqlQuery);
    
    await client.query('COMMIT');
    return {
      success: true,
      rows: result.rows,
      rowCount: result.rowCount,
      fields: result.fields ? result.fields.map(f => f.name) : []
    };
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`Error executing query as user ${userId}:`, err);
    return {
      success: false,
      error: err.message
    };
  } finally {
    client.release();
  }
}

/**
 * Runs EXPLAIN ANALYZE on a query as a specific user to demonstrate index usage.
 */
async function explainAsUser(userId, sqlQuery) {
  // Format query for explain plan
  const cleanQuery = sqlQuery.trim().replace(/;$/, '');
  const explainQuery = `EXPLAIN (ANALYZE, COSTS, VERBOSE, BUFFERS) ${cleanQuery}`;
  
  const client = await pool.connect();
  const claims = getSimulatedClaims(userId);

  try {
    await client.query('BEGIN');

    await client.query("SELECT set_config('app.current_org_id', $1, true)", [claims.org_id]);
    await client.query("SELECT set_config('app.current_role', $1, true)", [claims.role]);
    await client.query("SELECT set_config('app.current_department', $1, true)", [claims.department || '']);
    await client.query("SELECT set_config('app.current_ceiling', $1, true)", [claims.ceiling]);
    await client.query("SELECT set_config('app.current_clearance', $1, true)", [claims.clearance || '']);

    const result = await client.query(explainQuery);
    
    await client.query('COMMIT');
    
    const planLines = result.rows.map(row => row['QUERY PLAN']).join('\n');
    return {
      success: true,
      plan: planLines
    };
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`Error explaining query as user ${userId}:`, err);
    return {
      success: false,
      error: err.message
    };
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  executeAsUser,
  explainAsUser
};
