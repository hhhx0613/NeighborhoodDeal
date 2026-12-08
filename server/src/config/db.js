const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbFile = path.resolve(__dirname, '../..', process.env.DB_FILE || 'database/neighborhood_deals.db');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new Database(dbFile);
db.pragma('journal_mode = WAL');

const hasSchema = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
if (!hasSchema) {
  db.exec(fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8'));
}

// One-time migration: orders.status gained READY and COMPLETED
const ordersTable = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'").get();
if (ordersTable && !ordersTable.sql.includes("'READY'")) {
  db.exec(`
    ALTER TABLE orders RENAME TO orders_old;
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      group_id INTEGER NOT NULL,
      total_amount NUMERIC NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN ('PENDING_PAYMENT', 'PAID', 'READY', 'COMPLETED', 'CANCELLED')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO orders (id, user_id, group_id, total_amount, status, created_at)
      SELECT id, user_id, group_id, total_amount, status, created_at FROM orders_old;
    DROP TABLE orders_old;
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_group ON orders (group_id);
  `);
}

// One-time migrations: groups gained pickup_address, deadline and result_status; group_items gained specification and description
function hasColumn(table, column) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row) => row.name === column);
}

if (!hasColumn('users', 'address')) {
  db.exec("ALTER TABLE users ADD COLUMN address TEXT NOT NULL DEFAULT ''");
}
if (!hasColumn('users', 'phone')) {
  db.exec("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
}
if (!hasColumn('users', 'avatar')) {
  db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
}
if (!hasColumn('users', 'status')) {
  db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISABLED'))");
}
if (!hasColumn('users', 'updated_at')) {
  // SQLite cannot add a column with CURRENT_TIMESTAMP default, so backfill from created_at
  db.exec("ALTER TABLE users ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  db.exec('UPDATE users SET updated_at = created_at');
}
if (!hasColumn('groups', 'pickup_address')) {
  db.exec("ALTER TABLE `groups` ADD COLUMN pickup_address TEXT NOT NULL DEFAULT ''");
}
if (!hasColumn('groups', 'deadline')) {
  db.exec("ALTER TABLE `groups` ADD COLUMN deadline TEXT NOT NULL DEFAULT ''");
}
if (!hasColumn('groups', 'result_status')) {
  db.exec(
    "ALTER TABLE `groups` ADD COLUMN result_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (result_status IN ('PENDING', 'SUCCESS', 'FAILED'))"
  );
  // Groups closed before this column existed are settled from their item results
  db.exec(`
    UPDATE \`groups\` SET result_status = CASE
      WHEN EXISTS (SELECT 1 FROM group_items gi WHERE gi.group_id = \`groups\`.id AND gi.result_status = 'SUCCESS')
      THEN 'SUCCESS' ELSE 'FAILED' END
    WHERE status = 'CLOSED'
  `);
}
if (!hasColumn('group_items', 'specification')) {
  db.exec("ALTER TABLE group_items ADD COLUMN specification TEXT NOT NULL DEFAULT ''");
}
if (!hasColumn('group_items', 'description')) {
  db.exec("ALTER TABLE group_items ADD COLUMN description TEXT NOT NULL DEFAULT ''");
}
// order_items keeps a snapshot of the item, so orders survive later item edits or removal
if (!hasColumn('order_items', 'name')) {
  db.exec("ALTER TABLE order_items ADD COLUMN name TEXT NOT NULL DEFAULT ''");
  db.exec(`
    UPDATE order_items SET name = COALESCE(
      (SELECT gi.name FROM group_items gi WHERE gi.id = order_items.group_item_id), 'Removed item')
    WHERE name = ''
  `);
}
if (!hasColumn('order_items', 'specification')) {
  db.exec("ALTER TABLE order_items ADD COLUMN specification TEXT NOT NULL DEFAULT ''");
  db.exec(`
    UPDATE order_items SET specification = COALESCE(
      (SELECT gi.specification FROM group_items gi WHERE gi.id = order_items.group_item_id), '')
  `);
}
if (!hasColumn('order_items', 'image_url')) {
  db.exec('ALTER TABLE order_items ADD COLUMN image_url TEXT');
  db.exec(`
    UPDATE order_items SET image_url =
      (SELECT gi.image_url FROM group_items gi WHERE gi.id = order_items.group_item_id)
  `);
}

// Categories live in the database; seed the defaults only when the table is empty
// so later edits made directly in the database are not overwritten on restart
db.exec('CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE)');
if (db.prepare('SELECT COUNT(*) AS count FROM categories').get().count === 0) {
  const seedCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');
  for (const name of ['Fresh', 'Bakery', 'Grocery', 'Household', 'Other']) {
    seedCategory.run(name);
  }
}

module.exports = db;