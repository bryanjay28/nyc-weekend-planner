'use client';

import { Bot } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatThreadProps {
  messages: Message[];
}

export default function ChatThread({ messages }: ChatThreadProps) {
  const lastTwo = messages.slice(-2);

  if (lastTwo.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      {lastTwo.map((msg, i) => (
        <div
          key={i}
          className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          {msg.role === 'assistant' && (
            <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0 mt-0.5">
              <Bot size={14} className="text-gray-500" />
            </div>
          )}
          <div
            className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-[#534AB7] text-white rounded-br-md'
                : 'bg-gray-100 text-gray-700 rounded-bl-md'
            }`}
          >
            {msg.content}
          </div>
          {msg.role === 'user' && (
            <div className="w-7 h-7 rounded-full bg-purple-100 flex items-center justify-center shrink-0 mt-0.5">
              <span className="text-xs font-medium text-purple-700">Y</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
