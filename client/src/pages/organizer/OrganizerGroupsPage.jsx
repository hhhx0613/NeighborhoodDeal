import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { createGroup, fetchOrganizerGroups, updateGroup } from '../../api/organizer';
import GroupForm from '../../components/organizer/GroupForm';
import { useAuth } from '../../context/AuthContext';
import { GROUP_RESULT_LABELS, GROUP_STATUS_LABELS, formatDate } from '../../utils/format';

export default function OrganizerGroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const loadGroups = useCallback(
    () =>
      fetchOrganizerGroups()
        .then(setGroups)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const handleCreate = async (form) => {
    try {
      setError('');
      await createGroup(form);
      setShowForm(false);
      await loadGroups();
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

  return (
    <section className="content organizer-page">
      <div className="section-title">
        <div>
          <p>Organizer workspace</p>
          <h1>My group buys</h1>
        </div>
        <span>{groups.length} groups</span>
      </div>
      <div className="organizer-tabs">
        <NavLink to="/organizer/groups" className={({ isActive }) => (isActive ? 'selected' : '')}>
          Groups
        </NavLink>
        <NavLink to="/organizer/orders" className={({ isActive }) => (isActive ? 'selected' : '')}>
          Orders
        </NavLink>
      </div>
      {error && <p className="form-error">{error}</p>}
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
        <div className="empty">
          <div className="empty-mark cart-mark" aria-hidden="true" />
          <h2>No group buys yet</h2>
          <p>Create your first group buy to start selling.</p>
          <button type="button" onClick={() => setShowForm(true)}>
            New group buy
          </button>
        </div>
      ) : (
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
      )}
      <button type="button" className="floating-create" onClick={() => setShowForm(true)}>
        <span>＋</span>
        <em>New group</em>
      </button>
    </section>
  );
}
