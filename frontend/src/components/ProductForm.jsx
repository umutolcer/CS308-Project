import { useState } from 'react';

import { EMPTY_PRODUCT, toNewProduct, validateProduct } from '../utils/productValidators';

// One labelled control with its error under it. The control itself is the child function.
function Field({ name, label, hint, error, wide = false, children }) {
  const id = `product-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div className={wide ? 'form-field product-form-wide' : 'form-field'}>
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        name,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {hint && <p id={`${id}-hint`} className="product-form-hint">{hint}</p>}
      <p id={`${id}-error`} className="field-error">{error}</p>
    </div>
  );
}

// The add form of the product page. onCreate sends the product and rejects when the
// backend refuses it; the form then keeps what was typed and shows the backend's message.
export default function ProductForm({ categories, onCreate, onCancel }) {
  const [values, setValues] = useState(EMPTY_PRODUCT);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const problems = validateProduct(values);
    setErrors(problems);
    setSubmitError('');

    if (Object.keys(problems).length > 0) {
      // Go to the first field with a problem, in the order of the form
      [...form.elements].find((element) => problems[element.name])?.focus();
      return;
    }

    setSaving(true);
    try {
      await onCreate(toNewProduct(values));
    } catch (err) {
      setSubmitError(err.message);
      setSaving(false);
    }
  }

  const control = (name) => ({ value: values[name], onChange: handleChange });

  return (
    <form className="product-form" onSubmit={handleSubmit} noValidate aria-label="Add a product">
      <div className="product-form-grid">
        <Field name="name" label="Name" error={errors.name}>
          {(props) => <input type="text" {...props} {...control('name')} />}
        </Field>
        <Field name="model" label="Model" error={errors.model}>
          {(props) => <input type="text" {...props} {...control('model')} />}
        </Field>
        <Field name="serialNumber" label="Serial number" error={errors.serialNumber}>
          {(props) => <input type="text" {...props} {...control('serialNumber')} />}
        </Field>
        <Field name="category" label="Category" error={errors.category}>
          {(props) => (
            <select {...props} {...control('category')}>
              <option value="">Choose…</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>{category.name}</option>
              ))}
            </select>
          )}
        </Field>
        <Field name="distributorInfo" label="Distributor" error={errors.distributorInfo}>
          {(props) => <input type="text" {...props} {...control('distributorInfo')} />}
        </Field>
        <Field name="imageUrl" label="Image address (optional)" error={errors.imageUrl}>
          {(props) => <input type="text" {...props} {...control('imageUrl')} />}
        </Field>
        <Field name="description" label="Description" error={errors.description} wide>
          {(props) => <textarea rows={3} {...props} {...control('description')} />}
        </Field>
        <Field name="price" label="Price (₺)" error={errors.price}>
          {(props) => <input type="text" inputMode="decimal" {...props} {...control('price')} />}
        </Field>
        <Field
          name="cost"
          label="Cost (₺, optional)"
          hint="If you leave it empty, the cost is 50% of the price."
          error={errors.cost}
        >
          {(props) => <input type="text" inputMode="decimal" {...props} {...control('cost')} />}
        </Field>
        <Field name="quantityInStock" label="Stock" error={errors.quantityInStock}>
          {(props) => <input type="text" inputMode="numeric" {...props} {...control('quantityInStock')} />}
        </Field>
        <Field name="warrantyStatus" label="Warranty" error={errors.warrantyStatus}>
          {(props) => (
            <select {...props} {...control('warrantyStatus')}>
              <option value="">Choose…</option>
              <option value="yes">Under warranty</option>
              <option value="no">No warranty</option>
            </select>
          )}
        </Field>
      </div>

      {submitError && <p role="alert" className="form-error">Could not add the product: {submitError}</p>}

      <div className="product-form-actions">
        <button type="submit" className="button" disabled={saving}>
          {saving ? 'Adding…' : 'Add product'}
        </button>
        <button type="button" className="button" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
