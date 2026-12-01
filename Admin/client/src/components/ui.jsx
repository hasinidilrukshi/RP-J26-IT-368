import Icon from './Icon';
import { assetUrl } from '../api/client';
import { SEVERITIES, THREAT_TYPES } from '../constants';

export function Avatar({ src, name = '', size = 40, style }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return src ? (
    <img className="avatar" src={assetUrl(src)} alt={name} style={{ width: size, height: size, ...style }} />
  ) : (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.36, ...style }}>
      {initials || '?'}
    </div>
  );
}

export function Stars({ value = 0, size }) {
  return (
    <span className="stars" aria-label={`${value} stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} className={i <= value ? '' : 'off'} />
      ))}
    </span>
  );
}

export function SeverityChip({ severity }) {
  return (
    <span className={`chip chip--${severity}`}>
      <i style={{ width: 6, height: 6, borderRadius: 9, background: 'currentColor' }} />
      {SEVERITIES[severity]?.label || severity}
    </span>
  );
}

export function StateChip({ state }) {
  return <span className={`chip chip--${state}`}>{state}</span>;
}

export function TypeBadge({ type, size = 40, round = true }) {
  const t = THREAT_TYPES[type] || THREAT_TYPES.other;
  return (
    <span
      className="threat-row__icon"
      style={{ width: size, height: size, background: t.bg, color: t.color, borderRadius: round ? '50%' : 12 }}
    >
      <Icon name={type} />
    </span>
  );
}

export function Empty({ icon = 'info', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty__icon">
        <Icon name={icon} />
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Drawer({ icon, iconBg, iconColor, title, subtitle, onClose, children, footer }) {
  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer__head">
          <span className="stat__icon" style={{ background: iconBg, color: iconColor }}>
            <Icon name={icon} />
          </span>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close" id="drawer-close">
            <Icon name="close" />
          </button>
        </header>
        <div className="drawer__body">{children}</div>
        {footer && <footer className="drawer__foot">{footer}</footer>}
      </aside>
    </div>
  );
}

export function ConfirmDialog({ title, text, confirmText = 'Delete', busy, onConfirm, onCancel }) {
  return (
    <div className="modal-overlay dialog-wrap" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog" role="alertdialog">
        <div className="empty__icon">
          <Icon name="trash" />
        </div>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="dialog__actions">
          <button className="btn btn--ghost" onClick={onCancel} id="confirm-cancel">
            Cancel
          </button>
          <button className="btn btn--danger" onClick={onConfirm} disabled={busy} id="confirm-ok">
            {busy ? <span className="spinner" /> : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
