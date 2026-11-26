import React, { useContext } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { StatCard } from '../../components/shared/StatCard';
import { Users, GraduationCap, UserX } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { BarChart } from '../../components/charts/BarChart';

const FacultyDashboard = () => {
  const { auth, students, detailedSessions } = useContext(AppContext);
  const deptStudents = students.filter(s => s.department === auth.user?.department);

  const totalStudents = deptStudents.length;
  const firstYear = deptStudents.filter(s => s.year === '1st Year').length;
  const secondYear = deptStudents.filter(s => s.year === '2nd Year').length;
  const thirdYear = deptStudents.filter(s => s.year === '3rd Year').length;

  const today = new Date().toISOString().split('T')[0];

  // Detailed sessions recorded today for this department
  const todaySessions = (detailedSessions || []).filter(
    s => s.department === auth.user?.department && s.date === today
  );

  // Collect absent students today
  const absentStudentsTodayMap = {};
  todaySessions.forEach(session => {
    (session.absenteesList || []).forEach(st => {
      absentStudentsTodayMap[st.regNo] = {
        regNo: st.regNo,
        name: st.name,
        year: session.year,
        section: session.section
      };
    });
  });

  const absentStudentsToday = Object.values(absentStudentsTodayMap);

  const chartData = [
    { name: '1st Year', Students: firstYear },
    { name: '2nd Year', Students: secondYear },
    { name: '3rd Year', Students: thirdYear }
  ];

  return (
    <PageWrapper title="Faculty Dashboard">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard title="Total Students" value={totalStudents} icon={Users} colorClass="bg-blue-100 text-blue-600" />
        <StatCard title="Today's Absentees" value={absentStudentsToday.length} icon={UserX} colorClass="bg-rose-100 text-rose-600" />
        <StatCard title="2nd Year" value={secondYear} icon={GraduationCap} colorClass="bg-purple-100 text-purple-600" />
        <StatCard title="3rd Year" value={thirdYear} icon={GraduationCap} colorClass="bg-pink-100 text-pink-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Distribution Chart */}
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle>Students Distribution in {auth.user?.department}</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={chartData} xKey="name" yKey="Students" />
          </CardContent>
        </Card>

        {/* Today's Absentees List */}
        <Card className="lg:col-span-1 shadow-sm border-rose-100">
          <CardHeader className="bg-rose-50/50 flex flex-row items-center justify-between">
            <CardTitle className="text-rose-800 flex items-center gap-2 text-base font-bold">
              <UserX className="w-5 h-5 text-rose-600" />
              Today's Absentees ({absentStudentsToday.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {absentStudentsToday.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <span className="text-3xl">🎉</span>
                <p className="text-xs text-emerald-600 font-bold mt-2">No absentees recorded today!</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[350px] overflow-y-auto custom-scrollbar">
                {absentStudentsToday.map((st, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-rose-50/50 p-2.5 rounded-xl border border-rose-100/60">
                    <div>
                      <p className="font-bold text-slate-800 text-xs">{st.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{st.regNo}</p>
                    </div>
                    <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {st.year} - Sec {st.section}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageWrapper>
  );
};

export default FacultyDashboard;
