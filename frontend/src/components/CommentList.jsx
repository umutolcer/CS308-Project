function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function CommentList({ comments }) {
  if (comments.length === 0) {
    return <p className="comment-empty">No comments yet.</p>;
  }

  return (
    <ul className="comment-list">
      {comments.map((comment) => (
        <li key={comment._id} className="comment">
          <div className="comment-header">
            <strong>{comment.user?.name ?? 'Customer'}</strong>
            <span className="comment-date">{formatDate(comment.createdAt)}</span>
          </div>
          <p className="comment-text">{comment.text}</p>
        </li>
      ))}
    </ul>
  );
}