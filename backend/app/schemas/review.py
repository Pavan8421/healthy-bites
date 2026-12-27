from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class ReviewCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=80)
    rating: int = Field(ge=1, le=5)
    body: str = Field(min_length=1, max_length=1000)

    @field_validator("customer_name", "body")
    @classmethod
    def strip_text(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("must not be blank")
        return stripped


class ReviewOut(BaseModel):
    id: UUID
    customer_name: str
    rating: int
    body: str
    created_at: datetime


class AdminReviewOut(ReviewOut):
    is_approved: bool


class ReviewApprovalUpdate(BaseModel):
    is_approved: bool
