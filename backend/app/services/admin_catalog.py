import re
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import PackSize, Product, ProductPrice
from app.schemas.product import AdminProductOut, ProductCreate, ProductUpdate
from app.services.catalog import SIZE_ORDER


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "product"


def unique_slug(db: Session, name: str) -> str:
    base = slugify(name)
    slug = base
    suffix = 2
    while db.scalar(select(Product.id).where(Product.slug == slug)) is not None:
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug


def to_admin_product_out(product: Product) -> AdminProductOut:
    prices_by_size = {price.size: price.price_inr for price in product.prices}
    return AdminProductOut(
        id=product.id,
        name=product.name,
        slug=product.slug,
        type=product.type,
        short_description=product.short_description,
        photo_url=product.photo_url,
        prices={size.value: prices_by_size[size] for size in SIZE_ORDER if size in prices_by_size},
        is_visible=product.is_visible,
    )


def admin_products_query():
    return (
        select(Product)
        .options(selectinload(Product.prices))
        .where(Product.deleted_at.is_(None))
        .order_by(Product.created_at, Product.name)
    )


def get_admin_product_row(db: Session, product_id: UUID) -> Product:
    product = db.scalar(admin_products_query().where(Product.id == product_id))
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


def list_admin_products(db: Session) -> list[AdminProductOut]:
    return [to_admin_product_out(product) for product in db.scalars(admin_products_query()).all()]


def get_admin_product(db: Session, product_id: UUID) -> AdminProductOut:
    return to_admin_product_out(get_admin_product_row(db, product_id))


def create_product(db: Session, payload: ProductCreate) -> AdminProductOut:
    product = Product(
        name=payload.name,
        slug=unique_slug(db, payload.name),
        type=payload.type,
        short_description=payload.short_description,
        photo_url=payload.photo_url,
        is_visible=payload.is_visible,
    )
    for size, price in payload.prices.items():
        product.prices.append(ProductPrice(size=size, price_inr=price))
    db.add(product)
    db.commit()
    return get_admin_product(db, product.id)


def update_product(db: Session, product_id: UUID, payload: ProductUpdate) -> AdminProductOut:
    product = get_admin_product_row(db, product_id)
    updates = payload.model_dump(exclude_unset=True)
    prices = updates.pop("prices", None)

    for field, value in updates.items():
        setattr(product, field, value)

    if prices is not None:
        prices_by_size = {price.size: price for price in product.prices}
        for size, amount in prices.items():
            pack_size = size if isinstance(size, PackSize) else PackSize(size)
            if pack_size in prices_by_size:
                prices_by_size[pack_size].price_inr = amount
            else:
                product.prices.append(ProductPrice(size=pack_size, price_inr=amount))

    db.commit()
    return get_admin_product(db, product.id)


def soft_delete_product(db: Session, product_id: UUID) -> None:
    product = get_admin_product_row(db, product_id)
    product.deleted_at = datetime.now(timezone.utc)
    product.is_visible = False
    db.commit()
