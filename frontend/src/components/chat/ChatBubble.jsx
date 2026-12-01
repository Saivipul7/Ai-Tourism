import { Bot, Sparkles, User } from "lucide-react";
import Badge from "../ui/Badge";

export default function ChatBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isUser ? "bg-brand-600 text-white" : "bg-teal-50 text-teal-700 border border-teal-200"
        }`}
        aria-hidden="true"
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </span>

      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
          isUser
            ? "bg-brand-600 text-white rounded-tr-sm"
            : "border border-slate-200 bg-white text-charcoal shadow-card rounded-tl-sm"
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        {!isUser && message.generatedBy && (
          <div className="mt-2 flex items-center gap-2">
            <Badge variant={message.generatedBy === "ai" ? "accent" : "neutral"}>
              {message.generatedBy === "ai" ? (
                <>
                  <Sparkles className="h-3 w-3" />
                  Gemini AI
                </>
              ) : (
                "Offline Assistant"
              )}
            </Badge>
            {message.hasUpdatedItinerary && (
              <Badge variant="brand">Itinerary Updated</Badge>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
