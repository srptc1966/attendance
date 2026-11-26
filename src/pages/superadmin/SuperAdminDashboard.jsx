import React, { useContext } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { StatCard } from '../../components/shared/StatCard';
import { Users, UserPlus, UserCog, UserCheck } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Download, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';

const SuperAdminDashboard = () => {
  const { users, students, attendance, detailedSessions, showToast } = useContext(AppContext);

  const hodCount = users.filter(u => u.role === 'hod').length;
  const facultyCount = users.filter(u => u.role === 'faculty').length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const totalUsers = users.length;

  // Group students by department, year, and section
  const getStudentsGrouped = () => {
    const grouped = {};
    students.forEach(s => {
      const deptCode = s.departmentCode || s.department.substring(0, 4).toUpperCase();
      const yMatch = s.year.match(/\d/);
      const yShort = yMatch ? yMatch[0] + 'Y' : s.year.substring(0, 2);
      const secShort = s.section === 'Single' ? 'S' : s.section.substring(0, 2);
      const key = `${deptCode}_${yShort}_${secShort}`;

      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(s);
    });
    return grouped;
  };

  const exportStudentRegistry = () => {
    try {
      if (!students || students.length === 0) {
        showToast("No student data available to export.", "error");
        return;
      }
      const grouped = getStudentsGrouped();
      const wb = XLSX.utils.book_new();

      let unknownCount = 0;
      Object.keys(grouped).forEach(dept => {
        const data = grouped[dept].map(s => ({
          'Reg No': s.regNo,
          'Name': s.name,
          'Year': s.year,
          'Section': s.section
        }));
        const ws = XLSX.utils.json_to_sheet(data);
        
        let sheetName = dept && String(dept).trim() ? String(dept).substring(0, 31) : '';
        if (!sheetName || sheetName === 'undefined' || sheetName === 'null') {
          unknownCount++;
          sheetName = `Unknown_${unknownCount}`;
        }
        
        // Ensure invalid characters for Excel sheet names are removed: []\*?/:
        sheetName = sheetName.replace(/[\[\]\*?\/\:\\]/g, '').substring(0, 31);
        if (!sheetName) sheetName = `Sheet_${unknownCount}`;

        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      XLSX.writeFile(wb, 'College_Student_Registry.xlsx');
      showToast("Student Registry exported successfully", "success");
    } catch (e) {
      console.error("Export error:", e);
      showToast("Failed to export: " + e.message, "error");
    }
  };

  const exportAttendanceSummary = () => {
    try {
      if (!students || students.length === 0) {
        showToast("No student data available to export.", "error");
        return;
      }
      const grouped = getStudentsGrouped();
      const wb = XLSX.utils.book_new();

      let unknownCount = 0;
      Object.keys(grouped).forEach(dept => {
        const data = grouped[dept].map(student => {
          const classSessions = (attendance?.submittedSessions || []).filter(s => 
            s.department === student.department && 
            s.year === student.year && 
            s.section === student.section && 
            s.status === 'Approved'
          );
          const workingDays = classSessions.length;

          const absentSessions = (detailedSessions || []).filter(s => 
            s.department === student.department && 
            s.year === student.year && 
            s.section === student.section && 
            s.status === 'Approved' && 
            (s.absenteesList || []).some(abs => abs.regNo === student.regNo)
          );
          const absentDays = absentSessions.length;
          const presentDays = Math.max(0, workingDays - absentDays);
          const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 100;

          return {
            'Reg No': student.regNo,
            'Name': student.name,
            'Year': student.year,
            'Section': student.section,
            'Total Classes': workingDays,
            'Classes Attended': presentDays,
            'Classes Missed': absentDays,
            'Attendance %': `${percentage}%`
          };
        });
        const ws = XLSX.utils.json_to_sheet(data);
        
        let sheetName = dept && String(dept).trim() ? String(dept).substring(0, 31) : '';
        if (!sheetName || sheetName === 'undefined' || sheetName === 'null') {
          unknownCount++;
          sheetName = `Unknown_${unknownCount}`;
        }
        
        sheetName = sheetName.replace(/[\[\]\*?\/\:\\]/g, '').substring(0, 31);
        if (!sheetName) sheetName = `Sheet_${unknownCount}`;

        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      XLSX.writeFile(wb, 'College_Attendance_Summary.xlsx');
      showToast("Attendance Summary exported successfully", "success");
    } catch (e) {
      console.error("Export error:", e);
      showToast("Failed to export: " + e.message, "error");
    }
  };

  return (
    <PageWrapper title="Super Admin Dashboard">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard title="Total Accounts" value={totalUsers} icon={Users} colorClass="bg-blue-100 text-blue-600" />
        <StatCard title="Total HODs" value={hodCount} icon={UserCog} colorClass="bg-purple-100 text-purple-600" />
        <StatCard title="Total Faculties" value={facultyCount} icon={UserCheck} colorClass="bg-green-100 text-green-600" />
        <StatCard title="Total Admins" value={adminCount} icon={UserPlus} colorClass="bg-amber-100 text-amber-600" />
      </div>

      <div className="flex flex-col sm:flex-row justify-end gap-4 mb-8">
        <Button onClick={exportStudentRegistry} className="flex justify-center items-center gap-2 bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 shadow-sm w-full sm:w-auto">
          <Download className="w-4 h-4" />
          Export Student Registry
        </Button>
        <Button onClick={exportAttendanceSummary} className="flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm w-full sm:w-auto">
          <FileSpreadsheet className="w-4 h-4" />
          Export Attendance Summary
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>System Accounts Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="table-responsive">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Username</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-gray">
                {users.map(user => (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-text-primary">{user.name}</td>
                    <td className="px-4 py-3 text-text-secondary uppercase">{user.role}</td>
                    <td className="px-4 py-3 text-text-secondary">{user.department}</td>
                    <td className="px-4 py-3 text-text-secondary">{user.username}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageWrapper>
  );
};

export default SuperAdminDashboard;
