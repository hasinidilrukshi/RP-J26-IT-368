import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import bg from '../assets/img/login-bg.jpg';
import panelArt from '../assets/img/panel-landscape.jpg';
import brandLogo from '../assets/img/logo.png';

export default function Login() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (admin) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password, remember);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="backdrop" style={{ backgroundImage: `url(${bg})` }} />
      <div className="login">
        <div className="login__card">
          <section className="login__art">
            <div className="panel__art" style={{ backgroundImage: `url(${panelArt})` }} />
            <div className="login__brand">
              <img src={brandLogo} alt="Ceylon Path" className="login__logo" />
              <div className="brand__sub">Tourism Admin Console</div>
            </div>
            <h2>
              Keep every traveller <span>safe</span> &amp; well-rested.
            </h2>
            <p>Publish live threat alerts and curated stays that sync instantly to the Ceylon Path mobile app.</p>
          </section>

          <form className="login__form" onSubmit={submit}>
            <h1>Welcome back</h1>
            <p>Sign in to manage threats and hotels.</p>

            {error && (
              <div className="login__error" role="alert">
                <Icon name="alert" /> {error}
              </div>
            )}

            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <div className="input-icon">
                <Icon name="mail" />
                <input
                  id="login-email"
                  className="input"
                  type="email"
                  placeholder="admin@ceylonpath.lk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-icon">
                <Icon name="lock" />
                <input
                  id="login-password"
                  className="input"
                  type={show ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="icon-btn reveal"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  id="login-toggle-password"
                >
                  <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </div>
            </div>

            <div className="login__row">
              <label>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} id="login-remember" />
                Remember me
              </label>
            </div>

            <button className="btn btn--green btn--block" disabled={busy} id="login-submit">
              {busy ? <span className="spinner" /> : <>Sign in <Icon name="arrowRight" /></>}
            </button>

            <div className="login__foot">Protected area · Authorised administrators only</div>
          </form>
        </div>
      </div>
    </>
  );
}
