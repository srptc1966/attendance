import React, { useContext, useState } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { StatCard } from '../../components/shared/StatCard';
import { Users, TrendingUp, UserX, UserCheck, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { BarChart } from '../../components/charts/BarChart';
import { MonthlyReportCard } from '../../components/shared/MonthlyReportCard';

const HodOverview = () => {
  const { auth, students, attendance, leaveRequests, showToast, sendAlert } = useContext(AppContext);
  const [sentAlerts, setSentAlerts] = useState({}); // Track which alerts have been sent

  const deptStudents = students.filter(s => s.department === auth.user.department);
  const totalStudents = deptStudents.length;

  const today = new Date().toISOString().split('T')[0];

  // Get all submissions for this department
  const deptSubmissions = attendance.submittedSessions.filter(s => s.department === auth.user.department);

  // Pending Leave Requests
  const pendingLeaveRequests = leaveRequests.filter(r => 
    (auth.user.department === 'All' || r.department === auth.user.department) && 
    r.status === 'Pending Approval'
  );
  
  // Approved submissions today
  const approvedToday = deptSubmissions.filter(s => s.status === 'Approved' && s.date === today);

  // Missing submissions today
  const yearsList = ['1st Year', '2nd Year', '3rd Year'];
  const sectionsList = auth.user.department === 'Computer' ? ['A', 'B'] : ['Single'];

  const missingSubmissions = [];
  yearsList.forEach(y => {
    sectionsList.forEach(sec => {
      const hasSub = deptSubmissions.some(
        s => s.date === today && s.year === y && s.section === sec && s.status !== 'Rejected'
      );
      if (!hasSub) {
        missingSubmissions.push({ year: y, section: sec });
      }
    });
  });

  // Dynamic calculations for HOD overview stats today
  let todayAbsent = 0;
  let submittedClassesStudentsCount = 0;

  approvedToday.forEach(sub => {
    todayAbsent += sub.absenteesCount;
    // Calculate size of the specific class (Year + Section) in this department
    const classSize = students.filter(
      st => st.department === auth.user.department && st.year === sub.year && st.section === sub.section
    ).length;
    submittedClassesStudentsCount += classSize;
  });

  const todayPresent = Math.max(0, submittedClassesStudentsCount - todayAbsent);
  const percent = submittedClassesStudentsCount > 0 
    ? Math.round((todayPresent / submittedClassesStudentsCount) * 100) 
    : 100;

  const getYearPercent = (yearStr) => {
    const yearSubs = approvedToday.filter(s => s.year === yearStr);
    if (yearSubs.length === 0) return 100; // Default to 100%
    
    let yearAbsent = 0;
    let yearTotal = 0;
    
    yearSubs.forEach(sub => {
      yearAbsent += sub.absenteesCount;
      const classSize = students.filter(
        st => st.department === auth.user.department && st.year === sub.year && st.section === sub.section
      ).length;
      yearTotal += classSize;
    });
    
    return yearTotal > 0 ? Math.round(((yearTotal - yearAbsent) / yearTotal) * 100) : 100;
  };

  const chartData = [
    { name: '1st Year', 'Attendance %': getYearPercent('1st Year') },
    { name: '2nd Year', 'Attendance %': getYearPercent('2nd Year') },
    { name: '3rd Year', 'Attendance %': getYearPercent('3rd Year') }
  ];

  return (
    <PageWrapper title={`${auth.user.department} Department HOD Dashboard`}>
      
      {/* Stats Row */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4 mb-8">
        <StatCard title="Dept Enrolled" value={totalStudents} icon={Users} colorClass="bg-blue-100 text-blue-600" />
        <StatCard title="Today Present" value={todayPresent} icon={UserCheck} colorClass="bg-green-100 text-green-600" />
        <StatCard title="Today Absent" value={todayAbsent} icon={UserX} colorClass="bg-red-100 text-red-600" />
        <StatCard title="Attendance %" value={`${percent}%`} icon={TrendingUp} colorClass="bg-amber-100 text-amber-600" />
        <StatCard title="Pending OD/ML" value={pendingLeaveRequests.length} icon={AlertCircle} colorClass="bg-purple-100 text-purple-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        
        {/* Analytics Chart */}
        <Card className="lg:col-span-1 shadow-sm">
          <CardHeader>
            <CardTitle>Today's Approved Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={chartData} xKey="name" yKey="Attendance %" />
          </CardContent>
        </Card>

        {/* Today's Missing Submissions Card */}
        <Card className="lg:col-span-1 shadow-sm border-red-100">
          <CardHeader className="bg-red-50/50 flex flex-row items-center justify-between">
            <CardTitle className="text-red-800 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Today's Missing Submissions ({missingSubmissions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {missingSubmissions.length === 0 ? (
              <div className="text-center py-8">
                <span className="text-4xl">🎉</span>
                <p className="text-sm text-green-600 font-bold mt-2">All classes submitted!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {missingSubmissions.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <p className="font-semibold text-slate-700 text-sm">{item.year}</p>
                      <p className="text-xs text-slate-400 font-medium">{item.section === 'Single' ? 'Single Class' : `Section ${item.section}`}</p>
                    </div>
                    <button
                      onClick={() => {
                        sendAlert(auth.user.department, `Attendance has not been submitted for ${item.year} - Section ${item.section === 'Single' ? 'Single Class' : item.section} today.`);
                        showToast(`Alert sent to faculty for ${item.year} Section ${item.section === 'Single' ? '' : item.section}`, 'success');
                        setSentAlerts(prev => ({ ...prev, [`${item.year}-${item.section}`]: true }));
                      }}
                      disabled={sentAlerts[`${item.year}-${item.section}`]}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors border cursor-pointer ${
                        sentAlerts[`${item.year}-${item.section}`] 
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-red-100 hover:bg-red-200 text-red-700 border-red-200 animate-pulse'
                      }`}
                    >
                      {sentAlerts[`${item.year}-${item.section}`] ? 'Alert Sent' : 'Send Alert'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </div>

      <div className="mb-8">
        <MonthlyReportCard />
      </div>

      {/* Attendance History (View Only) */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>Attendance Records (View Only)</CardTitle>
        </CardHeader>
        <CardContent>
          {deptSubmissions.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center italic">No attendance records found.</p>
          ) : (
            <>
              <div className="md:hidden space-y-3">
                {deptSubmissions
                  .sort((a, b) => new Date(b.date) - new Date(a.date))
                  .map(sub => (
                    <div key={sub.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-800 text-sm">{sub.year} - {sub.section}</div>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                            <span>{sub.date}</span>
                            <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{sub.hour || 'Hour 1'}</span>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          sub.status === 'Rejected'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-green-50 text-green-700 border-green-200'
                        }`}>
                          {sub.status === 'Rejected' ? 'Rejected' : 'Recorded'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Absentees: <strong className="text-rose-600 text-sm">{sub.absenteesCount}</strong>
                      </div>
                    </div>
                  ))}
              </div>
              <div className="hidden md:block table-responsive">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-2.5">Date / Hour</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5 text-center">Absentees</th>
                    <th className="px-4 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptSubmissions
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/30 transition-colors">
                        <td className="px-4 py-3 text-slate-500">
                          <div>{sub.date}</div>
                          <span className="inline-block mt-0.5 text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">{sub.hour || 'Hour 1'}</span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">{sub.year} - {sub.section}</td>
                        <td className="px-4 py-3 text-center font-bold text-rose-600">{sub.absenteesCount}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            sub.status === 'Rejected'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-green-50 text-green-700 border-green-200'
                          }`}>
                            {sub.status === 'Rejected' ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            {sub.status === 'Rejected' ? 'Rejected' : 'Recorded'}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </CardContent>
      </Card>

    </PageWrapper>
  );
};

export default HodOverview;
