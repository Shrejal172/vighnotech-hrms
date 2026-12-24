const Employee = require('../models/Employee');

/**
 * Generates a unique employee ID in format EMPYYXXXX (e.g. EMP260001).
 */
async function generateUniqueEmployeeId() {
  const year = new Date().getFullYear().toString().slice(-2);
  const prefix = `EMP${year}`;

  const latest = await Employee.findOne({ employeeId: new RegExp(`^${prefix}\\d+$`) })
    .sort({ employeeId: -1 })
    .select('employeeId')
    .lean();

  let seq = 1;
  if (latest && latest.employeeId) {
    const num = parseInt(latest.employeeId.slice(prefix.length), 10);
    if (!Number.isNaN(num)) {
      seq = num + 1;
    }
  }

  for (let attempt = 0; attempt < 20; attempt++) {
    const candidateId = `${prefix}${String(seq + attempt).padStart(4, '0')}`;
    const exists = await Employee.exists({ employeeId: candidateId });
    if (!exists) return candidateId;
  }

  return `${prefix}${Date.now().toString().slice(-5)}`;
}

module.exports = { generateUniqueEmployeeId };
