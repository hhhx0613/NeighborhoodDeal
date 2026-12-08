import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { fetchOrganizerOrders } from '../../api/organizer';
import { ORDER_STATUS_LABELS, formatDate, formatPrice } from '../../utils/format';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING_PAYMENT', label: 'Pending payment' },
  { value: 'PAID', label: 'Paid' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function OrganizerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOrganizerOrders()
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === 'ALL' ? orders : orders.filter((order) => order.status === filter);

  return (
    <section className="content organizer-page">
      <div className="section-title">
        <div>
          <p>Organizer workspace</p>
          <h1>Orders</h1>
        </div>
        <span>{visible.length} orders</span>
      </div>
      <div className="organizer-tabs">
        <NavLink to="/organizer/groups" className={({ isActive }) => (isActive ? 'selected' : '')}>
          Groups
        </NavLink>
        <NavLink to="/organizer/orders" className={({ isActive }) => (isActive ? 'selected' : '')}>
          Orders
        </NavLink>
      </div>
      <div className="order-filter">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={filter === option.value ? 'selected' : ''}
            onClick={() => setFilter(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="empty">
          <div className="empty-mark loading-mark" aria-hidden="true" />
          <h2>Loading orders</h2>
          <p>Fetching orders in your group buys.</p>
        </div>
      ) : error ? (
        <div className="empty">
          <div className="empty-mark error-mark" aria-hidden="true" />
          <h2>Could not load orders</h2>
          <p>{error}</p>
        </div>
      ) : (
        <article className="organizer-panel order-table">
          <div className="order-head">
            <span>Order</span>
            <span>Buyer</span>
            <span>Group</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Placed</span>
          </div>
          {visible.map((order) => (
            <div className="order-row" key={order.id}>
              <b>#{order.id}</b>
              <span>{order.buyer_name ?? '-'}</span>
              <span>{order.group_title}</span>
              <span>{formatPrice(order.total_amount)}</span>
              <span className="order-status">{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
              <span>{formatDate(order.created_at)}</span>
            </div>
          ))}
          {visible.length === 0 && <p className="order-empty">No orders in this filter.</p>}
        </article>
      )}
    </section>
  );
}
