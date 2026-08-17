import { useState, useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Sparkles, Send, Check, X, Loader2, Wrench } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import styles from './AIAssistant.module.css';

type ProposalType = 'purchase_order' | 'order' | 'vendor_product' | 'stock_adjustment' | 'expense';
type ProposalStatus = 'pending' | 'confirming' | 'confirmed' | 'cancelled' | 'failed';

interface Proposal {
  proposal_type: ProposalType;
  valid: boolean;
  [key: string]: unknown;
}

interface ProposalState extends Proposal {
  status: ProposalStatus;
  errorMessage?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  proposals?: ProposalState[];
  toolsUsed?: string[];
  isError?: boolean;
}

interface InsightReportHistoryItem {
  id: number;
  triggerQuery: string;
  content: string;
  modelUsed: string;
  toolsUsed: string[];
  createdAt: string;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && 'results' in data) {
    return (data as { results: T[] }).results;
  }
  return [];
}

function extractFirstError(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const values = Object.values(data as Record<string, unknown>);
  if (values.length === 0) return null;
  const first = values[0];
  return Array.isArray(first) ? String(first[0]) : String(first);
}

// Lightweight, dependency-free markdown rendering for the agent's
// Summary/Findings/Recommendations reports — handles ## / ### headings,
// "- " bullet lists, and **bold** inline. Not a full markdown parser;
// deliberately just enough for the report shape the system prompt asks for.
function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function renderMarkdown(content: string): ReactNode[] {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let key = 0;

  function flushList() {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`ul-${key++}`} className={styles.mdList}>
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith('## ')) {
      flushList();
      blocks.push(
        <h3 key={key++} className={styles.mdHeading}>
          {line.slice(3)}
        </h3>
      );
    } else if (line.startsWith('### ')) {
      flushList();
      blocks.push(
        <h4 key={key++} className={styles.mdSubheading}>
          {line.slice(4)}
        </h4>
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
    } else {
      flushList();
      blocks.push(
        <p key={key++} className={styles.mdParagraph}>
          {renderInline(line)}
        </p>
      );
    }
  }
  flushList();
  return blocks;
}

const PROPOSAL_LABELS: Record<ProposalType, string> = {
  purchase_order: 'New Purchase Order',
  order: 'New Order',
  vendor_product: 'Add to Vendor Price List',
  stock_adjustment: 'Stock Adjustment',
  expense: 'New Expense',
};

