export default function RatingSummary({ average, count }) {
  if (!count) {
    return <p className="rating-summary rating-summary-empty">No ratings yet</p>;
  }

  const filled = Math.round(average);
  const label = count === 1 ? 'rating' : 'ratings';

  return (
    <p className="rating-summary">
      <span className="stars" aria-hidden="true">
        {'★'.repeat(filled)}
        {'☆'.repeat(5 - filled)}
      </span>
      <span>
        {average.toFixed(1)} ({count} {label})
      </span>
    </p>
  );
}