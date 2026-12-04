"""Custom DRF exception handler for consistent JSON error responses."""

import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Return a consistent JSON error payload and never leak stack traces."""
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(detail=exc.messages)

    response = exception_handler(exc, context)

    if response is None:
        logger.exception("Unhandled server exception in %s", context.get("view"))
        return Response(
            {
                "error": True,
                "code": "server_error",
                "message": "An unexpected error occurred. Please try again later.",
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = getattr(exc, "default_code", "error")
    detail = response.data
    message = "Request failed."

    if isinstance(detail, dict):
        if "detail" in detail:
            raw_detail = detail["detail"]
            if isinstance(raw_detail, list) and raw_detail:
                message = str(raw_detail[0])
            else:
                message = str(raw_detail)
        elif detail:
            first_key = next(iter(detail))
            first_val = detail[first_key]
            if isinstance(first_val, list) and first_val:
                message = f"{first_key}: {first_val[0]}"
            else:
                message = f"{first_key}: {first_val}"
    elif isinstance(detail, list) and detail:
        message = str(detail[0])

    response.data = {
        "error": True,
        "code": str(code),
        "message": message,
        "details": detail,
    }
    return response
