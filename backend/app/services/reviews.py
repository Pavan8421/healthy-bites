from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Review
from app.schemas.review import AdminReviewOut, ReviewApprovalUpdate, ReviewCreate, ReviewOut
from app.services.email import notify_new_review


def to_review_out(review: Review) -> ReviewOut:
    return ReviewOut(
        id=review.id,
        customer_name=review.customer_name,
        rating=review.rating,
        body=review.body,
        created_at=review.created_at,
    )


def list_approved_reviews(db: Session) -> list[ReviewOut]:
    reviews = db.scalars(
        select(Review).where(Review.is_approved.is_(True)).order_by(Review.created_at.desc())
    ).all()
    return [to_review_out(review) for review in reviews]


def to_admin_review_out(review: Review) -> AdminReviewOut:
    return AdminReviewOut(
        id=review.id,
        customer_name=review.customer_name,
        rating=review.rating,
        body=review.body,
        created_at=review.created_at,
        is_approved=review.is_approved,
    )


def create_review(db: Session, payload: ReviewCreate) -> ReviewOut:
    review = Review(
        customer_name=payload.customer_name,
        rating=payload.rating,
        body=payload.body,
        is_approved=False,
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    notify_new_review(review)
    return to_review_out(review)


def list_admin_reviews(db: Session, review_filter: str = "all") -> list[AdminReviewOut]:
    stmt = select(Review).order_by(Review.created_at.desc())
    if review_filter == "shown":
        stmt = stmt.where(Review.is_approved.is_(True))
    elif review_filter == "hidden":
        stmt = stmt.where(Review.is_approved.is_(False))
    return [to_admin_review_out(review) for review in db.scalars(stmt).all()]


def get_review_or_404(db: Session, review_id: UUID) -> Review:
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    return review


def update_review_approval(db: Session, review_id: UUID, payload: ReviewApprovalUpdate) -> AdminReviewOut:
    review = get_review_or_404(db, review_id)
    review.is_approved = payload.is_approved
    db.commit()
    db.refresh(review)
    return to_admin_review_out(review)


def delete_review(db: Session, review_id: UUID) -> None:
    review = get_review_or_404(db, review_id)
    db.delete(review)
    db.commit()
