import React, { useState, useContext, useMemo } from 'react';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { FileSpreadsheet, FileText, Calendar } from 'lucide-react';
import { DEPARTMENTS, normalizeDeptName } from '../../utils/studentUtils';
import { buildMonthlyAttendanceData, downloadMonthlyExcel, downloadMonthlyWord } from '../../utils/exportMonthlyAttendance';
import { supabase } from '../../lib/supabase';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const MonthlyReportCard = ({ allowAllDepartments = false, compact = false }) => {
  const { auth, students, detailedSessions, attendance, showToast } = useContext(AppContext);

  const userDept = auth.user?.department;
  const canPickDept = allowAllDepartments || !userDept || userDept === 'All';
  const defaultDept = canPickDept ? DEPARTMENTS[0] : normalizeDeptName(userDept, DEPARTMENTS[0]);

  const [department, setDepartment] = useState(defaultDept);
  const [year, setYear] = useState('1st Year');
  const isComputer = normalizeDeptName(department) === 'Computer';
  const [section, setSection] = useState(isComputer ? 'A' : 'Single');
  const [month, setMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(String(new Date().getFullYear()));
  const [isExporting, setIsExporting] = useState(false);

  const handleDeptChange = (newDept) => {
    setDepartment(newDept);
    setSection(normalizeDeptName(newDept) === 'Computer' ? 'A' : 'Single');
  };

  const preview = useMemo(() => {
    return buildMonthlyAttendanceData({
      department,
      year,
      section,
      month,
      calYear,
      students,
      detailedSessions,
      submittedSessions: attendance?.submittedSessions || []
    });
  }, [department, year, section, month, calYear, students, detailedSessions, attendance]);

  const handleDownload = async (type) => {
    if (preview.rows.length === 0) {
      showToast('No students found for the selected class.', 'error');
      return;
    }

    setIsExporting(true);
    let liveStudents = students;
    let liveDetailed = detailedSessions;
    let liveSubmitted = attendance?.submittedSessions || [];

    try {
      const [studRes, detRes, attRes] = await Promise.allSettled([
        supabase.from('students').select('*'),
        supabase.from('detailed_sessions').select('*'),
        supabase.from('attendance_sessions').select('*')
      ]);

      if (studRes.status === 'fulfilled' && studRes.value.data) {
        liveStudents = studRes.value.data;
      }
      if (detRes.status === 'fulfilled' && detRes.value.data) {
        liveDetailed = detRes.value.data;
      }
      if (attRes.status === 'fulfilled' && attRes.value.data) {
        liveSubmitted = attRes.value.data;
      }
    } catch {
      // Fall back to in-memory context data if network query fails
    }

    const params = {
      department,
      year,
      section,
      month,
      calYear,
      students: liveStudents,
      detailedSessions: liveDetailed,
      submittedSessions: liveSubmitted
    };

    const ok = type === 'excel'
      ? downloadMonthlyExcel(params)
      : downloadMonthlyWord(params);

    setIsExporting(false);
    if (ok) {
      showToast(`Monthly ${type === 'excel' ? 'Excel' : 'Word'} report downloaded!`, 'success');
    } else {
      showToast('No records found to export.', 'info');
    }
  };

  const currentYearNum = new Date().getFullYear();
  const calYears = [String(currentYearNum), String(currentYearNum - 1), String(currentYearNum - 2)];

  return (
    <Card className="shadow-sm border-indigo-100">
      <CardHeader className="bg-gradient-to-r from-indigo-50/70 to-slate-50 border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-800 text-base sm:text-lg">
          <Calendar className="w-5 h-5 text-indigo-600" />
          Monthly Attendance Report (Excel / Word)
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3'}>
          <div className={compact ? 'sm:col-span-2 min-w-0' : 'min-w-0'}>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
            <Select
              value={department}
              onChange={e => handleDeptChange(e.target.value)}
              disabled={!canPickDept}
              className="w-full"
            >
              {DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </Select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Year</label>
            <Select value={year} onChange={e => setYear(e.target.value)} className="w-full">
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
            </Select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
            <Select
              value={section}
              onChange={e => setSection(e.target.value)}
              disabled={!isComputer}
              className="w-full"
            >
              {isComputer ? (
                <>
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                </>
              ) : (
                <option value="Single">Single</option>
              )}
            </Select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Month</label>
            <Select value={month} onChange={e => setMonth(Number(e.target.value))} className="w-full">
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx}>{m}</option>
              ))}
            </Select>
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Academic Year</label>
            <Select value={calYear} onChange={e => setCalYear(e.target.value)} className="w-full">
              {calYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className={`flex flex-col ${compact ? 'gap-3' : 'lg:flex-row lg:items-center justify-between gap-3'} pt-2 border-t border-slate-100`}>
          <div className="text-xs sm:text-sm text-slate-600 font-medium">
            Students: <strong className="text-indigo-600">{preview.rows.length}</strong> •
            Hours Recorded in {MONTHS[month]}: <strong className="text-emerald-600 ml-1">{preview.totalHours}</strong>
          </div>
          <div className={`flex flex-col ${compact ? 'gap-2 w-full' : 'sm:flex-row gap-2.5 w-full lg:w-auto'}`}>
            <Button
              type="button"
              disabled={isExporting}
              onClick={() => handleDownload('excel')}
              className={`bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 ${compact ? 'w-full' : 'w-full sm:w-auto'}`}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" /> {isExporting ? 'Preparing...' : 'Download Excel (.xlsx)'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isExporting}
              onClick={() => handleDownload('word')}
              className={`border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center justify-center gap-2 ${compact ? 'w-full' : 'w-full sm:w-auto'}`}
            >
              <FileText className="w-4 h-4 shrink-0" /> {isExporting ? 'Preparing...' : 'Download Word (.doc)'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
