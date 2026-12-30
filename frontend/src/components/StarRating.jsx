import { useState } from 'react';

export default function StarRating({ productName, onRate, disabled = false }) {
  // The stars up to the hovered (or focused) one light up
  const [hover, setHover] = useState(0);

  return (
    <div
      className="star-rating"
      role="group"
      aria-label={`Rate ${productName}`}
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <button
          key={value}
          type="button"
          className={`star-button${value <= hover ? ' star-button-active' : ''}`}
          aria-label={`Rate ${value} ${value === 1 ? 'star' : 'stars'}`}
          disabled={disabled}
          onMouseEnter={() => setHover(value)}
          onFocus={() => setHover(value)}
          onBlur={() => setHover(0)}
          onClick={() => onRate(value)}
        >
          ★
        </button>
      ))}
    </div>
  );
}