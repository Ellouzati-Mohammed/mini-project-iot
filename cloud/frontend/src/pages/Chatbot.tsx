import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  User,
  Sparkles,
  Trash2,
  Database,
  Loader2,
} from "lucide-react";

import {
  sendChatMessage,
  type ChatSource,
} from "../services/api";

type Message = {
  id: number;
  role: "assistant" | "user";
  content: string;
  sources?: ChatSource[];
};

const suggestions = [
  "Combien d'événements parking aujourd'hui ?",
  "Montre-moi les derniers événements de la barrière.",
  "Y a-t-il eu des tentatives d'accès refusées ?",
  "Existe-t-il des anomalies dans le système ?",
];

const initialMessage: Message = {
  id: 1,
  role: "assistant",
  content:
    "Bonjour ! Je suis votre assistant Smart Parking. Je peux vous aider à comprendre l'activité du parking, les événements IoT, les logs d'audit et le fonctionnement du système. Que souhaitez-vous savoir ?",
  sources: [],
};

export default function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([
    initialMessage,
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Automatically scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  const sendMessage = async (text: string) => {
    const question = text.trim();

    if (!question || loading) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: question,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await sendChatMessage(question);

      const assistantMessage: Message = {
        id: Date.now() + 1,
        role: "assistant",
        content: response.answer,
        sources: response.sources || [],
      };

      setMessages((prev) => [
        ...prev,
        assistantMessage,
      ]);
    } catch (error) {
      console.error("Chatbot API error:", error);

      const errorMessage: Message = {
        id: Date.now() + 1,
        role: "assistant",
        content:
          "Désolé, une erreur est survenue lors de la communication avec le serveur. Veuillez réessayer.",
      };

      setMessages((prev) => [
        ...prev,
        errorMessage,
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearConversation = () => {
    if (loading) return;
    setMessages([initialMessage]);
  };

  const formatSource = (source: ChatSource) => {
    if (source.collection === "iot_events") {
      return `${source.event_type} · ${source.entity || "N/A"} · ${String(source.value ?? "N/A")}`;
    }

    return `${source.event_type} · ${source.action || "N/A"} · ${source.result || "N/A"}`;
  };

  return (
    <div className="chatbot-page">

      {/* Page Heading */}
      <div className="page-heading chatbot-heading">
        <div>
          <h2>AI Assistant</h2>
          <p>
            Ask questions about your parking history and system events.
          </p>
        </div>

        <button
          className="clear-chat-button"
          onClick={clearConversation}
          disabled={loading}
          title="Clear conversation"
        >
          <Trash2 size={16} />
          Clear chat
        </button>
      </div>

      {/* Chat Container */}
      <div className="chatbot-card">

        {/* Chat Header */}
        <div className="chatbot-header">
          <div className="chatbot-avatar">
            <Bot size={22} />
          </div>

          <div>
            <h3>Smart Parking Assistant</h3>

            <span className="chatbot-status">
              <span className="status-dot"></span>
              AI Connected
            </span>
          </div>
        </div>

        {/* Messages */}
        <div className="chatbot-messages">

          {messages.map((message) => (
            <div
              key={message.id}
              className={`chat-message ${message.role}`}
            >
              <div className="message-avatar">
                {message.role === "assistant" ? (
                  <Bot size={18} />
                ) : (
                  <User size={18} />
                )}
              </div>

              <div className="message-content">
                <span className="message-sender">
                  {message.role === "assistant"
                    ? "Assistant"
                    : "You"}
                </span>

                <p>{message.content}</p>

                {/* MongoDB Sources */}
                {message.role === "assistant" &&
                  message.sources &&
                  message.sources.length > 0 && (
                    <div className="chatbot-sources">
                      <div className="chatbot-sources-heading">
                        <Database size={14} />
                        <span>
                          {message.sources.length} database sources
                        </span>
                      </div>

                      {message.sources.slice(0, 5).map((source) => (
                        <div
                          key={source.id}
                          className="chatbot-source-item"
                        >
                          <strong>
                            {source.collection === "iot_events"
                              ? "IoT"
                              : "Audit"}
                          </strong>

                          <span>{formatSource(source)}</span>
                        </div>
                      ))}

                      {message.sources.length > 5 && (
                        <span className="chatbot-more-sources">
                          +{message.sources.length - 5} more sources
                        </span>
                      )}
                    </div>
                  )}
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <div className="chat-message assistant">
              <div className="message-avatar">
                <Bot size={18} />
              </div>

              <div className="message-content">
                <span className="message-sender">
                  Assistant
                </span>

                <p className="chatbot-loading">
                  <Loader2 size={15} className="loading-spinner" />
                  Analyzing your question...
                </p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />

        </div>

        {/* Suggested Questions */}
        {messages.length === 1 && (
          <div className="suggested-questions">
            <div className="suggestions-title">
              <Sparkles size={16} />
              <span>Suggested questions</span>
            </div>

            <div className="suggestions-list">
              {suggestions.map((question) => (
                <button
                  key={question}
                  onClick={() => sendMessage(question)}
                  className="suggestion-button"
                  disabled={loading}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <form
          className="chatbot-input-area"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
        >
          <input
            type="text"
            placeholder="Ask something about your parking system..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            title="Send message"
          >
            <Send size={18} />
          </button>
        </form>

        <p className="chatbot-disclaimer">
          Powered by Groq AI · Responses based on available MongoDB records.
        </p>

      </div>
    </div>
  );
}