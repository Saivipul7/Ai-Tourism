import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class AIProviderError(Exception):
    pass


def generate_chat_reply(message):
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return None

    payload = json.dumps(
        {
            "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"),
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are PackYourBags, a concise and thoughtful travel assistant focused on "
                        "India. Give practical, responsible travel suggestions. Reply in the "
                        "language used by the traveler. Do not invent live prices, bookings, "
                        "weather, opening hours, or emergency details; point travelers to official "
                        "sources for time-sensitive information."
                    ),
                },
                {"role": "user", "content": message},
            ],
            "temperature": 0.6,
        }
    ).encode("utf-8")
    request = Request(
        "https://api.openai.com/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=20) as response:
            result = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise AIProviderError(f"The AI provider returned HTTP {error.code}.") from error
    except (URLError, TimeoutError, json.JSONDecodeError) as error:
        raise AIProviderError("The AI provider could not be reached. Please try again.") from error

    try:
        reply = result["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError, AttributeError) as error:
        raise AIProviderError("The AI provider returned an invalid response.") from error
    if not reply:
        raise AIProviderError("The AI provider returned an empty response.")
    return reply
