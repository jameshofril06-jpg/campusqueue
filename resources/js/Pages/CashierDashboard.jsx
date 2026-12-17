import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Head, Link } from '@inertiajs/react';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';

export default function CashierDashboard({ windowNo = 1 }) {
    const [queue, setQueue] = useState({ now_serving: [], waiting: [] });
    const [graceRule, setGraceRule] = useState({ grace_duration_minutes: 10, bump_back_positions: 5 });
    const [message, setMessage] = useState('');
    const [logs, setLogs] = useState([]);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scanMode, setScanMode] = useState('camera');
    const [verifiedTicket, setVerifiedTicket] = useState(null);

    const sessionId = windowNo;
    const cashierId = windowNo;

    const scannerRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        const interval = setInterval(fetchQueue, 2000);
        fetchQueue();
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const fetchRule = () => {
            axios.get('/api/grace-rule')
                .then(res => setGraceRule(res.data))
                .catch(() => {});
        };
        fetchRule();
        const ruleInterval = setInterval(fetchRule, 5000);
        return () => clearInterval(ruleInterval);
    }, []);

        async function fetchQueue() {
        const res = await axios.get(`/api/queue/status?session_id=${sessionId}`);
        // Only update state if the data actually changed to avoid re-renders
        setQueue(prev => {
            if (JSON.stringify(prev) === JSON.stringify(res.data)) return prev;
            return res.data;
        });
    }

    function addLog(text) {
        const time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        setLogs(prev => [{ text, time }, ...prev].slice(0, 10));
    }

    async function callNext() {
        setVerifiedTicket(null);
        try {
            const res = await axios.post('/api/tickets/call-next', {
                session_id: sessionId,
                cashier_id: cashierId,
            });
            const num = String(res.data.ticket.sequence_no).padStart(3, '0');
            setMessage(`Called A-${num}. Waiting for student QR scan.`);
            addLog(`A-${num} called to Window ${windowNo}`);
        } catch (err) {
            setMessage(err.response?.data?.message || 'Queue is empty');
        }
    }

    async function submitScannedPayload(payloadText) {
        if (!payloadText || !payloadText.includes('|')) {
            setMessage('Invalid QR code. Please scan a valid CampusQ ticket.');
            return;
        }
        const [ticketId, qrPayload] = payloadText.split('|');
        try {
            const res = await axios.post('/api/tickets/verify-qr', {
                qr_payload: qrPayload,
                ticket_id: ticketId,
                session_id: sessionId,
            });
            setVerifiedTicket(res.data.ticket);
            setMessage(`QR verified for A-${String(res.data.ticket.sequence_no).padStart(3, '0')}. Proceed with transaction.`);
            addLog(`QR verified — A-${String(res.data.ticket.sequence_no).padStart(3, '0')}`);
            setScannerOpen(false);
            stopCamera();
        } catch (err) {
            setMessage(err.response?.data?.message || 'QR verification failed');
        }
    }

    async function completeTransaction() {
        if (!verifiedTicket) return;
        try {
            const res = await axios.post(`/api/tickets/${verifiedTicket.ticket_id}/complete`, {
                cashier_id: cashierId,
            });
            const num = String(res.data.ticket.sequence_no).padStart(3, '0');
            setMessage(`Transaction completed for A-${num}.`);
            addLog(`A-${num} SERVED — transaction complete`);
            setVerifiedTicket(null);
            fetchQueue();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error completing transaction');
        }
    }

        async function completeFromPanel(ticket) {
        if (!confirm(`Mark A-${String(ticket.sequence_no).padStart(3, '0')} as completed?`)) return;
        try {
            const res = await axios.post(`/api/tickets/${ticket.ticket_id}/complete`, {
                cashier_id: cashierId,
            });
            const num = String(res.data.ticket.sequence_no).padStart(3, '0');
            setMessage(`Transaction completed for A-${num}. You may call the next student.`);
            addLog(`A-${num} SERVED — transaction complete`);
            fetchQueue();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error completing transaction');
        }
    }

    async function startCamera() {
        setScannerOpen(true);
        setScanMode('camera');
        setMessage('');
        setTimeout(async () => {
            try {
                const scanner = new Html5Qrcode('cq-qr-reader');
                scannerRef.current = scanner;
                await scanner.start(
                    { facingMode: 'environment' },
                    { fps: 10, qrbox: { width: 250, height: 250 } },
                    (decodedText) => submitScannedPayload(decodedText),
                    () => {}
                );
            } catch (err) {
                setMessage('Unable to start camera. Check permissions or use image upload.');
            }
        }, 200);
    }

    async function stopCamera() {
        if (scannerRef.current) {
            try {
                await scannerRef.current.stop();
                await scannerRef.current.clear();
            } catch (err) {}
            scannerRef.current = null;
        }
    }

    function closeScanner() {
        stopCamera();
        setScannerOpen(false);
    }

    function openUpload() {
        setScanMode('upload');
        setScannerOpen(true);
        stopCamera();
        setMessage('');
    }

    async function handleFileUpload(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const scale = 2;
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height);
                URL.revokeObjectURL(url);
                if (code && code.data) {
                    submitScannedPayload(code.data);
                } else {
                    setMessage('Could not read QR from the image. Try a full-size screenshot.');
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                setMessage('Failed to load the image.');
            };
            img.src = url;
        } catch (err) {
            setMessage('Failed to read the image.');
        }
    }

    async function cancelTicket(ticketId, ticketNo) {
        const reason = window.prompt('Reason for cancelling this ticket?');
        if (!reason) return;
        try {
            await axios.post(`/api/tickets/${ticketId}/cancel`, {
                cashier_id: cashierId,
                cancel_reason: reason,
            });
            setMessage(`A-${ticketNo} cancelled — ${reason}`);
            addLog(`A-${ticketNo} cancelled: ${reason}`);
            fetchQueue();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error cancelling ticket');
        }
    }

    const current = queue.now_serving[0];

    return (
        <div className="cq-cashier">
            <Head title={`CampusQ · Window ${windowNo}`} />
            <header className="cq-topbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <Link href="/cashier" className="cq-back">← Terminal Home</Link>
                    <div className="cq-win-tag">🪟 Window {windowNo} · {windowNo === 1 ? 'Maria' : 'James'}</div>
                </div>
                <div className="cq-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', fontSize: '.85rem', color: '#475569' }}>
                    <div className="cq-status-badge">● Scanner Ready</div>
                </div>
            </header>

            <div className="cq-dash-layout">
                <main className="cq-main-col">
                                        <div className="cq-serving-panel">
                        <div style={{ flex: 1 }}>
                            <div className="cq-serving-lbl">NOW SERVING</div>
                            {current ? (
                                <div className="cq-serving-current">
                                    <div className="cq-serving-val">
                                        A-{String(current.sequence_no).padStart(3, '0')}
                                    </div>
                                    <div className="cq-student-info">
                                        <div className="name">
                                            {current.guest_name || current.student_id || 'Walk-in'}
                                        </div>
                                        <div className="meta-row">
                                            <span>Priority: {current.priority_level}</span>
                                        </div>
                                    </div>
                                    <button
                                        className="cq-btn"
                                        style={{ padding: '.6rem 1.1rem', fontSize: '.8rem', flex: 'none', marginLeft: '.75rem' }}
                                        onClick={() => completeFromPanel(current)}
                                    >
                                        ✔ Complete
                                    </button>
                                </div>
                            ) : (
                                <div className="cq-serving-val">—</div>
                            )}
                        </div>
                        <div className="cq-serving-meta">
                            <div>⏱ Grace: <strong>{graceRule.grace_duration_minutes} min</strong></div>
                            <div>⬇ Bump: <strong>{graceRule.bump_back_positions} pos</strong></div>
                        </div>
                    </div>

                    <div className="cq-actions">
                        <button className="cq-btn" onClick={callNext}>📢 Call Next Ticket</button>
                        <button className="cq-btn cq-btn-sec" onClick={startCamera}>📷 Scan QR (Camera)</button>
                        <button className="cq-btn cq-btn-sec" onClick={openUpload}>🖼 Upload QR Image</button>
                    </div>

                    {verifiedTicket && (
                        <div style={{ padding: '1.25rem', background: '#dcfce7', border: '1px solid #86efac', borderRadius: '.75rem', color: '#166534', fontWeight: 600 }}>
                            ✅ QR Verified: A-{String(verifiedTicket.sequence_no).padStart(3, '0')} — {verifiedTicket.guest_name || verifiedTicket.student_id}
                            <div style={{ marginTop: '.75rem' }}>
                                <button className="cq-btn" onClick={completeTransaction}>✔ Complete Transaction</button>
                            </div>
                        </div>
                    )}

                    {message && (
                        <div style={{ padding: '1rem', background: '#fef9c3', borderRadius: '.75rem', color: '#713f12', fontWeight: 600, fontSize: '.85rem' }}>
                            {message}
                        </div>
                    )}

                    <div className="cq-panel-card">
                        <div className="cq-panel-head">
                            <h3>👥 Waiting Queue</h3>
                            <span>{queue.waiting.length} Tickets</span>
                        </div>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="cq-table">
                                <thead>
                                    <tr>
                                        <th>Queue No.</th>
                                        <th>Student</th>
                                        <th>Priority</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {queue.waiting.length ? queue.waiting.map(t => (
                                        <tr key={t.ticket_id}>
                                            <td className="cq-tid" data-label="Queue No.">A-{String(t.sequence_no).padStart(3, '0')}</td>
                                            <td data-label="Student">
                                                <strong>{t.guest_name || t.student_id || 'Walk-in'}</strong>
                                                {t.student_id && <div style={{ fontSize: '.7rem', color: '#94a3b8' }}>{t.student_id}</div>}
                                            </td>
                                            <td data-label="Priority">
                                                <span className={`cq-sb ${t.priority_level === 'PWD_SENIOR' ? 'cq-sb-priority' : 'cq-sb-waiting'}`}>{t.priority_level}</span>
                                            </td>
                                            <td data-label="Action">
                                                <button className="cq-btn cq-btn-sec" style={{ padding: '.5rem 1rem', fontSize: '.8rem' }} onClick={() => cancelTicket(t.ticket_id, String(t.sequence_no).padStart(3, '0'))}>Cancel</button>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Queue is empty</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </main>

                <aside className="cq-side-col">
                    <div className="cq-side-section" style={{ flex: 1 }}>
                        <h4>🕐 Live Event Log</h4>
                        <div className="cq-log-list">
                            {logs.length ? logs.map((l, i) => (
                                <div className="cq-log-item" key={i}>
                                    <strong>{l.text}</strong>
                                    <span>{l.time}</span>
                                </div>
                            )) : (
                                <div style={{ fontSize: '.8rem', color: '#94a3b8' }}>No events yet</div>
                            )}
                        </div>
                    </div>
                </aside>
            </div>

            {scannerOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
                    <div style={{ background: '#fff', borderRadius: '1.25rem', padding: '1.5rem', maxWidth: 500, width: '100%' }}>
                        <h3 style={{ marginBottom: '1rem' }}>
                            {scanMode === 'camera' ? '📷 Scan Student QR' : '🖼 Upload QR Image'}
                        </h3>

                        {scanMode === 'camera' && (
                            <div id="cq-qr-reader" style={{ width: '100%', minHeight: 260 }}></div>
                        )}

                        {scanMode === 'upload' && (
                            <div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileUpload}
                                    style={{ display: 'block', marginBottom: '1rem', width: '100%' }}
                                />
                                <p style={{ fontSize: '.8rem', color: '#64748b' }}>
                                    Select a screenshot or photo of the student's QR code.
                                </p>
                            </div>
                        )}

                        <div style={{ marginTop: '1rem', display: 'flex', gap: '.5rem' }}>
                            <button className="cq-btn cq-btn-sec" style={{ flex: 1 }} onClick={closeScanner}>Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}