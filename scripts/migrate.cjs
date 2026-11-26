const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("❌ Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Fetch ALL rows from a table using pagination (Supabase caps at 1000/request)
async function fetchAllRows(table) {
  let allData = [];
  let from = 0;
  const PAGE_SIZE = 1000;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;

    if (!data || data.length === 0) break;

    allData = allData.concat(data);
    console.log(`   ↳ fetched ${allData.length} rows so far...`);

    if (data.length < PAGE_SIZE) break; // last page
    from += PAGE_SIZE;
  }

  return allData;
}

async function migrateData() {
  console.log('🚀 Starting full migration from Supabase...\n');

  // All known tables from your Supabase schema
  const tables = [
    'users',
    'students',
    'attendance_sessions',
    'student_requests',
    'departments',
    'detailed_sessions'
  ];

  const dbData = {};
  let grandTotal = 0;

  for (const table of tables) {
    process.stdout.write(`📦 Fetching [${table}]...\n`);
    try {
      const data = await fetchAllRows(table);
      dbData[table] = data;
      grandTotal += data.length;
      console.log(`   ✅ ${data.length} rows\n`);
    } catch (err) {
      // Table might not exist (e.g. student_requests was never created in Supabase)
      if (
        err.code === 'PGRST205' ||
        (err.message && err.message.includes('does not exist'))
      ) {
        console.warn(`   ⚠️  Table [${table}] does not exist in Supabase. Initializing empty.\n`);
        dbData[table] = [];
      } else {
        console.error(`   ❌ Error fetching [${table}]:`, err.message || err);
        dbData[table] = [];
      }
    }
  }

  // Also preserve any existing locally-created data that isn't in Supabase
  // (e.g. detailed_sessions submitted locally)
  const dataDir = path.resolve(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dataPath = path.resolve(dataDir, 'data.json');

  // Merge: keep local detailed_sessions and student_requests if Supabase has none
  if (fs.existsSync(dataPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      for (const table of ['detailed_sessions', 'student_requests']) {
        if (dbData[table].length === 0 && existing[table] && existing[table].length > 0) {
          console.log(`🔄 Preserved ${existing[table].length} existing local [${table}] records (not in Supabase).`);
          dbData[table] = existing[table];
        }
      }
    } catch (_) {}
  }

  fs.writeFileSync(dataPath, JSON.stringify(dbData, null, 2));

  console.log('─────────────────────────────────────────');
  console.log(`✅ Migration complete!`);
  console.log(`📁 Saved to: ${dataPath}`);
  console.log('');
  console.log('📊 Summary:');
  for (const [table, rows] of Object.entries(dbData)) {
    console.log(`   ${table.padEnd(25)} → ${rows.length} rows`);
  }
  console.log(`   ${'TOTAL'.padEnd(25)} → ${grandTotal} rows`);
  console.log('─────────────────────────────────────────');
}

migrateData().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
