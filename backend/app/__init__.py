"""Flask application factory."""

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

from app.config import Config, validate_production_secrets
from app.extensions import db, limiter, migrate
from app.routes.auth import auth_bp
from app.routes.health import health_bp
from app.routes.projects import projects_bp
from app.routes.workspaces import workspaces_bp


def create_app(config_object: type[Config] | None = None) -> Flask:
    """Create and configure a Flask application instance.

    Loading .env here ensures local development works seamlessly without
    requiring manual shell exports, while real environment variables take precedence.
    """
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(config_object or Config)
    validate_production_secrets(app.config)

    # Initialize ORM, Alembic migrations, and rate limiting.
    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)

    # Ensure models are registered on SQLAlchemy metadata before migrations run.
    # Avoid `import app.models` here because it would shadow the local `app` variable.
    with app.app_context():
        from app import models  # noqa: F401

    # Enable credentials and custom auth headers for web (HttpOnly cookies + CSRF)
    # and native (Bearer + X-Client-Platform).
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=[
            "Content-Type",
            "Authorization",
            "X-Client-Platform",
            "X-CSRF-Token",
        ],
    )

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(429)
    def rate_limit_exceeded(_error):
        return (
            jsonify({"error": "Too many requests. Please try again later."}),
            429,
        )

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(workspaces_bp)
    app.register_blueprint(projects_bp)

    return app
