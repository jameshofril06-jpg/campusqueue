import { useState, useEffect } from 'react';
import axios from 'axios';
import { Head, Link } from '@inertiajs/react';

export default function AdminDashboard() {
    const [graceMinutes, setGraceMinutes] = useState(10);
    const [bumpPositions, setBumpPositions] = useState(5);
    const [queueCounts, setQueueCounts] = useState({ now_serving: 0, waiting: 0, priority: 0 });
    const [saved, setSaved] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const interval = setInterval(async () => {
            const res = await axios.get('/api/queue/counts');
            setQueueCounts(res.data);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        axios.get('/api/grace-rule')
            .then(res => {
                setGraceMinutes(res.data.grace_duration_minutes);
                setBumpPositions(res.data.bump_back_positions);
            })
            .catch(() => {});
    }, []);

    function openConfirm() {
        setError('');
        if (graceMinutes < 1 || graceMinutes > 60) {
            setError('Grace period must be between 1 and 60 minutes.');
            return;
        }
        if (bumpPositions < 1 || bumpPositions > 20) {
            setError('Bump-back distance must be between 1 and 20 positions.');
            return;
        }
        setConfirmOpen(true);
    }

    async function confirmSave() {
        setLoading(true);
        setError('');
        try {
            const res = await axios.post('/api/grace-rule', {
                grace_duration_minutes: graceMinutes,
                bump_back_positions: bumpPositions,
            });
            setGraceMinutes(res.data.grace_duration_minutes);
            setBumpPositions(res.data.bump_back_positions);
            setSaved(`Queue policy updated: Grace ${res.data.grace_duration_minutes} min, Bump-back ${res.data.bump_back_positions} positions.`);
            setTimeout(() => setSaved(''), 4000);
            setConfirmOpen(false);
        } catch (err) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Failed to save settings');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="cq-admin">
            <Head title="CampusQ · Admin Panel" />
            <header className="cq-topbar-dark">
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                    <Link href="/cashier" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '.9rem', fontWeight: 600 }}>← Terminal Home</Link>
                    <div className="cq-admin-badge">🛡 Supervisor Access</div>
                </div>
                <div style={{ color: '#cbd5e1', fontSize: '.9rem', fontWeight: 600 }}>Cashier Office Admin</div>
            </header>

            <main className="cq-admin-main">
                <div className="cq-panel-card">
                    <div className="cq-panel-head">
                        <h3>📊 Today's Queue Analytics</h3>
                    </div>
                    <div className="cq-stats-row">
                        <div className="cq-stat-box">
                            <h4>Now Serving</h4>
                            <div className="val">{queueCounts.now_serving}</div>
                        </div>
                        <div className="cq-stat-box">
                            <h4>Waiting in Queue</h4>
                            <div className="val">{queueCounts.waiting}</div>
                        </div>
                        <div className="cq-stat-box">
                            <h4>Priority Tickets</h4>
                            <div className="val" style={{ color: '#9d174d' }}>
                                {queueCounts.priority}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="cq-panel-card">
                    <div className="cq-panel-head">
                        <h3>⚙ Queue Policy Configuration</h3>
                        <span>Applies immediately to both cashier windows</span>
                    </div>
                    <div className="cq-settings-grid">
                        <div className="cq-form-group">
                            <label>Grace Period Duration (Minutes)</label>
                            <p>Time a student has to report before their ticket is bumped back. Default 10.</p>
                            <input
                                type="number"
                                className="cq-form-control"
                                value={graceMinutes}
                                onChange={e => setGraceMinutes(Number(e.target.value))}
                                min={1}
                                max={60}
                            />
                        </div>
                        <div className="cq-form-group">
                            <label>Bump-Back Distance (Positions)</label>
                            <p>How many positions behind now-serving a late ticket is re-queued. Default 5.</p>
                            <input
                                type="number"
                                className="cq-form-control"
                                value={bumpPositions}
                                onChange={e => setBumpPositions(Number(e.target.value))}
                                min={1}
                                max={20}
                            />
                        </div>
                    </div>
                    <div style={{ padding: '0 1.5rem 1.5rem' }}>
                        {error && (
                            <div style={{ marginBottom: '1rem', padding: '.85rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '.75rem', color: '#991b1b', fontSize: '.85rem', fontWeight: 600 }}>
                                {error}
                            </div>
                        )}
                        <button className="cq-save-btn" style={{ width: '100%' }} onClick={openConfirm}>
                            Save Queue Policy Settings
                        </button>
                        {saved && (
                            <div style={{ marginTop: '1rem', padding: '1rem', background: '#dcfce7', color: '#166534', borderRadius: '.75rem', fontSize: '.85rem', fontWeight: 600 }}>
                                {saved}
                            </div>
                        )}
                    </div>
                </div>

                <div className="cq-panel-card">
                    <div className="cq-panel-head">
                        <h3>📜 System Audit Log</h3>
                        <span>Append-only</span>
                    </div>
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '.9rem' }}>
                        Queue events appear here (from queue_events table).
                    </div>
                </div>
            </main>

            {confirmOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
                    <div style={{ background: '#fff', borderRadius: '1.25rem', padding: '2rem', maxWidth: 460, width: '100%' }}>
                        <h3 style={{ marginBottom: '.75rem', color: '#0f172a' }}>Confirm Queue Policy Change</h3>
                        <p style={{ fontSize: '.9rem', color: '#475569', lineHeight: 1.6, marginBottom: '1rem' }}>
                            You are about to update the queue policy that applies to both cashier windows:
                        </p>
                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '.75rem', padding: '1rem', marginBottom: '1rem', fontSize: '.85rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '.25rem 0' }}>
                                <span>Grace Period</span>
                                <strong>{graceMinutes} minutes</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '.25rem 0' }}>
                                <span>Bump-Back Distance</span>
                                <strong>{bumpPositions} positions</strong>
                            </div>
                        </div>
                        <p style={{ fontSize: '.8rem', color: '#64748b', marginBottom: '1.25rem' }}>
                            This takes effect immediately for any ticket called after saving.
                        </p>
                        <div style={{ display: 'flex', gap: '.5rem' }}>
                            <button
                                className="cq-save-btn"
                                style={{ flex: 1, background: '#fff', color: '#0f172a', border: '1.5px solid #cbd5e1' }}
                                onClick={() => setConfirmOpen(false)}
                                disabled={loading}
                            >
                                Cancel
                            </button>
                            <button
                                className="cq-save-btn"
                                style={{ flex: 1 }}
                                onClick={confirmSave}
                                disabled={loading}
                            >
                                {loading ? 'Saving…' : 'Confirm & Save'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}