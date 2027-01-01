import { useEffect, useState } from 'react';

import { getInvoices } from '../api/invoices';
import { validateDateRange } from '../utils/dateRange';
import { formatPrice } from '../utils/formatPrice';
import { getInvoicePdf } from '../api/orders';
import { saveBlob } from '../utils/saveBlob';

// The invoice date is the order date in UTC (see backend/docs/invoice-api.md)
function formatDate(isoDate) {
    return new Date(isoDate).toLocaleDateString('en-GB', { timeZone: 'UTC' });
}

export default function InvoicesPage() {
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [rangeError, setRangeError] = useState('');
    // The dates that were applied with the button, not the ones still being typed
    const [filter, setFilter] = useState({ from: '', to: '' });
    const [invoices, setInvoices] = useState([]);
    const [status, setStatus] = useState('loading');
    const [errorMessage, setErrorMessage] = useState('');
    const [reloadCount, setReloadCount] = useState(0);
    const [downloadingId, setDownloadingId] = useState(null);
    const [downloadErrors, setDownloadErrors] = useState({});

    useEffect(() => {
        // Ignore a late answer after the filter changed or the page was left
        let ignore = false;

        getInvoices(filter)
            .then((list) => {
                if (ignore) return;
                setInvoices(list);
                setStatus('ready');
            })
            .catch((err) => {
                if (ignore) return;
                setErrorMessage(err.message);
                setStatus('error');
            });

        return () => {
            ignore = true;
        };
    }, [filter, reloadCount]);

    function handleSubmit(event) {
        event.preventDefault();
        const error = validateDateRange(from, to);
        setRangeError(error);
        if (error) return;

        setStatus('loading');
        setFilter({ from, to });
    }

    function handleClear() {
        setFrom('');
        setTo('');
        setRangeError('');
        setStatus('loading');
        setFilter({ from: '', to: '' });
    }

    function handleRetry() {
        setStatus('loading');
        setReloadCount((count) => count + 1);
    }

    function handlePrint() {
        window.print();
    }

    async function handleDownload(invoice) {
        setDownloadingId(invoice.orderId);
        setDownloadErrors((current) => ({ ...current, [invoice.orderId]: '' }));
        try {
            const blob = await getInvoicePdf(invoice.orderId);
            saveBlob(blob, `${invoice.invoiceNumber}.pdf`);
        } catch (err) {
            setDownloadErrors((current) => ({
                ...current,
                [invoice.orderId]: `Could not download: ${err.message}`,
            }));
        } finally {
            setDownloadingId(null);
        }
    }

    return (
        <section className="invoices">
            <div className="page-header">
                <h1>Invoices</h1>
                <p>Invoices of the orders placed in a date range.</p>
            </div>

            <div className="no-print invoice-toolbar">
                <button type="button" className="button" onClick={handlePrint}>
                    Print
                </button>
            </div>

            <form className="invoice-filter no-print" onSubmit={handleSubmit} noValidate>
                <div className="form-field">
                    <label htmlFor="invoice-from">From</label>
                    <input
                        id="invoice-from"
                        type="date"
                        value={from}
                        onChange={(event) => setFrom(event.target.value)}
                    />
                </div>
                <div className="form-field">
                    <label htmlFor="invoice-to">To</label>
                    <input
                        id="invoice-to"
                        type="date"
                        value={to}
                        onChange={(event) => setTo(event.target.value)}
                    />
                </div>
                <button type="submit" className="button">Show invoices</button>
                <button type="button" className="button" onClick={handleClear}>Clear</button>
            </form>
            <p className="field-error no-print" role={rangeError ? 'alert' : undefined}>
                {rangeError}
            </p>

            {status === 'loading' && (
                <p role="status" className="status-message">
                    <span className="spinner" aria-hidden="true" />
                    Loading invoices…
                </p>
            )}

            {status === 'error' && (
                <div role="alert" className="status-message status-error">
                    <p>Could not load invoices: {errorMessage}</p>
                    <button type="button" className="button" onClick={handleRetry}>
                        Try again
                    </button>
                </div>
            )}

            {status === 'ready' && invoices.length === 0 && (
                <p className="status-message">No invoices in this date range.</p>
            )}

            {status === 'ready' && invoices.length > 0 && (
                <div className="table-wrapper">
                    <table className="delivery-table invoice-table">
                        <thead>
                            <tr>
                                <th scope="col">Invoice</th>
                                <th scope="col">Date</th>
                                <th scope="col">Customer</th>
                                <th scope="col">Total</th>
                                <th scope="col" className="no-print">Download</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.map((invoice) => (
                                <tr key={invoice.orderId}>
                                    <td>{invoice.invoiceNumber}</td>
                                    <td>{formatDate(invoice.createdAt)}</td>
                                    <td>{invoice.customerName}</td>
                                    <td>{formatPrice(invoice.totalPrice)}</td>
                                    <td className="no-print">
                                        <button
                                            type="button"
                                            className="button"
                                            disabled={downloadingId === invoice.orderId}
                                            onClick={() => handleDownload(invoice)}
                                            aria-label={`Download PDF of ${invoice.invoiceNumber}`}
                                        >
                                            {downloadingId === invoice.orderId ? 'Downloading…' : 'Download PDF'}
                                        </button>
                                        {downloadErrors[invoice.orderId] && (
                                            <p role="alert" className="status-error">{downloadErrors[invoice.orderId]}</p>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}