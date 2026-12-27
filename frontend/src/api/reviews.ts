import { apiGet, apiPost } from "./client";
import type { Review, ReviewCreate } from "./types";

export function getApprovedReviews() {
  return apiGet<Review[]>("/api/reviews");
}

export function submitReview(payload: ReviewCreate) {
  return apiPost<Review>("/api/reviews", payload);
}
