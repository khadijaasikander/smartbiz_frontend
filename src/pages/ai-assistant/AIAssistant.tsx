import { useState, useRef, type KeyboardEvent } from 'react';
import { Sparkles, Send } from 'lucide-react';
import styles from './AIAssistant.module.css';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AIAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function handleSend() {
    const query = input.trim();
    if (!query || isStreaming) return;

    setError(null);
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: query }, { role: 'assistant', content: '' }]);
    setIsStreaming(true);

    // Raw fetch, not the shared axios instance — axios' browser adapter
    // doesn't stream response bodies incrementally the way this SSE
    // endpoint needs. Token refresh-on-401 is NOT handled here (that
    // logic lives in api.ts's interceptor) — acceptable for this first
    // pass, worth folding in later if long chat sessions hit token expiry.
    const token = sessionStorage.getItem('access_token');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${API_BASE_URL}/ai-agent/ask/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error('Request failed');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const event of events) {
          if (!event.startsWith('data: ')) continue;
          const payload = JSON.parse(event.slice(6));

          if (payload.chunk) {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              updated[updated.length - 1] = { ...last, content: last.content + payload.chunk };
              return updated;
            });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setIsStreaming(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Sparkles size={20} />
        <h1 className={styles.title}>AI Assistant</h1>
      </div>

      <div className={styles.chatArea}>
        {messages.length === 0 && (
          <div className={styles.emptyState}>
            Ask things like "How did this week compare to last 30 days?" or
            "What should I reorder?"
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? styles.userBubble : styles.assistantBubble}>
            {m.content || (isStreaming && i === messages.length - 1 ? '...' : '')}
          </div>
        ))}
        {error && <div className={styles.errorText}>{error}</div>}
      </div>

      <div className={styles.inputRow}>
        <textarea
          className={styles.textInput}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about your business..."
          rows={1}
          disabled={isStreaming}
        />
        <button className={styles.sendButton} onClick={handleSend} disabled={isStreaming || !input.trim()}>
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}