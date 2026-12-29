from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Order, Product, Review
from tests.conftest import TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD

FAVOURITE_SLUGS = [
    "almonds-badam",
    "raisins-kishmish",
    "pumpkin-seeds",
    "dates-seedless-unsweetened",
]


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def order_payload(product_id: str, **overrides) -> dict:
    payload = {
        "customer_name": "Asha",
        "customer_email": "asha@example.com",
        "customer_phone": "9876543210",
        "delivery_address": "Street, City",
        "pin_code": "560001",
        "remarks": "Evening delivery",
        "items": [{"product_id": product_id, "size": "250g", "quantity": 1, "unit_price_inr": 1}],
    }
    payload.update(overrides)
    return payload


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_cors_origins_are_configurable(client: TestClient) -> None:
    settings = get_settings()
    assert "http://localhost:5173" in settings.cors_origin_list
    assert "https://healthy-bites.example" in settings.cors_origin_list

    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get("/api/health", headers={"Origin": "https://not-allowed.example"})
    assert blocked.headers.get("access-control-allow-origin") != "https://not-allowed.example"


def test_public_products_hide_invisible_and_deleted(
    client: TestClient,
    db_session: Session,
    almonds: Product,
) -> None:
    almonds.is_visible = False
    db_session.commit()
    try:
        visible = client.get("/api/products")
        assert visible.status_code == 200
        assert all(item["id"] != str(almonds.id) for item in visible.json())
        assert client.get(f"/api/products/{almonds.id}").status_code == 404
    finally:
        almonds.is_visible = True
        db_session.commit()

    raisins = db_session.scalar(select(Product).where(Product.slug == "raisins-kishmish"))
    assert raisins is not None
    from datetime import datetime, timezone

    raisins.deleted_at = datetime.now(timezone.utc)
    db_session.commit()
    try:
        listed = client.get("/api/products")
        assert all(item["slug"] != "raisins-kishmish" for item in listed.json())
        assert client.get(f"/api/products/{raisins.id}").status_code == 404
    finally:
        raisins.deleted_at = None
        db_session.commit()


def test_favourites_returns_four_seed_products(client: TestClient) -> None:
    response = client.get("/api/favourites")
    assert response.status_code == 200
    assert [item["slug"] for item in response.json()] == FAVOURITE_SLUGS


def test_sample_reviews_are_only_seeded_in_development(db_session: Session, monkeypatch) -> None:
    from sqlalchemy import delete, func

    from app.seed import seed_reviews

    monkeypatch.setattr(get_settings(), "app_env", "production")
    db_session.execute(delete(Review))
    seed_reviews(db_session)
    assert db_session.scalar(select(func.count()).select_from(Review)) == 0
    db_session.rollback()


def test_review_submit_stays_unapproved(client: TestClient, db_session: Session) -> None:
    response = client.post(
        "/api/reviews",
        json={"customer_name": "Meera", "rating": 5, "body": "Fresh and well packed."},
    )
    assert response.status_code == 201
    review_id = response.json()["id"]

    public_ids = {item["id"] for item in client.get("/api/reviews").json()}
    assert review_id not in public_ids

    stored = db_session.get(Review, review_id)
    assert stored is not None
    assert stored.is_approved is False


