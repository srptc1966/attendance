import * as XLSX from 'xlsx';
import { escapeHtml } from './escapeHtml';
import { HOURS, normalizeDeptName, normalizeSection } from './studentUtils';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Computes per-student monthly attendance rows from detailedSessions & submittedSessions.
 */
export function buildMonthlyAttendanceData({
  department,
  year,
  section,
  month,
  calYear,
  students = [],
  detailedSessions = [],
  submittedSessions = []
}) {
  const normDept = normalizeDeptName(department);
  const monthPrefix = `${calYear}-${String(Number(month) + 1).padStart(2, '0')}-`;

  const classStudents = students
    .filter(s =>
      normalizeDeptName(s.department) === normDept &&
      s.year === year &&
      normalizeSection(s.section, normDept) === section
    )
    .sort((a, b) => String(a.regNo || a.reg_no || '').localeCompare(String(b.regNo || b.reg_no || '')));

  // Collect all recorded hour sessions for this class in the selected month
  const monthDetailed = detailedSessions.filter(s =>
    s.date &&
    String(s.date).startsWith(monthPrefix) &&
    normalizeDeptName(s.department) === normDept &&
    s.year === year &&
    normalizeSection(s.section, normDept) === section &&
    s.status !== 'Rejected'
  );

  const monthSummary = submittedSessions.filter(s =>
    s.date &&
    String(s.date).startsWith(monthPrefix) &&
    normalizeDeptName(s.department) === normDept &&
    s.year === year &&
    normalizeSection(s.section, normDept) === section &&
    s.status !== 'Rejected'
  );

  const parseAbsentees = (raw) => {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string' && raw.trim()) {
      try { return JSON.parse(raw); } catch { return []; }
    }
    return [];
  };

  // Deduplicate recorded (date, hour) slots
  const slotMap = new Map();
  monthSummary.forEach(s => {
    const hr = s.hour || 'Hour 1';
    const dStr = String(s.date).slice(0, 10);
    slotMap.set(`${dStr}|${hr}`, { date: dStr, hour: hr, absenteesSet: new Set() });
  });
  monthDetailed.forEach(s => {
    const hr = s.hour || 'Hour 1';
    const dStr = String(s.date).slice(0, 10);
    const list = parseAbsentees(s.absenteesList ?? s.absentees_list);
    slotMap.set(`${dStr}|${hr}`, {
      date: dStr,
      hour: hr,
      absenteesSet: new Set(list.map(a => a.regNo || a.reg_no))
    });
  });

  const slots = Array.from(slotMap.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return HOURS.indexOf(a.hour) - HOURS.indexOf(b.hour);
  });

  const uniqueDates = Array.from(new Set(slots.map(s => s.date))).sort();
  const totalHours = slots.length;

  const rows = classStudents.map((student, idx) => {
    let absentHours = 0;
    const dateBreakdown = {};

    uniqueDates.forEach(d => {
      const daySlots = slots.filter(sl => sl.date === d);
      const reg = student.regNo || student.reg_no;
      const absentHrs = daySlots
        .filter(sl => sl.absenteesSet.has(reg))
        .map(sl => `H${HOURS.indexOf(sl.hour) + 1}`);
      absentHours += absentHrs.length;
      dateBreakdown[d] = absentHrs.length === 0 ? 'P' : `A (${absentHrs.join(',')})`;
    });

    const presentHours = Math.max(0, totalHours - absentHours);
    const percentage = totalHours > 0 ? Math.round((presentHours / totalHours) * 100) : '-';

    return {
      sNo: idx + 1,
      regNo: student.regNo || student.reg_no,
      name: student.name,
      totalHours,
      presentHours,
      absentHours,
      percentage,
      dateBreakdown
    };
  });

  return {
    monthName: MONTH_NAMES[Number(month)] || '',
    calYear,
    department: normDept,
    year,
    section,
    totalHours,
    uniqueDates,
    rows
  };
}

