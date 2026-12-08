'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Bot, User } from 'lucide-react';

export type ChatTranscriptMessage = {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp?: string | null;
};

export type ChatHistoryTurn = {
  query?: string;
  response?: string;
  timestamp?: string | null;
};

export type ChatFormSnapshot = {
  type: string;
  data: Record<string, unknown>;
  completed_at?: number | string | null;
  result_id?: string;
};

type ChatSessionTranscriptProps = {
  history?: ChatHistoryTurn[] | null;
  messages?: ChatTranscriptMessage[] | null;
  formData?: unknown;
  completedForms?: unknown;
  sessionId?: string | null;
  title?: string | null;
  domain?: string | null;
  className?: string;
  emptyLabel?: string;
};

const IST_TIME_ZONE = 'Asia/Kolkata';

const FORM_FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  email: 'Email',
  phone: 'Phone',
  company_name: 'Company',
  interest: 'Interest',
  subject: 'Subject',
  additional_notes: 'Notes',
  additional_message: 'Notes',
  job_position: 'Position',
  position: 'Position',
};

const humanizeFieldKey = (key: string) =>
  FORM_FIELD_LABELS[key] ||
  key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const parseFormFieldsFromText = (text: string): Record<string, string> => {
  if (!text?.trim()) return {};
  const fieldMapping: Record<string, string> = {
    name: 'name',
    full_name: 'name',
    fullname: 'name',
    email: 'email',
    phone: 'phone',
    company: 'company_name',
    company_name: 'company_name',
    additional_message: 'additional_notes',
    subject: 'subject',
    message: 'additional_notes',
    interest: 'interest',
    job_position: 'job_position',
    position: 'job_position',
  };
  const data: Record<string, string> = {};
  for (const line of text.trim().split('\n')) {
    const stripped = line.trim();
    if (!stripped || (stripped.startsWith('[') && stripped.endsWith(']'))) continue;
    if (!stripped.includes(':')) continue;
    const idx = stripped.indexOf(':');
    const key = stripped.slice(0, idx).trim().toLowerCase().replace(/\s+/g, '_');
    const value = stripped.slice(idx + 1).trim();
    if (!value || value.toLowerCase() === 'none') continue;
    const mapped = fieldMapping[key] || key;
    if (!data[mapped]) data[mapped] = value;
  }
  return data;
};

const isFormSubmissionText = (text: string): boolean => {
  if (!text?.trim()) return false;
  if (
    /^\s*\[(BOOKING_FORM_SUBMISSION|CONTACT_FORM_SUBMISSION|Book Meeting Form|Contact Form|Job Application|[^\]]+Form)\]/im.test(
      text,
    )
  ) {
    return true;
  }
  const parsed = parseFormFieldsFromText(text);
  const keys = Object.keys(parsed);
  return keys.length >= 2 && Boolean(parsed.name || parsed.email || parsed.phone);
};

const detectFormTypeFromText = (text: string): string => {
  const marker = text.match(/^\s*\[([^\]]+)\]/m);
  if (marker?.[1]) {
    return marker[1]
      .replace(/_SUBMISSION$/i, '')
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  if (/job|career|position/i.test(text)) return 'Job Application';
  if (/contact/i.test(text)) return 'Contact Form';
  if (/book|meeting|demo/i.test(text)) return 'Booking Form';
  return 'Form';
};

const completedAtToMs = (value: unknown): number | null => {
  if (value == null) return null;
  if (typeof value === 'string') {
    const asDate = new Date(value);
    if (!isNaN(asDate.getTime())) return asDate.getTime();
    const num = Number(value);
    if (!isNaN(num)) return num < 10000000000 ? num * 1000 : num;
    return null;
  }
  if (typeof value === 'number' && !isNaN(value)) {
    return value < 10000000000 ? value * 1000 : value;
  }
  return null;
};

const istDayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: IST_TIME_ZONE });

