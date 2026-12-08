import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ROLES = [
  { value: 'consumer', title: 'Consumer', description: 'Browse group buys and place orders' },
  { value: 'organizer', title: 'Organizer', description: 'Create and manage your own group buys' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'consumer' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="content register-page">
      <Link to="/" className="back">
        ← Back to group buys
      </Link>
      <div className="section-title auth-heading">
        <div>
          <p>Join the neighbourhood</p>
          <h1>Create account</h1>
        </div>
      </div>
      <form className="register-panel" onSubmit={handleSubmit}>
        <div className="role-options">
          {ROLES.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`role-option ${form.role === option.value ? 'selected' : ''}`}
              onClick={() => setForm({ ...form, role: option.value })}
            >
              <b>{option.title}</b>
              <small>{option.description}</small>
            </button>
          ))}
        </div>
        {error && <p className="form-error">{error}</p>}
        <label>
          Name
          <input value={form.name} onChange={setField('name')} required />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={setField('email')} required />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={setField('password')} minLength={6} required />
        </label>
        <button type="submit" className="register-submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
        <p className="register-foot">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </section>
  );
}
