import { useEffect, useMemo, useState } from 'react';
import { fetchGroups } from '../../api/groups';
import GroupCard from '../../components/groups/GroupCard';

export default function HomePage() {
  const [groups, setGroups] = useState([]);
  const [category, setCategory] = useState('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchGroups()
      .then(setGroups)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ['ALL', ...new Set(groups.map((group) => group.category).filter(Boolean))],
    [groups]
  );

  const keyword = query.trim().toLowerCase();
  const visible = groups
    .filter((group) => category === 'ALL' || group.category === category)
    .filter(
      (group) =>
        !keyword ||
        `${group.title} ${group.category} ${group.organizer_name ?? ''}`.toLowerCase().includes(keyword)
    );

  const resetFilters = () => {
    setQuery('');
    setCategory('ALL');
  };

  return (
    <>
      <section className="hero">
        <p>Buy together with your neighbours</p>
        <h1>Good things, better when shared</h1>
        <label className="search">
          <span className="search-icon" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search group buys, categories, organizers"
          />
        </label>
        <div className="chips">
          {categories.map((value) => (
            <button
              key={value}
              type="button"
              className={category === value ? 'selected' : ''}
              onClick={() => setCategory(value)}
            >
              {value === 'ALL' ? 'All' : value}
            </button>
          ))}
        </div>
      </section>

      <section className="content">
        <div className="section-title">
          <div>
            <p>Happening nearby</p>
            <h2>Open group buys</h2>
          </div>
          <span>{visible.length} group buys</span>
        </div>

        {loading ? (
          <div className="empty">
            <div className="empty-mark loading-mark" aria-hidden="true" />
            <h2>Loading group buys</h2>
            <p>Fetching the latest group buys around you.</p>
          </div>
        ) : error ? (
          <div className="empty">
            <div className="empty-mark error-mark" aria-hidden="true" />
            <h2>Could not load group buys</h2>
            <p>{error}</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="empty">
            <div className="empty-mark search-mark" aria-hidden="true" />
            <h2>No group buys found</h2>
            <p>Try a different keyword or category.</p>
            <button type="button" onClick={resetFilters}>
              Reset filters
            </button>
          </div>
        ) : (
          visible.map((group) => <GroupCard key={group.id} group={group} />)
        )}
      </section>
    </>
  );
}
