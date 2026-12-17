import { useState, useEffect } from 'react';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { Head } from '@inertiajs/react';

export default function StudentQueue() {
    const [ticket, setTicket] = useState(null);
    const [qrPayload, setQrPayload] = useState(null);
    const [queue, setQueue] = useState({ now_serving: [], waiting: [] });
    const [history, setHistory] = useState([]);
    const [form, setForm] = useState({
        student_id: '',
        guest_name: '',
        mobile_number: '',
        service_type_id: 1,
    });
    const [graceLeft, setGraceLeft] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [savedStudentId, setSavedStudentId] = useState('');
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelError, setCancelError] = useState('');

    useEffect(() => {
        const interval = setInterval(async () => {
            const res = await axios.get('/api/queue/status');
            setQueue(prev => {
                if (JSON.stringify(prev) === JSON.stringify(res.data)) return prev;
                return res.data;
            });
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!ticket || !ticket.grace_expires_at) {
            setGraceLeft(null);
            return;
        }
        const interval = setInterval(() => {
            const remaining = Math.max(0, Math.floor((new Date(ticket.grace_expires_at).getTime() - Date.now()) / 1000));
            setGraceLeft(remaining);
            if (remaining === 0) clearInterval(interval);
        }, 2000);
        return () => clearInterval(interval);
    }, [ticket]);

    useEffect(() => {
        if (savedStudentId) {
            axios.get(`/api/students/${savedStudentId}/history`)
                .then(res => setHistory(res.data.history || []))
                .catch(() => {});
        }
    }, [savedStudentId, ticket]);

    async function issueTicket() {
        setError('');
        if (!form.student_id.trim()) {
            setError('Please enter your Student ID number.');
            return;
        }
        if (!form.guest_name.trim()) {
            setError('Please enter your full name.');
            return;
        }
        if (!form.mobile_number.trim()) {
            setError('Please enter your mobile number for SMS notifications.');
            return;
        }
        if (!/^09\d{9}$/.test(form.mobile_number.trim())) {
            setError('Mobile number must be a valid 11-digit PH number (e.g. 09171234567).');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                channel: 'WEB',
                service_type_id: form.service_type_id,
                student_id: form.student_id.trim(),
                guest_name: form.guest_name.trim(),
                mobile_number: form.mobile_number.trim(),
            };
            const res = await axios.post('/api/tickets', payload);
            setTicket(res.data.ticket);
            setQrPayload(res.data.qr_payload);
            setSavedStudentId(form.student_id.trim());
        } catch (err) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Error issuing ticket');
        } finally {
            setLoading(false);
        }
    }

    function openCancelModal() {
        setCancelReason('');
        setCancelError('');
        setCancelModalOpen(true);
    }

    async function submitCancel() {
        if (!cancelReason.trim()) {
            setCancelError('Please enter a reason for cancelling.');
            return;
        }
        try {
            await axios.post(`/api/tickets/${ticket.ticket_id}/cancel`, {
                cancel_reason: cancelReason.trim(),
            });
            setCancelModalOpen(false);
            setTicket(null);
            setQrPayload(null);
        } catch (err) {
            setCancelError(err.response?.data?.message || 'Error cancelling ticket');
        }
    }

    if (!ticket) {
        return (
            <div className="cq-student">
                <Head title="CampusQ · Student Check-In" />
                <div className="cq-app">
                    <div className="cq-stu-head">
                        <div className="cq-stu-logo">Q</div>
                        <div>
                            <h1>CampusQ</h1>
                            <p>Student check-in · ACLC Mandaue Cashier</p>
                        </div>
                    </div>
                    <div className="cq-card">
                        <div className="cq-card-title">🪪 Join the queue</div>
                        <p className="cq-card-sub">Enter your details to receive a virtual queue ticket. You'll be notified when it's almost your turn.</p>

                        <div className="cq-field">
                            <label>Student ID Number <span style={{ color: '#dc2626' }}>*</span></label>
                            <div className="cq-input-wrap">
                                <i>#</i>
                                <input
                                    className="cq-input"
                                    value={form.student_id}
                                    onChange={e => setForm({ ...form, student_id: e.target.value })}
                                    placeholder="2024-00123"
                                    maxLength={20}
                                />
                            </div>
                        </div>

                        <div className="cq-field">
                            <label>Full Name <span style={{ color: '#dc2626' }}>*</span></label>
                            <div className="cq-input-wrap">
                                <i>👤</i>
                                <input
                                    className="cq-input"
                                    value={form.guest_name}
                                    onChange={e => setForm({ ...form, guest_name: e.target.value })}
                                    placeholder="Juan Dela Cruz"
                                />
                            </div>
                        </div>

                        <div className="cq-field">
                            <label>Mobile Number <span style={{ color: '#dc2626' }}>*</span></label>
                            <div className="cq-input-wrap">
                                <i>📱</i>
                                <input
                                    className="cq-input"
                                    value={form.mobile_number}
                                    onChange={e => setForm({ ...form, mobile_number: e.target.value })}
                                    placeholder="09171234567"
                                    maxLength={11}
                                />
                            </div>
                        </div>

                        <div className="cq-field">
                            <label>Transaction Type <span style={{ color: '#dc2626' }}>*</span></label>
                            <div className="cq-input-wrap">
                                <i>📄</i>
                                <select
                                    className="cq-select"
                                    value={form.service_type_id}
                                    onChange={e => setForm({ ...form, service_type_id: Number(e.target.value) })}
                                >
                                    <option value={1}>Tuition Payment</option>
                                    <option value={2}>Enrollment Fee</option>
                                    <option value={3}>Clearance / Sign-off</option>
                                    <option value={4}>Scholarship / Discount</option>
                                    <option value={5}>Refund Processing</option>
                                    <option value={6}>Other Cashier Transaction</option>
                                </select>
                            </div>
                        </div>

                        {error && (
                            <div style={{ padding: '.85rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '.75rem', color: '#991b1b', fontSize: '.82rem', marginBottom: '1rem' }}>
                                {error}
                            </div>
                        )}

                        <button className="cq-stu-btn" onClick={issueTicket} disabled={loading}>
                            {loading ? 'Issuing…' : 'Get my queue ticket'}
                        </button>

                        <div className="cq-rule-note">
                            <span><strong>One ticket per student.</strong> Your ticket is valid for one transaction only.</span>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cq-student">
            <Head title="CampusQ · Your Ticket" />
            <div className="cq-app">
                <div className="cq-stu-head">
                    <div className="cq-stu-logo">Q</div>
                    <div>
                        <h1>CampusQ</h1>
                        <p>Your active ticket</p>
                    </div>
                </div>

                <div className="cq-card">
                    <div className="cq-ticket-stub">
                        <div className="stub-lbl">YOUR QUEUE NUMBER</div>
                        <div className="stub-num">A-{String(ticket.sequence_no).padStart(3, '0')}</div>
                        <div className="stub-divider"></div>
                        <div style={{ fontSize: '.85rem', opacity: .9 }}>
                            Student: <strong>{ticket.guest_name || ticket.student_id || 'Walk-in'}</strong>
                        </div>
                        {ticket.student_id && (
                            <div style={{ fontSize: '.75rem', opacity: .75, marginTop: '.25rem' }}>
                                ID: {ticket.student_id}
                            </div>
                        )}
                    </div>

                    {qrPayload && (
                        <div className="cq-qr-panel">
                            <div className="cq-qr-wrap">
                                <QRCodeSVG value={`${ticket.ticket_id}|${qrPayload}`} size={200} />
                            </div>
                            <div className="cq-qr-cap">Scan at Window 1 or Window 2</div>
                        </div>
                    )}

                    {ticket.state === 'CALLED' && graceLeft !== null && (
                        <div className="cq-grace-countdown">
                            <div className="lbl">YOUR TURN — GRACE PERIOD</div>
                            <div className="time">
                                {Math.floor(graceLeft / 60)}:{String(graceLeft % 60).padStart(2, '0')}
                            </div>
                            <div style={{ fontSize: '.75rem' }}>Report to your window immediately.</div>
                        </div>
                    )}

                    <div style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <div style={{ fontSize: '.7rem', color: '#888', textTransform: 'uppercase', fontWeight: 700 }}>Now Serving</div>
                            {queue.now_serving.length ? queue.now_serving.map(t => (
                                <div key={t.ticket_id} style={{ fontWeight: 700, fontSize: '1.2rem' }}>
                                    A-{String(t.sequence_no).padStart(3, '0')}
                                </div>
                            )) : <div style={{ color: '#94a3b8' }}>—</div>}
                        </div>
                        <div>
                            <div style={{ fontSize: '.7rem', color: '#888', textTransform: 'uppercase', fontWeight: 700 }}>Waiting</div>
                            <div style={{ fontWeight: 700, fontSize: '1.2rem' }}>{queue.waiting.length} in line</div>
                        </div>
                    </div>

                    <button className="cq-cancel-btn" onClick={openCancelModal}>Cancel Ticket</button>
                </div>

                {history.length > 0 && (
                    <div className="cq-card">
                        <div className="cq-card-title">📋 Transaction History</div>
                        <div className="cq-log-list">
                            {history.map(h => (
                                <div className="cq-log-item" key={h.ticket_id}>
                                    <strong>A-{String(h.sequence_no).padStart(3, '0')} — {h.state}</strong>
                                    <span>
                                        {h.served_at
                                            ? `Served at ${new Date(h.served_at).toLocaleString()}`
                                            : h.cancelled_at
                                                ? `Cancelled at ${new Date(h.cancelled_at).toLocaleString()}${h.cancel_reason ? ` — ${h.cancel_reason}` : ''}`
                                                : `Issued at ${new Date(h.created_at).toLocaleString()}`}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {cancelModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
                    <div style={{ background: '#fff', borderRadius: '1.25rem', padding: '1.5rem', maxWidth: 420, width: '100%' }}>
                        <h3 style={{ marginBottom: '.75rem', color: '#0f172a' }}>Cancel Ticket</h3>
                        <p style={{ fontSize: '.85rem', color: '#64748b', marginBottom: '1rem' }}>
                            Please tell us why you are cancelling. This will be logged for the cashier office.
                        </p>
                        <textarea
                            value={cancelReason}
                            onChange={e => setCancelReason(e.target.value)}
                            placeholder="e.g. Decided to pay next week"
                            rows={3}
                            style={{ width: '100%', padding: '.85rem', border: '1.5px solid #e2e8f0', borderRadius: '.75rem', fontSize: '.9rem', fontFamily: 'inherit', resize: 'vertical' }}
                        />
                        {cancelError && (
                            <div style={{ color: '#dc2626', fontSize: '.8rem', marginTop: '.5rem' }}>{cancelError}</div>
                        )}
                        <div style={{ display: 'flex', gap: '.5rem', marginTop: '1rem' }}>
                            <button className="cq-stu-btn" style={{ flex: 1, background: '#fff', color: '#0f172a', border: '1.5px solid #cbd5e1', boxShadow: 'none' }} onClick={() => setCancelModalOpen(false)}>Keep Ticket</button>
                            <button className="cq-stu-btn" style={{ flex: 1, background: '#dc2626' }} onClick={submitCancel}>Confirm Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}