from __future__ import annotations

import logging
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal
from app.models import Admin, PackSize, Product, ProductPrice, ProductType, Review

logger = logging.getLogger("healthy_bites.seed")

SEED_PHOTOS_DIR = Path(__file__).resolve().parent.parent / "seed" / "photos"

FAVOURITE_SLUGS = (
    "almonds-badam",
    "raisins-kishmish",
    "pumpkin-seeds",
    "dates-seedless-unsweetened",
)

PRODUCTS = [
    {
        "name": "Almonds (Badam)",
        "slug": "almonds-badam",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "almonds.svg",
        "price_100g": 140,
    },
    {
        "name": "Raisins (Kishmish)",
        "slug": "raisins-kishmish",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "raisins.svg",
        "price_100g": 70,
    },
    {
        "name": "Pumpkin Seeds",
        "slug": "pumpkin-seeds",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "pumpkin-seeds.svg",
        "price_100g": 80,
    },
    {
        "name": "Watermelon Seeds",
        "slug": "watermelon-seeds",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "watermelon-seeds.svg",
        "price_100g": 90,
    },
    {
        "name": "Sunflower Seeds",
        "slug": "sunflower-seeds",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "sunflower-seeds.svg",
        "price_100g": 50,
    },
    {
        "name": "Dates (Seedless & Unsweetened)",
        "slug": "dates-seedless-unsweetened",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "dates.svg",
        "price_100g": 40,
    },
    {
        "name": "Cocoa Nibs (Raw chocolate nibs)",
        "slug": "cocoa-nibs",
        "type": ProductType.SINGLE,
        "short_description": "Single pack",
        "photo": "cocoa-nibs.svg",
        "price_100g": 150,
    },
    {
        "name": "Combo: Pumpkin seeds + Dates",
        "slug": "combo-pumpkin-seeds-dates",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 2 packs, 50 g each",
        "photo": "combo-pumpkin-dates.svg",
        "price_100g": 60,
    },
    {
        "name": "Combo: Sunflower + Pumpkin seeds + Almonds",
        "slug": "combo-sunflower-pumpkin-almonds",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 3 packs, about 33 g each",
        "photo": "combo-three.svg",
        "price_100g": 90,
    },
    {
        "name": "Combo: Almonds + Raisins + Pumpkin + Watermelon seeds",
        "slug": "combo-almonds-raisins-pumpkin-watermelon",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 4 packs, 25 g each",
        "photo": "combo-four.svg",
        "price_100g": 90,
    },
    {
        "name": "Combo: Sunflower + Pumpkin seeds + Almonds + Dates",
        "slug": "combo-sunflower-pumpkin-almonds-dates",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 4 packs, 25 g each",
        "photo": "combo-four.svg",
        "price_100g": 80,
    },
    {
        "name": "Combo: Raisins + Sunflower + Pumpkin seeds + Almonds + Dates",
        "slug": "combo-raisins-sunflower-pumpkin-almonds-dates",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 5 packs, 20 g each",
        "photo": "combo-five.svg",
        "price_100g": 80,
    },
    {
        "name": "Combo: Raisins + Sunflower + Pumpkin seeds + Almonds + Dates + Watermelon",
        "slug": "combo-raisins-sunflower-pumpkin-almonds-dates-watermelon",
        "type": ProductType.COMBO,
        "short_description": "Packed separately: 6 packs, about 17 g each",
        "photo": "combo-six.svg",
        "price_100g": 80,
    },
]

REVIEWS = [
    {
        "customer_name": "Sample Customer 1",
        "rating": 5,
        "body": "Almonds were fresh and well packed.",
    },
    {
        "customer_name": "Sample Customer 2",
        "rating": 4,
        "body": "Liked that the combo items came separately.",
    },
    {
        "customer_name": "Sample Customer 3",
        "rating": 5,
        "body": "Ordering was quick, no account needed.",
    },
    {
        "customer_name": "Sample Customer 4",
        "rating": 5,
        "body": "Dates were soft and tasty.",
    },
]


def pack_prices(product_name: str, price_100g: int) -> dict[PackSize, int]:
    if product_name.startswith("Almonds"):
        return {
            PackSize.G100: 140,
            PackSize.G250: 300,
            PackSize.G500: 600,
            PackSize.KG1: 1200,
        }
    return {
        PackSize.G100: price_100g,
        PackSize.G250: round(price_100g * 2.1),
        PackSize.G500: price_100g * 4,
        PackSize.KG1: price_100g * 8,
    }


def photo_url(filename: str) -> str:
    base = get_settings().public_base_url.rstrip("/")
    return f"{base}/seed-photos/{filename}"


def seed_catalog(db: Session) -> None:
    existing = db.scalar(select(func.count()).select_from(Product)) or 0
    if existing:
        logger.info("Catalog already seeded (%s products); skipping", existing)
        return

    missing = [item["photo"] for item in PRODUCTS if not (SEED_PHOTOS_DIR / item["photo"]).exists()]
    if missing:
        raise FileNotFoundError(f"Missing seed photos: {', '.join(missing)}")

    for item in PRODUCTS:
        product = Product(
            name=item["name"],
            slug=item["slug"],
            type=item["type"],
            short_description=item["short_description"],
            photo_url=photo_url(item["photo"]),
            is_visible=True,
        )
        for size, price in pack_prices(item["name"], item["price_100g"]).items():
            product.prices.append(ProductPrice(size=size, price_inr=price))
        db.add(product)

    db.commit()
    logger.info("Seeded %s products", len(PRODUCTS))


def seed_reviews(db: Session) -> None:
    if get_settings().app_env != "development":
        logger.info("Skipping sample reviews outside development")
        return

    existing = db.scalar(select(func.count()).select_from(Review)) or 0
    if existing:
        logger.info("Reviews already seeded (%s); skipping", existing)
        return

    for item in REVIEWS:
        db.add(
            Review(
                customer_name=item["customer_name"],
                rating=item["rating"],
                body=item["body"],
                is_approved=True,
            )
        )
    db.commit()
    logger.info("Seeded %s approved reviews", len(REVIEWS))


def seed_admin(db: Session) -> None:
    settings = get_settings()
    if not settings.admin_password:
        logger.warning("ADMIN_PASSWORD is not set; skipping admin seed")
        return

    from app.security import hash_password

    admin = db.scalar(select(Admin).where(Admin.email == settings.admin_email))
    password_hash = hash_password(settings.admin_password)
    if admin is None:
        db.add(Admin(email=settings.admin_email, password_hash=password_hash))
        logger.info("Seeded admin %s", settings.admin_email)
    else:
        admin.password_hash = password_hash
        logger.info("Updated admin password for %s", settings.admin_email)
    db.commit()


def seed() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    db = SessionLocal()
    try:
        seed_catalog(db)
        seed_reviews(db)
        seed_admin(db)
    finally:
        db.close()


if __name__ == "__main__":
    seed()
