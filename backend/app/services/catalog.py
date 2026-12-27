from uuid import UUID

from sqlalchemy import Select, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import PackSize, Product, ProductType
from app.schemas.product import ProductOut

FAVOURITE_SLUGS = (
    "almonds-badam",
    "raisins-kishmish",
    "pumpkin-seeds",
    "dates-seedless-unsweetened",
)

SIZE_ORDER = (PackSize.G100, PackSize.G250, PackSize.G500, PackSize.KG1)


def public_products_query() -> Select[tuple[Product]]:
    return (
        select(Product)
        .options(selectinload(Product.prices))
        .where(Product.is_visible.is_(True), Product.deleted_at.is_(None))
    )


def to_product_out(product: Product) -> ProductOut:
    prices_by_size = {price.size: price.price_inr for price in product.prices}
    return ProductOut(
        id=product.id,
        name=product.name,
        slug=product.slug,
        type=product.type,
        short_description=product.short_description,
        photo_url=product.photo_url,
        prices={size.value: prices_by_size[size] for size in SIZE_ORDER if size in prices_by_size},
    )


def list_public_products(
    db: Session,
    product_type: ProductType | None = None,
    query: str | None = None,
) -> list[ProductOut]:
    stmt = public_products_query().order_by(Product.created_at, Product.name)
    if product_type is not None:
        stmt = stmt.where(Product.type == product_type)

    search = (query or "").strip()
    if search:
        pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(pattern),
                Product.slug.ilike(pattern),
                Product.short_description.ilike(pattern),
            )
        )

    return [to_product_out(product) for product in db.scalars(stmt).all()]


def get_public_product(db: Session, product_id: UUID) -> ProductOut | None:
    product = db.scalar(public_products_query().where(Product.id == product_id))
    if product is None:
        return None
    return to_product_out(product)


def list_favourites(db: Session) -> list[ProductOut]:
    products = db.scalars(public_products_query().where(Product.slug.in_(FAVOURITE_SLUGS))).all()
    by_slug = {product.slug: product for product in products}
    return [to_product_out(by_slug[slug]) for slug in FAVOURITE_SLUGS if slug in by_slug]
