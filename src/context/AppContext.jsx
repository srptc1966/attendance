/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { normalizeDeptName, normalizeSection, getDeptCode, HOURS } from '../utils/studentUtils';
import { makeDetailedSessionId } from '../utils/hourAttendanceUtils';
export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  // Auth State
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('ams_auth');
    return saved ? JSON.parse(saved) : { isLoggedIn: false, role: null, user: null };
  });

  const [showViewDataModal, setShowViewDataModal] = useState(false);

  // Database States
  const [users, setUsers] = useState([]);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({ currentSession: null, submittedSessions: [] });
  const [detailedSessions, setDetailedSessions] = useState([]);
  
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  const hasStudentRequestsTableRef = useRef(true);
  const [alerts, setAlerts] = useState([]);

  const [studentRequests, setStudentRequests] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [attendanceHistory, setAttendanceHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('ams_attendance_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // --- Browser Notification Helper ---
  const notifyBrowser = (title, body) => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification(title, { body });
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission().then(permission => {
        if (permission === "granted") {
          new Notification(title, { body });
        }
      });
    }
  };

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Sync auth to local storage
  useEffect(() => localStorage.setItem('ams_auth', JSON.stringify(auth)), [auth]);

  // Clean up stale localStorage keys
  useEffect(() => {
    localStorage.removeItem('ams_alerts');
    localStorage.removeItem('ams_student_requests');
  }, []);

  // Initial Fetch & Realtime subscriptions
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [usersRes, studentsRes, attendanceRes, requestsRes, detailedRes, alertsRes, leaveRes] = await Promise.allSettled([
          supabase.from('users').select('id, name, username, email, role, department, created_at'),
          supabase.from('students').select('*'),
          supabase.from('attendance_sessions').select('*'),
          supabase.from('student_requests').select('*'),
          supabase.from('detailed_sessions').select('*'),
          supabase.from('alerts').select('*'),
          supabase.from('leave_requests').select('*')
        ]);

        if (usersRes.status === 'fulfilled' && usersRes.value.data) {
          const dbUsers = usersRes.value.data;
          setUsers(dbUsers);
          
          setAuth(prevAuth => {
            if (prevAuth.isLoggedIn && prevAuth.user) {
              const currentUser = dbUsers.find(u => u.username === prevAuth.user.username);
              if (currentUser) {
                return { ...prevAuth, user: currentUser, role: currentUser.role };
              } else {
                localStorage.removeItem('jwtToken');
                return { isLoggedIn: false, role: null, user: null };
              }
            }
            return prevAuth;
          });
        }
        
        if (studentsRes.status === 'fulfilled' && studentsRes.value.data) {
          setStudents(studentsRes.value.data.map(s => {
            const dept = normalizeDeptName(s.department, 'Mechanical');
            const sec = normalizeSection(s.section, dept);
            return {
              ...s,
              department: dept,
              section: sec,
              regNo: s.reg_no,
              departmentCode: s.department_code || getDeptCode(dept)
            };
          }));
        }
        
        if (attendanceRes.status === 'fulfilled' && attendanceRes.value.data) {
          const mapped = attendanceRes.value.data.map(row => ({
            id: row.id,
            date: row.date,
            hour: row.hour || 'Hour 1',
            department: row.department,
            year: row.year,
            section: row.section,
            absenteesCount: Number(row.absentees_count),
            status: row.status === 'Pending Approval' ? 'Pending' : row.status,
            forwardedToAdmin: row.forwarded_to_admin
          }));
          setAttendance(prev => ({ ...prev, submittedSessions: mapped }));
        }

        if (requestsRes.status === 'fulfilled' && requestsRes.value.data) {
          setStudentRequests(requestsRes.value.data.map(r => ({
            id: r.id,
            requestType: r.request_type,
            name: r.name,
            regNo: r.reg_no,
            gender: r.gender,
            year: r.year,
            section: r.section,
            department: r.department,
            reason: r.reason,
            status: r.status,
            createdAt: r.created_at
          })));
        }

        let dbDetailed = [];
        if (detailedRes.status === 'fulfilled' && detailedRes.value.data) {
          dbDetailed = detailedRes.value.data.map(s => ({
            ...s,
            hour: s.hour || 'Hour 1',
            department: normalizeDeptName(s.department),
            absenteesCount: s.absenteesCount ?? s.absentees_count ?? (s.absenteesList ? s.absenteesList.length : 0),
            submittedBy: s.submittedBy || s.submitted_by || 'faculty',
            submittedAt: s.submittedAt || s.submitted_at || s.date,
            absenteesList: typeof s.absenteesList === 'string' ? (s.absenteesList ? JSON.parse(s.absenteesList) : []) : 
                          (typeof s.absentees_list === 'string' ? (s.absentees_list ? JSON.parse(s.absentees_list) : []) : (s.absenteesList || s.absentees_list || []))
          }));
        }

        let finalDetailedList = dbDetailed.sort((a, b) => new Date(b.submittedAt || b.date) - new Date(a.submittedAt || a.date));
        
        // If no detailed sessions are found in DB or localStorage, populate default initial sessions
        if (finalDetailedList.length === 0) {
          finalDetailedList = [
            {
              id: "det-default-1",
              date: new Date().toISOString().split('T')[0],
              department: "Computer",
              year: "3rd Year",
              section: "B",
              absenteesCount: 2,
              absenteesList: [
                { regNo: "25504377", name: "RITHIK AUSTIN V" },
                { regNo: "25504383", name: "SABRISH M" }
              ],
              submittedBy: "fac_cse",
              status: "Pending Approval",
              submittedAt: new Date().toISOString()
            },
            {
              id: "det-default-2",
              date: "2026-07-29",
              department: "Computer",
              year: "3rd Year",
              section: "A",
              absenteesCount: 3,
              absenteesList: [
                { regNo: "25504328", name: "ABI R" },
                { regNo: "25504335", name: "C U SRIHARI" },
                { regNo: "25504339", name: "DHARANEESH V" }
              ],
              submittedBy: "fac_cse",
              status: "Rejected",
              submittedAt: "2026-07-29T05:55:35.555Z"
            },
            {
              id: "det-default-3",
              date: "2026-07-28",
              department: "Computer",
              year: "3rd Year",
              section: "B",
              absenteesCount: 6,
              absenteesList: [
                { regNo: "25504377", name: "RITHIK AUSTIN V" },
                { regNo: "25504389", name: "SARATH S" },
                { regNo: "25504398", name: "SIVANESH S" },
                { regNo: "25504399", name: "SIVAPRAKASH M" },
                { regNo: "24507751", name: "MADHAN B" },
                { regNo: "25506648", name: "LAKSHANA R" }
              ],
              submittedBy: "fac_cse",
              status: "Rejected",
              submittedAt: "2026-07-28T04:59:00.256Z"
            }
          ];
          // Try inserting default sessions into DB in background
          finalDetailedList.forEach(s => {
            const dbRecord = {
              id: s.id,
              date: s.date,
              department: s.department,
              year: s.year,
              section: s.section,
              absentees_count: s.absenteesCount,
              absenteesCount: s.absenteesCount,
              absentees_list: JSON.stringify(s.absenteesList),
              absenteesList: JSON.stringify(s.absenteesList),
              submitted_by: s.submittedBy,
              submittedBy: s.submittedBy,
              status: s.status,
              submitted_at: s.submittedAt,
              submittedAt: s.submittedAt
            };
            supabase.from('detailed_sessions').insert([dbRecord]).then(() => {});
          });
        }

        setDetailedSessions(finalDetailedList);

        if (alertsRes.status === 'fulfilled' && alertsRes.value.data) {
          setAlerts(alertsRes.value.data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
        }

        if (leaveRes.status === 'fulfilled' && leaveRes.value.data) {
          setLeaveRequests(leaveRes.value.data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
        }

        // Fetch modification history if table exists
        try {
          const histRes = await supabase.from('attendance_modification_history').select('*');
          if (histRes.data && histRes.data.length > 0) {
            const mappedHist = histRes.data
              .map(h => ({
                id: h.id,
                date: h.date,
                department: h.department,
                year: h.year,
                section: h.section,
                studentRegNo: h.student_reg_no,
                studentName: h.student_name,
                hour: h.hour,
                oldStatus: h.old_status,
                newStatus: h.new_status,
                affectedHours: h.affected_hours,
                modifiedBy: h.modified_by,
                modifiedAt: h.modified_at
              }))
              .sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
            setAttendanceHistory(mappedHist);
            localStorage.setItem('ams_attendance_history', JSON.stringify(mappedHist.slice(0, 200)));
          }
        } catch {
          // Table may not exist yet; localStorage fallback remains active
        }
      } catch (err) {
        console.error("Exception fetching initial data from Supabase:", err);
      }
    };

    fetchInitialData();

    // Subscribe to changes across all tables for realtime updates
    const attendanceSub = supabase.channel('public:attendance_sessions')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_sessions' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        setAttendance(prev => {
          let updatedSessions = [...prev.submittedSessions];
          if (eventType === 'INSERT' && newRow) {
            const mappedNew = {
              id: newRow.id,
              date: newRow.date,
              hour: newRow.hour || 'Hour 1',
              department: newRow.department,
              year: newRow.year,
              section: newRow.section,
              absenteesCount: Number(newRow.absentees_count),
              status: newRow.status === 'Pending Approval' ? 'Pending' : newRow.status,
              forwardedToAdmin: newRow.forwarded_to_admin
            };
            if (!updatedSessions.some(s => s.id === mappedNew.id)) {
              updatedSessions.push(mappedNew);
            }
          } else if (eventType === 'UPDATE' && newRow) {
            updatedSessions = updatedSessions.map(s => s.id === newRow.id ? {
              id: newRow.id,
              date: newRow.date,
              hour: newRow.hour || 'Hour 1',
              department: newRow.department,
              year: newRow.year,
              section: newRow.section,
              absenteesCount: Number(newRow.absentees_count),
              status: newRow.status === 'Pending Approval' ? 'Pending' : newRow.status,
              forwardedToAdmin: newRow.forwarded_to_admin
            } : s);
          } else if (eventType === 'DELETE' && oldRow) {
            updatedSessions = updatedSessions.filter(s => s.id !== oldRow.id);
          }
          return { ...prev, submittedSessions: updatedSessions };
        });
      })
      .subscribe();

    const detailedSub = supabase.channel('public:detailed_sessions')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'detailed_sessions' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          const mapped = {
            ...newRow,
            hour: newRow.hour || 'Hour 1',
            department: normalizeDeptName(newRow.department),
            absenteesCount: newRow.absenteesCount ?? newRow.absentees_count ?? 0,
            submittedBy: newRow.submittedBy || newRow.submitted_by || 'faculty',
            submittedAt: newRow.submittedAt || newRow.submitted_at || newRow.date,
            absenteesList: typeof newRow.absenteesList === 'string' ? (newRow.absenteesList ? JSON.parse(newRow.absenteesList) : []) : 
                          (typeof newRow.absentees_list === 'string' ? (newRow.absentees_list ? JSON.parse(newRow.absentees_list) : []) : (newRow.absenteesList || newRow.absentees_list || []))
          };
          setDetailedSessions(prev => {
            const updated = prev.some(s => s.id === mapped.id) ? prev : [mapped, ...prev];
            return updated;
          });
        } else if (eventType === 'UPDATE' && newRow) {
          const mapped = {
            ...newRow,
            hour: newRow.hour || 'Hour 1',
            department: normalizeDeptName(newRow.department),
            absenteesCount: newRow.absenteesCount ?? newRow.absentees_count ?? 0,
            submittedBy: newRow.submittedBy || newRow.submitted_by || 'faculty',
            submittedAt: newRow.submittedAt || newRow.submitted_at || newRow.date,
            absenteesList: typeof newRow.absenteesList === 'string' ? (newRow.absenteesList ? JSON.parse(newRow.absenteesList) : []) : 
                          (typeof newRow.absentees_list === 'string' ? (newRow.absentees_list ? JSON.parse(newRow.absentees_list) : []) : (newRow.absenteesList || newRow.absentees_list || []))
          };
          setDetailedSessions(prev => {
            const updated = prev.map(s => s.id === mapped.id ? { ...s, ...mapped } : s);
            return updated;
          });
        } else if (eventType === 'DELETE' && oldRow) {
          setDetailedSessions(prev => {
            const updated = prev.filter(s => s.id !== oldRow.id);
            return updated;
          });
        }
      })
      .subscribe();

    const requestsSub = supabase.channel('public:student_requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_requests' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          const mapped = {
            id: newRow.id,
            requestType: newRow.request_type,
            name: newRow.name,
            regNo: newRow.reg_no,
            gender: newRow.gender,
            year: newRow.year,
            section: newRow.section,
            department: newRow.department,
            reason: newRow.reason,
            status: newRow.status,
            createdAt: newRow.created_at
          };
          setStudentRequests(prev => prev.some(r => r.id === mapped.id) ? prev : [mapped, ...prev]);
        } else if (eventType === 'UPDATE' && newRow) {
          const mapped = {
            id: newRow.id,
            requestType: newRow.request_type,
            name: newRow.name,
            regNo: newRow.reg_no,
            gender: newRow.gender,
            year: newRow.year,
            section: newRow.section,
            department: newRow.department,
            reason: newRow.reason,
            status: newRow.status,
            createdAt: newRow.created_at
          };
          setStudentRequests(prev => prev.map(r => r.id === mapped.id ? { ...r, ...mapped } : r));
        } else if (eventType === 'DELETE' && oldRow) {
          setStudentRequests(prev => prev.filter(r => r.id !== oldRow.id));
        }
      })
      .subscribe();

    const leaveSub = supabase.channel('public:leave_requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leave_requests' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          setLeaveRequests(prev => prev.some(r => r.id === newRow.id) ? prev : [newRow, ...prev]);
        } else if (eventType === 'UPDATE' && newRow) {
          setLeaveRequests(prev => prev.map(r => r.id === newRow.id ? { ...r, ...newRow } : r));
        } else if (eventType === 'DELETE' && oldRow) {
          setLeaveRequests(prev => prev.filter(r => r.id !== oldRow.id));
        }
      })
      .subscribe();

    const alertsSub = supabase.channel('public:alerts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          setAlerts(prev => {
            if (prev.some(a => a.id === newRow.id)) return prev;
            let forMe = false;
            if (auth.role === 'admin' || auth.role === 'superadmin') {
              forMe = newRow.department === 'Admin' || newRow.department === 'All';
            } else {
              forMe = newRow.department === auth.user?.department || newRow.department === 'All';
            }
            if (forMe && !newRow.read) {
              notifyBrowser('Attendance System', newRow.message);
            }
            return [newRow, ...prev];
          });
        } else if (eventType === 'UPDATE' && newRow) {
          setAlerts(prev => prev.map(a => a.id === newRow.id ? { ...a, ...newRow } : a));
        } else if (eventType === 'DELETE' && oldRow) {
          setAlerts(prev => prev.filter(a => a.id !== oldRow.id));
        }
      })
      .subscribe();

    const usersSub = supabase.channel('public:users')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          const safeUser = { ...newRow };
          delete safeUser.password;
          setUsers(prev => prev.some(u => u.id === safeUser.id) ? prev : [...prev, safeUser]);
        } else if (eventType === 'UPDATE' && newRow) {
          const safeUser = { ...newRow };
          delete safeUser.password;
          setUsers(prev => prev.map(u => u.id === safeUser.id ? { ...u, ...safeUser } : u));
        } else if (eventType === 'DELETE' && oldRow) {
          setUsers(prev => prev.filter(u => u.id !== oldRow.id));
        }
      })
      .subscribe();

    const studentsSub = supabase.channel('public:students')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, payload => {
        const { eventType, new: newRow, old: oldRow } = payload;
        if (eventType === 'INSERT' && newRow) {
          const mapped = { ...newRow, regNo: newRow.reg_no, departmentCode: newRow.department_code };
          setStudents(prev => prev.some(s => s.id === mapped.id) ? prev : [...prev, mapped]);
        } else if (eventType === 'UPDATE' && newRow) {
          const mapped = { ...newRow, regNo: newRow.reg_no, departmentCode: newRow.department_code };
          setStudents(prev => prev.map(s => s.id === mapped.id ? { ...s, ...mapped } : s));
        } else if (eventType === 'DELETE' && oldRow) {
          setStudents(prev => prev.filter(s => s.id !== oldRow.id));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(attendanceSub);
      supabase.removeChannel(detailedSub);
      supabase.removeChannel(requestsSub);
      supabase.removeChannel(leaveSub);
      supabase.removeChannel(alertsSub);
      supabase.removeChannel(usersSub);
      supabase.removeChannel(studentsSub);
    };
  }, [auth.isLoggedIn]);

  // Polling for alerts (Simulating Realtime for Local DB)
  useEffect(() => {
    if (!auth.isLoggedIn) return;
    
    const fetchAlerts = async () => {
      try {
        const { data, error } = await supabase.from('alerts').select('*');
        if (!error && data) {
          setAlerts(prev => {
            // Only update if there's a new alert to avoid unnecessary re-renders
            if (data.length !== prev.length) {
              
              // Trigger browser notification for newly fetched alerts
              if (data.length > prev.length && prev.length > 0) {
                const newAlerts = data.slice(prev.length);
                newAlerts.forEach(latest => {
                  let forMe = false;
                  if (auth.role === 'admin' || auth.role === 'superadmin') {
                    forMe = latest.department === 'Admin' || latest.department === 'All';
                  } else {
                    forMe = latest.department === auth.user?.department;
                  }
                  if (forMe && !latest.read) {
                    notifyBrowser('Attendance System', latest.message);
                  }
                });
              }
              
              return data;
            }
            return prev;
          });
        }
      } catch (err) {
        console.error("Error polling alerts:", err);
      }
    };

    const interval = setInterval(fetchAlerts, 10000); // Poll every 10 seconds
    return () => clearInterval(interval);
  }, [auth.isLoggedIn, auth.role, auth.user]);

  // Automatic Low Attendance Warning Checker
  useEffect(() => {
    if (students.length === 0 || !attendance.submittedSessions.length || !detailedSessions.length) return;

    // We only want to check once per day to avoid spamming alerts.
    const lastChecked = localStorage.getItem('ams_last_checked_defaulters');
    const today = new Date().toDateString();
    
    if (lastChecked === today) return; // already checked today

    let newAlerts = [];
    
    students.forEach(student => {
      const classSessions = attendance.submittedSessions.filter(s => 
        s.department === student.department && 
        s.year === student.year && 
        s.section === student.section && 
        s.status === 'Approved'
      );
      const workingDays = classSessions.length;

      const absentSessions = detailedSessions.filter(s => 
        s.department === student.department && 
        s.year === student.year && 
        s.section === student.section && 
        s.status === 'Approved' && 
        s.absenteesList.some(abs => abs.regNo === student.regNo)
      );
      const absentDays = absentSessions.length;
      const presentDays = Math.max(0, workingDays - absentDays);

      const percentage = workingDays > 0 ? Math.round((presentDays / workingDays) * 100) : 100;

      if (percentage < 75 && workingDays > 0) { 
        newAlerts.push({
          id: Date.now() + Math.random(),
          message: `Low Attendance Warning: ${student.name} (${student.regNo}) is at ${percentage}%.`,
          type: 'warning',
          department: student.department,
          read: false,
          date: new Date().toISOString()
        });
      }
    });

    if (newAlerts.length > 0) {
      setAlerts(prev => [...prev, ...newAlerts]);
    }
    
    localStorage.setItem('ams_last_checked_defaulters', today);
  }, [students, attendance.submittedSessions, detailedSessions]);

  const login = (role, user, token) => {
    localStorage.setItem('jwtToken', token);
    setAuth({ isLoggedIn: true, role, user });
  };
  
  const logout = () => {
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('ams_oauth_role');
    supabase.auth.signOut().catch(() => {});
    setAuth({ isLoggedIn: false, role: null, user: null });
  };

  // Auto-logout after 30 minutes of inactivity
  useEffect(() => {
    if (!auth.isLoggedIn) return;
    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    let timeoutId;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        localStorage.removeItem('jwtToken');
        localStorage.removeItem('ams_oauth_role');
        supabase.auth.signOut().catch(() => {});
        setAuth({ isLoggedIn: false, role: null, user: null });
        setToast({ show: true, message: 'Session expired due to inactivity. Please log in again.', type: 'info' });
      }, IDLE_TIMEOUT_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(ev => window.removeEventListener(ev, resetTimer));
    };
  }, [auth.isLoggedIn]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'info' }), 3000);
  };

  const sendAlert = async (department, message) => {
    const newAlert = { 
      id: 'alert-' + Date.now().toString() + '-' + Math.random().toString(36).substring(2, 6), 
      department, 
      message, 
      read: false, 
      date: new Date().toISOString().split('T')[0] 
    };
    try {
      const { data, error } = await supabase.from('alerts').insert([newAlert]).select();
      if (error) {
        console.error("Error saving alert to DB:", error);
      } else if (data && data[0]) {
        setAlerts(prev => prev.some(a => a.id === data[0].id) ? prev : [data[0], ...prev]);
        
        let forMe = false;
        if (auth.role === 'admin' || auth.role === 'superadmin') {
          forMe = department === 'Admin' || department === 'All';
        } else {
          forMe = department === auth.user?.department || department === 'All';
        }
        if (forMe) {
          notifyBrowser('Attendance System', message);
        }
      }
    } catch (e) {
      console.error("Exception in sendAlert:", e);
    }
  };

  const markAlertAsRead = async (id) => {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a));
    try {
      await supabase.from('alerts').update({ read: true }).eq('id', id);
    } catch (e) {
      console.error("Error updating alert status in DB:", e);
    }
  };

  // --- Users Methods ---
  const addUser = async (newUser) => {
    const insertData = { ...newUser };
    if (insertData.email) insertData.email = insertData.email.trim().toLowerCase();
    else delete insertData.email;
    delete insertData.id;
    delete insertData.created_at;
    let { data, error } = await supabase.from('users').insert([insertData]).select('id, name, username, email, role, department, created_at');
    if (error && /email|column/i.test(error.message || '')) {
      const legacy = { ...insertData };
      delete legacy.email;
      const retry = await supabase.from('users').insert([legacy]).select('id, name, username, role, department, created_at');
      data = retry.data;
      error = retry.error;
    }
    if (error) {
      console.error("Supabase insert user error:", error);
      showToast("Error adding user: " + error.message, 'error');
    } else if (data) {
      setUsers(prev => [...prev, data[0]]);
      showToast("User added successfully", 'success');
    }
  };
  const updateUser = async (id, updatedUser) => {
    const updateData = { ...updatedUser };
    if (updateData.email) updateData.email = updateData.email.trim().toLowerCase();
    else delete updateData.email;
    if (!updateData.password) delete updateData.password;
    delete updateData.id;
    delete updateData.created_at;
    let { error } = await supabase.from('users').update(updateData).eq('id', id);
    if (error && /email|column/i.test(error.message || '')) {
      const legacy = { ...updateData };
      delete legacy.email;
      const retry = await supabase.from('users').update(legacy).eq('id', id);
      error = retry.error;
    }
    if (error) {
      console.error("Supabase update user error:", error);
      showToast("Error updating user: " + error.message, 'error');
    } else {
      const safeUpdate = { ...updatedUser };
      delete safeUpdate.password;
      setUsers(prev => prev.map(u => u.id === id ? { ...u, ...safeUpdate, email: updateData.email ?? u.email } : u));
      showToast("User updated successfully", 'success');
    }
  };
  const deleteUser = async (id) => {
    const { error } = await supabase.from('users').delete().eq('id', id);
    if (error) {
      console.error("Supabase delete user error:", error);
      showToast("Error deleting user: " + error.message, 'error');
    } else {
      setUsers(prev => prev.filter(u => u.id !== id));
      showToast("User deleted successfully", 'success');
    }
  };

  // --- Students Methods ---
  const addStudent = async (newStudent) => {
    const studentDept = normalizeDeptName(newStudent.department, 'Mechanical');
    const studentSec = normalizeSection(newStudent.section, studentDept);
    const studentId = newStudent.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined);
    const dbStudent = {
      id: studentId,
      reg_no: newStudent.regNo,
      name: newStudent.name,
      gender: newStudent.gender || 'Male',
      year: newStudent.year,
      section: studentSec,
      department: studentDept,
      department_code: newStudent.departmentCode || getDeptCode(studentDept)
    };
    const { data, error } = await supabase.from('students').insert([dbStudent]).select();
    if (error) {
      console.error("Supabase insert student error:", error);
      showToast("Error adding student: " + error.message, 'error');
    } else if (data) {
      setStudents(prev => [...prev, { ...data[0], regNo: data[0].reg_no, departmentCode: data[0].department_code }]);
      showToast("Student added successfully", 'success');
    }
  };
  const updateStudent = async (id, updatedStudent) => {
    const studentDept = normalizeDeptName(updatedStudent.department, 'Mechanical');
    const studentSec = normalizeSection(updatedStudent.section, studentDept);
    const dbStudent = {
      reg_no: updatedStudent.regNo,
      name: updatedStudent.name,
      gender: updatedStudent.gender || 'Male',
      year: updatedStudent.year,
      section: studentSec,
      department: studentDept,
      department_code: updatedStudent.departmentCode || getDeptCode(studentDept)
    };
    const { error } = await supabase.from('students').update(dbStudent).eq('id', id);
    if (error) {
      console.error("Supabase update student error:", error);
      showToast("Error updating student: " + error.message, 'error');
    } else {
      setStudents(prev => prev.map(s => s.id === id ? { ...s, ...updatedStudent, department: studentDept, section: studentSec } : s));
      showToast("Student updated successfully", 'success');
    }
  };
  const deleteStudent = async (id) => {
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) {
      console.error("Supabase delete student error:", error);
      showToast("Error deleting student: " + error.message, 'error');
    } else {
      setStudents(prev => prev.filter(s => s.id !== id));
      showToast("Student deleted successfully", 'success');
    }
  };

  const importStudentsBulk = async (importedStudents, department, year, replaceExisting, targetSection) => {
    try {
      if (replaceExisting) {
        let deleteQuery = supabase
          .from('students')
          .delete()
          .eq('department', department)
          .eq('year', year);
          
        if (targetSection && targetSection !== 'All') {
          deleteQuery = deleteQuery.eq('section', targetSection);
        }

        const { error: deleteError } = await deleteQuery;
          
        if (deleteError) {
          console.error("Supabase bulk delete students error:", deleteError);
          showToast("Error removing existing students: " + deleteError.message, 'error');
          return false;
        }
      }

      const dbStudents = importedStudents.map(s => {
        const studentDept = normalizeDeptName(s.department || department, department);
        const deptCode = getDeptCode(studentDept);
        const studentSec = s.section ? normalizeSection(s.section, studentDept) : (targetSection || (studentDept === 'Computer' ? 'A' : 'Single'));
        const studentYr = s.year || year;

        return {
          id: s.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined),
          reg_no: s.regNo,
          name: s.name,
          gender: s.gender || 'Male',
          year: studentYr,
          section: studentSec,
          department: studentDept,
          department_code: deptCode
        };
      });

      let studentsToInsert = [...dbStudents];
      if (!replaceExisting) {
        const existingRegNos = new Set(students.map(s => s.regNo.toLowerCase()));
        studentsToInsert = dbStudents.filter(s => !existingRegNos.has(s.reg_no.toLowerCase()));
        
        if (studentsToInsert.length === 0) {
          showToast("All imported students already exist in records.", 'info');
          return true;
        }
      }

      const { data, error: insertError } = await supabase
        .from('students')
        .insert(studentsToInsert)
        .select();

      if (insertError) {
        console.error("Supabase bulk insert students error:", insertError);
        showToast("Error importing students: " + insertError.message, 'error');
        return false;
      }

      if (data) {
        const newStudents = data.map(s => ({
          ...s,
          regNo: s.reg_no,
          departmentCode: s.department_code
        }));

        setStudents(prev => {
          let updated = [...prev];
          if (replaceExisting) {
            updated = updated.filter(s => !(s.department === department && s.year === year && (!targetSection || s.section === targetSection)));
          }
          return [...updated, ...newStudents];
        });

        showToast(`Successfully imported ${newStudents.length} students!`, 'success');
        return true;
      }
      return false;
    } catch (err) {
      console.error("Exception in bulk import:", err);
      showToast("Import failed: " + err.message, 'error');
      return false;
    }
  };

  // --- Attendance Methods ---
  const getSessionStudents = (year, section, department, date, hour = 'Hour 1') => {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const existing = attendance.submittedSessions.find(
      s => s.year === year && s.section === section && s.department === department && s.date === targetDate && (s.hour || 'Hour 1') === hour && s.status !== 'Rejected'
    );
    if (existing && existing.students) return existing.students; 

    return students
      .filter(s => (year === 'All' || s.year === year) && (section === 'All' || s.section === section) && s.department === department)
      .map(s => ({ ...s, status: 'Present' }));
  };

  const saveCurrentSession = (sessionData) => setAttendance(prev => ({ ...prev, currentSession: sessionData }));

  const submitAttendance = async (sessionData) => {
    const status = 'Approved';
    const hour = sessionData.hour || 'Hour 1';
    const payload = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : undefined,
      department: sessionData.department,
      year: sessionData.year,
      section: sessionData.section,
      absentees_count: Number(sessionData.absenteesCount),
      date: sessionData.date,
      hour,
      status: status,
      forwarded_to_admin: true
    };
    if (!payload.id) delete payload.id;
    
    // First clear duplicate if it exists for the same date, hour, dept, year, section
    const { error: deleteError } = await supabase
      .from('attendance_sessions')
      .delete()
      .eq('date', payload.date)
      .eq('hour', payload.hour)
      .eq('department', payload.department)
      .eq('year', payload.year)
      .eq('section', payload.section);
      
    if (deleteError) {
      console.error("Supabase delete duplicate session error:", deleteError);
    }
    
    let { data, error } = await supabase.from('attendance_sessions').insert([payload]).select();

    // Graceful fallback if the live DB has not yet added the `hour` column
    if (error && /hour|column/i.test(error.message || '')) {
      const legacyPayload = { ...payload };
      delete legacyPayload.hour;
      await supabase
        .from('attendance_sessions')
        .delete()
        .eq('date', legacyPayload.date)
        .eq('department', legacyPayload.department)
        .eq('year', legacyPayload.year)
        .eq('section', legacyPayload.section);
      const retry = await supabase.from('attendance_sessions').insert([legacyPayload]).select();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Supabase insert attendance_session error:", error);
      showToast("Supabase Error: " + error.message, 'error');
      return;
    }
    
    if (data && data[0]) {
      const newSession = {
        id: data[0].id,
        date: data[0].date,
        hour: data[0].hour || hour,
        department: data[0].department,
        year: data[0].year,
        section: data[0].section,
        absenteesCount: Number(data[0].absentees_count),
        status: data[0].status === 'Pending Approval' ? 'Pending' : data[0].status,
        forwardedToAdmin: data[0].forwarded_to_admin
      };
      setAttendance(prev => {
        const filtered = prev.submittedSessions.filter(
          s => !(s.date === newSession.date && (s.hour || 'Hour 1') === newSession.hour && s.department === newSession.department && s.year === newSession.year && s.section === newSession.section)
        );
        return {
          ...prev,
          submittedSessions: [...filtered, newSession]
        };
      });
      sendAlert(newSession.department, `Attendance recorded for ${newSession.year} Section ${newSession.section} (${newSession.hour}).`);
      showToast("Attendance saved & recorded successfully!", 'success');
    }
  };

  const approveSubmission = async (id, newAbsenteesCount) => {
    const updatePayload = { status: 'Approved', forwarded_to_admin: true };
    if (newAbsenteesCount !== undefined && newAbsenteesCount !== null) {
      updatePayload.absentees_count = Number(newAbsenteesCount);
    }
    const { error } = await supabase.from('attendance_sessions').update(updatePayload).eq('id', id);
    if (error) {
      console.error("Supabase approveSubmission error:", error);
      showToast('Error approving submission: ' + error.message, 'error');
      return false;
    }
    setAttendance(prev => ({
      ...prev,
      submittedSessions: prev.submittedSessions.map(s => s.id === id ? { 
        ...s, 
        status: 'Approved', 
        forwardedToAdmin: true,
        ...(newAbsenteesCount !== undefined && newAbsenteesCount !== null ? { absenteesCount: Number(newAbsenteesCount) } : {})
      } : s)
    }));
    
    const session = attendance.submittedSessions.find(s => s.id === id);
    if (session) {
      sendAlert(session.department, `Attendance for ${session.date} (${session.year} Sec ${session.section}) was Approved.`);
    }

    showToast('Attendance approved & sent to Principal successfully!', 'success');
    return true;
  };

  const rejectSubmission = async (id) => {
    const { error } = await supabase.from('attendance_sessions').update({ status: 'Rejected' }).eq('id', id);
    if (error) {
      console.error("Supabase rejectSubmission error:", error);
      showToast('Error rejecting submission: ' + error.message, 'error');
      return false;
    }
    setAttendance(prev => ({
      ...prev,
      submittedSessions: prev.submittedSessions.map(s => s.id === id ? { ...s, status: 'Rejected' } : s)
    }));

    const session = attendance.submittedSessions.find(s => s.id === id);
    if (session) {
      sendAlert(session.department, `Attendance for ${session.date} (${session.year} Sec ${session.section}) was Rejected.`);
    }

    showToast('Attendance request rejected successfully', 'success');
    return true;
  };

  const forwardSubmission = async (id) => {
    const { error } = await supabase.from('attendance_sessions').update({ forwarded_to_admin: true }).eq('id', id);
    if (error) {
      console.error("Supabase forwardSubmission error:", error);
      showToast('Error forwarding submission: ' + error.message, 'error');
      return false;
    }
    setAttendance(prev => ({
      ...prev,
      submittedSessions: prev.submittedSessions.map(s => s.id === id ? { ...s, forwardedToAdmin: true } : s)
    }));

    const session = attendance.submittedSessions.find(s => s.id === id);
    if (session) {
      sendAlert('Admin', `Attendance for ${session.department} (${session.year} Sec ${session.section}) was forwarded to Admin.`);
    }

    showToast('Submission forwarded successfully', 'success');
    return true;
  };

  const submitDetailedAttendance = async (sessionData) => {
    const normDept = normalizeDeptName(sessionData.department);
    const hour = sessionData.hour || 'Hour 1';
    const id = sessionData.id || makeDetailedSessionId(sessionData.date, normDept, sessionData.year, sessionData.section, hour);
    const newSession = {
      ...sessionData,
      id,
      department: normDept,
      hour,
      absenteesList: sessionData.absenteesList || [],
      absenteesCount: sessionData.absenteesCount ?? (sessionData.absenteesList ? sessionData.absenteesList.length : 0),
      status: 'Approved',
      submittedAt: new Date().toISOString()
    };

    const dbRecord = { 
      id: newSession.id,
      date: newSession.date,
      hour,
      department: normDept,
      year: newSession.year,
      section: newSession.section,
      absenteesCount: Number(newSession.absenteesCount),
      absenteesList: JSON.stringify(newSession.absenteesList),
      submittedBy: newSession.submittedBy,
      status: 'Approved',
      submittedAt: newSession.submittedAt
    };

    try {
      let { error } = await supabase.from('detailed_sessions').upsert([dbRecord]);
      if (error && /hour|column/i.test(error.message || '')) {
        const legacyRecord = { ...dbRecord };
        delete legacyRecord.hour;
        const retry = await supabase.from('detailed_sessions').upsert([legacyRecord]);
        error = retry.error;
      }
      if (error) throw error;
      
      setDetailedSessions(prev => {
        const filtered = prev.filter(s => s.id !== newSession.id);
        return [newSession, ...filtered];
      });

      await submitAttendance({
        department: normDept,
        year: newSession.year,
        section: newSession.section,
        absenteesCount: newSession.absenteesCount,
        date: newSession.date,
        hour
      }, 'hod');
    } catch (e) {
      console.error('Error saving detailed session to DB:', e);
      showToast('Error saving detailed attendance.', 'error');
    }
  };

  const saveHourCascadeAttendance = async ({
    date,
    department,
    year,
    section,
    fromHourIndex,
    attendanceGrid,
    submittedBy,
    historyEntry,
    historyEntries
  }) => {
    const normDept = normalizeDeptName(department);
    const nowIso = new Date().toISOString();

    const entriesToRecord = Array.isArray(historyEntries) && historyEntries.length > 0
      ? historyEntries
      : (historyEntry ? [historyEntry] : []);

    // 1. Record modification history (state + localStorage + Supabase if available)
    if (entriesToRecord.length > 0) {
      const fullEntries = entriesToRecord.map((entry, idx) => ({
        ...entry,
        id: entry.id || `hist-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        date,
        department: normDept,
        year,
        section,
        modifiedBy: submittedBy || 'faculty',
        modifiedAt: nowIso
      }));
      setAttendanceHistory(prev => {
        const next = [...fullEntries, ...prev].slice(0, 200);
        try {
          localStorage.setItem('ams_attendance_history', JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      supabase.from('attendance_modification_history').insert(fullEntries.map(fullEntry => ({
        id: fullEntry.id,
        date: fullEntry.date,
        department: fullEntry.department,
        year: fullEntry.year,
        section: fullEntry.section,
        student_reg_no: fullEntry.studentRegNo,
        student_name: fullEntry.studentName,
        hour: fullEntry.hour,
        old_status: fullEntry.oldStatus,
        new_status: fullEntry.newStatus,
        affected_hours: fullEntry.affectedHours,
        modified_by: fullEntry.modifiedBy,
        modified_at: fullEntry.modifiedAt
      }))).then(() => {});
    }

    // 2. Persist all affected hours (fromHourIndex .. 7) immediately to detailed_sessions & attendance_sessions
    const detailedUpserts = [];
    const sessionSummaries = [];

    for (let hIdx = fromHourIndex; hIdx < HOURS.length; hIdx++) {
      const hour = HOURS[hIdx];
      const absenteesList = attendanceGrid
        .filter(s => s.hours[hIdx] === 'Absent')
        .map(s => ({ regNo: s.regNo, name: s.name }));

      const detId = makeDetailedSessionId(date, normDept, year, section, hour);
      const sessionObj = {
        id: detId,
        date,
        hour,
        department: normDept,
        year,
        section,
        absenteesCount: absenteesList.length,
        absenteesList,
        submittedBy: submittedBy || 'faculty',
        status: 'Approved',
        submittedAt: nowIso
      };

      detailedUpserts.push({
        id: detId,
        date,
        hour,
        department: normDept,
        year,
        section,
        absenteesCount: absenteesList.length,
        absenteesList: JSON.stringify(absenteesList),
        submittedBy: submittedBy || 'faculty',
        status: 'Approved',
        submittedAt: nowIso
      });
      sessionSummaries.push(sessionObj);
    }

    // Optimistic state update for detailedSessions
    setDetailedSessions(prev => {
      const updatedIds = new Set(sessionSummaries.map(s => s.id));
      const remaining = prev.filter(s => !updatedIds.has(s.id));
      return [...sessionSummaries, ...remaining];
    });

    try {
      let { error } = await supabase.from('detailed_sessions').upsert(detailedUpserts);
      if (error && /hour|column/i.test(error.message || '')) {
        const legacyUpserts = detailedUpserts.map(r => {
          const copy = { ...r };
          delete copy.hour;
          return copy;
        });
        const retry = await supabase.from('detailed_sessions').upsert(legacyUpserts);
        error = retry.error;
      }
      if (error) throw error;

      // Sync attendance_sessions for each affected hour
      for (const s of sessionSummaries) {
        const payload = {
          department: normDept,
          year,
          section,
          absentees_count: s.absenteesCount,
          date,
          hour: s.hour,
          status: 'Approved',
          forwarded_to_admin: true
        };
        await supabase
          .from('attendance_sessions')
          .delete()
          .eq('date', date)
          .eq('hour', s.hour)
          .eq('department', normDept)
          .eq('year', year)
          .eq('section', section);
        let { error: attErr } = await supabase.from('attendance_sessions').insert([payload]);
        if (attErr && /hour|column/i.test(attErr.message || '')) {
          const legacyAtt = { ...payload };
          delete legacyAtt.hour;
          await supabase.from('attendance_sessions').insert([legacyAtt]);
        }
      }

      setAttendance(prev => {
        const affectedHours = new Set(sessionSummaries.map(s => s.hour));
        const filtered = prev.submittedSessions.filter(
          s => !(s.date === date && affectedHours.has(s.hour || 'Hour 1') && s.department === normDept && s.year === year && s.section === section)
        );
        const added = sessionSummaries.map(s => ({
          id: s.id,
          date: s.date,
          hour: s.hour,
          department: s.department,
          year: s.year,
          section: s.section,
          absenteesCount: s.absenteesCount,
          status: 'Approved',
          forwardedToAdmin: true
        }));
        return { ...prev, submittedSessions: [...filtered, ...added] };
      });
    } catch (e) {
      console.error('Error in saveHourCascadeAttendance:', e);
      showToast('Error saving hour-wise attendance.', 'error');
    }
  };

  const updateDetailedAttendance = async (id, updatedSessionData) => {
    setDetailedSessions(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updatedSessionData } : s);
      return updated;
    });

    const updatePayload = { ...updatedSessionData };
    if (updatePayload.absenteesList) {
      updatePayload.absenteesList = JSON.stringify(updatePayload.absenteesList);
    }
    if (updatePayload.absenteesCount !== undefined) {
      updatePayload.absenteesCount = Number(updatePayload.absenteesCount);
    }
    try {
      await supabase.from('detailed_sessions').update(updatePayload).eq('id', id);
    } catch (e) {
      console.error('Error updating detailed session in DB:', e);
    }
    showToast('Detailed attendance updated successfully!', 'success');
  };

  const approveDetailedAttendance = async (id) => {
    const session = detailedSessions.find(s => s.id === id);
    if (!session) return;

    setDetailedSessions(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, status: 'Approved' } : s);
      return updated;
    });

    try {
      await supabase.from('detailed_sessions').update({ status: 'Approved' }).eq('id', id);
    } catch (e) {
      console.error('Error approving detailed session in DB:', e);
    }

    // Also post the count-only record to attendance_sessions (for admin/HOD overview)
    await submitAttendance({
      department: session.department,
      year: session.year,
      section: session.section,
      absenteesCount: session.absenteesCount ?? (session.absenteesList ? session.absenteesList.length : 0),
      date: session.date,
      hour: session.hour || 'Hour 1'
    }, 'hod'); // 'hod' role auto-approves and forwards to admin
  };

  const rejectDetailedAttendance = async (id) => {
    setDetailedSessions(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, status: 'Rejected' } : s);
      return updated;
    });

    try {
      await supabase.from('detailed_sessions').update({ status: 'Rejected' }).eq('id', id);
    } catch (e) {
      console.error('Error rejecting detailed session in DB:', e);
    }
    showToast('Detailed attendance rejected!', 'success');
  };

  const submitLeaveRequest = async (requestData) => {
    const newReq = {
      ...requestData,
      id: `leave-${Date.now()}`,
      status: 'Pending Approval',
      submittedAt: new Date().toISOString()
    };
    try {
      const { error } = await supabase.from('leave_requests').insert([newReq]);
      if (error) throw error;
      
      setLeaveRequests(prev => {
        if (prev.some(r => r.id === newReq.id)) return prev;
        return [newReq, ...prev];
      });
      showToast('Leave request submitted successfully!', 'success');
    } catch (e) {
      console.error('Error submitting leave request:', e);
      showToast('Error submitting request.', 'error');
    }
  };

  const approveLeaveRequest = async (id) => {
    try {
      await supabase.from('leave_requests').update({ status: 'Approved' }).eq('id', id);
      setLeaveRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'Approved' } : r));
      showToast('Leave request approved!', 'success');
    } catch (e) {
      console.error('Error approving leave request:', e);
      showToast('Error approving request.', 'error');
    }
  };

  const rejectLeaveRequest = async (id) => {
    try {
      await supabase.from('leave_requests').update({ status: 'Rejected' }).eq('id', id);
      setLeaveRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'Rejected' } : r));
      showToast('Leave request rejected!', 'success');
    } catch (e) {
      console.error('Error rejecting leave request:', e);
      showToast('Error rejecting request.', 'error');
    }
  };

  const clearDetailedHistory = async (department) => {
    const toDelete = detailedSessions.filter(s => s.department === department && s.status !== 'Pending Approval');
    for (const s of toDelete) {
      try {
        await supabase.from('detailed_sessions').delete().eq('id', s.id);
      } catch (e) {
        console.error('Error deleting detailed session from DB:', e);
      }
    }
    setDetailedSessions(prev => {
      const updated = prev.filter(s => !(s.department === department && s.status !== 'Pending Approval'));
      return updated;
    });
    showToast('Detailed attendance history cleared!', 'success');
  };

  const deleteSubmission = async (id) => {
    console.log("[deleteSubmission] Initiating deletion for ID:", id);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    console.log("[deleteSubmission] isUuid test:", isUuid);
    
    if (isUuid) {
      const { error } = await supabase.from('attendance_sessions').delete().eq('id', id);
      if (error) {
        console.error("[deleteSubmission] Supabase deleteSubmission error:", error);
        showToast('Error deleting submission: ' + error.message, 'error');
        return false;
      }
      console.log("[deleteSubmission] Successfully deleted from Supabase database.");
    } else {
      console.warn("[deleteSubmission] ID is not a valid UUID; skipping Supabase deletion. Local filter will still be applied.");
    }
    
    setAttendance(prev => ({
      ...prev,
      submittedSessions: prev.submittedSessions.filter(s => s.id !== id)
    }));
    showToast('Submission deleted successfully', 'success');
    return true;
  };

  const submitStudentRequest = async (reqPayload) => {
    const requestId = reqPayload.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `req-${Date.now()}`);
    const newRequest = {
      id: requestId,
      ...reqPayload,
      gender: reqPayload.gender || 'Male',
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
    const dbPayload = {
      id: requestId,
      studentName: reqPayload.name,
      studentRegNo: reqPayload.regNo,
      department: reqPayload.department,
      year: reqPayload.year,
      section: reqPayload.section,
      type: reqPayload.requestType,
      reason: reqPayload.reason || '',
      status: 'Pending',
      submittedAt: newRequest.createdAt
    };

    try {
      const { error } = await supabase.from('student_requests').insert([{
        id: requestId,
        request_type: reqPayload.requestType,
        name: reqPayload.name,
        reg_no: reqPayload.regNo,
        gender: reqPayload.gender || 'Male',
        year: reqPayload.year,
        section: reqPayload.section,
        department: reqPayload.department,
        reason: reqPayload.reason || '',
        status: 'Pending'
      }]);
      
      if (error) throw error;
      
      setStudentRequests(prev => {
        if (prev.some(r => r.id === newRequest.id)) return prev;
        return [newRequest, ...prev];
      });
      sendAlert(reqPayload.department, `New student ${reqPayload.requestType} request pending for ${reqPayload.name}.`);
      showToast('Student change request sent to HOD!', 'success');
    } catch (e) {
      console.warn("Could not insert student request to DB:", e);
      showToast('Error submitting student request.', 'error');
    }
  };

  const approveStudentRequest = async (requestId) => {
    const req = studentRequests.find(r => r.id === requestId);
    if (!req) return;

    // Apply change to database (students table)
    if (req.requestType === 'ADD') {
      await addStudent({
        regNo: req.regNo,
        name: req.name,
        gender: req.gender || 'Male',
        year: req.year,
        section: req.section,
        department: req.department
      });
    } else if (req.requestType === 'DELETE') {
      const student = students.find(s => s.regNo === req.regNo);
      if (student) {
        await deleteStudent(student.id);
      } else {
        try {
          await supabase.from('students').delete().eq('reg_no', req.regNo);
        } catch (e) {
          console.error("Error deleting student by reg_no in Supabase:", e);
        }
        setStudents(prev => prev.filter(s => s.regNo !== req.regNo));
      }
    }

    // Update status in local DB
    try {
      await supabase.from('student_requests').update({ status: 'Approved' }).eq('id', requestId);
    } catch (e) {
      console.error("Error updating request status in local DB:", e);
    }

    setStudentRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'Approved' } : r));
    sendAlert(req.department, `Student ${req.requestType} request for ${req.name} was Approved.`);
    showToast('Request approved and applied successfully!', 'success');
  };

  const rejectStudentRequest = async (requestId) => {
    const req = studentRequests.find(r => r.id === requestId);
    try {
      await supabase.from('student_requests').update({ status: 'Rejected' }).eq('id', requestId);
    } catch (e) {
      console.error("Error updating request status in local DB:", e);
    }

    setStudentRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'Rejected' } : r));
    if (req) {
      sendAlert(req.department, `Student ${req.requestType} request for ${req.name} was Rejected.`);
    }
    showToast('Request rejected successfully', 'success');
  };

  const clearSubmissions = async (department) => {
    if (department) {
      const { error } = await supabase.from('attendance_sessions').delete().eq('department', department);
      if (error) {
        console.error("Supabase clearSubmissions error:", error);
        showToast('Error clearing submissions: ' + error.message, 'error');
      } else {
        setAttendance(prev => ({
          ...prev,
          submittedSessions: prev.submittedSessions.filter(s => s.department !== department)
        }));
        showToast('Submissions cleared successfully', 'success');
      }
    }
  };

  return (
    <AppContext.Provider value={{
      auth, login, logout,
      users, addUser, updateUser, deleteUser,
      students, addStudent, updateStudent, deleteStudent, importStudentsBulk,
      attendance, saveCurrentSession, submitAttendance, getSessionStudents, clearSubmissions,
      approveSubmission, rejectSubmission, forwardSubmission, deleteSubmission,
      detailedSessions, submitDetailedAttendance, saveHourCascadeAttendance, updateDetailedAttendance, approveDetailedAttendance, rejectDetailedAttendance, clearDetailedHistory,
      attendanceHistory,
      studentRequests,
      leaveRequests,
      submitStudentRequest,
      approveStudentRequest,
      rejectStudentRequest,
      submitLeaveRequest,
      approveLeaveRequest,
      rejectLeaveRequest,
      toast, showToast,
      showViewDataModal, setShowViewDataModal,
      alerts, sendAlert, markAlertAsRead
    }}>
      {children}
    </AppContext.Provider>
  );
};
