import { useEffect, useState } from 'react';

import { getInvoicePdf } from '../api/orders';

// Shows the invoice PDF of one order on the page, with a download link.
// The PDF endpoint needs the login token, so the file is fetched first and
// shown from a local blob: URL instead of linking to the API directly.
export default function InvoiceViewer({ orderId }) {
  const [pdfUrl, setPdfUrl] = useState(null);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Ignore a late answer after the order changed or the page was left
    let ignore = false;
    let url = null;

    setPdfUrl(null);
    setError(null);

    getInvoicePdf(orderId)
      .then((blob) => {
        if (ignore) return;
        url = URL.createObjectURL(blob);
        setPdfUrl(url);
      })
      .catch((err) => {
        if (!ignore) setError(err);
      });

    return () => {
      ignore = true;
      // Free the memory the PDF used in the browser
      if (url) URL.revokeObjectURL(url);
    };
  }, [orderId, reloadCount]);

  if (error) {
    return (
      <section className="invoice" aria-labelledby="invoice-heading">
        <h2 id="invoice-heading">Invoice</h2>
        <div className="status-message" role="alert">
          <p>
            {error.status === 401
              ? 'Your session has expired. Please log in again.'
              : `Could not load your invoice: ${error.message}`}
          </p>
          <button type="button" onClick={() => setReloadCount((count) => count + 1)}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!pdfUrl) {
    return (
      <section className="invoice" aria-labelledby="invoice-heading">
        <h2 id="invoice-heading">Invoice</h2>
        <div className="status-message" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>Loading your invoice…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="invoice" aria-labelledby="invoice-heading">
      <div className="invoice-header">
        <h2 id="invoice-heading">Invoice</h2>
        <a className="button" href={pdfUrl} download={`invoice-${orderId}.pdf`}>
          Download invoice (PDF)
        </a>
      </div>
      <iframe className="invoice-frame" title="Invoice PDF" src={pdfUrl} />
    </section>
  );
}
