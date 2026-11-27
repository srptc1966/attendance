import React, { useContext } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AppContext } from '../context/AppContext';

// Auth
import Landing from '../pages/Landing';
import Login from '../pages/auth/Login';

// Admin
import AdminDashboard from '../pages/admin/AdminDashboard';

// HOD
import HodOverview from '../pages/hod/HodOverview';
import HodDashboard from '../pages/hod/HodDashboard';
import AttendanceSummary from '../pages/hod/AttendanceSummary';
import DetailedAttendanceReview from '../pages/hod/DetailedAttendanceReview';
import HodManageStudents from '../pages/hod/ManageStudents';
import HodManageFaculty from '../pages/hod/ManageFaculty';
import LeaveApprovals from '../pages/hod/LeaveApprovals';

// Super Admin & Faculty placeholders (we will create these)
import SuperAdminDashboard from '../pages/superadmin/SuperAdminDashboard';
import ManageUsers from '../pages/superadmin/ManageUsers';
import SuperAdminManageStudents from '../pages/superadmin/ManageStudents';
import YearPromotion from '../pages/superadmin/YearPromotion';
import ManageStudents from '../pages/faculty/ManageStudents';
import FacultySubmitAttendance from '../pages/faculty/SubmitAttendance';
import DetailedAttendance from '../pages/faculty/DetailedAttendance';
import LeaveRequests from '../pages/faculty/LeaveRequests';

// Shared
import LowAttendanceWarnings from '../pages/shared/LowAttendanceWarnings';
const ProtectedRoute = ({ children, allowedRole }) => {
  const { auth } = useContext(AppContext);
  if (!auth.isLoggedIn || auth.role !== allowedRole) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const AppRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
      {/* Public Route */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      
      {/* Super Admin Routes */}
      <Route path="/superadmin/dashboard" element={
        <ProtectedRoute allowedRole="superadmin">
          <SuperAdminDashboard />
        </ProtectedRoute>
      } />
      <Route path="/superadmin/users" element={
        <ProtectedRoute allowedRole="superadmin">
          <ManageUsers />
        </ProtectedRoute>
      } />
      <Route path="/superadmin/students" element={
        <ProtectedRoute allowedRole="superadmin">
          <SuperAdminManageStudents />
        </ProtectedRoute>
      } />
      <Route path="/superadmin/promotion" element={
        <ProtectedRoute allowedRole="superadmin">
          <YearPromotion />
        </ProtectedRoute>
      } />

      {/* Admin Routes */}
      <Route path="/admin/dashboard" element={
        <ProtectedRoute allowedRole="admin">
          <AdminDashboard />
        </ProtectedRoute>
      } />

      <Route path="/hod/dashboard" element={
        <ProtectedRoute allowedRole="hod">
          <HodOverview />
        </ProtectedRoute>
      } />
      <Route path="/hod/mark" element={
        <ProtectedRoute allowedRole="hod">
          <HodDashboard />
        </ProtectedRoute>
      } />
      <Route path="/hod/summary" element={
        <ProtectedRoute allowedRole="hod">
          <AttendanceSummary />
        </ProtectedRoute>
      } />
      <Route path="/hod/detailed-review" element={
        <ProtectedRoute allowedRole="hod">
          <DetailedAttendanceReview />
        </ProtectedRoute>
      } />
      <Route path="/hod/students" element={
        <ProtectedRoute allowedRole="hod">
          <HodManageStudents />
        </ProtectedRoute>
      } />
      <Route path="/hod/faculty" element={
        <ProtectedRoute allowedRole="hod">
          <HodManageFaculty />
        </ProtectedRoute>
      } />
      <Route path="/hod/leave-approvals" element={
        <ProtectedRoute allowedRole="hod">
          <LeaveApprovals />
        </ProtectedRoute>
      } />
      <Route path="/hod/defaulters" element={
        <ProtectedRoute allowedRole="hod">
          <LowAttendanceWarnings />
        </ProtectedRoute>
      } />
      
      {/* Faculty Routes */}
      <Route path="/faculty/submit" element={
        <ProtectedRoute allowedRole="faculty">
          <FacultySubmitAttendance />
        </ProtectedRoute>
      } />
      <Route path="/faculty/dashboard" element={
        <Navigate to="/faculty/submit" replace />
      } />
      <Route path="/faculty/students" element={
        <ProtectedRoute allowedRole="faculty">
          <ManageStudents />
        </ProtectedRoute>
      } />
      <Route path="/faculty/detailed-submit" element={
        <ProtectedRoute allowedRole="faculty">
          <DetailedAttendance />
        </ProtectedRoute>
      } />
      <Route path="/faculty/leave-requests" element={
        <ProtectedRoute allowedRole="faculty">
          <LeaveRequests />
        </ProtectedRoute>
      } />
      <Route path="/faculty/defaulters" element={
        <ProtectedRoute allowedRole="faculty">
          <LowAttendanceWarnings />
        </ProtectedRoute>
      } />
      
      {/* Catch All */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};

export default AppRoutes;
