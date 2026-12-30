import { apiDelete, apiGet, apiPatch, apiPost } from './client';

/*
 * GET    /api/products            -> [product], with category as { _id, name }
 * POST   /api/products            with the product fields -> the new product
 * PATCH  /api/products/:id/stock  with { quantityInStock } -> the updated product
 * DELETE /api/products/:id
 * The last three are only for product managers (SCRUM-97).
 */

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0;

function isProduct(product) {
  return Boolean(product) &&
    isNonEmptyString(product._id) &&
    isNonEmptyString(product.name) &&
    Number.isFinite(product.price) &&
    Number.isSafeInteger(product.quantityInStock) && product.quantityInStock >= 0;
}

function requireId(id) {
  if (!isNonEmptyString(id)) throw new Error('Product id is required');
}

// GET /api/products/:id answers with the product object directly
export function getProductById(id) {
  return apiGet(`/products/${encodeURIComponent(id)}`);
}

// Reject a malformed response instead of showing a half-empty table
export async function getProducts() {
  const result = await apiGet('/products');
  if (!Array.isArray(result) || !result.every(isProduct)) {
    throw new Error('The server returned an invalid product list');
  }
  return result;
}

export async function createProduct(newProduct) {
  const result = await apiPost('/products', newProduct);
  const product = result?.product ?? result;
  if (!isProduct(product)) {
    throw new Error('The server did not return the new product');
  }
  return product;
}

export async function updateProductStock(id, quantityInStock) {
  requireId(id);
  const result = await apiPatch(`/products/${encodeURIComponent(id)}/stock`, { quantityInStock });
  const product = result?.product ?? result;
  if (product?.quantityInStock !== quantityInStock) {
    throw new Error('The server did not confirm the new stock');
  }
  return product;
}

export async function deleteProduct(id) {
  requireId(id);
  await apiDelete(`/products/${encodeURIComponent(id)}`);
}
