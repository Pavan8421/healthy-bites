from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.schemas.order import OrderListItem


class AdminLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class AdminOut(BaseModel):
    id: UUID
    email: EmailStr


class AdminLoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminOut


class OverviewOut(BaseModel):
    new_orders: int
    in_progress: int
    delivered: int
    delivered_sales_inr: int
    recent_orders: list[OrderListItem]
