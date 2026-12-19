"""Health check endpoints for verifying API availability."""

from flask import Blueprint, current_app, jsonify

health_bp = Blueprint("health", __name__)


@health_bp.get("/api/health")
def health_check():
    """Return basic service status so clients and monitors can verify uptime."""
    return (
        jsonify(
            {
                "status": "ok",
                "service": "devflow-api",
                "version": current_app.config.get("API_VERSION", "0.1.0"),
            }
        ),
        200,
    )
