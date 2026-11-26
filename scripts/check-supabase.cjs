const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

const localDataPath = path.resolve(__dirname, '../data/data.json');
let localDb = {};
try {
  localDb = JSON.parse(fs.readFileSync(localDataPath, 'utf8'));
} catch (e) {
  console.log("Could not read local data.json");
}

async function compareData() {
  const tables = ['users', 'students', 'attendance_sessions', 'student_requests', 'detailed_sessions', 'leave_requests', 'alerts'];
  
  console.log("==========================================");
  console.log("DATA COMPARISON: Local JSON vs Supabase DB");
  console.log("==========================================\n");
  
  for (const table of tables) {
    // Local count
    const localCount = localDb[table] ? localDb[table].length : 0;
    
    // Supabase count
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true });
      
    if (error && error.code === '42P01') {
      console.log(`❌ Table '${table}' does not exist in Supabase!`);
    } else if (error) {
       console.log(`⚠️ Error checking '${table}' in Supabase: ${error.message}`);
    } else {
      console.log(`📊 Table '${table}':`);
      console.log(`   - Local DB : ${localCount} records`);
      console.log(`   - Supabase : ${count} records`);
      if (localCount > count) {
        console.log(`   👉 Action Needed: Supabase is missing ${localCount - count} records.`);
      } else {
        console.log(`   ✅ Supabase is up to date.`);
      }
    }
    console.log("------------------------------------------");
  }
}

compareData();
