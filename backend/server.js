require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { userProfiles } = require('./rls/jwt_simulator');
const { executeAsUser, explainAsUser } = require('./rls/query_executor');
const { toggleRLS, checkRLSStatus, getRLSPolicies } = require('./rls/rls_manager');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Endpoint 1: Get User Profiles
app.get('/api/users', (req, res) => {
  res.json({
    success: true,
    users: Object.values(userProfiles)
  });
});

// Endpoint 2: Execute query as a user
app.post('/api/query', async (req, res) => {
  const { userId, sql } = req.body;
  if (!userId || !sql) {
    return res.status(400).json({ success: false, error: 'userId and sql are required' });
  }

  const result = await executeAsUser(userId, sql);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Endpoint 3: Explain query as a user
app.post('/api/explain', async (req, res) => {
  const { userId, sql } = req.body;
  if (!userId || !sql) {
    return res.status(400).json({ success: false, error: 'userId and sql are required' });
  }

  const result = await explainAsUser(userId, sql);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Endpoint 4: Get RLS Status
app.get('/api/rls/status', async (req, res) => {
  const result = await checkRLSStatus();
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Endpoint 5: Toggle RLS
app.post('/api/rls/toggle', async (req, res) => {
  const { enable } = req.body;
  if (enable === undefined) {
    return res.status(400).json({ success: false, error: 'enable (boolean) is required' });
  }

  const result = await toggleRLS(enable);
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Endpoint 6: Get RLS Policies SQL definitions
app.get('/api/rls/policies', async (req, res) => {
  const result = await getRLSPolicies();
  if (result.success) {
    res.json(result);
  } else {
    res.status(500).json(result);
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Express Backend running on port ${PORT}`);
});
