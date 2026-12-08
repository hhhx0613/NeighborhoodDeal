import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createGroup, fetchOrganizerGroups, updateGroup } from '../../api/organizer';
import GroupForm from '../../components/organizer/GroupForm';
import { useAuth } from '../../context/AuthContext';
import { GROUP_RESULT_LABELS, GROUP_STATUS_LABELS, formatDate } from '../../utils/format';

const PAGE_SIZE = 10;

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'CLOSED', label: 'Closed' },
];

export default function OrganizerGroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const loadGroups = useCallback(
    (overrides = {}) => {
      const params = { status: status === 'ALL' ? undefined : status, search: query.trim() || undefined, page, ...overrides };
      return fetchOrganizerGroups(params)
        .then((data) => {
          setGroups(data.items);
          setTotal(data.total);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    },
    [status, query, page]
  );

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const handleCreate = async (form) => {
    try {
      setError('');
      await createGroup(form);
      setShowForm(false);
      setInput('');
      setQuery('');
      setStatus('ALL');
      setPage(1);
      await loadGroups({ status: undefined, search: undefined, page: 1 });
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStatus = async (group) => {
    setTogglingId(group.id);
    setError('');
    try {
      await updateGroup(group.id, { status: group.status === 'OPEN' ? 'CLOSED' : 'OPEN' });
      await loadGroups();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = status !== 'ALL' || query.trim() !== '';

  const submitSearch = (event) => {
    event.preventDefault();
    setQuery(input.trim());
    setPage(1);
  };

  const resetFilters = () => {
    setInput('');
    setQuery('');
    setStatus('ALL');
    setPage(1);
  };

  return (
    <section className="content organizer-page">
      <div className="section-title">
        <div>
          <p>Organizer workspace</p>
          <h1>My group buys</h1>
        </div>
        {!loading && <span>{total} groups</span>}
      </div>
      {error && <p className="form-error">{error}</p>}
      {!loading && (
        <>
          <form className="list-search" onSubmit={submitSearch}>
            <span className="search-icon" aria-hidden="true" />
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Search by group # or title"
            />
            <button type="submit">Search</button>
          </form>
          <div className="order-filter">
            {STATUS_FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={status === option.value ? 'selected' : ''}
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </>
      )}
      {showForm && (
        <GroupForm
          initial={{ pickup_address: user?.address ?? '' }}
          submitLabel="Create"
          onSubmit={handleCreate}
          onCancel={() => setShowForm(false)}
        />
      )}
      {loading ? (
        <div className="empty">
          <div className="empty-mark loading-mark" aria-hidden="true" />
          <h2>Loading your group buys</h2>
          <p>Fetching groups you created.</p>
        </div>
      ) : groups.length === 0 ? (
        hasFilters ? (
          <div className="empty">
            <div className="empty-mark search-mark" aria-hidden="true" />
            <h2>No group buys found</h2>
            <p>Try a different keyword.</p>
            <button type="button" onClick={resetFilters}>
              Reset search
            </button>
          </div>
        ) : (
          <div className="empty">
            <div className="empty-mark cart-mark" aria-hidden="true" />
            <h2>No group buys yet</h2>
            <p>Create your first group buy to start selling.</p>
            <button type="button" onClick={() => setShowForm(true)}>
              New group buy
            </button>
          </div>
        )
      ) : (
        <>
          <div className="organizer-groups">
            {groups.map((group) => (
              <article className="organizer-group" key={group.id}>
                <header>
                  <div>
                    <span className="pill">{GROUP_STATUS_LABELS[group.status] ?? group.status}</span>
                    <h2>{group.title}</h2>
                    <p>
                      {group.category} · Group #{group.id}
                      {group.deadline ? ` · Closes ${formatDate(group.deadline)}` : ''}
                      {group.status === 'CLOSED'
                        ? ` · ${GROUP_RESULT_LABELS[group.result_status] ?? group.result_status}`
                        : ''}
                    </p>
                  </div>
                  <div>
                    <Link to={`/organizer/groups/${group.id}`} className="publish">
                      Manage items
                    </Link>
                    <button type="button" disabled={togglingId === group.id} onClick={() => toggleStatus(group)}>
                      {togglingId === group.id ? 'Updating…' : group.status === 'OPEN' ? 'Close' : 'Reopen'}
                    </button>
                  </div>
                </header>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="pager">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ← Prev
              </button>
              <span>
                Page {page} / {totalPages}
              </span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next →
              </button>
            </div>
          )}
        </>
      )}
      <button type="button" className="floating-create" onClick={() => setShowForm(true)}>
        <span>＋</span>
        <em>New group</em>
      </button>
    </section>
  );
}