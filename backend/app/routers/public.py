from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.enums import ProductType
from app.schemas.order import OrderCreate, OrderOut
from app.schemas.product import ProductOut
from app.schemas.review import ReviewCreate, ReviewOut
from app.services import catalog, orders, reviews

router = APIRouter()


@router.get("/products", response_model=list[ProductOut])
def list_products(
    type: ProductType | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ProductOut]:
    return catalog.list_public_products(db, product_type=type, query=q)


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: UUID, db: Session = Depends(get_db)) -> ProductOut:
    product = catalog.get_public_product(db, product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


@router.get("/favourites", response_model=list[ProductOut])
def list_favourites(db: Session = Depends(get_db)) -> list[ProductOut]:
    return catalog.list_favourites(db)


@router.get("/reviews", response_model=list[ReviewOut])
def list_reviews(db: Session = Depends(get_db)) -> list[ReviewOut]:
    return reviews.list_approved_reviews(db)


@router.post("/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def submit_review(payload: ReviewCreate, db: Session = Depends(get_db)) -> ReviewOut:
    return reviews.create_review(db, payload)


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def place_order(payload: OrderCreate, db: Session = Depends(get_db)) -> OrderOut:
    return orders.create_order(db, payload)
