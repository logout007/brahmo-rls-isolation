// JWT Simulator definitions for simulated users
const userProfiles = {
  priya: {
    id: 'priya',
    name: 'Nurse Priya',
    role: 'VIEWER',
    org_id: 'supra',
    department: 'ortho',
    ceiling: '10',
    clearance: '' // No clearance
  },
  vikram: {
    id: 'vikram',
    name: 'Dr. Vikram',
    role: 'HOD',
    org_id: 'supra',
    department: 'ortho',
    ceiling: '4',
    clearance: '' // No clearance
  },
  suresh: {
    id: 'suresh',
    name: 'Admin Suresh',
    role: 'ADMIN',
    org_id: 'supra',
    department: 'admin',
    ceiling: '1',
    clearance: 'MNPI,CONFIDENTIAL'
  },
  ananya: {
    id: 'ananya',
    name: 'Dr. Ananya',
    role: 'EDITOR',
    org_id: 'supra',
    department: 'medicine',
    ceiling: '8',
    clearance: '' // No clearance
  },
  cc_dr: {
    id: 'cc_dr',
    name: 'City Clinic Dr.',
    role: 'EDITOR',
    org_id: 'city_clinic',
    department: 'medicine',
    ceiling: '8',
    clearance: '' // No clearance
  },
  // Surprise User from Assessment 7 Instructions
  ravi: {
    id: 'ravi',
    name: 'Pharmacist Ravi',
    role: 'VIEWER',
    org_id: 'supra',
    department: 'pharmacy',
    ceiling: '12',
    clearance: 'CONTROLLED_SUBSTANCE'
  }
};

/**
 * Simulates generating JWT claims for a given user profile.
 * Returns the claims object.
 */
function getSimulatedClaims(userId) {
  const user = userProfiles[userId.toLowerCase()];
  if (!user) {
    throw new Error(`User profile '${userId}' not found.`);
  }
  return {
    org_id: user.org_id,
    role: user.role,
    department: nodeDeptValue(user.department),
    ceiling: user.ceiling,
    clearance: user.clearance
  };
}

// Convert "null" or empty string to actual null if needed, or maintain consistency
function nodeDeptValue(dept) {
  return dept === 'admin' ? null : dept; // Admin represents hospital-wide
}

module.exports = {
  userProfiles,
  getSimulatedClaims
};
