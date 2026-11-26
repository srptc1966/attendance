-- Master SQL schema for Attendance Management System

-- Drop existing tables if any (to clean up the previous run)
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.students;
DROP TABLE IF EXISTS public.attendance_sessions;
DROP TABLE IF EXISTS public.detailed_sessions;
DROP TABLE IF EXISTS public.leave_requests;
DROP TABLE IF EXISTS public.student_requests;
DROP TABLE IF EXISTS public.alerts;

-- Users Table
CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    department TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Students Table
CREATE TABLE IF NOT EXISTS public.students (
    id TEXT PRIMARY KEY,
    reg_no TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    gender TEXT,
    year TEXT NOT NULL,
    section TEXT NOT NULL,
    department TEXT NOT NULL,
    department_code TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Attendance Sessions Table (Daily)
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    department TEXT NOT NULL,
    year TEXT NOT NULL,
    section TEXT NOT NULL,
    absentees_count INTEGER NOT NULL DEFAULT 0,
    status TEXT DEFAULT 'Pending Approval',
    forwarded_to_admin BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Detailed Sessions Table (Hourly/Subject-wise)
CREATE TABLE IF NOT EXISTS public.detailed_sessions (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    department TEXT NOT NULL,
    year TEXT NOT NULL,
    section TEXT NOT NULL,
    "absenteesCount" INTEGER NOT NULL DEFAULT 0,
    "absenteesList" TEXT,
    "submittedBy" TEXT,
    status TEXT DEFAULT 'Pending Approval',
    "submittedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Leave Requests Table (OD/ML)
CREATE TABLE IF NOT EXISTS public.leave_requests (
    id TEXT PRIMARY KEY,
    "studentRegNo" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    department TEXT NOT NULL,
    year TEXT NOT NULL,
    section TEXT NOT NULL,
    type TEXT NOT NULL,
    date TEXT NOT NULL,
    reason TEXT,
    "submittedBy" TEXT,
    status TEXT DEFAULT 'Pending Approval',
    "submittedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Student Requests Table
CREATE TABLE IF NOT EXISTS public.student_requests (
    id TEXT PRIMARY KEY,
    request_type TEXT,
    reg_no TEXT,
    name TEXT,
    gender TEXT,
    department TEXT NOT NULL,
    year TEXT NOT NULL,
    section TEXT NOT NULL,
    reason TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Alerts Table
CREATE TABLE IF NOT EXISTS public.alerts (
    id TEXT PRIMARY KEY,
    department TEXT,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT false,
    date TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS and setup permissive policies for all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.users FOR ALL USING (true);

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.students FOR ALL USING (true);

ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.attendance_sessions FOR ALL USING (true);

ALTER TABLE public.detailed_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.detailed_sessions FOR ALL USING (true);

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.leave_requests FOR ALL USING (true);

ALTER TABLE public.student_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.student_requests FOR ALL USING (true);

ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for authenticated users" ON public.alerts FOR ALL USING (true);
