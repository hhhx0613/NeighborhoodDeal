import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { fetchOrganizerOrder, fetchOrganizerOrders, updateOrganizerOrderStatus } from '../../api/organizer';
import { ORDER_STATUS_LABELS, formatDate, formatPrice } from '../../utils/format';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING_PAYMENT', label: 'Pending payment' },
  { value: 'PAID', label: 'Paid' },
  { value: 'READY', label: 'Ready' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const ORDER_ACTIONS = {
  PENDING_PAYMENT: [{ status: 'CANCELLED', label: 'Cancel', danger: true }],
  PAID: [
    { status: 'READY', label: 'Mark ready' },
    { status: 'CANCELLED', label: 'Cancel', danger: true },
  ],
  READY: [
    { status: 'COMPLETED', label: 'Complete' },
    { status: 'CANCELLED', label: 'Cancel', danger: true },
  ],
};

export default function OrganizerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [details, setDetails] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    fetchOrganizerOrders()
      .then(setOrders)
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleStatusChange = async (order, status) => {
    if (status === 'CANCELLED' && !window.confirm(`Cancel order #${order.id}?`)) {
      return;
    }
    setError('');
    setUpdatingId(order.id);
    try {
      const updated = await updateOrganizerOrderStatus(order.id, status);
      setOrders((prev) => prev.map((row) => (row.id === order.id ? { ...row, ...(updated ?? {}) } : row)));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleDetails = async (order) => {
    if (expandedId === order.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(order.id);
    setDetailError('');
    if (details[order.id]) return;
    setDetailLoadingId(order.id);
    try {
      const detail = await fetchOrganizerOrder(order.id);
      setDetails((prev) => ({ ...prev, [order.id]: detail }));
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoadingId(null);
    }
  };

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
      ) : loadError ? (
        <div className="empty">
          <div className="empty-mark error-mark" aria-hidden="true" />
          <h2>Could not load orders</h2>
          <p>{loadError}</p>
        </div>
      ) : (
        <>
          {error && <p className="form-error">{error}</p>}
          <article className="organizer-panel order-table">
            <div className="order-head">
              <span>Order</span>
              <span>Buyer</span>
              <span>Group</span>
              <span>Amount</span>
              <span>Status</span>
              <span>Placed</span>
              <span>Actions</span>
            </div>
            {visible.map((order) => {
              const detail = details[order.id];
              return (
                <div className="order-block" key={order.id}>
                  <div
                    className="order-row"
                    role="button"
                    tabIndex={0}
                    aria-expanded={expandedId === order.id}
                    onClick={() => toggleDetails(order)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleDetails(order);
                      }
                    }}
                  >
                    <b>#{order.id}</b>
                    <span>{order.buyer_name ?? '-'}</span>
                    <span>{order.group_title}</span>
                    <span>{formatPrice(order.total_amount)}</span>
                    <span className="order-status">{ORDER_STATUS_LABELS[order.status] ?? order.status}</span>
                    <span>{formatDate(order.created_at)}</span>
                    <span className="order-actions">
                      {(ORDER_ACTIONS[order.status] ?? []).map((action) => (
                        <button
                          key={action.status}
                          type="button"
                          className={action.danger ? 'danger' : ''}
                          disabled={updatingId === order.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStatusChange(order, action.status);
                          }}
                        >
                          {action.label}
                        </button>
                      ))}
                    </span>
                  </div>
                  {expandedId === order.id && (
                    <div className="order-detail">
                      {detailLoadingId === order.id ? (
                        <p className="order-detail-meta">Loading items…</p>
                      ) : detailError ? (
                        <p className="form-error">{detailError}</p>
                      ) : detail ? (
                        <>
                          <p className="order-detail-meta">
                            Buyer {detail.buyer_name ?? '-'} · Placed {formatDate(detail.created_at)}
                          </p>
                          <ul className="order-detail-items">
                            {(detail.items ?? []).map((item) => (
                              <li key={item.id}>
                                {item.image_url ? (
                                  <img className="order-item-image" src={item.image_url} alt="" />
                                ) : (
                                  <span className="order-item-image is-empty" aria-hidden="true">
                                    {item.name.slice(0, 1).toUpperCase()}
                                  </span>
                                )}
                                <span>
                                  {item.quantity}× {item.name}
                                  {item.specification ? ` (${item.specification})` : ''}
                                </span>
                                <span className="order-detail-price">{formatPrice(item.price)} each</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
            {visible.length === 0 && <p className="order-empty">No orders in this filter.</p>}
          </article>
        </>
      )}
    </section>
  );
}