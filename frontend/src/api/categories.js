import { apiGet } from './client';

/*
 * GET /api/categories answers with an array of { _id, name }, sorted by name.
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