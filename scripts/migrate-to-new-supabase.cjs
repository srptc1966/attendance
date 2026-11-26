const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Old Supabase Credentials
const oldSupabaseUrl = 'https://dzcgjfvwqazkfsplghpb.supabase.co';
const oldSupabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR6Y2dqZnZ3cWF6a2ZzcGxnaHBiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0ODg2ODEsImV4cCI6MjA5NjA2NDY4MX0.MVwFz0SA-mnTagdOakizq3Gmg3e7BtvGpgyv9QCuAoU';
const oldSupabase = createClient(oldSupabaseUrl, oldSupabaseKey);

// New Supabase Credentials
const newSupabaseUrl = 'https://rkbvjyoposxvwulzgloo.supabase.co';
const newSupabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJrYnZqeW9wb3N4dnd1bHpnbG9vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODE1ODcsImV4cCI6MjEwMDg1NzU4N30.FEyFe6qJO0yAForzLZV5sUIdbSg-A_ccAj54YR6nttU';
const newSupabase = createClient(newSupabaseUrl, newSupabaseKey);

// Local DB
const localDataPath = path.resolve(__dirname, '../data/data.json');
let localDb = {};
try {
  localDb = JSON.parse(fs.readFileSync(localDataPath, 'utf8'));
} catch (e) {
  console.log("Could not read local data.json", e);
}

// Fetch all rows from a table since .select() only returns up to 1000 by default
async function fetchAll(client, table) {
  let allData = [];
  let start = 0;
  const limit = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await client.from(table).select('*').range(start, start + limit - 1);
    if (error) {
      console.error(`Error fetching ${table}:`, error);
      break;
    }
    allData = allData.concat(data);
    if (data.length < limit) {
      hasMore = false;
    } else {
      start += limit;
    }
  }
  return allData;
}

// Upload chunks since Supabase UPSERT limits to ~1000 items
async function uploadInChunks(client, table, data) {
  const chunkSize = 500;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    const { error } = await client.from(table).upsert(chunk);
    if (error) {
      console.error(`Error uploading chunk to ${table}:`, error.message);
      return false;
    }
  }
  return true;
}

async function migrateData() {
  console.log("Starting Migration to New Supabase...");
  
  // 1. Tables to fetch from OLD Supabase
  const tablesFromOld = ['users', 'students', 'attendance_sessions'];
  
  for (const table of tablesFromOld) {
    console.log(`Fetching ${table} from Old Supabase...`);
    const data = await fetchAll(oldSupabase, table);
    if (data.length > 0) {
      console.log(`Uploading ${data.length} records to New Supabase -> ${table}...`);
      const success = await uploadInChunks(newSupabase, table, data);
      if (success) console.log(`✅ Success for ${table}`);
    } else {
      console.log(`No records found for ${table} in Old Supabase.`);
    }
  }
  
  // 2. Tables to fetch from LOCAL JSON (new features)
  const tablesFromLocal = ['detailed_sessions', 'leave_requests', 'alerts', 'student_requests'];
  
  for (const table of tablesFromLocal) {
    const data = localDb[table] || [];
    if (data.length > 0) {
       console.log(`Uploading ${data.length} records from LOCAL DB to New Supabase -> ${table}...`);
       const success = await uploadInChunks(newSupabase, table, data);
       if (success) console.log(`✅ Success for ${table}`);
    } else {
       console.log(`No local records for ${table}.`);
    }
  }
  
  console.log("\nMigration completed successfully! 🎉");
}

migrateData();
