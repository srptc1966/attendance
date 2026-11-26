const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const localDataPath = path.resolve(__dirname, '../data/data.json');
let localDb = {};
try {
  localDb = JSON.parse(fs.readFileSync(localDataPath, 'utf8'));
} catch (e) {
  console.error("Could not read local data.json", e);
  process.exit(1);
}

async function uploadMissingData() {
  const tablesToUpload = ['detailed_sessions', 'leave_requests', 'alerts'];
  
  console.log("Starting data migration for missing tables...\n");
  
  for (const table of tablesToUpload) {
    const records = localDb[table] || [];
    
    if (records.length === 0) {
      console.log(`Table '${table}' has 0 local records. Skipping.`);
      continue;
    }
    
    console.log(`Uploading ${records.length} records to '${table}'...`);
    
    // Check if table exists by doing a select limit 1
    const { error: checkError } = await supabase.from(table).select('id').limit(1);
    
    if (checkError) {
       console.log(`❌ Table '${table}' does not exist or has an error: ${checkError.message}`);
       console.log(`Please run the SQL in scripts/create-tables.sql first!`);
       continue;
    }
    
    const { data, error } = await supabase.from(table).upsert(records);
    
    if (error) {
      console.error(`❌ Failed to upload to '${table}':`, error.message);
    } else {
      console.log(`✅ Successfully uploaded ${records.length} records to '${table}'.`);
    }
  }
  
  console.log("\nMigration complete.");
}

uploadMissingData();
