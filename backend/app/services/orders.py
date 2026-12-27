from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session, selectinload

from app.models import Order, OrderItem, OrderStatus, Product
from app.schemas.admin import OverviewOut
from app.schemas.order import (
    AdminOrderOut,
    OrderCreate,
    OrderItemOut,
    OrderListItem,
    OrderOut,
    OrderStatusUpdate,
)
from app.services.email import notify_new_order


def to_order_out(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        status=order.status,
        customer_name=order.customer_name,
        customer_email=order.customer_email,
        customer_phone=order.customer_phone,
        delivery_address=order.delivery_address,
        pin_code=order.pin_code,
        remarks=order.remarks,
        subtotal_inr=order.subtotal_inr,
        delivery_inr=order.delivery_inr,
        total_inr=order.total_inr,
        items=[
            OrderItemOut(
                product_id=item.product_id,
                product_name=item.product_name,
                product_type=item.product_type,
                size=item.size,
                unit_price_inr=item.unit_price_inr,
                quantity=item.quantity,
                line_total_inr=item.line_total_inr,
            )
            for item in order.items
        ],
    )


def to_admin_order_out(order: Order) -> AdminOrderOut:
    public = to_order_out(order)
    return AdminOrderOut(**public.model_dump(), created_at=order.created_at)


def to_order_list_item(order: Order) -> OrderListItem:
    return OrderListItem(
        id=order.id,
        order_number=order.order_number,
        customer_name=order.customer_name,
        total_inr=order.total_inr,
        status=order.status,
        created_at=order.created_at,
    )


def next_order_number(db: Session) -> str:
    sequence_value = db.scalar(text("SELECT nextval('order_number_seq')"))
    return f"HB-{sequence_value}"


def create_order(db: Session, payload: OrderCreate) -> OrderOut:
    product_ids = {item.product_id for item in payload.items}
    products = db.scalars(
        select(Product)
        .options(selectinload(Product.prices))
        .where(
            Product.id.in_(product_ids),
            Product.is_visible.is_(True),
            Product.deleted_at.is_(None),
        )
    ).all()
    products_by_id = {product.id: product for product in products}

    line_snapshots: list[OrderItem] = []
    subtotal = 0
    for item in payload.items:
        product = products_by_id.get(item.product_id)
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more products are unavailable",
            )
        price = next((row.price_inr for row in product.prices if row.size == item.size), None)
        if price is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Price missing for {product.name} {item.size.value}",
            )
        line_total = price * item.quantity
        subtotal += line_total
        line_snapshots.append(
            OrderItem(
                product_id=product.id,
                product_name=product.name,
                product_type=product.type,
                size=item.size,
                unit_price_inr=price,
                quantity=item.quantity,
                line_total_inr=line_total,
            )
        )

    order = Order(
        order_number=next_order_number(db),
        status=OrderStatus.NEW,
        customer_name=payload.customer_name,
        customer_email=str(payload.customer_email),
        customer_phone=payload.customer_phone,
        delivery_address=payload.delivery_address,
        pin_code=payload.pin_code,
        remarks=payload.remarks,
        subtotal_inr=subtotal,
        delivery_inr=0,
        total_inr=subtotal,
        items=line_snapshots,
    )
    db.add(order)
    db.commit()
    saved = db.scalar(select(Order).options(selectinload(Order.items)).where(Order.id == order.id))
    if saved is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Order was not saved")
    notify_new_order(saved)
    return to_order_out(saved)


def list_admin_orders(db: Session, order_status: OrderStatus | None = None) -> list[OrderListItem]:
    stmt = select(Order).order_by(Order.created_at.desc())
    if order_status is not None:
        stmt = stmt.where(Order.status == order_status)
    return [to_order_list_item(order) for order in db.scalars(stmt).all()]


def get_admin_order(db: Session, order_id: UUID) -> AdminOrderOut:
    order = db.scalar(select(Order).options(selectinload(Order.items)).where(Order.id == order_id))
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return to_admin_order_out(order)


def update_order_status(db: Session, order_id: UUID, payload: OrderStatusUpdate) -> AdminOrderOut:
    order = db.scalar(select(Order).options(selectinload(Order.items)).where(Order.id == order_id))
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    order.status = payload.status
    db.commit()
    db.refresh(order)
    return get_admin_order(db, order.id)


def get_overview(db: Session) -> OverviewOut:
    new_orders = db.scalar(select(func.count()).select_from(Order).where(Order.status == OrderStatus.NEW)) or 0
    in_progress = (
        db.scalar(
            select(func.count())
            .select_from(Order)
            .where(Order.status.in_([OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY]))
        )
        or 0
    )
    delivered = db.scalar(select(func.count()).select_from(Order).where(Order.status == OrderStatus.DELIVERED)) or 0
    delivered_sales = (
        db.scalar(select(func.coalesce(func.sum(Order.total_inr), 0)).where(Order.status == OrderStatus.DELIVERED)) or 0
    )
    recent = db.scalars(select(Order).order_by(Order.created_at.desc()).limit(8)).all()
    return OverviewOut(
        new_orders=new_orders,
        in_progress=in_progress,
        delivered=delivered,
        delivered_sales_inr=int(delivered_sales),
        recent_orders=[to_order_list_item(order) for order in recent],
    )