export default function AIAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chatAreaRef = useRef<HTMLDivElement | null>(null);

  // Keeps the view pinned to the most recent message — on initial
  // history load, and on every new chunk while streaming — instead of
  // opening on the oldest message and requiring a manual scroll down.
  useEffect(() => {
    const el = chatAreaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);
  // Rehydrates the conversation from InsightReport rows on mount, so
  // refreshing the page doesn't wipe the chat. Historical turns render
  // read-only (no proposals) — see note in the PR description on why
  // a stale, unconfirmed draft from a past session shouldn't be
  // actionable after the fact.
  useEffect(() => {
    async function loadHistory() {
      setIsLoadingHistory(true);
      try {
        const { data } = await api.get('/ai-agent/history/');
        const reports = extractList<InsightReportHistoryItem>(data);
        const hydrated: ChatMessage[] = [];
        // Backend orders newest-first (InsightReport.Meta.ordering) —
        // reverse so the chat renders oldest-at-top like a normal log.
        for (const report of [...reports].reverse()) {
          hydrated.push({ role: 'user', content: report.triggerQuery });
          hydrated.push({
            role: 'assistant',
            content: report.content,
            toolsUsed: report.toolsUsed,
          });
        }
        setMessages(hydrated);
      } catch {
        // Non-fatal — chat still works for this session even if
        // history fails to load, it just starts empty like before.
      } finally {
        setIsLoadingHistory(false);
      }
    }
    loadHistory();
  }, []);

  async function handleSend() {
    const query = input.trim();
    if (!query || isStreaming) return;

    // Captured BEFORE appending the new user turn below — this is
    // exactly the conversation the user has seen up to this point,
    // sent along so the agent has real memory of earlier turns
    // instead of starting fresh on every message.
    const historyToSend = messages
      .filter((m) => m.content && !m.isError)
      .map((m) => ({ role: m.role, content: m.content }));

    setError(null);
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: query }, { role: 'assistant', content: '' }]);
    setIsStreaming(true);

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
        body: JSON.stringify({ query, history: historyToSend }),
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

          if (payload.error) {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              updated[updated.length - 1] = { ...last, content: payload.error, isError: true };
              return updated;
            });
          }

          if (payload.done) {
            const proposals: Proposal[] = payload.proposals ?? [];
            const toolsUsed: string[] = payload.tools_used ?? [];
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              updated[updated.length - 1] = {
                ...last,
                proposals: proposals.map((p) => ({ ...p, status: 'pending' as ProposalStatus })),
                toolsUsed,
              };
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

  function updateProposalStatus(
    messageIndex: number,
    proposalIndex: number,
    status: ProposalStatus,
    errorMessage?: string
  ) {
    setMessages((prev) => {
      const updated = [...prev];
      const msg = updated[messageIndex];
      if (!msg.proposals) return prev;
      const proposals = [...msg.proposals];
      proposals[proposalIndex] = { ...proposals[proposalIndex], status, errorMessage };
      updated[messageIndex] = { ...msg, proposals };
      return updated;
    });
  }

  function handleCancelProposal(messageIndex: number, proposalIndex: number) {
    updateProposalStatus(messageIndex, proposalIndex, 'cancelled');
  }

  async function handleConfirmProposal(messageIndex: number, proposalIndex: number, proposal: ProposalState) {
    updateProposalStatus(messageIndex, proposalIndex, 'confirming');

    try {
      switch (proposal.proposal_type) {
        case 'purchase_order': {
          const items = (proposal.items as Array<Record<string, unknown>>).map((item) => ({
            product: item.product_id,
            quantity: item.quantity,
            unitCost: item.unit_cost,
          }));
          await api.post('/purchase-orders/', {
            vendor: proposal.vendor_id,
            expectedDeliveryDate: null,
            notes: 'Created via AI Assistant',
            items,
            sendImmediately: false,
          });
          break;
        }

        case 'vendor_product': {
          await api.post('/vendor-products/', {
            vendor: proposal.vendor_id,
            product: proposal.product_id,
            supplyPrice: proposal.supply_price,
            leadTimeDays: proposal.lead_time_days,
            isPreferred: proposal.is_preferred,
          });
          break;
        }

        case 'stock_adjustment': {
          const delta =
            proposal.direction === 'add' ? Number(proposal.quantity) : -Number(proposal.quantity);
          await api.post(`/inventory/products/${proposal.product_id}/adjust-stock/`, {
            delta,
            reason: 'manual_adjustment',
            note: proposal.note || 'Adjusted via AI Assistant',
          });
          break;
        }

        case 'expense': {
          await api.post('/expenses/', {
            amount: proposal.amount,
            category: proposal.category,
            description: proposal.description || '',
            incurredAt: proposal.incurred_at || new Date().toISOString().slice(0, 10),
          });
          break;
        }

        case 'order': {
          const items = (proposal.items as Array<Record<string, unknown>>).map((item) => ({
            product: item.product_id,
            quantity: item.quantity,
          }));
          await api.post('/orders/', {
            orderType: proposal.order_type,
            customerName: proposal.customer_name || '',
            items,
            discountType: proposal.discount_type || 'flat',
            discountValue: proposal.discount_value || '0',
            taxType: proposal.tax_type || 'flat',
            taxValue: proposal.tax_value || '0',
            deliveryCharge: proposal.delivery_charge || '0',
          });
          break;
        }
      }

      updateProposalStatus(messageIndex, proposalIndex, 'confirmed');
    } catch (err) {
      const axiosErr = err as AxiosError;
      const message = extractFirstError(axiosErr.response?.data) || 'Could not complete this action.';
      updateProposalStatus(messageIndex, proposalIndex, 'failed', message);
    }
  }

  function renderProposalDetails(proposal: ProposalState): ReactNode {
    switch (proposal.proposal_type) {
      case 'purchase_order': {
        const items = proposal.items as Array<Record<string, unknown>>;
        return (
          <>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Vendor</span>
              <span>{String(proposal.vendor_name)}</span>
            </div>
            {items.map((item, i) => (
              <div key={i} className={styles.proposalRow}>
                <span className={styles.proposalLabel}>{String(item.product_name)}</span>
                <span>
                  {String(item.quantity)} × PKR {String(item.unit_cost)}
                </span>
              </div>
            ))}
            <div className={styles.proposalTotal}>
              <span>Estimated Total</span>
              <span>PKR {String(proposal.estimated_total)}</span>
            </div>
          </>
        );
      }

      case 'order': {
        const items = proposal.items as Array<Record<string, unknown>>;
        return (
          <>
            {proposal.customer_name ? (
              <div className={styles.proposalRow}>
                <span className={styles.proposalLabel}>Customer</span>
                <span>{String(proposal.customer_name)}</span>
              </div>
            ) : null}
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Type</span>
              <span>{String(proposal.order_type)}</span>
            </div>
            {items.map((item, i) => (
              <div key={i} className={styles.proposalRow}>
                <span className={styles.proposalLabel}>{String(item.product_name)}</span>
                <span>
                  {String(item.quantity)} × PKR {String(item.unit_price)}
                </span>
              </div>
            ))}
            {Number(proposal.discount_amount) > 0 && (
              <div className={styles.proposalRow}>
                <span className={styles.proposalLabel}>Discount</span>
                <span>− PKR {String(proposal.discount_amount)}</span>
              </div>
            )}
            {Number(proposal.tax_amount) > 0 && (
              <div className={styles.proposalRow}>
                <span className={styles.proposalLabel}>Tax</span>
                <span>+ PKR {String(proposal.tax_amount)}</span>
              </div>
            )}
            {Number(proposal.delivery_charge) > 0 && (
              <div className={styles.proposalRow}>
                <span className={styles.proposalLabel}>Delivery</span>
                <span>+ PKR {String(proposal.delivery_charge)}</span>
              </div>
            )}
            <div className={styles.proposalTotal}>
              <span>Estimated Total</span>
              <span>PKR {String(proposal.estimated_total)}</span>
            </div>
          </>
        );
      }

      case 'vendor_product':
        return (
          <>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Vendor</span>
              <span>{String(proposal.vendor_name)}</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Product</span>
              <span>{String(proposal.product_name)}</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Supply Price</span>
              <span>PKR {String(proposal.supply_price)}</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Lead Time</span>
              <span>{String(proposal.lead_time_days)} days</span>
            </div>
          </>
        );

      case 'stock_adjustment':
        return (
          <>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Product</span>
              <span>{String(proposal.product_name)}</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>
                {proposal.direction === 'add' ? 'Add' : 'Remove'}
              </span>
              <span>{String(proposal.quantity)} units</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Current Stock</span>
              <span>{String(proposal.current_stock)}</span>
            </div>
          </>
        );

      case 'expense':
        return (
          <>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Amount</span>
              <span>PKR {String(proposal.amount)}</span>
            </div>
            <div className={styles.proposalRow}>
              <span className={styles.proposalLabel}>Category</span>
              <span>{String(proposal.category_label ?? proposal.category)}</span>
            </div>
            {proposal.description ? (
              <div className={styles.proposalRow}>
                <span className={styles.proposalLabel}>Note</span>
                <span>{String(proposal.description)}</span>
              </div>
            ) : null}
          </>
        );

      default:
        return null;
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Sparkles size={20} />
        <h1 className={styles.title}>AI Assistant</h1>
      </div>

      <div className={styles.chatArea} ref={chatAreaRef}>
        {isLoadingHistory && (
          <div className={styles.emptyState}>Loading your conversation...</div>
        )}

        {!isLoadingHistory && messages.length === 0 && (
          <div className={styles.emptyState}>
            Ask things like "How did this week compare to last 30 days?", "What should I
            reorder?", or "Order 20 bowls from Ali Crockery."
          </div>
        )}

        {!isLoadingHistory &&
          messages.map((m, mi) => (
            <div key={mi}>
              <div
                className={
                  m.role === 'user'
                    ? styles.userBubble
                    : `${styles.assistantBubble}${m.isError ? ` ${styles.assistantBubbleError}` : ''}`
                }
              >
                {m.role === 'assistant' ? (
                  m.isError ? (
                    m.content
                  ) : m.content ? (
                    renderMarkdown(m.content)
                  ) : isStreaming && mi === messages.length - 1 ? (
                    <span className={styles.thinkingIndicator}>
                      <Loader2 size={14} className={styles.spinIcon} /> Thinking...
                    </span>
                  ) : null
                ) : (
                  m.content
                )}
              </div>

              {m.toolsUsed && m.toolsUsed.length > 0 && (
                <div className={styles.toolsUsedRow}>
                  <Wrench size={12} />
                  {m.toolsUsed.map((t) => (
                    <span key={t} className={styles.toolChip}>
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {m.proposals?.map((proposal, pi) => (
                <div key={pi} className={styles.proposalCard}>
                  <div className={styles.proposalHeader}>{PROPOSAL_LABELS[proposal.proposal_type]}</div>
                  {renderProposalDetails(proposal)}

                  {proposal.status === 'pending' && (
                    <div className={styles.proposalActions}>
                      <button
                        className={styles.confirmButton}
                        onClick={() => handleConfirmProposal(mi, pi, proposal)}
                      >
                        <Check size={14} /> Confirm
                      </button>
                      <button
                        className={styles.cancelProposalButton}
                        onClick={() => handleCancelProposal(mi, pi)}
                      >
                        <X size={14} /> Cancel
                      </button>
                    </div>
                  )}
                  {proposal.status === 'confirming' && (
                    <div className={styles.proposalStatusRow}>
                      <Loader2 size={14} className={styles.spinIcon} /> Saving...
                    </div>
                  )}
                  {proposal.status === 'confirmed' && (
                    <div className={styles.proposalStatusConfirmed}>
                      <Check size={14} /> Done
                    </div>
                  )}
                  {proposal.status === 'cancelled' && (
                    <div className={styles.proposalStatusCancelled}>Cancelled</div>
                  )}
                  {proposal.status === 'failed' && (
                    <div className={styles.proposalStatusFailed}>{proposal.errorMessage}</div>
                  )}
                </div>
              ))}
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
          placeholder="Ask about your business, or ask me to create an order, restock, log an expense..."
          rows={1}
          disabled={isStreaming || isLoadingHistory}
        />
        <button
          className={styles.sendButton}
          onClick={handleSend}
          disabled={isStreaming || isLoadingHistory || !input.trim()}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}