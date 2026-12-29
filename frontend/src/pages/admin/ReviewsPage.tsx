import { useEffect, useState } from "react";
import {
  deleteAdminReview,
  getAdminReviews,
  updateAdminReviewApproval,
} from "../../api/admin";
import type { AdminReview, ReviewFilter } from "../../api/types";
import { DeleteIcon } from "../../components/AdminActionIcons";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { formatReviewDate } from "../../lib/format";

const FILTERS: { label: string; value: ReviewFilter }[] = [
  { label: "All", value: "all" },
  { label: "Shown", value: "shown" },
  { label: "Hidden", value: "hidden" },
];

function Stars({ rating }: { rating: number }) {
  return (
    <span className="admin-review-stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)}
    </span>
  );
}

export function ReviewsPage() {
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [allReviews, setAllReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAdminReviews(filter), getAdminReviews("all")])
      .then(([filtered, all]) => {
        if (!cancelled) {
          setReviews(filtered);
          setAllReviews(all);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load reviews");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filter]);

  async function toggleShown(review: AdminReview) {
    setBusyId(review.id);
    setError("");
    try {
      const updated = await updateAdminReviewApproval(review.id, !review.is_approved);
      setReviews((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setAllReviews((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update the review");
    } finally {
      setBusyId("");
    }
  }

  async function removeReview(review: AdminReview) {
    setBusyId(review.id);
    setError("");
    try {
      await deleteAdminReview(review.id);
      setReviews((current) => current.filter((item) => item.id !== review.id));
      setAllReviews((current) => current.filter((item) => item.id !== review.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete the review");
    } finally {
      setBusyId("");
    }
  }

  const shownCount = allReviews.filter((review) => review.is_approved).length;

  return (
    <>
      <div className="admin-head">
        <h1>Reviews</h1>
      </div>

      {loading ? <LoadingState label="Loading reviews…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {!loading ? (
        <>
          <span className="admin-muted">
            {allReviews.length} reviews · {shownCount} shown on home
          </span>
          <div className="admin-filters admin-filters-reviews">
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={
                  item.value === filter ? "admin-filter admin-filter-active" : "admin-filter"
                }
                onClick={() => {
                  if (item.value === filter) {
                    return;
                  }
                  setFilter(item.value);
                  setLoading(true);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="admin-review-list">
            {reviews.map((review) => (
              <article className="admin-review-row" key={review.id}>
                <div className="admin-review-copy">
                  <span>
                    <strong>{review.customer_name}</strong>{" "}
                    <span className="admin-review-date">· {formatReviewDate(review.created_at)}</span>
                  </span>
                  <Stars rating={review.rating} />
                  <span>{review.body}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={review.is_approved}
                  aria-label={`Show review from ${review.customer_name} on home`}
                  className={
                    review.is_approved
                      ? "admin-review-switch admin-review-switch-on"
                      : "admin-review-switch"
                  }
                  disabled={busyId === review.id}
                  onClick={() => toggleShown(review)}
                >
                  <span className="admin-review-switch-label">Show on home</span>
                  <span className="admin-review-switch-track" aria-hidden="true">
                    <span className="admin-review-switch-thumb" />
                  </span>
                </button>
                <button
                  type="button"
                  className="admin-review-delete btn-icon"
                  aria-label={`Delete review from ${review.customer_name}`}
                  title="Delete"
                  disabled={busyId === review.id}
                  onClick={() => removeReview(review)}
                >
                  <DeleteIcon />
                </button>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
