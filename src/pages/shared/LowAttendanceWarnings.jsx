import React, { useContext, useMemo, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AlertTriangle, Mail, CheckCircle } from 'lucide-react';

const LowAttendanceWarnings = () => {
  const { auth, students, attendance, detailedSessions, showToast, sendAlert } = useContext(AppContext);
  const [warnedStudents, setWarnedStudents] = useState({});

  const defaulters = useMemo(() => {
    if (!students || !attendance.submittedSessions || !detailedSessions) return [];

    let targetStudents = students;
    if (auth.role === 'hod' || auth.role === 'faculty') {
      targetStudents = students.filter(s => s.department === auth.user?.department);
    }

    const list = targetStudents.map(student => {
      const classSessions = attendance.submittedSessions.filter(s => 
        s.department === student.department && 
        s.year === student.year && 
        s.section === student.section && 
        (s.status === 'Approved' || s.status === 'Pending')
      );
      const workingDays = classSessions.length;

      const absentSessions = detailedSessions.filter(s => 
        s.department === student.department && 
        s.year === student.year && 
        s.section === student.section && 
        (s.status === 'Approved' || s.status === 'Pending Approval') && 
        s.absenteesList.some(abs => abs.regNo === student.regNo)
      );
      const absentDays = absentSessions.length;
      const presentDays = Math.max(0, workingDays - absentDays);

      const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 100;

      return {
        ...student,
        percentage,
        workingDays
      };
    });

    return list.filter(s => s.percentage < 75 && s.workingDays > 0).sort((a, b) => a.percentage - b.percentage);
  }, [students, attendance.submittedSessions, detailedSessions, auth]);

  const handleSendWarning = (student) => {
    // Simulate sending an email/alert
    showToast(`Warning sent to ${student.name} (${student.regNo})`, 'success');
    sendAlert(student.department, `Final Warning: ${student.name} has critically low attendance (${student.percentage}%).`);
    setWarnedStudents(prev => ({ ...prev, [student.regNo]: true }));
  };

  const handleWarnAll = () => {
    const unwarned = defaulters.filter(s => !warnedStudents[s.regNo]);
    if (unwarned.length === 0) {
      showToast('All defaulters have already been warned.', 'info');
      return;
    }
    unwarned.forEach(student => {
      sendAlert(student.department, `Final Warning: ${student.name} has critically low attendance (${student.percentage}%).`);
      setWarnedStudents(prev => ({ ...prev, [student.regNo]: true }));
    });
    showToast(`Warnings sent to ${unwarned.length} students.`, 'success');
  };

  return (
    <PageWrapper title="Defaulters & Low Attendance">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-col md:flex-row justify-between md:items-end gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-800">Low Attendance Warnings</h1>
            <p className="text-slate-500 text-sm mt-1">Students with attendance below 75%.</p>
          </div>
          
          <button 
            onClick={handleWarnAll}
            disabled={defaulters.length === 0}
            className="flex items-center justify-center gap-2 bg-danger-red hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed w-full md:w-auto"
          >
            <AlertTriangle className="w-5 h-5" />
            Warn All Defaulters
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {defaulters.length === 0 ? (
            <div className="p-10 md:p-12 flex flex-col items-center justify-center text-slate-400 text-center">
              <CheckCircle className="w-16 h-16 text-emerald-400 mb-4" />
              <p className="text-xl font-medium text-slate-600">All clear!</p>
              <p className="text-sm">No students have attendance below 75%.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-100">
                {defaulters.map(student => (
                  <div key={student.regNo} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="font-bold text-slate-800 text-sm truncate">{student.name}</div>
                      <div className="text-xs text-slate-500 font-mono">{student.regNo} • {student.year} (Sec {student.section})</div>
                      <div className={`text-xs font-extrabold ${student.percentage < 50 ? 'text-danger-red' : 'text-warning-amber'}`}>
                        Attendance: {student.percentage}%
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendWarning(student)}
                      disabled={warnedStudents[student.regNo]}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium text-xs transition-all ${
                        warnedStudents[student.regNo] 
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-indigo-50 text-indigo-600 active:bg-indigo-100'
                      }`}
                    >
                      {warnedStudents[student.regNo] ? (
                        <><CheckCircle className="w-4 h-4" /> Warned</>
                      ) : (
                        <><Mail className="w-4 h-4" /> Warn</>
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block table-responsive custom-scrollbar">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                  <tr>
                    <th className="p-4 font-semibold">Student</th>
                    <th className="p-4 font-semibold">Reg. No</th>
                    <th className="p-4 font-semibold">Year & Section</th>
                    <th className="p-4 font-semibold">Attendance</th>
                    <th className="p-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {defaulters.map(student => (
                    <tr key={student.regNo} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-medium text-slate-800">{student.name}</td>
                      <td className="p-4 text-slate-600">{student.regNo}</td>
                      <td className="p-4 text-slate-600">
                        {student.year} • Sec {student.section}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${student.percentage < 50 ? 'text-danger-red' : 'text-warning-amber'}`}>
                            {student.percentage}%
                          </span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full w-24 overflow-hidden hidden sm:block">
                            <div 
                              className={`h-full rounded-full ${student.percentage < 50 ? 'bg-danger-red' : 'bg-warning-amber'}`}
                              style={{ width: `${student.percentage}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleSendWarning(student)}
                          disabled={warnedStudents[student.regNo]}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-sm transition-all ${
                            warnedStudents[student.regNo] 
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                          }`}
                        >
                          {warnedStudents[student.regNo] ? (
                            <><CheckCircle className="w-4 h-4" /> Warned</>
                          ) : (
                            <><Mail className="w-4 h-4" /> Warn</>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>
    </PageWrapper>
  );
};

export default LowAttendanceWarnings;
