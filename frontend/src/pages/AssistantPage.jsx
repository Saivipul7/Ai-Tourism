import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Eraser,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { sendChatMessage } from "../api/chat";
import { getErrorMessage } from "../api/errors";
import { listTrips } from "../api/trips";
import { ChatBubble } from "../components/chat";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const STARTER_QUESTIONS = [
  "Suggest a 3-day trip under ₹10,000.",
  "What are the best places to visit in Himachal Pradesh?",
  "Help me modify my itinerary.",
  "What should I pack for a mountain trip?",
];

const CHAT_STORAGE_KEY = "tripwise_chat_messages";

function readStoredItinerary() {
  try {
    return JSON.parse(sessionStorage.getItem("tripwise_itinerary"));
  } catch {
    return null;
  }
}

export default function AssistantPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CHAT_STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [lastFailedMessage, setLastFailedMessage] = useState("");

  const [activeItinerary, setActiveItinerary] = useState(
    () => location.state?.itinerary || readStoredItinerary()
  );
  const [activeTripId, setActiveTripId] = useState(() => location.state?.tripId || null);
  const [savedTrips, setSavedTrips] = useState([]);
  const [updatedItinerary, setUpdatedItinerary] = useState(null);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (!isAuthenticated) return;
    listTrips({ page: 1 })
      .then((data) => setSavedTrips(data.results || []))
      .catch(() => {});
  }, [isAuthenticated]);

  const sendPrompt = async (textToSend) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setError("");
    setLastFailedMessage("");
    const userTurn = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content.slice(0, 1000),
    }));

    setMessages((prev) => [...prev, userTurn]);
    setInput("");
    setSending(true);

    try {
      const payload = {
        message: trimmed,
        history: historyPayload,
      };
      if (activeTripId) {
        payload.trip_id = Number(activeTripId);
      }
      if (activeItinerary) {
        payload.itinerary = activeItinerary;
      }

      const data = await sendChatMessage(payload);
      const hasUpdated = Boolean(data.updated_itinerary);
      if (hasUpdated) {
        setActiveItinerary(data.updated_itinerary);
        setUpdatedItinerary(data.updated_itinerary);
        sessionStorage.setItem("tripwise_itinerary", JSON.stringify(data.updated_itinerary));
        showToast("Your itinerary was updated by the assistant.", "success");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          generatedBy: data.generated_by,
          hasUpdatedItinerary: hasUpdated,
        },
      ]);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reach the AI Travel Assistant right now."));
      setLastFailedMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleRetry = () => {
    if (!lastFailedMessage || sending) return;
    setMessages((prev) => {
      const copy = [...prev];
      if (copy.length && copy[copy.length - 1].role === "user" && copy[copy.length - 1].content === lastFailedMessage) {
        copy.pop();
      }
      return copy;
    });
    sendPrompt(lastFailedMessage);
  };

  const handleClear = () => {
    setMessages([]);
    setError("");
    setLastFailedMessage("");
    setUpdatedItinerary(null);
    sessionStorage.removeItem(CHAT_STORAGE_KEY);
  };

  const handleTripContextChange = (tripIdValue) => {
    if (!tripIdValue) {
      setActiveTripId(null);
      setActiveItinerary(readStoredItinerary());
      return;
    }
    const found = savedTrips.find((t) => String(t.id) === String(tripIdValue));
    if (found) {
      setActiveTripId(found.id);
      setActiveItinerary(found.itinerary || null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Conversational Guide
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-charcoal">AI Travel Assistant</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask destination questions, get packing tips, or refine your itinerary in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {messages.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleClear}>
              <Eraser className="h-4 w-4" aria-hidden="true" />
              Clear conversation
            </Button>
          )}
        </div>
      </div>

      {/* Optional itinerary context bar */}
      <Card className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Sparkles className="h-4 w-4 text-accent-500" aria-hidden="true" />
          <span className="font-semibold text-charcoal">Active itinerary context:</span>
          {activeItinerary ? (
            <Badge variant="brand">
              {activeItinerary.destination} ({activeItinerary.days?.length || 0} days)
            </Badge>
          ) : (
            <span className="text-slate-500">None attached (general travel Q&amp;A)</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedTrips.length > 0 && (
            <select
              aria-label="Attach saved trip context"
              value={activeTripId || ""}
              onChange={(e) => handleTripContextChange(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-charcoal focus:border-brand-600 focus:outline-none"
            >
              <option value="">
                {readStoredItinerary() ? "Current planned itinerary" : "No saved trip selected"}
              </option>
              {savedTrips.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.destination_detail?.name || trip.destination_text} ({trip.duration}d)
                </option>
              ))}
            </select>
          )}
          {updatedItinerary && (
            <Button
              variant="teal"
              size="sm"
              onClick={() => navigate("/itinerary", { state: { itinerary: updatedItinerary } })}
            >
              View Updated Itinerary
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </Card>

      {/* Chat container */}
      <Card className="flex h-[62vh] min-h-[420px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto bg-canvas/60 p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <Bot className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-lg font-bold text-charcoal">
                How can TripWise AI help with your trip?
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Try one of these starter prompts or type your own travel question below.
              </p>

              <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                {STARTER_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => sendPrompt(question)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-medium text-charcoal shadow-sm transition hover:border-brand-400 hover:bg-brand-50/40 sm:text-sm"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

              {sending && (
                <div className="flex items-start gap-3" aria-live="polite">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-card">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:300ms]" />
                      <span className="ml-1 text-xs">Thinking...</span>
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  <span>{error}</span>
                  {lastFailedMessage && (
                    <Button variant="outline" size="sm" onClick={handleRetry}>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </Button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Starter chips when conversation active */}
        {messages.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-t border-slate-100 bg-white px-4 py-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendPrompt(q)}
                className="shrink-0 rounded-full border border-slate-200 bg-canvas px-3 py-1 text-xs text-slate-600 hover:border-brand-400 hover:text-brand-700 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:p-4"
        >
          <label htmlFor="assistant-message-input" className="sr-only">
            Ask a travel question
          </label>
          <input
            id="assistant-message-input"
            type="text"
            maxLength={1000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about destinations, packing, budget tips, or itinerary changes..."
            disabled={sending}
            className="flex-1 rounded-xl border border-slate-300 bg-canvas px-4 py-2.5 text-sm text-charcoal placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={sending}
            disabled={sending || !input.trim()}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
