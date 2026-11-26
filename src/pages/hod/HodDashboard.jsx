import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { FilterBar } from '../../components/shared/FilterBar';
import { AttendanceTable } from '../../components/shared/AttendanceTable';
import { Button } from '../../components/ui/Button';
import { AppContext } from '../../context/AppContext';
import { HOURS } from '../../utils/studentUtils';

const HodDashboard = () => {
  const { auth, getSessionStudents, saveCurrentSession } = useContext(AppContext);
  const navigate = useNavigate();

  const isComputer = auth?.user?.department === 'Computer';
  const initialSection = isComputer ? 'A' : 'Single';

  const [filters, setFilters] = useState({
    year: { type: 'select', value: '1st Year', options: ['All', '1st Year', '2nd Year', '3rd Year'] },
    section: { type: 'select', value: initialSection, options: isComputer ? ['All', 'A', 'B'] : ['Single'] },
    date: { type: 'date', value: new Date().toISOString().split('T')[0] },
    hour: { type: 'select', value: HOURS[0], options: HOURS },
    search: { type: 'search', value: '' }
  });

  const [students, setStudents] = useState([]);

  useEffect(() => {
    // Load students for current year, section, date, hour, and department
    const baseStudents = getSessionStudents(filters.year.value, filters.section.value, auth.user.department, filters.date.value, filters.hour.value);
    // eslint-disable-next-line
    setStudents(baseStudents);
    // eslint-disable-next-line
  }, [filters.year.value, filters.section.value, filters.date.value, filters.hour.value]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: { ...prev[key], value }
    }));
  };

  const handleToggleAttendance = (id) => {
    setStudents(prev => prev.map(s => {
      if (s.id === id) {
        let nextStatus = 'Present';
        if (s.status === 'Present') nextStatus = 'Absent';
        else if (s.status === 'Absent') nextStatus = 'Leave';
        else if (s.status === 'Leave') nextStatus = 'Present';
        return { ...s, status: nextStatus };
      }
      return s;
    }));
  };

  const handleReset = () => {
    setStudents(prev => prev.map(s => ({ ...s, status: 'Present' })));
  };

  const handleMarkLeave = () => {
    setStudents(prev => prev.map(s => ({ ...s, status: 'Leave' })));
  };

  const handleSaveDraft = () => {
    saveCurrentSession({
      year: filters.year.value,
      section: filters.section.value,
      date: filters.date.value,
      hour: filters.hour.value,
      department: auth.user.department,
      students: students
    });
  };

  const handleNext = () => {
    handleSaveDraft();
    navigate(`/${auth.role}/summary`);
  };

  // Filter students before displaying
  const displayedStudents = students.filter(s => {
    if (filters.search.value) {
      const q = filters.search.value.toLowerCase();
      return s.name.toLowerCase().includes(q) || s.regNo.toLowerCase().includes(q);
    }
    return true;
  });

  const presentCount = students.filter(s => s.status === 'Present').length;
  const absentCount = students.filter(s => s.status === 'Absent').length;
  const leaveCount = students.filter(s => s.status === 'Leave').length;
  const validTotal = presentCount + absentCount;
  const percent = validTotal > 0 ? Math.round((presentCount / validTotal) * 100) : (leaveCount > 0 ? 100 : 0);

  return (
    <PageWrapper title="Mark Attendance">
      <FilterBar filters={filters} onFilterChange={handleFilterChange} />
      
      <div className="mt-6 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-white p-4 rounded-xl shadow-sm border border-border-gray">
        <span className="text-text-secondary font-medium">Showing {displayedStudents.length} students</span>
        <div className="flex flex-wrap gap-4 font-semibold items-center">
          <span className="text-success-green">✅ Present: {presentCount}</span>
          <span className="text-danger-red">❌ Absent: {absentCount}</span>
          <span className="text-indigo-600">🏖️ Leave: {leaveCount}</span>
          <span className="text-primary-blue bg-blue-50 px-3 py-1 rounded-lg">📊 {percent}%</span>
        </div>
      </div>

      <AttendanceTable 
        students={displayedStudents} 
        onToggleAttendance={handleToggleAttendance} 
      />

      <div className="fixed bottom-0 left-0 md:left-64 right-0 bg-surface-white border-t border-border-gray p-4 flex flex-col sm:flex-row gap-4 justify-between items-center z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
          <Button variant="ghost" className="text-danger-red hover:text-red-700 hover:bg-red-50 text-sm py-2 px-3" onClick={handleReset}>
            Reset to Present
          </Button>
          <Button variant="ghost" className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 text-sm py-2 px-3" onClick={handleMarkLeave}>
            🏖️ Mark All Leave (Festival)
          </Button>
        </div>
        <div className="flex gap-3 w-full sm:w-auto justify-center sm:justify-end">
          <Button variant="outline" className="w-1/2 sm:w-auto py-2" onClick={handleSaveDraft}>Save Draft</Button>
          <Button className="w-1/2 sm:w-auto py-2" onClick={handleNext}>Next: View Summary &rarr;</Button>
        </div>
      </div>
      <div className="h-20"></div> {/* Spacer for fixed bottom bar */}
    </PageWrapper>
  );
};

export default HodDashboard;
