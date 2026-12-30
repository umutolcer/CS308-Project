import { useEffect, useState } from 'react';

import { createCategory, deleteCategory, getCategories } from '../api/categories';

const byName = (a, b) => a.name.localeCompare(b.name);

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);
  // The category whose "Remove" was clicked and is waiting for a confirmation
  const [confirmingId, setConfirmingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [rowErrors, setRowErrors] = useState({});
  const [notice, setNotice] = useState('');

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

  async function handleAdd(event) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setFormError('Category name is required');
      return;
    }

    setAdding(true);
    setFormError('');
    setNotice('');
    try {
      const created = await createCategory(name);
      setCategories((current) => [...current, created].sort(byName));
      setNewName('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setAdding(false);
    }
  }

  function askToRemove(category) {
    setRowErrors((current) => ({ ...current, [category._id]: '' }));
    setNotice('');
    setConfirmingId(category._id);
  }

  async function handleRemove(category) {
    setRemovingId(category._id);
    try {
      await deleteCategory(category._id);
      setCategories((current) => current.filter((item) => item._id !== category._id));
      setNotice(`Category "${category.name}" was removed.`);
    } catch (err) {
      // For example 409: the category still has products. Show the backend's message.
      setRowErrors((current) => ({ ...current, [category._id]: err.message }));
    } finally {
      setConfirmingId(null);
      setRemovingId(null);
    }
  }

  return (
    <section className="categories">
      <div className="page-header">
        <h1>Categories</h1>
        <p>The product categories of the store.</p>
      </div>

      {notice && <p role="status" className="status-message">{notice}</p>}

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

      {status === 'ready' && (
        <form className="category-form" onSubmit={handleAdd} noValidate>
          <label htmlFor="new-category-name">New category name</label>
          <div className="category-form-row">
            <input
              id="new-category-name"
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              aria-invalid={Boolean(formError)}
            />
            <button type="submit" className="button" disabled={adding}>
              {adding ? 'Adding…' : 'Add category'}
            </button>
          </div>
          <p className="field-error" role={formError ? 'alert' : undefined}>
            {formError}
          </p>
        </form>
      )}

      {status === 'ready' && categories.length === 0 && (
        <p className="status-message">There are no categories yet.</p>
      )}

      {status === 'ready' && categories.length > 0 && (
        <div className="table-wrapper">
          <table className="delivery-table category-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => {
                const confirming = confirmingId === category._id;
                const removing = removingId === category._id;
                return (
                  <tr key={category._id}>
                    <td>{category.name}</td>
                    <td>
                      <div className="category-actions">
                        {confirming ? (
                          <>
                            <span className="category-confirm">{`Remove "${category.name}"?`}</span>
                            <button
                              type="button"
                              className="button"
                              disabled={removing}
                              onClick={() => handleRemove(category)}
                              aria-label={`Confirm removing ${category.name}`}
                            >
                              {removing ? 'Removing…' : 'Yes, remove'}
                            </button>
                            <button
                              type="button"
                              className="button"
                              disabled={removing}
                              onClick={() => setConfirmingId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="button"
                            onClick={() => askToRemove(category)}
                            aria-label={`Remove ${category.name}`}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {rowErrors[category._id] && (
                        <p role="alert" className="status-error category-error">
                          {rowErrors[category._id]}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}