"""Shared pytest fixtures for backend tests."""

import pytest

from app import create_app
from app.config import TestingConfig


@pytest.fixture()
def app():
    """Provide a Flask app instance configured for testing."""
    application = create_app(TestingConfig)
    yield application


@pytest.fixture()
def client(app):
    """Provide a Flask test client for issuing HTTP requests."""
    return app.test_client()
