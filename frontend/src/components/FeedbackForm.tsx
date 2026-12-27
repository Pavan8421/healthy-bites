import { useState, type FormEvent } from "react";
import { submitReview } from "../api/reviews";

function validate(rating: number, name: string, body: string) {
  if (!rating) {
    return "Choose a star rating.";
  }
  if (!name.trim()) {
    return "Enter your name.";
  }
  if (name.trim().length > 80) {
    return "Name must be 80 characters or fewer.";
  }
  if (!body.trim()) {
    return "Write a short review.";
  }
  if (body.trim().length > 1000) {
    return "Review must be 1000 characters or fewer.";
  }
  return "";
}

export function FeedbackForm() {
  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(rating, name, body);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError("");
    try {
      await submitReview({
        customer_name: name.trim(),
        rating,
        body: body.trim(),
      });
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send the review");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="feedback-card">
      <h2>Share your feedback</h2>
      {sent ? (
        <p role="status">
          <strong>Thank you!</strong> Your review will appear here once we approve it.
        </p>
      ) : (
        <form className="feedback-form" noValidate onSubmit={handleSubmit}>
          <div className="star-picker" role="group" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`${value} stars`}
                aria-pressed={rating === value}
                onClick={() => setRating(value)}
              >
                {value <= rating ? "★" : "☆"}
              </button>
            ))}
          </div>
          <div className="field">
            <label htmlFor="review-name">Your name</label>
            <input
              id="review-name"
              type="text"
              maxLength={80}
              placeholder="Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="review-body">Your review</label>
            <textarea
              id="review-body"
              rows={3}
              maxLength={1000}
              placeholder="What did you like? What can we improve?"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </div>
          {error ? <p className="status-error">{error}</p> : null}
          <button type="submit" className="btn btn-green" disabled={saving}>
            Submit review
          </button>
        </form>
      )}
    </section>
  );
}
