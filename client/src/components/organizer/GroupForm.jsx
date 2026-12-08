import { useState } from 'react';

const EMPTY_GROUP = { title: '', category: '' };

export default function GroupForm({ initial, allowStatus = false, submitLabel = 'Save', onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY_GROUP, status: 'OPEN', ...initial });

  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form className="organizer-form" onSubmit={handleSubmit}>
      <label>
        Title
        <input value={form.title} onChange={setField('title')} required />
      </label>
      <label>
        Category
        <input
          value={form.category}
          onChange={setField('category')}
          placeholder="e.g. Fruit, Fresh food, Daily goods"
          required
        />
      </label>
      {allowStatus && (
        <label>
          Status
          <select value={form.status} onChange={setField('status')}>
            <option value="OPEN">Open</option>
            <option value="CLOSED">Closed</option>
          </select>
        </label>
      )}
      <div className="form-actions">
        <button type="submit">{submitLabel}</button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}