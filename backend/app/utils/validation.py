"""Input validation helpers returning consistent error messages."""

NAME_MIN_LENGTH = 2
NAME_MAX_LENGTH = 120
WORKSPACE_DESC_MAX_LENGTH = 500
PROJECT_DESC_MAX_LENGTH = 1000


def validate_name(value, field_label: str = "Name") -> tuple[str | None, str | None]:
    """Validate a required trimmed name string."""
    if not isinstance(value, str):
        return None, f"{field_label} is required."
    cleaned = value.strip()
    if len(cleaned) < NAME_MIN_LENGTH:
        return None, f"{field_label} must be at least {NAME_MIN_LENGTH} characters long."
    if len(cleaned) > NAME_MAX_LENGTH:
        return None, f"{field_label} must be at most {NAME_MAX_LENGTH} characters long."
    return cleaned, None


def validate_description(
    value,
    max_length: int,
    field_label: str = "Description",
) -> tuple[str | None, str | None]:
    """Validate an optional trimmed description string."""
    if value is None:
        return None, None
    if not isinstance(value, str):
        return None, f"{field_label} must be a string."
    cleaned = value.strip()
    if len(cleaned) > max_length:
        return None, f"{field_label} must be at most {max_length} characters long."
    return cleaned or None, None
