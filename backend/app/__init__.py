
"""Flask application factory."""

from datetime import datetime, timezone

import click
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import func

from app.config import Config, validate_production_secrets
from app.extensions import db, limiter, migrate

from app.routes.admin import admin_bp
from app.routes.auth import auth_bp
from app.routes.health import health_bp
from app.routes.projects import projects_bp
from app.routes.sprints import sprints_bp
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
    with app.app_context():
        from app import models  # noqa: F401

    # Enable credentials and custom auth headers for web and native clients.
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

    # Register API blueprints.
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(workspaces_bp)
    app.register_blueprint(projects_bp)
    app.register_blueprint(sprints_bp)

    @app.cli.command("make-admin")
    @click.argument("email")
    def make_admin(email: str):
        """Promote an existing account to system administrator."""

        from app.models.refresh_token import RefreshToken
        from app.models.user import User

        normalized_email = email.strip().lower()

        if not normalized_email:
            raise click.ClickException("An email address is required.")

        user = User.query.filter(
            func.lower(User.email) == normalized_email
        ).first()

        if user is None:
            raise click.ClickException(
                f"No account found for '{normalized_email}'."
            )

        if user.role == "admin":
            click.echo(
                f"{normalized_email} is already a system administrator."
            )
            return

        old_role = user.role

        # Promote the existing account.
        user.role = "admin"

        # Revoke all active refresh tokens so old sessions cannot continue.
        now = datetime.now(timezone.utc)

        RefreshToken.query.filter_by(
            user_id=user.id,
            revoked=False,
        ).update(
            {
                "revoked": True,
                "revoked_at": now,
            },
            synchronize_session=False,
        )

        db.session.commit()

        click.echo(
            f"Successfully promoted {normalized_email} "
            f"from {old_role} to admin."
        )
        click.echo("The account must sign in again.")

    return app
