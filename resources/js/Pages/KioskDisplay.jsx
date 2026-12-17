import { useState, useEffect } from 'react';
import axios from 'axios';
import { Head } from '@inertiajs/react';

export default function KioskDisplay() {
    const [queue, setQueue] = useState({ now_serving: [], waiting: [] });
    const [form, setForm] = useState({ guest_name: '', student_id: '', service_type_id: 1 });
    const [ticket, setTicket] = useState(null);
    const [message, setMessage] = useState('');

            const interval = setInterval(async () => {
            const res = await axios.get('/api/queue/status');
            setQueue(prev => {
                if (JSON.stringify(prev) === JSON.stringify(res.data)) return prev;
                return res.data;
            });
        }, 2000);

    async function issueTicket() {
        if (!form.guest_name || !form.guest_name.trim()) {
            setMessage('Please enter your name before printing a ticket.');
            return;
        }
        try {
            const payload = {
                channel: 'KIOSK',
                service_type_id: form.service_type_id,
                guest_name: form.guest_name.trim(),
                student_id: form.student_id.trim() || null,
            };
            const res = await axios.post('/api/tickets', payload);
            setTicket(res.data.ticket);
            setMessage(`Ticket A-${String(res.data.ticket.sequence_no).padStart(3, '0')} ready for printing`);
        } catch (err) {
            setMessage(err.response?.data?.error || err.response?.data?.message || 'Error issuing ticket');
        }
    }

    const current = queue.now_serving[0];

    return (
        <div className="cq-kiosk">
            <Head title="CampusQ · Kiosk" />
            <div className="cq-kiosk-left">
                <div className="cq-kiosk-head">
                    <div className="cq-kiosk-brand">
                        <div className="cq-kiosk-logo">Q</div>
                        <div>
                            <h1>CampusQ</h1>
                            <p>Cashier Queue · ACLC Mandaue</p>
                        </div>
                    </div>
                    <div className="cq-kiosk-live">● LIVE QUEUE</div>
                </div>

                <div className="cq-kiosk-serving">
                    <div className="lbl">NOW SERVING</div>
                    <div className="num">
                        {current ? `A-${String(current.sequence_no).padStart(3, '0')}` : '—'}
                    </div>
                    {current && current.grace_expires_at && (
                        <div style={{ fontSize: '1.2rem', color: '#facc15', fontWeight: 700, marginTop: '1rem' }}>
                            ⏱ GRACE: <GraceCountdown expiresAt={current.grace_expires_at} />
                        </div>
                    )}
                </div>

                <div className="cq-kiosk-wins">
                    <div className={`cq-kiosk-win ${queue.now_serving.find(t => t.session_id === 1) ? 'active' : ''}`}>
                        <div className="lbl">Window 1</div>
                        <div className="val">
                            {queue.now_serving.find(t => t.session_id === 1)
                                ? `A-${String(queue.now_serving.find(t => t.session_id === 1).sequence_no).padStart(3, '0')}`
                                : '—'}
                        </div>
                    </div>
                    <div className={`cq-kiosk-win ${queue.now_serving.find(t => t.session_id === 2) ? 'active' : ''}`}>
                        <div className="lbl">Window 2</div>
                        <div className="val">
                            {queue.now_serving.find(t => t.session_id === 2)
                                ? `A-${String(queue.now_serving.find(t => t.session_id === 2).sequence_no).padStart(3, '0')}`
                                : '—'}
                        </div>
                    </div>
                </div>

                <div className="cq-kiosk-next">
                    <div className="lbl">NEXT IN LINE</div>
                    <div className="val" style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                        {queue.waiting.slice(0, 5).length ? queue.waiting.slice(0, 5).map(t => (
                            <div key={t.ticket_id} style={{ fontSize: '1rem', textAlign: 'center' }}>
                                <div style={{ color: '#facc15', fontWeight: 800 }}>
                                    A-{String(t.sequence_no).padStart(3, '0')}
                                </div>
                                <div style={{ fontSize: '.7rem', color: '#94a3b8' }}>
                                    {t.guest_name || t.student_id || 'Walk-in'}
                                </div>
                            </div>
                        )) : '—'}
                    </div>
                </div>
            </div>

            <div className="cq-kiosk-right">
                <h2>Get a Queue Ticket</h2>
                <p>Enter your details to print a ticket with a QR code. The cashier will scan this to serve you.</p>

                <div className="cq-kiosk-form">
                    <div>
                        <label>
                            Student ID{' '}
                            <span style={{ fontSize: '.75rem', color: '#64748b', fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>
                                (optional — for students with ID)
                            </span>
                        </label>
                        <input
                            value={form.student_id}
                            onChange={e => setForm({ ...form, student_id: e.target.value })}
                            placeholder="e.g. 2024-00123"
                            maxLength={20}
                        />
                    </div>

                    <div>
                        <label>Name <span style={{ color: '#dc2626' }}>*</span></label>
                        <input
                            value={form.guest_name}
                            onChange={e => setForm({ ...form, guest_name: e.target.value })}
                            placeholder="e.g. Juan Dela Cruz"
                            required
                        />
                    </div>

                    <div>
                        <label>Transaction Type</label>
                        <select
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

                    <button className="cq-kiosk-btn" onClick={issueTicket}>🖨 Print My Ticket</button>

                    {message && (
                        <div style={{ padding: '1rem', background: '#fef9c3', borderRadius: '1rem', fontSize: '.85rem', color: '#713f12' }}>
                            {message}
                        </div>
                    )}

                    {ticket && (
                        <div className="cq-kiosk-ticket">
                            <div style={{ fontSize: '.7rem', color: '#64748b', letterSpacing: '.1em', fontWeight: 700 }}>QUEUE NUMBER</div>
                            <div className="num">A-{String(ticket.sequence_no).padStart(3, '0')}</div>
                            <div style={{ fontSize: '.8rem', color: '#64748b' }}>
                                {ticket.guest_name || ticket.student_id}
                            </div>
                            <div style={{ fontSize: '.8rem', color: '#64748b' }}>Please proceed to Window 1 or Window 2 when called.</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function GraceCountdown({ expiresAt }) {
    const [left, setLeft] = useState(null);

    useEffect(() => {
        const tick = () => {
            const remaining = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
            setLeft(remaining);
        };
        tick();
        const interval = setInterval(tick, 1000);
        return () => clearInterval(interval);
    }, [expiresAt]);

    if (left === null) return '…';
    if (left === 0) return 'Expired';

    const m = Math.floor(left / 60);
    const s = left % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}