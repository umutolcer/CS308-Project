import { formatPrice } from '../utils/formatPrice';
import { isDiscounted } from '../utils/discount';

// The price a customer pays. A discounted product also shows its old price, crossed out.
export default function ProductPrice({ product }) {
  if (!isDiscounted(product)) return <>{formatPrice(product.price)}</>;

  return (
    <>
      <s className="old-price">
        {/* Screen readers usually do not announce that text is crossed out */}
        <span className="visually-hidden">Old price: </span>
        {formatPrice(product.listPrice)}
      </s>
      {formatPrice(product.price)}{' '}
      <span className="discount-badge">-{product.discountRate}%</span>
    </>
  );
}
