const db = require('../config/db');

const PAGE_SIZE = 10;

function listCategories() {
  return db.prepare('SELECT id, name FROM categories ORDER BY id').all();
}

function list({ category = 'ALL', status = 'OPEN', search = '', page = 1, pageSize = PAGE_SIZE } = {}) {
  const where = [];
  const params = [];
  if (status !== 'ALL') {
    where.push('g.status = ?');
    params.push(status);
  }
  if (category !== 'ALL') {
    where.push('g.category = ?');
    params.push(category);
  }
  if (search) {
    where.push(
      `(CAST(g.id AS TEXT) = ? OR g.title LIKE ? OR u.name LIKE ?
        OR EXISTS (SELECT 1 FROM group_items gi WHERE gi.group_id = g.id AND gi.name LIKE ?))`
    );
    params.push(search, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { cnt: total } = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM \`groups\` g JOIN users u ON u.id = g.organizer_id ${whereSql}`
    )
    .get(...params);
  const items = db
    .prepare(
      `SELECT g.id, g.organizer_id, g.title, g.category, g.status, g.deadline, g.pickup_address,
              g.created_at, u.name AS organizer_name
       FROM \`groups\` g
       JOIN users u ON u.id = g.organizer_id
       ${whereSql}
       ORDER BY g.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize);
  return { items: attachTopItems(items), total, page, pageSize };
}

// Top 3 best-selling in-stock items per group, ranked by paid quantity
function attachTopItems(rows) {
  if (rows.length === 0) {
    return rows;
  }
  const ids = rows.map((row) => row.id);
  const soldItems = db
    .prepare(
      `SELECT gi.group_id, gi.id, gi.name, gi.image_url, gi.specification, gi.description,
              gi.price, gi.stock, gi.min_quantity,
              COALESCE(SUM(CASE WHEN o.status IN ('PAID', 'READY', 'COMPLETED') THEN oi.quantity END), 0) AS sold
       FROM group_items gi
       LEFT JOIN order_items oi ON oi.group_item_id = gi.id
       LEFT JOIN orders o ON o.id = oi.order_id
       WHERE gi.group_id IN (${ids.map(() => '?').join(',')}) AND gi.stock > 0
       GROUP BY gi.id
       ORDER BY gi.group_id, sold DESC, gi.id`
    )
    .all(...ids);
  const topByGroup = new Map();
  for (const item of soldItems) {
    const top = topByGroup.get(item.group_id) ?? [];
    if (top.length < 3) {
      top.push(item);
      topByGroup.set(item.group_id, top);
    }
  }
  return rows.map((row) => ({ ...row, top_items: topByGroup.get(row.id) ?? [] }));
}

function findById(id) {
  return db
    .prepare(
      `SELECT g.*, u.name AS organizer_name
       FROM \`groups\` g
       JOIN users u ON u.id = g.organizer_id
       WHERE g.id = ?`
    )
    .get(id);
}

function findOwned(id, organizerId) {
  return db.prepare('SELECT * FROM `groups` WHERE id = ? AND organizer_id = ?').get(id, organizerId);
}

function listByOrganizer(organizerId, { status = 'ALL', search = '', page = 1, pageSize = PAGE_SIZE } = {}) {
  const where = ['organizer_id = ?'];
  const params = [organizerId];
  if (status !== 'ALL') {
    where.push('status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(CAST(id AS TEXT) = ? OR title LIKE ?)');
    params.push(search, `%${search}%`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const { cnt: total } = db.prepare(`SELECT COUNT(*) AS cnt FROM \`groups\` ${whereSql}`).get(...params);
  const items = db
    .prepare(
      `SELECT * FROM \`groups\` ${whereSql}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize);
  return { items, total, page, pageSize };
}

function create(organizerId, { title, category, pickup_address = '', deadline = '', status = 'OPEN' }) {
  const info = db
    .prepare(
      'INSERT INTO `groups` (organizer_id, title, category, pickup_address, deadline, status) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(organizerId, title, category, pickup_address, deadline, status);
  return db.prepare('SELECT * FROM `groups` WHERE id = ?').get(info.lastInsertRowid);
}

function update(id, { title, category, pickup_address, deadline, status }) {
  db.prepare(
    'UPDATE `groups` SET title = ?, category = ?, pickup_address = ?, deadline = ?, status = ? WHERE id = ?'
  ).run(title, category, pickup_address, deadline, status, id);
  return db.prepare('SELECT * FROM `groups` WHERE id = ?').get(id);
}

function listItems(groupId) {
  return db.prepare('SELECT * FROM group_items WHERE group_id = ? ORDER BY id').all(groupId);
}

function findItem(itemId) {
  return db.prepare('SELECT * FROM group_items WHERE id = ?').get(itemId);
}

function findItemWithGroup(itemId) {
  return db
    .prepare(
      `SELECT gi.*, g.title AS group_title, g.category AS group_category, g.status AS group_status,
              g.deadline AS group_deadline, g.pickup_address AS group_pickup_address,
              g.result_status AS group_result_status, u.name AS organizer_name
       FROM group_items gi
       JOIN \`groups\` g ON g.id = gi.group_id
       JOIN users u ON u.id = g.organizer_id
       WHERE gi.id = ?`
    )
    .get(itemId);
}

function findOwnedItem(itemId, organizerId) {
  return db
    .prepare(
      `SELECT gi.* FROM group_items gi
       JOIN \`groups\` g ON g.id = gi.group_id
       WHERE gi.id = ? AND g.organizer_id = ?`
    )
    .get(itemId, organizerId);
}

function createItem(groupId, { name, image_url, specification, description, price, stock, min_quantity }) {
  const info = db
    .prepare(
      'INSERT INTO group_items (group_id, name, image_url, specification, description, price, stock, min_quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(groupId, name, image_url, specification, description, price, stock, min_quantity);
  return findItem(info.lastInsertRowid);
}

function updateItem(id, { name, image_url, specification, description, price, stock, min_quantity }) {
  db.prepare(
    'UPDATE group_items SET name = ?, image_url = ?, specification = ?, description = ?, price = ?, stock = ?, min_quantity = ? WHERE id = ?'
  ).run(name, image_url, specification, description, price, stock, min_quantity, id);
  return findItem(id);
}

function removeItem(id) {
  db.transaction(() => {
    db.prepare('DELETE FROM cart_items WHERE group_item_id = ?').run(id);
    db.prepare('DELETE FROM group_items WHERE id = ?').run(id);
  })();
}

// Compare paid quantities with min quantities when a group closes
function settleItemResults(groupId) {
  const rows = db
    .prepare(
      `SELECT gi.id, gi.min_quantity,
              COALESCE(SUM(CASE WHEN o.status IN ('PAID', 'READY', 'COMPLETED') THEN oi.quantity END), 0) AS paid_quantity
       FROM group_items gi
       LEFT JOIN order_items oi ON oi.group_item_id = gi.id
       LEFT JOIN orders o ON o.id = oi.order_id
       WHERE gi.group_id = ?
       GROUP BY gi.id`
    )
    .all(groupId);
  const updateStmt = db.prepare('UPDATE group_items SET result_status = ? WHERE id = ?');
  for (const row of rows) {
    updateStmt.run(row.paid_quantity >= row.min_quantity ? 'SUCCESS' : 'FAILED', row.id);
  }
}

// A group counts as formed when at least one of its items reached the minimum quantity
function settleGroupResults(groupId) {
  settleItemResults(groupId);
  const reached = db
    .prepare("SELECT 1 FROM group_items WHERE group_id = ? AND result_status = 'SUCCESS' LIMIT 1")
    .get(groupId);
  const result = reached ? 'SUCCESS' : 'FAILED';
  db.prepare('UPDATE `groups` SET result_status = ? WHERE id = ?').run(result, groupId);
  return result;
}

function closeGroup(id) {
  db.prepare("UPDATE `groups` SET status = 'CLOSED' WHERE id = ?").run(id);
  return settleGroupResults(id);
}

function resetGroupResults(groupId) {
  db.prepare("UPDATE group_items SET result_status = 'PENDING' WHERE group_id = ?").run(groupId);
  db.prepare("UPDATE `groups` SET result_status = 'PENDING' WHERE id = ?").run(groupId);
}

// Closes every open group whose deadline has passed, returns the affected ids
const closeExpired = db.transaction(() => {
  const ids = db
    .prepare(
      `SELECT id FROM \`groups\`
       WHERE status = 'OPEN' AND deadline != ''
         AND datetime(replace(deadline, 'T', ' ')) <= datetime('now', 'localtime')`
    )
    .all()
    .map((row) => row.id);
  for (const id of ids) {
    closeGroup(id);
  }
  return ids;
});

module.exports = {
  listCategories,
  list,
  findById,
  findOwned,
  listByOrganizer,
  create,
  update,
  listItems,
  findItem,
  findItemWithGroup,
  findOwnedItem,
  createItem,
  updateItem,
  removeItem,
  settleGroupResults,
  closeGroup,
  resetGroupResults,
  closeExpired,
};