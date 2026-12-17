import { apiDelete, apiGet, apiPost } from './client';

/*
 * GET    /api/categories      -> [{ _id, name }], sorted by name
 * POST   /api/categories      with { name } -> the new category ({ category } or the object itself)
 * DELETE /api/categories/:id  -> 409 with { error } while the category still has products
 */

const isCategory = (category) =>
  Boolean(category) &&
  typeof category._id === 'string' && category._id.length > 0 &&
  typeof category.name === 'string' && category.name.length > 0;

// Reject a malformed response instead of showing a half-empty list
export async function getCategories() {
  const result = await apiGet('/categories');
  if (!Array.isArray(result) || !result.every(isCategory)) {
    throw new Error('The server returned an invalid category list');
  }
  return result;
}

export async function createCategory(name) {
  const result = await apiPost('/categories', { name });
  const category = result?.category ?? result;
  if (!isCategory(category)) {
    throw new Error('The server did not return the new category');
  }
  return category;
}

export async function deleteCategory(id) {
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('Category id is required');
  }
  await apiDelete(`/categories/${encodeURIComponent(id)}`);
}