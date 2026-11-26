require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const tables = [
  'departments',
  'users',
  'students',
  'attendance_sessions',
  'student_requests',
  'detailed_sessions',
  'alerts',
  'leave_requests'
];

async function migrate() {
  console.log('Starting migration from Supabase...');
  const dbData = {};

  for (const table of tables) {
    console.log(`Fetching data from table: ${table}...`);
    let allData = [];
    let count = 0;
    const batchSize = 1000;
    
    // Pagination to fetch all rows if table is large
    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .range(count, count + batchSize - 1);
        
      if (error) {
        console.error(`Error fetching table ${table}:`, error.message);
        break;
      }
      
      if (data && data.length > 0) {
        allData = allData.concat(data);
        count += data.length;
        if (data.length < batchSize) break;
      } else {
        break;
      }
    }
    
    dbData[table] = allData;
    console.log(`- Fetched ${allData.length} rows for ${table}.`);
  }

  const outputPath = path.resolve(__dirname, '../server/data/data.json');
  console.log(`Writing data to ${outputPath}...`);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(dbData, null, 2));
  console.log('Migration completed successfully!');
}

migrate();
