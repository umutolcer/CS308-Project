import { useEffect, useState } from 'react';

import { getCategories } from '../api/categories';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Ignore a late answer after the page was left
    let ignore = false;

    getCategories()
      .then((list) => {
        if (ignore) return;
        setCategories(list);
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
  }, [reloadCount]);

  function handleRetry() {
    setStatus('loading');
    setReloadCount((count) => count + 1);
  }

  return (
    <section className="categories">
      <div className="page-header">
        <h1>Categories</h1>
        <p>The product categories of the store.</p>
      </div>

      {status === 'loading' && (
        <p role="status" className="status-message">
          <span className="spinner" aria-hidden="true" />
          Loading categories…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="status-message status-error">
          <p>Could not load categories: {errorMessage}</p>
          <button type="button" className="button" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && categories.length === 0 && (
        <p className="status-message">There are no categories yet.</p>
      )}

      {status === 'ready' && categories.length > 0 && (
        <div className="table-wrapper">
          <table className="category-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category._id}>
                  <td>{category.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}