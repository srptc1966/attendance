import React, { useContext } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Calendar, Eye } from 'lucide-react';
import { normalizeDeptName } from '../../utils/studentUtils';

const DetailedAttendanceReview = () => {
  const { auth, detailedSessions } = useContext(AppContext);

  const hodDepartment = auth.user?.department;
  const isMatch = (sessionDept) => {
    if (!hodDepartment || hodDepartment === 'All' || auth.role === 'admin' || auth.role === 'superadmin') return true;
    return normalizeDeptName(sessionDept) === normalizeDeptName(hodDepartment);
  };

  const recordedSessions = detailedSessions
    .filter(s => isMatch(s.department))
    .sort((a, b) => new Date(b.submittedAt || b.date) - new Date(a.submittedAt || a.date));

  const getAbsenteesArray = (session) => {
    if (!session) return [];
    if (Array.isArray(session.absenteesList)) return session.absenteesList;
    if (typeof session.absenteesList === 'string') {
      try { return JSON.parse(session.absenteesList); } catch { return []; }
    }
    if (Array.isArray(session.absentees_list)) return session.absentees_list;
    if (typeof session.absentees_list === 'string') {
      try { return JSON.parse(session.absentees_list); } catch { return []; }
    }
    return [];
  };

  return (
    <PageWrapper title="Detailed Attendance (View Only)">
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-slate-600 text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <Eye className="w-4 h-4 text-indigo-600" />
          <span>HOD View Mode — Faculty attendance is recorded automatically without approval.</span>
        </div>

        {recordedSessions.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 bg-slate-50/50">
            <CardContent className="p-12 text-center text-slate-400">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-lg font-medium text-slate-600">No attendance records found</p>
              <p className="text-sm">Hour-wise attendance marked by faculty will appear here.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {recordedSessions.slice(0, 30).map(session => {
              const absentees = getAbsenteesArray(session);
              return (
                <Card key={session.id} className="shadow-sm border-slate-200">
                  <CardHeader className="bg-slate-50 border-b border-slate-100 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <CardTitle className="text-lg text-slate-800">
                        {session.date} • {session.hour || 'Hour 1'} • {session.year} - Section {session.section}
                      </CardTitle>
                      <p className="text-xs text-slate-500 mt-1">
                        Marked by: <span className="font-semibold">{session.submittedBy}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-sm font-bold text-slate-700">
                        Absentees: <span className="text-rose-600">{absentees.length}</span>
                      </div>
                      <span className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        session.status === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}>
                        {session.status === 'Rejected' ? 'Rejected' : 'Recorded'}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {absentees.length === 0 ? (
                      <div className="p-6 text-center text-slate-500 text-sm">
                        No absentees reported for this hour. (All Present)
                      </div>
                    ) : (
                      <div className="bg-slate-50/50 p-3">
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-2">
                          {absentees.map(student => (
                            <div
                              key={student.regNo}
                              className="flex flex-col items-center justify-center p-2 rounded-lg border-2 bg-rose-50 border-rose-200 shadow-sm"
                            >
                              <span className="text-[9px] font-bold uppercase tracking-wider text-rose-500">
                                {student.regNo}
                              </span>
                              <span className="text-xs font-bold text-center mt-0.5 leading-tight line-clamp-2 text-rose-900">
                                {student.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageWrapper>
  );
};

export default DetailedAttendanceReview;
