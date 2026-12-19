"""Shared pytest fixtures for backend tests."""

import pytest

from app import create_app
from app.config import TestingConfig
from app.extensions import db as _db


@pytest.fixture()
def app():
    """Provide a Flask app instance with a fresh in-memory database per test."""
    application = create_app(TestingConfig)
    with application.app_context():
        _db.create_all()
        yield application
        _db.session.remove()
        _db.drop_all()


@pytest.fixture()
def client(app):
    """Provide a Flask test client for issuing HTTP requests."""
    return app.test_client()


@pytest.fixture()
def db(app):
    """Provide the SQLAlchemy database object within an active app context."""
    return _db
