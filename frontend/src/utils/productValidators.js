// The fields of the add product form. Every value is the text of its input.
export const EMPTY_PRODUCT = {
  name: '',
  model: '',
  serialNumber: '',
  category: '',
  description: '',
  price: '',
  cost: '',
  quantityInStock: '',
  warrantyStatus: '',
  distributorInfo: '',
  imageUrl: '',
};

const REQUIRED_TEXTS = {
  name: 'Name',
  model: 'Model',
  serialNumber: 'Serial number',
  description: 'Description',
  distributorInfo: 'Distributor',
};

// Lira with at most two decimals, e.g. 1499 or 1499.90
const MONEY = /^\d+(\.\d{1,2})?$/;

export function validateStock(value) {
  const text = value.trim();
  if (!text) return 'Stock is required';
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) {
    return 'Stock must be a whole number, 0 or more';
  }
  return '';
}

function validatePrice(value) {
  const text = value.trim();
  if (!text) return 'Price is required';
  if (!MONEY.test(text) || Number(text) === 0) return 'Enter a price above 0, for example 1499.90';
  return '';
}

function validateCost(value) {
  const text = value.trim();
  if (text && !MONEY.test(text)) return 'Enter a cost of 0 or more, for example 749.95';
  return '';
}

function validateImageUrl(value) {
  const text = value.trim();
  if (text && !/^(https?:\/\/|\/)\S+$/.test(text)) {
    return 'The image address must start with https:// or /';
  }
  return '';
}

// Returns only the fields with a problem, so an empty object means the form is valid
export function validateProduct(values) {
  const errors = {
    price: validatePrice(values.price),
    cost: validateCost(values.cost),
    quantityInStock: validateStock(values.quantityInStock),
    category: values.category ? '' : 'Choose a category',
    warrantyStatus: values.warrantyStatus ? '' : 'Choose if the product has a warranty',
    imageUrl: validateImageUrl(values.imageUrl),
  };
  for (const [field, label] of Object.entries(REQUIRED_TEXTS)) {
    errors[field] = values[field].trim() ? '' : `${label} is required`;
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

// Turns valid form values into the body of POST /api/products.
// An empty cost is left out, so the backend uses 50% of the price.
export function toNewProduct(values) {
  const product = {
    category: values.category,
    price: Number(values.price),
    quantityInStock: Number(values.quantityInStock),
    warrantyStatus: values.warrantyStatus === 'yes',
  };
  for (const field of Object.keys(REQUIRED_TEXTS)) {
    product[field] = values[field].trim();
  }
  if (values.cost.trim()) product.cost = Number(values.cost);
  if (values.imageUrl.trim()) product.imageUrl = values.imageUrl.trim();
  return product;
}
