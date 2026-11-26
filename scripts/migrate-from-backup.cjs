const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const backupPath = path.resolve(__dirname, '../.backup-data/data.json');

async function uploadInChunks(table, rows, chunkSize = 250) {
  if (!rows || rows.length === 0) {
    console.log(`- ${table}: 0 records (skipped)`);
    return true;
  }
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await supabase.from(table).upsert(chunk);
    if (error) {
      console.error(`❌ Error uploading ${table} (chunk ${i / chunkSize + 1}):`, error.message);
      return false;
    }
  }
  console.log(`✅ ${table}: migrated ${rows.length} records`);
  return true;
}

async function migrate() {
  console.log(`Migrating backup data to ${supabaseUrl}...`);
  const raw = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

  const users = raw.users || [];
  const students = raw.students || [];
  const attendanceSessions = (raw.attendance_sessions || []).map(s => ({
    ...s,
    hour: s.hour || 'Hour 1',
  }));
  const detailedSessions = (raw.detailed_sessions || []).map(s => ({
    id: s.id,
    date: s.date,
    hour: s.hour || 'Hour 1',
    department: s.department,
    year: s.year,
    section: s.section,
    absentees_count: s.absenteesCount ?? s.absentees_count ?? 0,
    absenteesCount: s.absenteesCount ?? s.absentees_count ?? 0,
    absentees_list: typeof s.absenteesList === 'string' ? s.absenteesList : JSON.stringify(s.absenteesList || []),
    absenteesList: typeof s.absenteesList === 'string' ? s.absenteesList : JSON.stringify(s.absenteesList || []),
    submitted_by: s.submittedBy || s.submitted_by || 'faculty',
    submittedBy: s.submittedBy || s.submitted_by || 'faculty',
    status: s.status || 'Pending Approval',
    submitted_at: s.submittedAt || s.submitted_at || new Date().toISOString(),
    submittedAt: s.submittedAt || s.submitted_at || new Date().toISOString(),
  }));
  const alerts = (raw.alerts || []).map(a => ({
    id: String(a.id),
    department: a.department,
    message: a.message,
    read: Boolean(a.read),
    date: a.date,
    type: a.type || 'info',
    created_at: a.created_at || new Date().toISOString(),
  }));
  const leaveRequests = (raw.leave_requests || []).map(r => ({
    id: r.id,
    student_name: r.studentName || r.student_name,
    student_reg_no: r.studentRegNo || r.student_reg_no,
    department: r.department,
    year: r.year,
    section: r.section,
    type: r.type,
    date: r.date,
    reason: r.reason || '',
    status: r.status || 'Pending Approval',
    created_at: r.created_at || r.submittedAt || new Date().toISOString(),
  }));
  const studentRequests = raw.student_requests || [];

  await uploadInChunks('users', users);
  await uploadInChunks('students', students);
  await uploadInChunks('attendance_sessions', attendanceSessions);
  await uploadInChunks('detailed_sessions', detailedSessions);
  await uploadInChunks('alerts', alerts);
  await uploadInChunks('leave_requests', leaveRequests);
  await uploadInChunks('student_requests', studentRequests);

  console.log('Migration complete!');
}

migrate();
