from enum import Enum
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_admin
from app.models import Admin, OrderStatus
from app.schemas.admin import AdminLogin, AdminLoginOut, AdminOut, OverviewOut
from app.schemas.order import AdminOrderOut, OrderListItem, OrderStatusUpdate
from app.schemas.product import AdminProductOut, ProductCreate, ProductUpdate
from app.schemas.review import AdminReviewOut, ReviewApprovalUpdate
from app.security import create_access_token, verify_password
from app.services import admin_catalog, orders, reviews

router = APIRouter(prefix="/admin")


class ReviewFilter(str, Enum):
    ALL = "all"
    SHOWN = "shown"
    HIDDEN = "hidden"


@router.post("/login", response_model=AdminLoginOut)
def login(payload: AdminLogin, db: Session = Depends(get_db)) -> AdminLoginOut:
    admin = db.scalar(select(Admin).where(Admin.email == str(payload.email)))
    if admin is None or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    return AdminLoginOut(
        access_token=create_access_token(str(admin.id), admin.email),
        admin=AdminOut(id=admin.id, email=admin.email),
    )


@router.get("/me", response_model=AdminOut)
def me(admin: Admin = Depends(get_current_admin)) -> AdminOut:
    return AdminOut(id=admin.id, email=admin.email)


@router.post("/logout")
def logout(_admin: Admin = Depends(get_current_admin)) -> dict[str, str]:
    return {"detail": "Logged out"}


@router.get("/overview", response_model=OverviewOut)
def overview(
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> OverviewOut:
    return orders.get_overview(db)


@router.get("/orders", response_model=list[OrderListItem])
def list_orders(
    status_filter: OrderStatus | None = Query(default=None, alias="status"),
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[OrderListItem]:
    return orders.list_admin_orders(db, order_status=status_filter)


@router.get("/orders/{order_id}", response_model=AdminOrderOut)
def get_order(
    order_id: UUID,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminOrderOut:
    return orders.get_admin_order(db, order_id)


@router.patch("/orders/{order_id}", response_model=AdminOrderOut)
def patch_order(
    order_id: UUID,
    payload: OrderStatusUpdate,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminOrderOut:
    return orders.update_order_status(db, order_id, payload)


@router.get("/products", response_model=list[AdminProductOut])
def list_products(
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AdminProductOut]:
    return admin_catalog.list_admin_products(db)


@router.post("/products", response_model=AdminProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProductOut:
    return admin_catalog.create_product(db, payload)


@router.get("/products/{product_id}", response_model=AdminProductOut)
def get_product(
    product_id: UUID,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProductOut:
    return admin_catalog.get_admin_product(db, product_id)


@router.patch("/products/{product_id}", response_model=AdminProductOut)
def patch_product(
    product_id: UUID,
    payload: ProductUpdate,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminProductOut:
    return admin_catalog.update_product(db, product_id, payload)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: UUID,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Response:
    admin_catalog.soft_delete_product(db, product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/reviews", response_model=list[AdminReviewOut])
def list_reviews(
    review_filter: ReviewFilter = Query(default=ReviewFilter.ALL, alias="filter"),
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AdminReviewOut]:
    return reviews.list_admin_reviews(db, review_filter=review_filter.value)


@router.patch("/reviews/{review_id}", response_model=AdminReviewOut)
def patch_review(
    review_id: UUID,
    payload: ReviewApprovalUpdate,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminReviewOut:
    return reviews.update_review_approval(db, review_id, payload)


@router.delete("/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(
    review_id: UUID,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Response:
    reviews.delete_review(db, review_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
