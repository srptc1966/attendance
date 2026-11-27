import React, { useState, useContext, useEffect, useRef, useMemo } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { MonthlyReportCard } from '../../components/shared/MonthlyReportCard';
import { Clock, Users, History, Search, CheckCircle2, Send } from 'lucide-react';
import { DEPARTMENTS, HOURS, normalizeDeptName } from '../../utils/studentUtils';
import { createDefaultHours, toggleHourWithCascade } from '../../utils/hourAttendanceUtils';

const DetailedAttendance = () => {
  const {
    auth,
    students,
    detailedSessions,
    leaveRequests,
    attendanceHistory,
    saveHourCascadeAttendance,
    showToast
  } = useContext(AppContext);

  const years = ['1st Year', '2nd Year', '3rd Year'];
  const facultyDept = normalizeDeptName(auth.user?.department, DEPARTMENTS[0]);
  const [selectedDept, setSelectedDept] = useState(facultyDept);
  const [selectedYear, setSelectedYear] = useState('');
  const isComputer = normalizeDeptName(selectedDept) === 'Computer';
  const [selectedSection, setSelectedSection] = useState(isComputer ? '' : 'Single');
  const sections = isComputer ? ['A', 'B'] : ['Single'];
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingChanges, setPendingChanges] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [sideTab, setSideTab] = useState('monthly'); // 'monthly' | 'history'

  const [attendanceGrid, setAttendanceGrid] = useState([]);
  const lastSelectionKeyRef = useRef('');

  // Build / hydrate 8-hour attendance grid from saved detailedSessions for (date, dept, year, section)
  useEffect(() => {
    const normDept = normalizeDeptName(selectedDept);
    const selectionKey = `${normDept}|${selectedYear}|${selectedSection}|${date}`;
    const selectionChanged = lastSelectionKeyRef.current !== selectionKey;
    lastSelectionKeyRef.current = selectionKey;

    if (!selectedDept || !selectedYear || !selectedSection) {
      const timer = setTimeout(() => {
        setAttendanceGrid([]);
        setPendingChanges([]);
      }, 0);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      if (selectionChanged) {
        setPendingChanges([]);
      }
      // Map each hour -> Set of absent regNos from detailedSessions
      const hourAbsentMap = HOURS.map(hour => {
        const session = detailedSessions.find(s =>
          s.date === date &&
          normalizeDeptName(s.department) === normDept &&
          s.year === selectedYear &&
          s.section === selectedSection &&
          (s.hour || 'Hour 1') === hour &&
          s.status !== 'Rejected'
        );
        const list = session?.absenteesList || [];
        return new Set(list.map(a => a.regNo));
      });

      setAttendanceGrid(prevGrid => {
        const prevMap = selectionChanged
          ? new Map()
          : new Map(prevGrid.map(item => [item.id || item.regNo, item.hours]));

        return students
          .filter(s =>
            normalizeDeptName(s.department) === normDept &&
            s.year === selectedYear &&
            s.section === selectedSection
          )
          .map(s => {
            const approvedLeave = leaveRequests.find(r =>
              (r.studentRegNo || r.student_reg_no) === s.regNo &&
              r.date === date &&
              r.status === 'Approved'
            );

            const studentKey = s.id || s.regNo;
            if (approvedLeave) {
              return { ...s, hours: createDefaultHours(approvedLeave.type) };
            }

            if (!selectionChanged && prevMap.has(studentKey)) {
              return { ...s, hours: prevMap.get(studentKey) };
            }

            const hydratedHours = HOURS.map((_, hIdx) =>
              hourAbsentMap[hIdx].has(s.regNo) ? 'Absent' : 'Present'
            );
            return { ...s, hours: hydratedHours };
          });
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [selectedDept, selectedYear, selectedSection, date, students, leaveRequests, detailedSessions]);

  const handleHourToggle = (studentKey, hourIndex) => {
    const targetStudent = attendanceGrid.find(s => (s.id || s.regNo) === studentKey);
    if (!targetStudent) return;

    const { nextHours, oldStatus, newStatus, changed } = toggleHourWithCascade(targetStudent.hours, hourIndex);
    if (!changed) {
      showToast(`${targetStudent.name} has approved ${oldStatus} for this date.`, 'info');
      return;
    }

    const nextGrid = attendanceGrid.map(s =>
      (s.id || s.regNo) === studentKey ? { ...s, hours: nextHours } : s
    );

    const affectedRange = hourIndex === HOURS.length - 1
      ? `H${hourIndex + 1}`
      : `H${hourIndex + 1}–H${HOURS.length}`;

    // Update UI and stage modification until user clicks Confirm Attendance
    setAttendanceGrid(nextGrid);
    setPendingChanges(prev => [
      {
        studentRegNo: targetStudent.regNo,
        studentName: targetStudent.name,
        hour: HOURS[hourIndex],
        oldStatus,
        newStatus,
        affectedHours: affectedRange
      },
      ...prev
    ]);
  };

  const filteredGrid = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return attendanceGrid;
    return attendanceGrid.filter(s =>
      s.name.toLowerCase().includes(q) || String(s.regNo).toLowerCase().includes(q)
    );
  }, [attendanceGrid, searchQuery]);

  const hourAbsentCounts = useMemo(() => {
    return HOURS.map((_, hIdx) =>
      attendanceGrid.filter(s => s.hours?.[hIdx] === 'Absent').length
    );
  }, [attendanceGrid]);

  const deptHistory = useMemo(() => {
    const normDept = normalizeDeptName(selectedDept);
    return (attendanceHistory || []).filter(h =>
      normalizeDeptName(h.department) === normDept
    );
  }, [attendanceHistory, selectedDept]);

  // Hour-wise absentees for the updated/modified hours (or hours with absentees)
  const confirmHourDetails = useMemo(() => {
    const changedIndices = pendingChanges
      .map(c => HOURS.indexOf(c.hour))
      .filter(idx => idx >= 0);
    const startIdx = changedIndices.length > 0 ? Math.min(...changedIndices) : 0;

    return HOURS.map((hour, idx) => {
      const absentees = attendanceGrid
        .filter(s => s.hours?.[idx] === 'Absent')
        .map(s => ({ regNo: s.regNo, name: s.name }));
      return { hour, idx, absentees };
    }).filter(item =>
      changedIndices.length > 0 ? item.idx >= startIdx : item.absentees.length > 0
    );
  }, [attendanceGrid, pendingChanges]);

  const handleConfirmAllHours = async () => {
    if (!selectedDept || !selectedYear || !selectedSection || attendanceGrid.length === 0) {
      showToast('Please select a class with students first.', 'error');
      return;
    }
    setIsConfirming(true);
    await saveHourCascadeAttendance({
      date,
      department: selectedDept,
      year: selectedYear,
      section: selectedSection,
      fromHourIndex: 0,
      attendanceGrid,
      submittedBy: auth.user?.username || 'faculty',
      historyEntries: pendingChanges
    });
    setPendingChanges([]);
    setIsConfirming(false);
    setShowConfirmModal(false);
    showToast('All 8 hours attendance confirmed & saved!', 'success');
  };

  return (
    <PageWrapper title="8-Hour Automatic Attendance">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* Main 8-Hour Attendance Grid */}
        <div className="xl:col-span-2 space-y-6">
          <Card className="shadow-md border-indigo-100">
            <CardHeader className="bg-gradient-to-r from-indigo-50 to-blue-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="text-indigo-800 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                Hour-Wise Attendance (Auto-Cascade H1–H8)
              </CardTitle>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" /> No HOD Approval Needed • Confirm to Save
              </span>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                <div>
                  <label htmlFor="detailed-date" className="block text-sm font-semibold text-slate-700 mb-1.5">Date</label>
                  <Input
                    id="detailed-date"
                    name="detailed-date"
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    required
                    className="w-full focus:ring-2 focus:ring-indigo-300"
                  />
                </div>
                <div>
                  <label htmlFor="detailed-dept" className="block text-sm font-semibold text-slate-700 mb-1.5">Department</label>
                  <Select
                    id="detailed-dept"
                    name="detailed-dept"
                    value={selectedDept}
                    onChange={e => {
                      const dept = e.target.value;
                      setSelectedDept(dept);
                      setSelectedSection(dept === 'Computer' ? '' : 'Single');
                    }}
                    className="w-full focus:ring-2 focus:ring-indigo-300"
                    disabled
                  >
                    {DEPARTMENTS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="detailed-year" className="block text-sm font-semibold text-slate-700 mb-1.5">Year</label>
                  <Select
                    id="detailed-year"
                    name="detailed-year"
                    value={selectedYear}
                    onChange={e => setSelectedYear(e.target.value)}
                    className="w-full focus:ring-2 focus:ring-indigo-300"
                  >
                    <option value="" disabled>Select Year</option>
                    {years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </Select>
                </div>
                {isComputer && (
                  <div>
                    <label htmlFor="detailed-section" className="block text-sm font-semibold text-slate-700 mb-1.5">Section</label>
                    <Select
                      id="detailed-section"
                      name="detailed-section"
                      value={selectedSection}
                      onChange={e => setSelectedSection(e.target.value)}
                      className="w-full focus:ring-2 focus:ring-indigo-300"
                    >
                      <option value="" disabled>Select Section</option>
                      {sections.map(s => (
                        <option key={s} value={s}>Section {s}</option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              {/* Rule Info Banner */}
              <div className="mb-5 p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-800 font-medium">
                <strong>Cascade Rule:</strong> Changing any hour automatically updates that hour and all remaining hours (e.g., marking <strong>H2 Absent</strong> marks <strong>H2–H8 Absent</strong> while keeping <strong>H1</strong> unchanged). Click <strong>Confirm Attendance</strong> below to save to the database.
              </div>

              {selectedYear && selectedSection && (
                <div className="space-y-4">
                  {/* Search & Per-Hour Absentee Summary */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          type="text"
                          placeholder="Search by name or reg no..."
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                          className="pl-9 w-full text-sm h-10"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500">
                        <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block"></span> P = Present</span>
                        <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-rose-500 inline-block"></span> A = Absent</span>
                        <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-100 border border-blue-300 inline-block"></span> OD/ML = Leave</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-1.5">
                      {HOURS.map((h, idx) => (
                        <span
                          key={h}
                          className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 text-center"
                          title={`${h} Absentees`}
                        >
                          H{idx + 1}: <span className={hourAbsentCounts[idx] > 0 ? 'text-rose-600' : 'text-emerald-600'}>{hourAbsentCounts[idx]}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Mobile Card View (No Horizontal Scroll, Thumb-Friendly) */}
                  <div className="md:hidden space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
                    {filteredGrid.length === 0 ? (
                      <div className="py-10 text-center text-slate-500 font-medium border border-dashed border-slate-200 rounded-xl">
                        No students found for this selection.
                      </div>
                    ) : (
                      filteredGrid.map(student => {
                        const studentKey = student.id || student.regNo;
                        const absentCount = (student.hours || []).filter(st => st === 'Absent').length;
                        const leaveStatus = (student.hours || []).find(st => st === 'OD' || st === 'ML');
                        return (
                          <div key={studentKey} className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-mono font-bold text-slate-400">{student.regNo}</div>
                                <div className="text-sm font-bold text-slate-800 truncate">{student.name}</div>
                              </div>
                              <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold ${leaveStatus
                                  ? 'bg-blue-100 text-blue-800'
                                  : absentCount > 0
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}>
                                {leaveStatus ? `${leaveStatus} (Locked)` : absentCount > 0 ? `${absentCount}/8 Absent` : 'All Present'}
                              </span>
                            </div>

                            <div className="grid grid-cols-4 gap-2">
                              {HOURS.map((h, hIdx) => {
                                const status = student.hours?.[hIdx] || 'Present';
                                const isLocked = status === 'OD' || status === 'ML';
                                return (
                                  <button
                                    key={h}
                                    type="button"
                                    disabled={isLocked}
                                    onClick={() => handleHourToggle(studentKey, hIdx)}
                                    className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center border text-xs font-extrabold transition-all active:scale-95 ${status === 'Present'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                        : status === 'Absent'
                                          ? 'bg-rose-500 text-white border-rose-600 shadow-sm'
                                          : 'bg-blue-100 text-blue-800 border-blue-300 opacity-80 cursor-not-allowed'
                                      }`}
                                  >
                                    <span className="text-[10px] opacity-80">H{hIdx + 1}</span>
                                    <span>{status === 'Present' ? 'P' : status === 'Absent' ? 'A' : status}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop 8-Hour Student Table */}
                  <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto max-h-[60vh] custom-scrollbar">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 uppercase text-xs sticky top-0 z-10 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-3 font-bold">Student</th>
                            {HOURS.map((h, idx) => (
                              <th key={h} className="px-1.5 py-3 text-center font-bold">H{idx + 1}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {filteredGrid.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-10 text-center text-slate-500 font-medium">
                                No students found for this selection.
                              </td>
                            </tr>
                          ) : (
                            filteredGrid.map(student => {
                              const studentKey = student.id || student.regNo;
                              return (
                                <tr key={studentKey} className="hover:bg-slate-50/70 transition-colors">
                                  <td className="px-3 py-2.5 min-w-[160px]">
                                    <div className="text-[11px] font-mono font-bold text-slate-400">{student.regNo}</div>
                                    <div className="text-xs font-bold text-slate-800 truncate max-w-[180px]" title={student.name}>
                                      {student.name}
                                    </div>
                                  </td>
                                  {HOURS.map((h, hIdx) => {
                                    const status = student.hours?.[hIdx] || 'Present';
                                    const isLocked = status === 'OD' || status === 'ML';
                                    return (
                                      <td key={h} className="px-1 py-2 text-center">
                                        <button
                                          type="button"
                                          disabled={isLocked}
                                          onClick={() => handleHourToggle(studentKey, hIdx)}
                                          title={`${student.name} • ${h}: ${status} (Click to toggle & cascade H${hIdx + 1}–H8)`}
                                          className={`w-9 h-8 rounded-lg text-[11px] font-black transition-all border ${status === 'Present'
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 cursor-pointer'
                                              : status === 'Absent'
                                                ? 'bg-rose-500 text-white border-rose-600 hover:bg-rose-600 shadow-sm cursor-pointer'
                                                : 'bg-blue-100 text-blue-800 border-blue-300 cursor-not-allowed'
                                            }`}
                                        >
                                          {status === 'Present' ? 'P' : status === 'Absent' ? 'A' : status}
                                        </button>
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Sticky Confirm Action Bar */}
                  {attendanceGrid.length > 0 && (
                    <div className="sticky bottom-2 z-20 md:static p-3.5 sm:p-4 bg-slate-50/95 backdrop-blur border border-slate-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-sm font-semibold text-slate-700">
                        <span>Total Students: <span className="text-indigo-600">{attendanceGrid.length}</span></span>
                        {pendingChanges.length > 0 && (
                          <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                            {pendingChanges.length} unsaved change{pendingChanges.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <Button
                        type="button"
                        onClick={() => setShowConfirmModal(true)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2 px-6 py-2.5 shadow-sm w-full sm:w-auto text-sm font-bold"
                      >
                        <Send className="w-4 h-4" /> Confirm Attendance
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Monthly Report (Excel / Word) & Update Log */}
        <div className="xl:col-span-1 space-y-4">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSideTab('monthly')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                sideTab === 'monthly' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Monthly Report
            </button>
            <button
              type="button"
              onClick={() => setSideTab('history')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                sideTab === 'history' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Update Log ({deptHistory.length})
            </button>
          </div>

          {sideTab === 'monthly' ? (
            <MonthlyReportCard compact />
          ) : (
            <Card className="shadow-md">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-slate-800">
                  <History className="w-5 h-5 text-indigo-600" />
                  Modification History
                </CardTitle>
                <span className="text-xs font-bold text-slate-400">{deptHistory.length}</span>
              </CardHeader>
              <CardContent>
                {deptHistory.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <Clock className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                    <p className="font-medium">No attendance modifications recorded yet.</p>
                    <p className="text-xs mt-1">Changes to any hour (H1–H8) will appear here after confirming.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[640px] overflow-y-auto custom-scrollbar pr-1">
                    {deptHistory.slice(0, 25).map(entry => (
                      <div key={entry.id} className="p-3 border border-slate-100 rounded-xl bg-slate-50/80 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 truncate">{entry.studentName}</span>
                          <span className="font-mono text-[10px] font-bold text-slate-400">{entry.studentRegNo}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">{entry.hour}</span>
                          <span className="text-slate-500">:</span>
                          <span className={entry.oldStatus === 'Present' ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                            {entry.oldStatus}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className={entry.newStatus === 'Present' ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                            {entry.newStatus}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {entry.affectedHours}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 pt-0.5">
                          <span>{entry.date} • {entry.year} ({entry.section})</span>
                          <span>by {entry.modifiedBy}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-all duration-300 animate-in fade-in">
          <div className="bg-white rounded-2xl p-5 sm:p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
            <div className="flex items-center gap-3 text-indigo-600 mb-4">
              <div className="bg-indigo-50 p-2 rounded-full">
                <Send className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Confirm 8-Hour Attendance</h3>
            </div>

            <div className="text-slate-600 text-sm mb-5 space-y-3">
              <p>Review the updated hour-wise absentees before confirming:</p>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1">
                <div><strong>Date:</strong> {date}</div>
                <div><strong>Class:</strong> {selectedDept} • {selectedYear} - Section {selectedSection}</div>
                <div><strong>Total Students:</strong> {attendanceGrid.length}</div>
              </div>

              {confirmHourDetails.length === 0 ? (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center">
                  All students are Present across all 8 hours.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                  {confirmHourDetails.map(item => (
                    <div key={item.hour} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/70">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-indigo-700">{item.hour}</span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          item.absentees.length > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {item.absentees.length > 0 ? `${item.absentees.length} Absent` : 'All Present'}
                        </span>
                      </div>
                      {item.absentees.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.absentees.map(st => (
                            <span key={st.regNo} className="text-[11px] bg-white border border-rose-200 text-rose-900 px-2 py-0.5 rounded-md font-medium">
                              <strong className="font-mono">{st.regNo}</strong> {st.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isConfirming}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-sm transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAllHours}
                disabled={isConfirming}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold text-sm transition-colors shadow-sm cursor-pointer disabled:opacity-60"
              >
                {isConfirming ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default DetailedAttendance;
