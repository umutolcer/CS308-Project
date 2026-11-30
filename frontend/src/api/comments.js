import { apiGet, apiPatch } from './client';

/*
 * Comment approval for product managers (backend in SCRUM-71).
 *
 * GET /api/comments/pending -> [comment], oldest first, with user.name and product.name filled in
 * PATCH /api/comments/:id with { status: 'approved' | 'rejected' } -> { comment }
 */

const REVIEW_STATUSES = ['approved', 'rejected'];

const isComment = (comment) =>
  Boolean(comment) && typeof comment._id === 'string' && typeof comment.text === 'string';

// Reject a malformed response instead of showing a half-empty list
export async function getPendingComments() {
  const comments = await apiGet('/comments/pending');
  if (!Array.isArray(comments) || !comments.every(isComment)) {
    throw new Error('The server returned an invalid comment list');
  }
  return comments;
}

export async function reviewComment(commentId, status) {
  if (!REVIEW_STATUSES.includes(status)) {
    throw new Error(`Unknown review status: ${status}`);
  }
  const result = await apiPatch(`/comments/${encodeURIComponent(commentId)}`, { status });
  if (result?.comment?.status !== status) {
    throw new Error('The server did not confirm the review');
  }
  return result.comment;
}
