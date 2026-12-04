"""Custom middleware enforcing Django CSRF protection on browser API requests."""

from django.http import JsonResponse
from rest_framework.authentication import CSRFCheck

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _dummy_get_response(_request):
    return None


class BrowserCsrfMiddleware:
    

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            request.path.startswith("/api/")
            and request.method in UNSAFE_METHODS
            and not getattr(request, "_dont_enforce_csrf_checks", False)
        ):
            has_browser_signals = bool(
                request.META.get("HTTP_ORIGIN")
                or request.META.get("HTTP_REFERER")
                or request.META.get("HTTP_X_CSRFTOKEN")
                or "csrftoken" in request.COOKIES
                or "sessionid" in request.COOKIES
            )
            if has_browser_signals:
                check = CSRFCheck(_dummy_get_response)
                check.process_request(request)
                reason = check.process_view(request, None, (), {})
                if reason:
                    message = f"CSRF verification failed: {reason}"
                    return JsonResponse(
                        {
                            "error": True,
                            "code": "csrf_failed",
                            "message": message,
                            "details": {"detail": str(reason)},
                        },
                        status=403,
                    )

        return self.get_response(request)
