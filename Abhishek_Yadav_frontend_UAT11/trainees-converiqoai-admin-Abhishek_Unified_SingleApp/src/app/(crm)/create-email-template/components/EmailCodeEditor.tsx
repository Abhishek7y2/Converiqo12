"use client";

import React, { useRef, useEffect } from "react";

interface EmailCodeEditorProps {
  value: string;
  onChange: (val: string) => void;
}

export default function EmailCodeEditor({
  value,
  onChange,
}: EmailCodeEditorProps) {
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const lines = value.split("\n");

  // Keep line numbers scrolled in sync with the textarea
  const handleScroll = () => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // Allow tab key to indent with 2 spaces instead of moving focus away
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const updated =
        value.substring(0, start) + "  " + value.substring(end);
      onChange(updated);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd =
            start + 2;
        }
      }, 0);
    }
  };

  return (
    <div className="flex flex-col bg-[#1E1E1E] border border-gray-800 rounded-[6px] overflow-hidden shadow-2xs h-full min-h-[540px]">
      {/* Blue Header Bar matching Screenshot 1 & 2 */}
      <div className="bg-[#137BFF] text-white px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide">Edit Code</span>
      </div>

      {/* Editor Body */}
      <div className="flex flex-1 overflow-hidden font-mono text-xs leading-relaxed bg-[#1E1E1E] text-[#D4D4D4] relative">
        {/* Line Numbers Gutter */}
        <div
          ref={lineNumbersRef}
          aria-hidden="true"
          className="py-4 px-2 select-none text-right text-gray-500 bg-[#1E1E1E] border-r border-[#30363D] shrink-0 w-11 overflow-hidden font-mono"
        >
          {lines.map((_, i) => (
            <div key={i} className="h-5 leading-5 text-[11px]">
              {i + 1}
            </div>
          ))}
        </div>

        {/* Code Textarea */}
        <div className="flex-1 relative h-full">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="w-full h-full py-4 px-3 bg-transparent outline-none resize-none text-[#E0E0E0] font-mono text-xs leading-5 whitespace-pre overflow-auto"
            placeholder="Type or paste HTML code here..."
          />
        </div>
      </div>
    </div>
  );
}
