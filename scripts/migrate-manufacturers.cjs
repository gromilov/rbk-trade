const Database = require('better-sqlite3');
const path = require('path');

async function migrate() {
  console.log('🌱 Migrating manufacturers to many-to-many table...');
  
  const dbPath = path.join(process.cwd(), 'database.sqlite');
  const db = new Database(dbPath);

  try {
    // 1. Создаем таблицу case_manufacturers
    db.exec(`
      CREATE TABLE IF NOT EXISTS case_manufacturers (
        case_id INTEGER,
        manufacturer_id INTEGER,
        PRIMARY KEY (case_id, manufacturer_id),
        FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
        FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Table case_manufacturers created or already exists');

    // 2. Мигрируем данные из cases.manufacturer_id
    const cases = db.prepare('SELECT id, manufacturer_id FROM cases WHERE manufacturer_id IS NOT NULL').all();
    console.log(`Found ${cases.length} cases to migrate`);

    const insertMan = db.prepare('INSERT OR IGNORE INTO case_manufacturers (case_id, manufacturer_id) VALUES (?, ?)');
    
    let migratedCount = 0;
    for (const c of cases) {
      const result = insertMan.run(c.id, c.manufacturer_id);
      if (result.changes > 0) migratedCount++;
    }
    console.log(`✅ Migrated ${migratedCount} manufacturers to many-to-many table`);

  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    db.close();
  }
}

migrate();
