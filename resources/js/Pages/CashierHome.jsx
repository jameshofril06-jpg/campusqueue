import { Head, Link } from '@inertiajs/react';

export default function CashierHome() {
    return (
        <div className="cq-home">
            <Head title="CampusQ · Cashier Console" />
            <header className="cq-topbar-dark">
                <div className="cq-brand">
                    <div className="cq-logo">Q</div>
                    <h1>CampusQ</h1>
                    <span>Cashier Console</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', fontSize: '.85rem', color: '#cbd5e1' }}>
                    <Link href="/admin/dashboard" style={{ background: '#facc15', color: '#0f172a', padding: '.4rem 1rem', borderRadius: 8, fontWeight: 700, textDecoration: 'none', fontSize: '.85rem' }}>
                        Admin Access
                    </Link>
                    <span>Staff Terminal</span>
                </div>
            </header>

            <main className="cq-home-main">
                <div className="cq-selector">
                    <div className="cq-selector-head">
                        <h2>Select Service Window</h2>
                        <p>Choose your assigned window to access queue controls.</p>
                    </div>
                    <div className="cq-window-grid">
                        <Link href="/cashier/window/1" className="cq-window-card">
                            <div className="cq-win-card-top">
                                <div className="cq-win-icon">🪟</div>
                                <div className="cq-win-open">● OPEN</div>
                            </div>
                            <div className="cq-win-details">
                                <h3>Window 1</h3>
                                <p>Cashier: <strong>Maria</strong></p>
                            </div>
                            <div className="cq-enter-btn">Access Dashboard →</div>
                        </Link>

                        <Link href="/cashier/window/2" className="cq-window-card">
                            <div className="cq-win-card-top">
                                <div className="cq-win-icon">🪟</div>
                                <div className="cq-win-open">● OPEN</div>
                            </div>
                            <div className="cq-win-details">
                                <h3>Window 2</h3>
                                <p>Cashier: <strong>James</strong></p>
                            </div>
                            <div className="cq-enter-btn">Access Dashboard →</div>
                        </Link>
                    </div>
                </div>
            </main>
        </div>
    );
}