export function downloadMonthlyExcel(params) {
  const report = buildMonthlyAttendanceData(params);
  if (report.rows.length === 0) return false;

  const sheetRows = report.rows.map(r => {
    const base = {
      'S.No': r.sNo,
      'Reg No': r.regNo,
      'Student Name': r.name
    };
    report.uniqueDates.forEach(d => {
      base[d] = r.dateBreakdown[d];
    });
    base['Total Hours'] = r.totalHours;
    base['Present Hours'] = r.presentHours;
    base['Absent Hours'] = r.absentHours;
    base['Attendance %'] = r.percentage === '-' ? '-' : `${r.percentage}%`;
    return base;
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, `${report.monthName.slice(0, 3)}_${report.calYear}`);

  const safeDept = report.department.replace(/[^a-zA-Z0-9]/g, '_');
  const safeYear = report.year.replace(/\s+/g, '');
  XLSX.writeFile(wb, `Monthly_Attendance_${safeDept}_${safeYear}_Sec${report.section}_${report.monthName}_${report.calYear}.xlsx`);
  return true;
}

export function downloadMonthlyWord(params) {
  const report = buildMonthlyAttendanceData(params);
  if (report.rows.length === 0) return false;

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Monthly Attendance Report</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 11pt; }
    .header { text-align: center; margin-bottom: 14px; }
    .header h1 { margin: 0; font-size: 16pt; color: #1e293b; }
    .header h2 { margin: 4px 0 0; font-size: 12pt; color: #334155; }
    .meta { margin-bottom: 12px; font-size: 10pt; color: #334155; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
    th { background-color: #f1f5f9; font-weight: bold; }
    .center { text-align: center; }
    .signatures { margin-top: 36px; width: 100%; }
    .signatures td { border: none; text-align: center; padding-top: 24px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Sri Ramakrishna Polytechnic College</h1>
    <h2>Monthly Attendance Report — ${escapeHtml(report.monthName)} ${escapeHtml(report.calYear)}</h2>
  </div>
  <div class="meta">
    <strong>Department:</strong> ${escapeHtml(report.department)} &nbsp;|&nbsp;
    <strong>Class:</strong> ${escapeHtml(report.year)} - Section ${escapeHtml(report.section)} &nbsp;|&nbsp;
    <strong>Total Hours Recorded:</strong> ${escapeHtml(report.totalHours)}
  </div>
  <table>
    <thead>
      <tr>
        <th class="center">S.No</th>
        <th>Reg No</th>
        <th>Student Name</th>
        ${report.uniqueDates.map(d => `<th class="center">${escapeHtml(d.slice(5))}</th>`).join('')}
        <th class="center">Total</th>
        <th class="center">Present</th>
        <th class="center">Absent</th>
        <th class="center">%</th>
      </tr>
    </thead>
    <tbody>
      ${report.rows.map(r => `
        <tr>
          <td class="center">${escapeHtml(r.sNo)}</td>
          <td>${escapeHtml(r.regNo)}</td>
          <td>${escapeHtml(r.name)}</td>
          ${report.uniqueDates.map(d => `<td class="center">${escapeHtml(r.dateBreakdown[d])}</td>`).join('')}
          <td class="center">${escapeHtml(r.totalHours)}</td>
          <td class="center">${escapeHtml(r.presentHours)}</td>
          <td class="center">${escapeHtml(r.absentHours)}</td>
          <td class="center"><strong>${r.percentage === '-' ? '-' : `${escapeHtml(r.percentage)}%`}</strong></td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  <table class="signatures">
    <tr>
      <td>Class Advisor / Faculty</td>
      <td>HOD</td>
      <td>Principal</td>
    </tr>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeDept = report.department.replace(/[^a-zA-Z0-9]/g, '_');
  const safeYear = report.year.replace(/\s+/g, '');
  a.download = `Monthly_Attendance_${safeDept}_${safeYear}_Sec${report.section}_${report.monthName}_${report.calYear}.doc`;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}
