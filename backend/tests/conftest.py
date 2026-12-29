import os
from collections.abc import Generator
from pathlib import Path

import psycopg
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine.url import make_url

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://healthy:healthy@localhost:5433/healthy_bites_test",
)
TEST_ADMIN_EMAIL = "tulasivyshnu@gmail.com"
TEST_ADMIN_PASSWORD = "test-admin-password"

os.environ["APP_ENV"] = "development"
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ADMIN_EMAIL"] = TEST_ADMIN_EMAIL
os.environ["ADMIN_PASSWORD"] = TEST_ADMIN_PASSWORD
os.environ["JWT_SECRET"] = "test-jwt-secret"
os.environ["CORS_ORIGINS"] = "http://localhost:5173,https://healthy-bites.example"
os.environ["EMAIL_FROM"] = "healthybites1986@gmail.com"
os.environ["BREVO_API_KEY"] = ""
os.environ["PUBLIC_BASE_URL"] = "http://localhost:8000"

from app.config import get_settings
from app.db import SessionLocal, engine
from app.main import app
from app.models import Product
from app.seed import seed

get_settings.cache_clear()


def _admin_db_url() -> str:
    url = make_url(TEST_DATABASE_URL)
    return url.set(drivername="postgresql", database="postgres").render_as_string(hide_password=False)


def recreate_test_database() -> None:
    db_name = make_url(TEST_DATABASE_URL).database
    with psycopg.connect(_admin_db_url(), autocommit=True) as conn:
        conn.execute(f'DROP DATABASE IF EXISTS "{db_name}" WITH (FORCE)')
        conn.execute(f'CREATE DATABASE "{db_name}"')


def migrate_test_database() -> None:
    backend_dir = Path(__file__).resolve().parent.parent
    config = Config(str(backend_dir / "alembic.ini"))
    config.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    command.upgrade(config, "head")


@pytest.fixture(scope="session", autouse=True)
def prepare_database() -> Generator[None, None, None]:
    recreate_test_database()
    engine.dispose()
    migrate_test_database()
    seed()
    yield


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_token(client: TestClient) -> str:
    response = client.post(
        "/api/admin/login",
        json={"email": TEST_ADMIN_EMAIL, "password": TEST_ADMIN_PASSWORD},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture
def auth_header(admin_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def db_session() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def almonds(db_session) -> Product:
    product = db_session.scalar(select(Product).where(Product.slug == "almonds-badam"))
    assert product is not None
    db_session.refresh(product)
    return product
