"""Flask application factory."""

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS

from app.config import Config
from app.routes.health import health_bp


def create_app(config_object: type[Config] | None = None) -> Flask:
    """Create and configure a Flask application instance.

    Loading .env here ensures local development works seamlessly without
    requiring manual shell exports, while real environment variables take precedence.
    """
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(config_object or Config)

    # Enable credentials so the web build can use secure HttpOnly cookies (Step 2).
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    app.register_blueprint(health_bp)

    return app
