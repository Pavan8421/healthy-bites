import type { Review } from "../api/types";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)}
    </span>
  );
}

export function ReviewCard({ review }: { review: Review }) {
  return (
    <figure className="review-card">
      <Stars rating={review.rating} />
      <blockquote className="review-body">{review.body}</blockquote>
      <figcaption className="review-meta">{review.customer_name}</figcaption>
    </figure>
  );
}