def test_order_total_is_server_calculated(client: TestClient, almonds: Product) -> None:
    products = {item["slug"]: item for item in client.get("/api/products").json()}
    raisins = products["raisins-kishmish"]
    expected = products["almonds-badam"]["prices"]["250g"] + raisins["prices"]["100g"]

    response = client.post(
        "/api/orders",
        json={
            "customer_name": "Asha",
            "customer_email": "asha@example.com",
            "customer_phone": "+91 9876543210",
            "delivery_address": "Street, City",
            "pin_code": "560001",
            "items": [
                {"product_id": str(almonds.id), "size": "250g", "quantity": 1, "price": 1},
                {"product_id": raisins["id"], "size": "100g", "quantity": 1, "unit_price_inr": 1},
            ],
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["total_inr"] == expected
    assert body["delivery_inr"] == 0
    assert body["customer_phone"] == "9876543210"
    assert body["order_number"].startswith("HB-")


def test_invalid_phone_and_pin_are_rejected(client: TestClient, almonds: Product) -> None:
    bad_phone = client.post("/api/orders", json=order_payload(str(almonds.id), customer_phone="12345"))
    bad_pin = client.post("/api/orders", json=order_payload(str(almonds.id), pin_code="56"))
    assert bad_phone.status_code == 422
    assert bad_pin.status_code == 422


def test_admin_login_and_protected_routes(client: TestClient) -> None:
    denied = client.get("/api/admin/overview")
    assert denied.status_code == 401

    bad_login = client.post(
        "/api/admin/login",
        json={"email": TEST_ADMIN_EMAIL, "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/api/admin/login",
        json={"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/api/admin/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == TEST_ADMIN_EMAIL

    public_products = client.get("/api/products")
    assert public_products.status_code == 200


def test_soft_delete_hides_product_from_public_and_admin_lists(
    client: TestClient,
    auth_header: dict[str, str],
) -> None:
    created = client.post(
        "/api/admin/products",
        headers=auth_header,
        json={
            "name": "Pytest Delete Mix",
            "type": "combo",
            "short_description": "Packed separately: 2 packs, 50 g each",
            "photo_url": "https://example.com/mix.jpg",
            "is_visible": True,
            "prices": {"100g": 90, "250g": 180, "500g": 360, "1kg": 720},
        },
    )
    assert created.status_code == 201, created.text
    product_id = created.json()["id"]

    deleted = client.delete(f"/api/admin/products/{product_id}", headers=auth_header)
    assert deleted.status_code == 204

    public_ids = {item["id"] for item in client.get("/api/products").json()}
    admin_ids = {item["id"] for item in client.get("/api/admin/products", headers=auth_header).json()}
    assert product_id not in public_ids
    assert product_id not in admin_ids
    assert client.get(f"/api/products/{product_id}").status_code == 404
    assert client.get(f"/api/admin/products/{product_id}", headers=auth_header).status_code == 404


def test_order_snapshot_survives_product_update_and_delete(
    client: TestClient,
    auth_header: dict[str, str],
    db_session: Session,
) -> None:
    created = client.post(
        "/api/admin/products",
        headers=auth_header,
        json={
            "name": "Pytest Snapshot Mix",
            "type": "single",
            "short_description": "Single pack",
            "photo_url": "/seed-photos/almonds.svg",
            "is_visible": True,
            "prices": {"100g": 100, "250g": 210, "500g": 400, "1kg": 800},
        },
    )
    assert created.status_code == 201, created.text
    product = created.json()

    order = client.post(
        "/api/orders",
        json=order_payload(product["id"], items=[{"product_id": product["id"], "size": "100g", "quantity": 2}]),
    )
    assert order.status_code == 201, order.text
    order_id = order.json()["id"]
    assert order.json()["total_inr"] == 200
    assert order.json()["items"][0]["unit_price_inr"] == 100
    assert order.json()["items"][0]["product_name"] == "Pytest Snapshot Mix"

    updated = client.patch(
        f"/api/admin/products/{product['id']}",
        headers=auth_header,
        json={
            "name": "Pytest Snapshot Mix Updated",
            "prices": {"100g": 150, "250g": 300, "500g": 600, "1kg": 1200},
        },
    )
    assert updated.status_code == 200

    deleted = client.delete(f"/api/admin/products/{product['id']}", headers=auth_header)
    assert deleted.status_code == 204

    detail = client.get(f"/api/admin/orders/{order_id}", headers=auth_header)
    assert detail.status_code == 200
    item = detail.json()["items"][0]
    assert item["product_name"] == "Pytest Snapshot Mix"
    assert item["unit_price_inr"] == 100
    assert item["line_total_inr"] == 200
    assert detail.json()["total_inr"] == 200

    stored = db_session.get(Order, order_id)
    assert stored is not None
    assert stored.total_inr == 200


def test_email_failure_does_not_roll_back_order_or_review(
    client: TestClient,
    almonds: Product,
    db_session: Session,
    monkeypatch,
) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "brevo_api_key", "test-brevo-key")
    monkeypatch.setattr(settings, "email_from", "healthybites1986@gmail.com")

    def fail_send(*_args, **_kwargs):
        raise RuntimeError("Brevo unavailable")

    monkeypatch.setattr("app.services.email.httpx.post", fail_send)

    order = client.post("/api/orders", json=order_payload(str(almonds.id)))
    assert order.status_code == 201, order.text
    stored_order = db_session.get(Order, order.json()["id"])
    assert stored_order is not None

    review = client.post(
        "/api/reviews",
        json={"customer_name": "Email Fail", "rating": 4, "body": "Still saved."},
    )
    assert review.status_code == 201, review.text
    stored_review = db_session.get(Review, review.json()["id"])
    assert stored_review is not None
    assert stored_review.is_approved is False
