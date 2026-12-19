"""Pagination helpers for list API endpoints."""

from flask import request

DEFAULT_PAGE = 1
DEFAULT_PER_PAGE = 20
MAX_PER_PAGE = 100


def get_pagination_params() -> tuple[int, int]:
    """Parse and clamp `?page` and `?per_page` query parameters."""
    raw_page = request.args.get("page", DEFAULT_PAGE)
    raw_per_page = request.args.get("per_page", DEFAULT_PER_PAGE)

    try:
        page = int(raw_page)
    except (TypeError, ValueError):
        page = DEFAULT_PAGE

    try:
        per_page = int(raw_per_page)
    except (TypeError, ValueError):
        per_page = DEFAULT_PER_PAGE

    page = max(1, page)
    per_page = max(1, min(MAX_PER_PAGE, per_page))
    return page, per_page


def paginate_query(query, serializer):
    """Execute a paginated SQLAlchemy query and return a standard JSON dict."""
    page, per_page = get_pagination_params()
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    return {
        "items": [serializer(item) for item in pagination.items],
        "page": pagination.page,
        "per_page": pagination.per_page,
        "total": pagination.total,
        "pages": pagination.pages,
    }
