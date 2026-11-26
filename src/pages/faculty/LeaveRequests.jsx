import React, { useState, useContext, useMemo } from 'react';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { AppContext } from '../../context/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CalendarRange, CheckCircle, XCircle, Clock, Plus } from 'lucide-react';

const LeaveRequests = () => {
  const { auth, students, leaveRequests, submitLeaveRequest, showToast } = useContext(AppContext);
  const [showModal, setShowModal] = useState(false);

  const departments = [
    'Mechanical', 'Automobile', 'Civil', 'Electrical and Electronic',
    'Electronics and Communication', 'Computer', 'Communication and Computer Networking',
  ];
  const years = ['1st Year', '2nd Year', '3rd Year'];

  const facultyDept = auth.user?.department || departments[0];
  const [selectedDept, setSelectedDept] = useState(facultyDept);
  const [selectedYear, setSelectedYear] = useState('');
  
  const isComputer = facultyDept === 'Computer' || selectedDept === 'Computer';
  const sections = isComputer ? ['A', 'B'] : ['Single'];
  const [selectedSection, setSelectedSection] = useState(isComputer ? '' : 'Single');

  const [selectedStudent, setSelectedStudent] = useState('');
  const [leaveType, setLeaveType] = useState('OD');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');

  // Filter students for the dropdown
  const filteredStudents = useMemo(() => {
    if (!selectedDept || !selectedYear || !selectedSection) return [];
    return students.filter(s => 
      s.department === selectedDept && 
      s.year === selectedYear && 
      s.section === selectedSection
    );
  }, [selectedDept, selectedYear, selectedSection, students]);

  // Filter requests for the current faculty
  const myRequests = useMemo(() => {
    return leaveRequests.filter(r => r.submittedBy === auth.user?.username);
  }, [leaveRequests, auth.user]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedStudent || !date || !reason) {
      showToast('Please fill all fields', 'error');
      return;
    }
    const student = filteredStudents.find(s => s.regNo === selectedStudent);
    if (!student) return;

    submitLeaveRequest({
      studentRegNo: student.regNo,
      studentName: student.name,
      department: selectedDept,
      year: selectedYear,
      section: selectedSection,
      type: leaveType,
      date,
      reason,
      submittedBy: auth.user.username
    });

    setShowModal(false);
    setSelectedStudent('');
    setReason('');
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 flex items-center gap-1"><CheckCircle className="w-3 h-3"/> Approved</span>;
      case 'Rejected':
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 flex items-center gap-1"><XCircle className="w-3 h-3"/> Rejected</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 flex items-center gap-1"><Clock className="w-3 h-3"/> Pending</span>;
    }
  };

  return (
    <PageWrapper title="Leave & OD Requests">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          <p className="text-slate-500 text-sm">Manage On-Duty (OD) and Medical Leave (ML) requests for your students.</p>
          <Button onClick={() => setShowModal(true)} className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white w-full sm:w-auto">
            <Plus className="w-4 h-4" /> New Request
          </Button>
        </div>

        <Card>
          <CardHeader className="bg-slate-50 border-b border-slate-100">
            <CardTitle className="text-slate-700 flex items-center gap-2 text-lg">
              <CalendarRange className="w-5 h-5 text-indigo-500" />
              My Submitted Requests
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {myRequests.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                No leave requests submitted yet.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {myRequests.map((req) => (
                    <div key={req.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-800 text-sm">{req.studentName}</div>
                          <div className="text-xs text-slate-500">{req.studentRegNo} • {req.year} (Sec {req.section})</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${req.type === 'OD' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                          {req.type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg italic">{req.reason}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-slate-500 font-medium">{req.date}</span>
                        {getStatusBadge(req.status)}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-100">
                      <th className="px-6 py-4 font-medium">Date</th>
                      <th className="px-6 py-4 font-medium">Student</th>
                      <th className="px-6 py-4 font-medium">Class</th>
                      <th className="px-6 py-4 font-medium">Type</th>
                      <th className="px-6 py-4 font-medium">Reason</th>
                      <th className="px-6 py-4 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{req.date}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-800">{req.studentName}</div>
                          <div className="text-xs text-slate-500">{req.studentRegNo}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">
                          {req.year} • Sec {req.section}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${req.type === 'OD' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                            {req.type}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate" title={req.reason}>
                          {req.reason}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end">{getStatusBadge(req.status)}</div>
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
      </div>

      {/* New Request Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-xl font-bold text-slate-800">New Leave/OD Request</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
              <form id="leave-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Department</label>
                    <Select value={selectedDept} onChange={(e) => {
                      setSelectedDept(e.target.value);
                      setSelectedSection(e.target.value === 'Computer' ? '' : 'Single');
                    }} disabled>
                      {departments.map(d => <option key={d} value={d}>{d}</option>)}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Year</label>
                    <Select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} required>
                      <option value="" disabled>Select Year</option>
                      {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </Select>
                  </div>
                </div>

                {isComputer && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Section</label>
                    <Select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)} required>
                      <option value="" disabled>Select Section</option>
                      {sections.map(s => <option key={s} value={s}>Section {s}</option>)}
                    </Select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Student</label>
                  <Select 
                    value={selectedStudent} 
                    onChange={(e) => setSelectedStudent(e.target.value)} 
                    required 
                    disabled={!selectedYear || !selectedSection || filteredStudents.length === 0}
                  >
                    <option value="" disabled>
                      {filteredStudents.length === 0 ? 'No students found' : 'Select a student'}
                    </option>
                    {filteredStudents.map(s => (
                      <option key={s.regNo} value={s.regNo}>{s.name} ({s.regNo})</option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Type</label>
                    <Select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} required>
                      <option value="OD">On-Duty (OD)</option>
                      <option value="ML">Medical Leave (ML)</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Date</label>
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Reason</label>
                  <textarea 
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    placeholder="Enter reason for leave/OD..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all min-h-[100px] resize-none"
                  />
                </div>
              </form>
            </div>
            
            <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" form="leave-form" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                Submit Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default LeaveRequests;
