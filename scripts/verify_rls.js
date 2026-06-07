require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Client } = require('pg');
const { getSimulatedClaims } = require('../backend/rls/jwt_simulator');

async function verifyUser(client, userId) {
  const claims = getSimulatedClaims(userId);
  
  await client.query('BEGIN');
  
  // Set claims
  await client.query("SELECT set_config('app.current_org_id', $1, true)", [claims.org_id]);
  await client.query("SELECT set_config('app.current_role', $1, true)", [claims.role]);
  await client.query("SELECT set_config('app.current_department', $1, true)", [claims.department || '']);
  await client.query("SELECT set_config('app.current_ceiling', $1, true)", [claims.ceiling]);
  await client.query("SELECT set_config('app.current_clearance', $1, true)", [claims.clearance || '']);
  
  // Run select query
  const res = await client.query('SELECT * FROM knowledge_nodes;');
  await client.query('COMMIT');
  
  return res.rows;
}

async function run() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is not set in .env');
    process.exit(1);
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes('supabase') ? { rejectUnauthorized: false } : false
  });

  try {
    await client.connect();
    console.log('Successfully connected to database.');

    // 1. Check RLS is enabled
    const rlsRes = await client.query(`
      SELECT relrowsecurity 
      FROM pg_class 
      WHERE oid = 'knowledge_nodes'::regclass;
    `);
    
    if (rlsRes.rows.length === 0) {
      console.log('Error: Table knowledge_nodes does not exist.');
      process.exit(1);
    }
    
    const isRlsEnabled = rlsRes.rows[0].relrowsecurity;
    console.log(`RLS Status on knowledge_nodes: ${isRlsEnabled ? 'ENABLED' : 'DISABLED'}`);
    
    if (!isRlsEnabled) {
      console.log('Enabling RLS...');
      await client.query('ALTER TABLE knowledge_nodes ENABLE ROW LEVEL SECURITY;');
      console.log('RLS enabled.');
    }

    // 2. Run verification for 5 core users
    const testCases = [
      { id: 'priya', name: 'Nurse Priya', expected: 28 },
      { id: 'vikram', name: 'Dr. Vikram', expected: 74 },
      { id: 'suresh', name: 'Admin Suresh', expected: 298 },
      { id: 'ananya', name: 'Dr. Ananya', expected: 45 },
      { id: 'cc_dr', name: 'City Clinic Dr.', expected: 18 }
    ];

    console.log('\n--- VERIFYING USER COUNTS ---');
    let allPassed = true;

    for (const testCase of testCases) {
      const rows = await verifyUser(client, testCase.id);
      const passed = rows.length === testCase.expected;
      console.log(`${testCase.name}:`);
      console.log(`  Expected: ${testCase.expected} nodes`);
      console.log(`  Received: ${rows.length} nodes`);
      console.log(`  Status:   ${passed ? '✅ PASSED' : '❌ FAILED'}`);
      
      if (!passed) {
        allPassed = false;
        // Let's print out some sample row IDs to help debug
        console.log(`  Sample node IDs returned: ${rows.slice(0, 5).map(r => r.id).join(', ')}...`);
      }
    }

    // 3. Verify Silent Exclusion
    console.log('\n--- VERIFYING SILENT EXCLUSION ---');
    const priyaRows = await verifyUser(client, 'priya');
    // Ensure no error messages or restricted counts are in the data payload
    const metadataLeaks = priyaRows.some(row => row.id.includes('restricted') || row.title.includes('restricted'));
    if (!metadataLeaks) {
      console.log('Silent Exclusion check: ✅ PASSED (No restricted counts or placeholders leaked in rows)');
    } else {
      console.log('Silent Exclusion check: ❌ FAILED (Metadata leaked in rows)');
      allPassed = false;
    }

    // 4. Verify Zone 2 Bypass
    console.log('\n--- VERIFYING ZONE 2 GLOBAL BYPASS ---');
    // S-G01 is a Zone 2 global node with level 3, department null
    // Priya has ortho dept and ceiling 10, so she shouldn't see it (due to ceiling 3 < 10)
    // Vikram has ortho dept and ceiling 4 (bypassed as HOD), so he SHOULD see it
    const vikramRows = await verifyUser(client, 'vikram');
    const hasSG01 = vikramRows.some(r => r.id === 'S-G01');
    const hasSG05 = vikramRows.some(r => r.id === 'S-G05'); // Tagged MNPI, Vikram should NOT see it

    console.log(`Dr. Vikram sees S-G01 (Global Code L3): ${hasSG01 ? 'Yes (Correct)' : 'No (Incorrect)'}`);
    console.log(`Dr. Vikram sees S-G05 (Global MNPI L1): ${hasSG05 ? 'Yes (Incorrect - compliance violation)' : 'No (Correct - compliance enforced)'}`);

    if (hasSG01 && !hasSG05) {
      console.log('Zone 2 policy check: ✅ PASSED');
    } else {
      console.log('Zone 2 policy check: ❌ FAILED');
      allPassed = false;
    }

    console.log(`\nOVERALL RLS VERIFICATION: ${allPassed ? '🎉 ALL TESTS PASSED' : '⚠️ SOME TESTS FAILED'}`);

  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    await client.end();
  }
}

run();
