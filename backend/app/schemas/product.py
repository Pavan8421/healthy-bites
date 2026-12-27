from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.enums import PackSize, ProductType

REQUIRED_SIZES = {PackSize.G100, PackSize.G250, PackSize.G500, PackSize.KG1}


def validate_photo_url(value: str | None) -> str | None:
    if value is None:
        return None
    url = value.strip()
    if not url:
        return None

    parsed = urlparse(url)
    if parsed.scheme in {"http", "https"} and parsed.netloc:
        return url
    if url.startswith("/seed-photos/") and ".." not in url:
        return url
    raise ValueError("photo_url must be an http/https URL or a /seed-photos path")


def validate_pack_prices(prices: dict[PackSize, int]) -> dict[PackSize, int]:
    if set(prices) != REQUIRED_SIZES:
        raise ValueError("prices must include 100g, 250g, 500g, and 1kg")
    if any(price <= 0 for price in prices.values()):
        raise ValueError("each price must be greater than 0")
    return prices


class ProductOut(BaseModel):
    id: UUID
    name: str
    slug: str
    type: ProductType
    short_description: str
    photo_url: str | None
    prices: dict[str, int]


class AdminProductOut(ProductOut):
    is_visible: bool


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    type: ProductType
    short_description: str = Field(min_length=1, max_length=240)
    photo_url: str | None = None
    is_visible: bool = True
    prices: dict[PackSize, int]

    @field_validator("name", "short_description")
    @classmethod
    def strip_required(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("must not be blank")
        return stripped

    @field_validator("photo_url")
    @classmethod
    def check_photo_url(cls, value: str | None) -> str | None:
        return validate_photo_url(value)

    @field_validator("prices")
    @classmethod
    def check_prices(cls, value: dict[PackSize, int]) -> dict[PackSize, int]:
        return validate_pack_prices(value)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    type: ProductType | None = None
    short_description: str | None = Field(default=None, min_length=1, max_length=240)
    photo_url: str | None = None
    is_visible: bool | None = None
    prices: dict[PackSize, int] | None = None

    @field_validator("name", "short_description")
    @classmethod
    def strip_optional(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("must not be blank")
        return stripped

    @field_validator("photo_url")
    @classmethod
    def check_photo_url(cls, value: str | None) -> str | None:
        return validate_photo_url(value)

    @field_validator("prices")
    @classmethod
    def check_prices(cls, value: dict[PackSize, int] | None) -> dict[PackSize, int] | None:
        if value is None:
            return None
        return validate_pack_prices(value)

    @model_validator(mode="after")
    def require_one_field(self) -> "ProductUpdate":
        if not self.model_fields_set:
            raise ValueError("at least one field is required")
        return self
