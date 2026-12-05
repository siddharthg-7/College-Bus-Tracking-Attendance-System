import './AstryxUI.css';

export function AppShell({ icon, title, subtitle, statusDot, actions, children }) {
    return (
        <div className="ax-shell">
            <header className="ax-header">
                <div className="ax-header-inner">
                    <div className="ax-brand">
                        {icon && <div className="ax-brand-icon">{icon}</div>}
                        <div className="ax-brand-text">
                            <div className="ax-title-row">
                                <h1 className="ax-title">{title}</h1>
                                {statusDot}
                            </div>
                            {subtitle && <p className="ax-subtitle">{subtitle}</p>}
                        </div>
                    </div>
                    {actions && <div className="ax-header-actions">{actions}</div>}
                </div>
            </header>
            <main className="ax-main">{children}</main>
        </div>
    );
}

export function Badge({ tone = 'neutral', children, className = '', title }) {
    return (
        <span className={`ax-badge ax-badge-${tone} ${className}`.trim()} title={title}>
            {children}
        </span>
    );
}

export function Button({
    variant = 'secondary',
    size = 'md',
    type = 'button',
    className = '',
    children,
    ...props
}) {
    const sizeClass = size === 'sm' ? 'ax-btn-sm' : '';
    return (
        <button
            type={type}
            className={`ax-btn ax-btn-${variant} ${sizeClass} ${className}`.trim()}
            {...props}
        >
            {children}
        </button>
    );
}

export function PanelCard({ title, subtitle, action, children, className = '', bodyClassName = '' }) {
    return (
        <section className={`ax-card ${className}`.trim()}>
            {(title || action) && (
                <div className="ax-card-header">
                    <div>
                        {title && <h2 className="ax-card-title">{title}</h2>}
                        {subtitle && <p className="ax-card-subtitle">{subtitle}</p>}
                    </div>
                    {action}
                </div>
            )}
            <div className={`ax-card-body ${bodyClassName}`.trim()}>{children}</div>
        </section>
    );
}

export function StatCard({ icon, tone = 'blue', label, value, sub, children, className = '' }) {
    return (
        <div className={`ax-stat ${className}`.trim()}>
            {icon && <div className={`ax-stat-icon ax-stat-icon-${tone}`}>{icon}</div>}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ax-stat-label">{label}</div>
                <div className="ax-stat-value">{value}</div>
                {sub && <div className="ax-stat-sub">{sub}</div>}
                {children}
            </div>
        </div>
    );
}

export function Toast({ toast, onClose }) {
    if (!toast) return null;
    const text = toast.text || toast.message;
    if (!text) return null;
    const toneClass = toast.type === 'error' ? 'ax-toast-error' : toast.type === 'success' ? 'ax-toast-success' : '';
    return (
        <div className={`ax-toast ${toneClass}`.trim()} role="status">
            <span>{text}</span>
            <button type="button" className="ax-toast-close" onClick={onClose} aria-label="Dismiss notification">
                ×
            </button>
        </div>
    );
}
