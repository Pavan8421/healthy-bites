import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.enums import OrderStatus, PackSize, ProductType

INDIAN_MOBILE = re.compile(r"^[6-9]\d{9}$")
PIN_CODE = re.compile(r"^\d{6}$")


def normalize_indian_mobile(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if not INDIAN_MOBILE.fullmatch(digits):
        raise ValueError("Enter a 10-digit Indian mobile number")
    return digits


class OrderItemCreate(BaseModel):
    product_id: UUID
    size: PackSize
    quantity: int = Field(ge=1, le=20)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=80)
    customer_email: EmailStr
    customer_phone: str
    delivery_address: str = Field(min_length=1, max_length=500)
    pin_code: str
    remarks: str | None = Field(default=None, max_length=500)
    items: list[OrderItemCreate] = Field(min_length=1, max_length=50)

    @field_validator("customer_name", "delivery_address")
    @classmethod
    def strip_required(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("must not be blank")
        return stripped

    @field_validator("customer_phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_indian_mobile(value)

    @field_validator("pin_code")
    @classmethod
    def validate_pin(cls, value: str) -> str:
        pin = value.strip()
        if not PIN_CODE.fullmatch(pin):
            raise ValueError("PIN must be 6 digits")
        return pin

    @field_validator("remarks")
    @classmethod
    def strip_remarks(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class OrderItemOut(BaseModel):
    product_id: UUID | None
    product_name: str
    product_type: ProductType
    size: PackSize
    unit_price_inr: int
    quantity: int
    line_total_inr: int


class OrderOut(BaseModel):
    id: UUID
    order_number: str
    status: OrderStatus
    customer_name: str
    customer_email: EmailStr
    customer_phone: str
    delivery_address: str
    pin_code: str
    remarks: str | None
    subtotal_inr: int
    delivery_inr: int
    total_inr: int
    items: list[OrderItemOut]


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class AdminOrderOut(OrderOut):
    created_at: datetime


class OrderListItem(BaseModel):
    id: UUID
    order_number: str
    customer_name: str
    total_inr: int
    status: OrderStatus
    created_at: datetime
