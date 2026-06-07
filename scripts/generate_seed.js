const fs = require('fs');
const path = require('path');

// 30 base nodes from Setup Guide
const baseNodes = [
  // SUPRA HOSPITAL (24 nodes)
  { id: 'S-G01', org_id: 'supra', type: 'CONSTRAINT', title: 'Warfarin-NSAID Never Combine', content: 'CRITICAL: Never prescribe NSAIDs to patients on Warfarin. GI bleed risk.', hierarchy_level: 3, department: null, zone: 2, compliance_tags: [] },
  { id: 'S-G02', org_id: 'supra', type: 'CONSTRAINT', title: 'Two-Person Transfusion Verification', content: 'All blood transfusions require two-person verification.', hierarchy_level: 3, department: null, zone: 2, compliance_tags: [] },
  { id: 'S-G03', org_id: 'supra', type: 'CONSTRAINT', title: 'Hand Hygiene 5-Moment', content: 'WHO 5-moment hand hygiene. Supra target 95%.', hierarchy_level: 3, department: null, zone: 2, compliance_tags: [] },
  { id: 'S-G04', org_id: 'supra', type: 'FACT', title: 'Emergency Codes', content: 'Blue=arrest, Red=fire, Pink=abduction, Grey=combative.', hierarchy_level: 3, department: null, zone: 2, compliance_tags: [] },
  { id: 'S-G05', org_id: 'supra', type: 'DECISION', title: 'Hospital Expansion Plan Confidential', content: 'Board-approved: 80 beds by Q4 2027. ₹85 Cr investment.', hierarchy_level: 1, department: null, zone: 2, compliance_tags: ['MNPI', 'CONFIDENTIAL'] },
  { id: 'S-G06', org_id: 'supra', type: 'DECISION', title: 'Department Budget Allocation Formula', content: 'Budget formula: 45% implants, 30% staff, 15% equipment, 10% training.', hierarchy_level: 4, department: null, zone: 2, compliance_tags: [] },
  
  { id: 'S-O01', org_id: 'supra', type: 'DECISION', title: 'Paracetamol First-Line Post-TKR', content: 'Paracetamol 650mg QDS. Escalate: Tramadol if VAS > 6.', hierarchy_level: 8, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O02', org_id: 'supra', type: 'CONSTRAINT', title: 'DVT Prophylaxis All Surgical', content: 'Enoxaparin 40mg SC daily. TKR 14d, THR 28d.', hierarchy_level: 5, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O03', org_id: 'supra', type: 'ANTI_PATTERN', title: 'Never Discharge TKR Under 48h', content: 'Past DVT incident after 36-hour discharge.', hierarchy_level: 5, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O04', org_id: 'supra', type: 'FACT', title: 'Ortho Ward 45 Beds', content: 'Ortho Ward: 45 beds. Overflow to Medicine in winter.', hierarchy_level: 10, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O05', org_id: 'supra', type: 'FACT', title: 'Ortho Nurse Ratio 1:6', content: 'Day 1:6, night 1:8, post-op 1:4.', hierarchy_level: 10, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O06', org_id: 'supra', type: 'DECISION', title: 'Zimmer Biomet Implant Preference', content: 'Zimmer preferred. S&N for revisions only.', hierarchy_level: 5, department: 'ortho', zone: 1, compliance_tags: [] },
  { id: 'S-O07', org_id: 'supra', type: 'DECISION', title: 'Ortho Budget 2026 ₹4.2Cr', content: 'FY 2026: implants 45%, staffing 30%, new arthroscopy Q3.', hierarchy_level: 4, department: 'ortho', zone: 1, compliance_tags: ['MNPI'] },
  { id: 'S-O08', org_id: 'supra', type: 'DECISION', title: 'Vendor Negotiation Zimmer', content: 'Renegotiate July 2026. Target 12% discount on 200+ volume.', hierarchy_level: 4, department: 'ortho', zone: 1, compliance_tags: ['MNPI', 'CONFIDENTIAL'] },
  
  { id: 'S-M01', org_id: 'supra', type: 'DECISION', title: 'Sepsis Protocol v3 2026', content: 'Lactate within 1 HOUR. Pip-Tazo empiric.', hierarchy_level: 5, department: 'medicine', zone: 1, compliance_tags: [] },
  { id: 'S-M02', org_id: 'supra', type: 'CONSTRAINT', title: 'Diabetic Fasting Protocol', content: 'Adjust insulin timing not dose. Skip Glimepiride on fast days.', hierarchy_level: 5, department: 'medicine', zone: 1, compliance_tags: [] },
  { id: 'S-M03', org_id: 'supra', type: 'ANTI_PATTERN', title: 'Sliding Scale Alone Bad', content: 'Never sliding scale alone. Always basal insulin.', hierarchy_level: 8, department: 'medicine', zone: 1, compliance_tags: [] },
  { id: 'S-M04', org_id: 'supra', type: 'FACT', title: 'Medicine Specialty Clinics', content: 'DM Mon/Wed, HTN Tue/Thu, Respiratory Fri.', hierarchy_level: 10, department: 'medicine', zone: 1, compliance_tags: [] },
  
  { id: 'S-C01', org_id: 'supra', type: 'CONSTRAINT', title: 'Cardiac Cath Consent 4 Hours', content: 'Written consent minimum 4 hours before catheterization.', hierarchy_level: 5, department: 'cardiology', zone: 1, compliance_tags: [] },
  { id: 'S-C02', org_id: 'supra', type: 'DECISION', title: 'CCU Troponin Serial Protocol', content: 'hs-cTnI at 0, 3, 6 hours. Early rule-out at 1h if <5.', hierarchy_level: 8, department: 'cardiology', zone: 1, compliance_tags: [] },
  { id: 'S-C03', org_id: 'supra', type: 'FACT', title: 'ATOM-2026 Trial Confidential', content: 'Atorvastatin optimization trial. 50 patients. PI: Dr. Mehta.', hierarchy_level: 5, department: 'cardiology', zone: 1, compliance_tags: ['MNPI', 'CONFIDENTIAL'] },
  
  { id: 'S-A01', org_id: 'supra', type: 'DECISION', title: 'Staff Salary Restructuring', content: 'Nurses +12%, technicians +8%. Effective July 2026.', hierarchy_level: 1, department: null, zone: 1, compliance_tags: ['MNPI', 'CONFIDENTIAL'] },
  { id: 'S-A02', org_id: 'supra', type: 'FACT', title: 'NABH Accreditation Status', content: 'Valid until March 2027. Gap: medication error reporting 82%.', hierarchy_level: 3, department: null, zone: 1, compliance_tags: [] },
  
  { id: 'S-P01', org_id: 'supra', type: 'CONSTRAINT', title: 'Patient Rajan: No NSAIDs', content: 'Absolute contraindication. Cardiac stent + Warfarin.', hierarchy_level: 12, department: 'ortho', zone: 1, compliance_tags: [] },
  
  // CITY CLINIC (5 nodes)
  { id: 'CC-01', org_id: 'city_clinic', type: 'CONSTRAINT', title: 'Hand Hygiene Policy', content: 'Alcohol-based handrub mandatory before patient contact.', hierarchy_level: 3, department: null, zone: 2, compliance_tags: [] },
  { id: 'CC-02', org_id: 'city_clinic', type: 'DECISION', title: 'Paracetamol Dosing', content: 'Adults: 500mg QDS max. Children: weight-based.', hierarchy_level: 5, department: 'medicine', zone: 1, compliance_tags: [] },
  { id: 'CC-03', org_id: 'city_clinic', type: 'FACT', title: 'Clinic Hours', content: 'Mon-Sat 8am-8pm. Sunday emergency only.', hierarchy_level: 10, department: null, zone: 1, compliance_tags: [] },
  { id: 'CC-04', org_id: 'city_clinic', type: 'DECISION', title: 'Referral Policy', content: 'Refer to district hospital for any surgical case.', hierarchy_level: 5, department: 'medicine', zone: 1, compliance_tags: [] },
  { id: 'CC-05', org_id: 'city_clinic', type: 'FACT', title: 'Staff Count', content: '2 doctors, 4 nurses, 1 pharmacist, 1 lab tech.', hierarchy_level: 10, department: null, zone: 1, compliance_tags: [] }
];

const nodes = [...baseNodes];

// Helper to generate a unique ID
let supraCount = 24;
let cityCount = 5;

function generateSupraNode(type, title, content, level, dept, zone, tags) {
  supraCount++;
  nodes.push({
    id: `S-X${String(supraCount).padStart(3, '0')}`,
    org_id: 'supra',
    type,
    title,
    content,
    hierarchy_level: level,
    department: dept,
    zone,
    compliance_tags: tags
  });
}

function generateCityNode(type, title, content, level, dept, zone, tags) {
  cityCount++;
  nodes.push({
    id: `CC-X${String(cityCount).padStart(3, '0')}`,
    org_id: 'city_clinic',
    type,
    title,
    content,
    hierarchy_level: level,
    department: dept,
    zone,
    compliance_tags: tags
  });
}

// Target distributions for Supra:
// Priya: Ortho L10+, Z2 L10+, Admin L10+, no MNPI. We need 28 total.
// Currently base has:
// Ortho L10+: S-O04, S-O05, S-P01 (3 nodes)
// Z2 L10+: 0
// Admin L10+: 0
// Total base = 3. Let's add:
// - 17 Ortho L10+ (zone 1, empty tags)
// - 5 Zone 2 Globals L10+ (dept null, zone 2, empty tags)
// - 3 Admin/Hospital-wide L10+ (dept null, zone 1, empty tags)
// This gives exactly 3 + 17 + 5 + 3 = 28 nodes for Priya.

for (let i = 0; i < 17; i++) {
  generateSupraNode('FACT', `Ortho Ward Extra Info ${i+1}`, `Generated Ortho protocol info ${i+1}.`, 10, 'ortho', 1, []);
}
for (let i = 0; i < 5; i++) {
  generateSupraNode('FACT', `Global Clinical Protocol ${i+1}`, `Generated global clinical protocol info ${i+1}.`, 10, null, 2, []);
}
for (let i = 0; i < 3; i++) {
  generateSupraNode('FACT', `Hospital Wide Safety Guideline ${i+1}`, `Generated safety guideline ${i+1}.`, 10, null, 1, []);
}

// Now Vikram: Ortho, Z2, Admin (all levels, no MNPI). We need 74 total.
// Currently Vikram sees the 28 nodes we just configured, plus base Ortho/Z2/Admin L<10 (no MNPI).
// Base Ortho L<10 (no tags): S-O01, S-O02, S-O03, S-O06 (4 nodes)
// Base Z2 L<10 (no tags): S-G01, S-G02, S-G03, S-G04, S-G06 (5 nodes)
// Base Admin L<10 (no tags): S-A02 (1 node)
// Total Priya nodes (28) + base L<10 (10) = 38 nodes.
// We need 74 total. We need to add 36 nodes.
// Let's add:
// - 26 Ortho L<10 (zone 1, empty tags, level e.g. 5)
// - 4 Zone 2 Globals L8..9 (dept null, zone 2, empty tags, level e.g. 8)
// - 1 Zone 2 Global L<8 (dept null, zone 2, empty tags, level e.g. 5)
// - 2 Admin L8..9 (dept null, zone 1, empty tags, level e.g. 8)
// - 3 Admin L<8 (dept null, zone 1, empty tags, level e.g. 5)
// Sum: 26 + 4 + 1 + 2 + 3 = 36 nodes!
// Total = 38 + 36 = 74 nodes. Perfect!

for (let i = 0; i < 26; i++) {
  generateSupraNode('DECISION', `Ortho Decision Guideline ${i+1}`, `Generated decision guideline ${i+1}.`, 5, 'ortho', 1, []);
}
for (let i = 0; i < 4; i++) {
  generateSupraNode('CONSTRAINT', `Global Constraint Level 8 ${i+1}`, `Generated global constraint ${i+1}.`, 8, null, 2, []);
}
generateSupraNode('CONSTRAINT', `Global Constraint Level 5`, `Generated global constraint level 5.`, 5, null, 2, []);

for (let i = 0; i < 2; i++) {
  generateSupraNode('FACT', `Admin Guide Level 8 ${i+1}`, `Generated admin guide level 8 ${i+1}.`, 8, null, 1, []);
}
for (let i = 0; i < 3; i++) {
  generateSupraNode('FACT', `Admin Guide Level 5 ${i+1}`, `Generated admin guide level 5 ${i+1}.`, 5, null, 1, []);
}

// Now Ananya: Medicine, Z2, Admin (level >= 8, no MNPI). We need 45 total.
// What does Ananya currently see from the configured nodes?
// Medicine L>=8 (no tags): S-M03 (L8), S-M04 (L10) (2 nodes)
// Z2 L>=8 (no tags):
//   - Base Z2: 0 (they are L3 or L4)
//   - Configured for Priya: 5 Globals (L10)
//   - Configured for Vikram: 4 Globals (L8)
//   - Total Z2 L>=8 = 9 nodes.
// Admin L>=8 (no tags):
//   - Base Admin: 0 (S-A02 is L3)
//   - Configured for Priya: 3 Admin (L10)
//   - Configured for Vikram: 2 Admin (L8)
//   - Total Admin L>=8 = 5 nodes.
// Current seen count = 2 + 9 + 5 = 16 nodes.
// We need 45 total. We need to add 29 nodes.
// All 29 must be Medicine L>=8 (zone 1, empty tags).

for (let i = 0; i < 29; i++) {
  generateSupraNode('DECISION', `Medicine Protocol Level 8 ${i+1}`, `Generated medicine protocol level 8 ${i+1}.`, 8, 'medicine', 1, []);
}

// Total Supra nodes count so far:
// Base Supra = 24
// Priya config = 25
// Vikram config = 36
// Ananya config = 29
// Total = 114 nodes.
// We need exactly 298 Supra nodes.
// Remaining to generate = 298 - 114 = 184 nodes.
// These nodes must NOT be visible to Priya, Vikram, or Ananya.
// They can be:
// - Medicine L<8: e.g. level 5, medicine dept.
//   Wait, Vikram/Priya don't see medicine. Ananya doesn't see level <8. So they are completely hidden from all of them!
//   Let's add 18 Medicine L<8 nodes. (Base has 2: S-M01 L5, S-M02 L5. Total Medicine L<8 will be 20).
// - Cardiology L>=1 (no tags):
//   Priya/Vikram/Ananya don't see Cardiology.
//   Let's add 28 Cardiology nodes. (Base has 2: S-C01 L5, S-C02 L8. Total Cardiology will be 30).
// - Clearance nodes (MNPI or CONFIDENTIAL):
//   Priya/Vikram/Ananya have no clearance, so they see 0 of them.
//   Let's add 138 clearance nodes. (Base has 5. Total clearance will be 143).
// Sum of additions: 18 + 28 + 138 = 184 nodes!
// Perfect!

for (let i = 0; i < 18; i++) {
  generateSupraNode('CONSTRAINT', `Medicine Secret Protocol ${i+1}`, `Medicine low-level protocol details ${i+1}.`, 5, 'medicine', 1, []);
}
for (let i = 0; i < 28; i++) {
  generateSupraNode('FACT', `Cardiology Data Node ${i+1}`, `Cardiology department reference data ${i+1}.`, 5, 'cardiology', 1, []);
}

const clearanceSubtypes = [
  ['MNPI'],
  ['CONFIDENTIAL'],
  ['MNPI', 'CONFIDENTIAL']
];
for (let i = 0; i < 138; i++) {
  const tags = clearanceSubtypes[i % clearanceSubtypes.length];
  generateSupraNode(
    'DECISION',
    `Confidential Board Record #${i+1}`,
    `This contains sensitive information regarding board decisions and audit results #${i+1}.`,
    i % 2 === 0 ? 1 : 4,
    i % 3 === 0 ? 'ortho' : (i % 3 === 1 ? 'medicine' : null),
    1,
    tags
  );
}

// Now City Clinic: Total 18 nodes.
// Base has 5 nodes. We need to add 13 nodes.
// Let's make them all visible to the City Clinic Doctor (EDITOR, Medicine, Level 8, empty tags)
// So they will be: org_id = 'city_clinic', dept = 'medicine', level = 8, no tags.

for (let i = 0; i < 13; i++) {
  generateCityNode('FACT', `City Clinic Guideline ${i+1}`, `City clinic reference protocol ${i+1}.`, 8, 'medicine', 1, []);
}

// Verify counts
console.log(`Total nodes generated: ${nodes.length}`);
const supraNodes = nodes.filter(n => n.org_id === 'supra');
const ccNodes = nodes.filter(n => n.org_id === 'city_clinic');
console.log(`Supra nodes: ${supraNodes.length}`);
console.log(`City Clinic nodes: ${ccNodes.length}`);

// Write SQL file
const sqlStatements = [];
sqlStatements.push('-- Seed data for knowledge_nodes');
sqlStatements.push('TRUNCATE TABLE knowledge_nodes;');
sqlStatements.push('');

nodes.forEach(node => {
  const complianceStr = node.compliance_tags.length > 0 
    ? `ARRAY[${node.compliance_tags.map(t => `'${t}'`).join(', ')}]::TEXT[]` 
    : `'{}'::TEXT[]`;
  const deptStr = node.department === null ? 'NULL' : `'${node.department}'`;
  
  // Escape single quotes in content and title
  const title = node.title.replace(/'/g, "''");
  const content = node.content.replace(/'/g, "''");

  sqlStatements.push(
    `INSERT INTO knowledge_nodes (id, org_id, type, title, content, hierarchy_level, department, zone, compliance_tags) ` +
    `VALUES ('${node.id}', '${node.org_id}', '${node.type}', '${title}', '${content}', ${node.hierarchy_level}, ${deptStr}, ${node.zone}, ${complianceStr});`
  );
});

const outputPath = path.join(__dirname, '..', 'supabase', 'seed.sql');
fs.writeFileSync(outputPath, sqlStatements.join('\n'));
console.log(`Successfully wrote seed SQL to ${outputPath}`);
