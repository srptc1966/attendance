export const HOURS = [
  'Hour 1',
  'Hour 2',
  'Hour 3',
  'Hour 4',
  'Hour 5',
  'Hour 6',
  'Hour 7',
  'Hour 8',
];

export const DEPARTMENTS = [
  'Mechanical',
  'Automobile',
  'Civil',
  'Electrical and Electronic',
  'Electronics and Communication',
  'Computer',
  'Communication and Computer Networking',
];

const DEPT_MAP = {
  'mech': 'Mechanical',
  'mechanical': 'Mechanical',
  'mechanical engineering': 'Mechanical',
  'auto': 'Automobile',
  'automobile': 'Automobile',
  'automobile engineering': 'Automobile',
  'civil': 'Civil',
  'civil engineering': 'Civil',
  'eee': 'Electrical and Electronic',
  'electrical': 'Electrical and Electronic',
  'electrical and electronic': 'Electrical and Electronic',
  'electrical and electronics': 'Electrical and Electronic',
  'electrical & electronic': 'Electrical and Electronic',
  'electrical & electronics': 'Electrical and Electronic',
  'ece': 'Electronics and Communication',
  'electronics': 'Electronics and Communication',
  'electronics and communication': 'Electronics and Communication',
  'electronics & communication': 'Electronics and Communication',
  'computer': 'Computer',
  'cse': 'Computer',
  'cs': 'Computer',
  'computer science': 'Computer',
  'ccn': 'Communication and Computer Networking',
  'communication and computer networking': 'Communication and Computer Networking',
  'networking': 'Communication and Computer Networking',
};

export const normalizeDeptName = (rawDept, fallbackDept = 'Mechanical') => {
  if (!rawDept) return fallbackDept;
  const clean = String(rawDept).trim().toLowerCase();

  if (DEPT_MAP[clean]) return DEPT_MAP[clean];

  for (const [key, val] of Object.entries(DEPT_MAP)) {
    if (clean.includes(key)) return val;
  }

  const match = DEPARTMENTS.find(d => d.toLowerCase() === clean);
  if (match) return match;

  return fallbackDept;
};

export const normalizeSection = (rawSec, dept = '', defaultSec = '') => {
  const cleanDept = normalizeDeptName(dept, dept);
  if (cleanDept === 'Computer') {
    if (!rawSec) return defaultSec || 'A';
    const s = String(rawSec).trim().toUpperCase();
    if (s === 'B' || s === 'SEC B' || s === 'SECTION B' || s.includes('SEC-B') || s.includes('SEC B')) return 'B';
    if (s === 'A' || s === 'SEC A' || s === 'SECTION A' || s.includes('SEC-A') || s.includes('SEC A')) return 'A';
    if (/^B$/i.test(s) || /B/i.test(s)) return 'B';
    if (/^A$/i.test(s) || /A/i.test(s)) return 'A';
    return defaultSec || 'A';
  }
  return defaultSec || 'Single';
};

export const getDeptCode = (dept) => {
  const cleanDept = normalizeDeptName(dept, dept);
  if (cleanDept === 'Computer') return 'COMP';
  if (cleanDept === 'Mechanical') return 'MECH';
  if (cleanDept === 'Automobile') return 'AUTO';
  if (cleanDept === 'Civil') return 'CIVIL';
  if (cleanDept === 'Electrical and Electronic') return 'EEE';
  if (cleanDept === 'Electronics and Communication') return 'ECE';
  if (cleanDept === 'Communication and Computer Networking') return 'CCN';
  return '';
};