const formatIstTime = (date: Date) =>
  date.toLocaleTimeString('en-IN', {
    timeZone: IST_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const formatIstDateTime = (date: Date) =>
  date.toLocaleString('en-IN', {
    timeZone: IST_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const formatIstDateLabel = (date: Date) =>
  date.toLocaleDateString('en-IN', {
    timeZone: IST_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const istYesterdayKey = (now: Date) => {
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return istDayKey(yesterday);
};

const formatMessageDaySeparator = (date: Date) => {
  const now = new Date();
  const todayKey = istDayKey(now);
  const dateKey = istDayKey(date);
  if (dateKey === todayKey) return 'Today';
  if (dateKey === istYesterdayKey(now)) return 'Yesterday';
  return formatIstDateLabel(date);
};

const historyToMessages = (history: ChatHistoryTurn[]): ChatTranscriptMessage[] => {
  const messages: ChatTranscriptMessage[] = [];
  history.forEach((item, idx) => {
    const query = String(item.query || '').trim();
    const response = String(item.response || '').trim();
    const timestamp = item.timestamp || undefined;
    if (query) {
      messages.push({
        id: `${idx}-user`,
        sender: 'user',
        text: query,
        timestamp,
      });
    }
    if (response) {
      messages.push({
        id: `${idx}-bot`,
        sender: 'bot',
        text: response,
        timestamp,
      });
    }
  });
  return messages;
};

const normalizeSessionForms = (
  formData: unknown,
  completedForms: unknown,
  messages: ChatTranscriptMessage[],
): ChatFormSnapshot[] => {
  const snapshots: ChatFormSnapshot[] = [];
  const seen = new Set<string>();
  const pushSnapshot = (snap: ChatFormSnapshot) => {
    const entries = Object.entries(snap.data || {}).filter(
      ([, v]) => v != null && String(v).trim() !== '' && String(v).toLowerCase() !== 'none',
    );
    if (!entries.length) return;
    const key = `${snap.type}:${entries
      .map(([k, v]) => `${k}=${String(v)}`)
      .sort()
      .join('|')}`;
    if (seen.has(key)) return;
    seen.add(key);
    snapshots.push({ ...snap, data: Object.fromEntries(entries) });
  };

  if (formData && typeof formData === 'object' && !Array.isArray(formData)) {
    const fd = formData as Record<string, unknown>;
    if (Array.isArray(fd.completed_forms)) {
      for (const form of fd.completed_forms) {
        if (!form || typeof form !== 'object') continue;
        const f = form as Record<string, unknown>;
        const data =
          f.data && typeof f.data === 'object' && !Array.isArray(f.data)
            ? (f.data as Record<string, unknown>)
            : {};
        pushSnapshot({
          type: String(f.type || 'Form'),
          data,
          completed_at: (f.completed_at as number | string | null) ?? null,
          result_id: typeof f.result_id === 'string' ? f.result_id : undefined,
        });
      }
    }
    const flatKeys = Object.keys(fd).filter(
      (k) => !['completed_forms', 'active_form', 'activeForm'].includes(k),
    );
    if (flatKeys.length) {
      const flatData: Record<string, unknown> = {};
      for (const k of flatKeys) {
        const v = fd[k];
        if (v != null && typeof v !== 'object') flatData[k] = v;
        else if (v && typeof v === 'object' && !Array.isArray(v)) {
          Object.assign(flatData, v as Record<string, unknown>);
        }
      }
      if (Object.keys(flatData).length) {
        const typeLabels = Array.isArray(completedForms)
          ? (completedForms as unknown[])
              .filter((t) => typeof t === 'string')
              .join(', ')
          : '';
        pushSnapshot({
          type: typeLabels || 'Visitor details',
          data: flatData,
        });
      }
    }
  } else if (Array.isArray(formData)) {
    for (const item of formData) {
      if (!item || typeof item !== 'object') continue;
      const f = item as Record<string, unknown>;
      const data =
        f.data && typeof f.data === 'object' && !Array.isArray(f.data)
          ? (f.data as Record<string, unknown>)
          : (f as Record<string, unknown>);
      pushSnapshot({
        type: String(f.type || 'Form'),
        data,
        completed_at: (f.completed_at as number | string | null) ?? null,
        result_id: typeof f.result_id === 'string' ? f.result_id : undefined,
      });
    }
  }

  if (Array.isArray(completedForms)) {
    for (const form of completedForms) {
      if (!form || typeof form !== 'object') continue;
      const f = form as Record<string, unknown>;
      const data =
        f.data && typeof f.data === 'object' && !Array.isArray(f.data)
          ? (f.data as Record<string, unknown>)
          : {};
      if (!Object.keys(data).length) continue;
      pushSnapshot({
        type: String(f.type || 'Form'),
        data,
        completed_at: (f.completed_at as number | string | null) ?? null,
        result_id: typeof f.result_id === 'string' ? f.result_id : undefined,
      });
    }
  }

  if (!snapshots.length) {
    for (const msg of messages) {
      if (msg.sender !== 'user' || !isFormSubmissionText(msg.text)) continue;
      pushSnapshot({
        type: detectFormTypeFromText(msg.text),
        data: parseFormFieldsFromText(msg.text),
        completed_at: msg.timestamp || null,
      });
    }
  }

  return snapshots;
};

const BotMarkdown = ({ text }: { text: string }) => (
  <div className="text-sm leading-relaxed wrap-break-word text-gray-900 dark:text-gray-100 [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:my-1.5 [&_ul]:pl-4 [&_ul]:list-disc [&_ol]:my-1.5 [&_ol]:pl-4 [&_ol]:list-decimal [&_li]:mb-0.5 [&_strong]:font-semibold [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline">
    <ReactMarkdown
      components={{
        a: ({ ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
      }}
    >
      {text}
    </ReactMarkdown>
  </div>
);

const FormFieldRows = ({ data }: { data: Record<string, unknown> }) => (
  <div className="space-y-1">
    {Object.entries(data).map(([key, value]) => {
      if (key === 'additional_info' && typeof value === 'string' && value.startsWith('http')) {
        return (
          <div key={key} className="flex gap-2 text-xs min-w-0">
            <span className="text-gray-500 dark:text-gray-400 shrink-0">{humanizeFieldKey(key)}</span>
            <a
              href={value}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline truncate"
            >
              View Media
            </a>
          </div>
        );
      }
      const display = Array.isArray(value) ? value.join(', ') : String(value);
      return (
        <div key={key} className="flex gap-2 text-xs min-w-0">
          <span className="shrink-0 text-gray-500 dark:text-gray-400">{humanizeFieldKey(key)}</span>
          <span className="font-medium truncate text-gray-900 dark:text-gray-100" title={display}>
            {display}
          </span>
        </div>
      );
    })}
  </div>
);

/**
 * Professional chatbot transcript (Chat Dashboard style) for Lead Sessions tab.
 */
export default function ChatSessionTranscript({
  history,
  messages: messagesProp,
  formData,
  completedForms,
  sessionId,
  title,
  domain,
  className = '',
  emptyLabel = 'The conversation history is empty',
}: ChatSessionTranscriptProps) {
  const messages =
    messagesProp && messagesProp.length > 0
      ? messagesProp
      : historyToMessages(Array.isArray(history) ? history : []);

  const visitorForms = normalizeSessionForms(formData, completedForms, messages);

  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden flex flex-col min-h-[280px] max-h-[560px] ${className}`}
    >
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-slate-50/80 dark:bg-gray-900/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
              Chatbot conversation
            </h4>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
              {[title, domain, sessionId ? `ID ${sessionId}` : null].filter(Boolean).join(' · ') ||
                'Session transcript'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF4FF] dark:bg-[#3366CC]/20 text-[#3366CC] dark:text-blue-300 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            <Bot className="h-3 w-3" />
            Chat
          </span>
        </div>
      </div>

      {visitorForms.length > 0 && (
        <div className="shrink-0 px-3 py-2.5 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
            Visitor details · Forms submitted
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {visitorForms.map((form, index) => {
              const completedMs = completedAtToMs(form.completed_at);
              const typeLabel =
                form.type === 'lead'
                  ? 'Lead'
                  : form.type === 'ticket'
                    ? 'Ticket'
                    : form.type;
              return (
                <div
                  key={`${form.type}-${index}`}
                  className="flex-none min-w-[220px] max-w-[280px] bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg p-2.5 text-xs shadow-sm flex flex-col"
                >
                  <div className="font-semibold text-[#3366CC] dark:text-blue-400 mb-1.5 capitalize border-b border-gray-100 dark:border-gray-600 pb-1">
                    {typeLabel}
                  </div>
                  <FormFieldRows data={form.data} />
                  <div className="mt-1.5 text-[10px] text-gray-400 dark:text-gray-500 pt-1 border-t border-gray-100 dark:border-gray-600">
                    {completedMs
                      ? `${formatIstDateTime(new Date(completedMs))} IST`
                      : 'Submitted in chat'}
                    {form.result_id ? ` · ID: ${form.result_id}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 bg-slate-50/40 dark:bg-gray-900/20">
        {messages.length > 0 ? (
          <div className="space-y-3">
            {messages.map((msg, idx) => {
              const msgDate = msg.timestamp ? new Date(msg.timestamp) : null;
              const validMsgDate = msgDate && !isNaN(msgDate.getTime()) ? msgDate : null;
              const prev = idx > 0 ? messages[idx - 1] : null;
              const prevDate = prev?.timestamp ? new Date(prev.timestamp) : null;
              const validPrevDate = prevDate && !isNaN(prevDate.getTime()) ? prevDate : null;
              const showDaySep =
                validMsgDate &&
                (!validPrevDate || istDayKey(validMsgDate) !== istDayKey(validPrevDate));
              const isUser = msg.sender === 'user';
              const isFormMsg = isUser && isFormSubmissionText(msg.text || '');
              const formFields = isFormMsg ? parseFormFieldsFromText(msg.text) : null;

              return (
                <React.Fragment key={msg.id}>
                  {showDaySep && validMsgDate && (
                    <div className="flex items-center justify-center py-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-[10px] font-medium text-gray-500 dark:text-gray-300 shadow-sm">
                        {formatMessageDaySeparator(validMsgDate)}
                      </span>
                    </div>
                  )}
                  <div className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (
                      <div className="shrink-0 mb-5 p-1.5 rounded-full bg-gray-200 dark:bg-gray-600">
                        <Bot className="h-3.5 w-3.5 text-gray-600 dark:text-gray-300" />
                      </div>
                    )}
                    <div
                      className={`flex flex-col max-w-[min(100%,28rem)] ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      {isFormMsg && formFields && Object.keys(formFields).length > 0 ? (
                        <div className="w-full rounded-2xl rounded-br-md px-3.5 py-2.5 shadow-sm border bg-white dark:bg-gray-700 border-blue-200 dark:border-blue-800">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[#3366CC] dark:text-blue-400 mb-1.5">
                            {detectFormTypeFromText(msg.text)} submitted
                          </div>
                          <FormFieldRows data={formFields} />
                        </div>
                      ) : (
                        <div
                          className={
                            'rounded-2xl px-3.5 py-2.5 shadow-sm border ' +
                            (isUser
                              ? 'rounded-br-md bg-[#3366CC] border-[#2952a3] text-white'
                              : 'rounded-bl-md bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-900 dark:text-gray-100')
                          }
                        >
                          {msg.sender === 'bot' || msg.sender === 'system' ? (
                            <BotMarkdown text={msg.text || 'Empty message'} />
                          ) : (
                            <p className="text-sm wrap-break-word leading-relaxed text-white whitespace-pre-wrap">
                              {msg.text || 'Empty message'}
                            </p>
                          )}
                        </div>
                      )}
                      <p
                        className={`mt-1 px-1 text-[10px] font-medium text-gray-500 dark:text-gray-400 ${
                          isUser ? 'text-right' : ''
                        }`}
                      >
                        {validMsgDate ? `${formatIstTime(validMsgDate)} IST` : 'No timestamp'}
                      </p>
                    </div>
                    {isUser && (
                      <div className="shrink-0 mb-5 p-1.5 rounded-full bg-[#EFF4FF] dark:bg-[#3366CC]/25 border border-[#3366CC]/25">
                        <User className="h-3.5 w-3.5 text-[#3366CC]" />
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full min-h-[160px]">
            <div className="text-center">
              <div className="mx-auto h-10 w-10 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-2">
                <Bot className="h-5 w-5 text-gray-400" />
              </div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">No Messages</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">{emptyLabel}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
