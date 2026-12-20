import { useState } from "react";
import { Bot, Send, User, Sparkles, Trash2 } from "lucide-react";

type Message = {
  id: number;
  role: "assistant" | "user";
  content: string;
};

const suggestions = [
  "How many parking events occurred today?",
  "Show me recent barrier events.",
  "Were there any unauthorized attempts?",
  "Are there any system anomalies?",
];

const initialMessage: Message = {
  id: 1,
  role: "assistant",
  content:
    "Hello! I'm your Smart Parking Assistant. I can help you understand parking activity, system events, audit logs, and statistics. What would you like to know?",
};

export default function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([initialMessage]);
  const [input, setInput] = useState("");

  const sendMessage = (text: string) => {
    const question = text.trim();

    if (!question) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: question,
    };

    const demoResponse: Message = {
      id: Date.now() + 1,
      role: "assistant",
      content:
        "I'm currently running in demo mode. The chatbot API is not connected yet, so I can't retrieve actual parking events or audit logs. Once connected, I'll answer using the data stored in the Cloud database.",
    };

    setMessages((prev) => [...prev, userMessage, demoResponse]);
    setInput("");
  };

  const clearConversation = () => {
    setMessages([initialMessage]);
  };

  return (
    <div className="chatbot-page">
      <div className="page-heading chatbot-heading">
        <div>
          <h2>AI Assistant</h2>
          <p>Ask questions about your parking history and system events.</p>
        </div>

        <button
          className="clear-chat-button"
          onClick={clearConversation}
          title="Clear conversation"
        >
          <Trash2 size={16} />
          Clear chat
        </button>
      </div>

      <div className="chatbot-card">
        <div className="chatbot-header">
          <div className="chatbot-avatar">
            <Bot size={22} />
          </div>

          <div>
            <h3>Smart Parking Assistant</h3>
            <span className="chatbot-status">
              <span className="status-dot"></span>
              Demo mode
            </span>
          </div>
        </div>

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
                  {message.role === "assistant" ? "Assistant" : "You"}
                </span>
                <p>{message.content}</p>
              </div>
            </div>
          ))}
        </div>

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
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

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
          />

          <button type="submit" disabled={!input.trim()} title="Send message">
            <Send size={18} />
          </button>
        </form>

        <p className="chatbot-disclaimer">
          Demo interface · Responses are not connected to live database records.
        </p>
      </div>
    </div>
  );
}