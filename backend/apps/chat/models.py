"""ChatMessage model for optional travel assistant conversation logging."""

from django.conf import settings
from django.db import models


class ChatMessage(models.Model):
    """Stores user prompts and assistant replies for audit or optional history."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="chat_messages",
    )
    message = models.TextField()
    response = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"ChatMessage({self.id})"
