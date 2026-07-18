import { Bot, FileText, Send, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copilotApi } from "../api/copilot";
import { useAuth } from "../context/AuthContext";

const SUGGESTIONS = [
  "What decisions were made recently?",
  "What tasks are assigned to me?",
  "Summarize my last meeting.",
  "Show unresolved issues across my meetings.",
];

export default function Copilot() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const send = async (question) => {
    const q = (question ?? input).trim();
    if (!q || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);
    try {
      const res = await copilotApi.ask(q);
      setMessages((prev) => [...prev, { role: "assistant", text: res.answer, sources: res.sources }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: err.response?.data?.detail || "Something went wrong answering that.", error: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-2xl flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">Meeting Copilot</h1>
        <p className="mt-1 text-sm text-text-secondary">Ask anything across your indexed meetings.</p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="glass-card p-6">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-hover">
              <Bot size={18} />
            </div>
            <p className="text-sm text-text-secondary">
              {user?.full_name ? `Hi ${user.full_name.split(" ")[0]}, ` : ""}I can answer questions using what was
              actually said in your meetings. Try one of these:
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="btn-ghost !px-3 !py-1.5 text-xs">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                m.role === "user" ? "bg-white/[0.06] text-text-secondary" : "bg-accent-soft text-accent-hover"
              }`}
            >
              {m.role === "user" ? <User size={15} /> : <Bot size={15} />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
              m.role === "user"
                ? "bg-accent-gradient text-white"
                : m.error
                ? "border border-danger/30 bg-danger/10 text-danger"
                : "glass-card text-text-primary"
            }`}>
              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
              {m.sources?.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-border-subtle pt-2.5">
                  {m.sources.map((s, si) => (
                    <div key={si} className="flex items-center gap-1.5 text-xs text-text-secondary">
                      <FileText size={11} /> {s.meeting_title}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-hover">
              <Bot size={15} />
            </div>
            <div className="glass-card flex items-center gap-1.5 px-4 py-3">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-text-secondary [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-text-secondary [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-text-secondary" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-center gap-2 border-t border-border-subtle pt-4"
      >
        <input
          className="input-field flex-1"
          placeholder="Ask about any of your meetings..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={!input.trim() || loading} className="btn-accent !px-3 !py-2.5 disabled:opacity-50">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
