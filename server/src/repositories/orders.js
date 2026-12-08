const db = require('../config/db');

const PAGE_SIZE = 10;

function withItems(order) {
  const items = db
    .prepare(
      `SELECT id, group_item_id, quantity, price, name, specification, image_url
       FROM order_items
       WHERE order_id = ?`
    )
    .all(order.id);
  return {
    ...order,
    items: items.map((item) => ({
      ...item,
      name: item.name ?? 'Removed item',
      specification: item.specification ?? '',
      image_url: item.image_url ?? null,
    })),
  };
}

function findOwned(userId, orderId) {
  return db
    .prepare(
      `SELECT o.*, g.title AS group_title, g.result_status AS group_result_status,
              g.pickup_address, g.deadline AS group_deadline
       FROM orders o JOIN \`groups\` g ON g.id = o.group_id
       WHERE o.id = ? AND o.user_id = ?`
    )
    .get(orderId, userId);
}

function listByUser(userId, { status = 'ALL', search = '', page = 1, pageSize = PAGE_SIZE } = {}) {
  const where = ['o.user_id = ?'];
  const params = [userId];
  if (status !== 'ALL') {
    where.push('o.status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(CAST(o.id AS TEXT) = ? OR g.title LIKE ?)');
    params.push(search, `%${search}%`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const { cnt: total } = db
    .prepare(`SELECT COUNT(*) AS cnt FROM orders o JOIN \`groups\` g ON g.id = o.group_id ${whereSql}`)
    .get(...params);
  const items = db
    .prepare(
      `SELECT o.*, g.title AS group_title, g.result_status AS group_result_status,
              g.pickup_address, g.deadline AS group_deadline
       FROM orders o JOIN \`groups\` g ON g.id = o.group_id
       ${whereSql}
       ORDER BY o.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize)
    .map(withItems);
  return { items, total, page, pageSize };
}

// Creates the order, copies items, reduces stock and clears the cart in one transaction
function createWithCart(userId, groupId, cartRows, total) {
  const orderId = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO orders (user_id, group_id, total_amount, status) VALUES (?, ?, ?, ?)')
      .run(userId, groupId, total, 'PENDING_PAYMENT');
    for (const row of cartRows) {
      db.prepare(
        `INSERT INTO order_items (order_id, group_item_id, quantity, price, name, specification, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        info.lastInsertRowid,
        row.item_id,
        row.quantity,
        row.price,
        row.name,
        row.specification ?? '',
        row.image_url ?? null
      );
      db.prepare('UPDATE group_items SET stock = stock - ? WHERE id = ?').run(row.quantity, row.item_id);
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(row.cart_id);
    }
    return info.lastInsertRowid;
  })();
  return orderId;
}

function markPaid(orderId) {
  db.prepare("UPDATE orders SET status = 'PAID' WHERE id = ?").run(orderId);
}

function listByOrganizer(organizerId, { status = 'ALL', search = '', page = 1, pageSize = PAGE_SIZE } = {}) {
  const where = ['g.organizer_id = ?'];
  const params = [organizerId];
  if (status !== 'ALL') {
    where.push('o.status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(CAST(o.id AS TEXT) = ? OR u.name LIKE ?)');
    params.push(search, `%${search}%`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const { cnt: total } = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM orders o JOIN \`groups\` g ON g.id = o.group_id JOIN users u ON u.id = o.user_id
       ${whereSql}`
    )
    .get(...params);
  const items = db
    .prepare(
      `SELECT o.id, o.user_id, o.group_id, o.total_amount, o.status, o.created_at,
              g.title AS group_title, u.name AS buyer_name
       FROM orders o
       JOIN \`groups\` g ON g.id = o.group_id
       JOIN users u ON u.id = o.user_id
       ${whereSql}
       ORDER BY o.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize);
  return { items, total, page, pageSize };
}

function findForOrganizer(organizerId, orderId) {
  return db
    .prepare(
      `SELECT o.id, o.user_id, o.group_id, o.total_amount, o.status, o.created_at,
              g.title AS group_title, u.name AS buyer_name
       FROM orders o
       JOIN \`groups\` g ON g.id = o.group_id
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ? AND g.organizer_id = ?`
    )
    .get(orderId, organizerId);
}

// Cancelling an order returns the reserved quantity to stock
const cancelAndRestock = db.transaction((orderId) => {
  const rows = db.prepare('SELECT group_item_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
  for (const row of rows) {
    db.prepare('UPDATE group_items SET stock = stock + ? WHERE id = ?').run(row.quantity, row.group_item_id);
  }
  db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE id = ?").run(orderId);
});

function updateStatus(orderId, status) {
  if (status === 'CANCELLED') {
    cancelAndRestock(orderId);
    return;
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderId);
}

// Cancels unpaid orders older than the given window, returns the affected orders
const cancelExpired = db.transaction((minutes) => {
  const rows = db
    .prepare(
      `SELECT id, group_id FROM orders
       WHERE status = 'PENDING_PAYMENT' AND created_at <= datetime('now', ?)`
    )
    .all(`-${minutes} minutes`);
  for (const row of rows) {
    cancelAndRestock(row.id);
  }
  return rows;
});

module.exports = {
  withItems,
  findOwned,
  listByUser,
  createWithCart,
  markPaid,
  listByOrganizer,
  findForOrganizer,
  updateStatus,
  cancelExpired,
};