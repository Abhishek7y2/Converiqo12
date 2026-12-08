'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ComponentProps,
} from 'react';
import dynamic from 'next/dynamic';
import type ReactQuillType from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { handleEmailEditorPaste } from '@/utils/emailPasteHtml';

type QuillEditorProps = ComponentProps<typeof ReactQuillType>;

const QuillEditor = dynamic(
  async () => {
    const { default: RQ } = await import('react-quill-new');
    const Editor = forwardRef<ReactQuillType, QuillEditorProps>(function Editor(
      props,
      ref
    ) {
      return <RQ {...props} ref={ref} />;
    });
    Editor.displayName = 'QuillEditor';
    return Editor;
  },
  { ssr: false }
);

interface RichTextEditorProps {
  value: string;
  onChange: (content: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  readOnly?: boolean;
}

export interface RichTextEditorHandle {
  /** Insert text at the current cursor position (or append if no selection). */
  insertText: (text: string) => void;
  /** Focus the underlying editor. */
  focus: () => void;
}

const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function RichTextEditor(
    { value, onChange, onBlur, placeholder, error, readOnly = false },
    ref
  ) {
    const quillRef = useRef<ReactQuillType | null>(null);
    const pasteBoundRef = useRef(false);

    useImperativeHandle(
      ref,
      () => ({
        insertText: (text: string) => {
          const quill = quillRef.current?.getEditor?.();
          if (!quill) return;
          const selection = quill.getSelection(true);
          const index = selection ? selection.index : quill.getLength();
          quill.insertText(index, text, 'user');
          quill.setSelection(index + text.length, 0, 'user');
        },
        focus: () => {
          quillRef.current?.getEditor?.()?.focus();
        },
      }),
      []
    );

    const modules = useMemo(
      () => ({
        toolbar: [
          ['bold', 'italic', 'underline'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['clean'],
        ],
        clipboard: {
          matchVisual: false,
        },
      }),
      []
    );

    const formats = useMemo(
      () => ['bold', 'italic', 'underline', 'list', 'link'],
      []
    );

    useEffect(() => {
      let removePaste: (() => void) | undefined;

      const bindPaste = () => {
        if (pasteBoundRef.current) return;
        const quill = quillRef.current?.getEditor?.();
        if (!quill?.root) return;

        const onPaste = (event: ClipboardEvent) => {
          handleEmailEditorPaste(event, quill);
        };

        quill.root.addEventListener('paste', onPaste, true);
        pasteBoundRef.current = true;
        removePaste = () => {
          quill.root.removeEventListener('paste', onPaste, true);
          pasteBoundRef.current = false;
        };
      };

      bindPaste();
      const timer = window.setTimeout(bindPaste, 100);

      return () => {
        window.clearTimeout(timer);
        removePaste?.();
      };
    }, []);

    return (
      <div
        className={`rich-text-editor ${readOnly ? 'rich-text-editor--readonly' : ''}`}
      >
        <QuillEditor
          ref={quillRef}
          theme="snow"
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          readOnly={readOnly}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
          className={`rounded-lg bg-white text-slate-900 dark:bg-gray-950 dark:text-white ${
            error
              ? 'border border-red-500'
              : 'border border-slate-200 dark:border-gray-700'
          }`}
        />
        <style jsx global>{`
          .ql-toolbar {
            border-color: #e2e8f0 !important;
            border-top-left-radius: 0.5rem;
            border-top-right-radius: 0.5rem;
            background-color: #f8fafc;
          }
          .dark .ql-toolbar {
            border-color: #374151 !important;
            background-color: #1f2937;
            color: #f3f4f6;
          }
          .dark .ql-stroke {
            stroke: #d1d5db !important;
          }
          .dark .ql-fill {
            fill: #d1d5db !important;
          }
          .dark .ql-picker {
            color: #d1d5db !important;
          }
          .ql-container {
            border-color: #e2e8f0 !important;
            border-bottom-left-radius: 0.5rem;
            border-bottom-right-radius: 0.5rem;
            min-height: 280px;
            font-family: inherit;
            font-size: 1rem;
          }
          .dark .ql-container {
            border-color: #374151 !important;
            background-color: #111827 !important;
          }
          .dark .ql-editor {
            color: #f3f4f6 !important;
            background-color: transparent !important;
          }
          .ql-editor {
            min-height: 280px;
            line-height: 1.65;
            white-space: pre-wrap;
            word-break: break-word;
          }
          .ql-editor p {
            margin: 0 0 1em 0;
          }
          .ql-editor p:last-child {
            margin-bottom: 0;
          }
          .ql-editor ul,
          .ql-editor ol {
            margin: 0 0 1em 0;
            padding-left: 1.5em;
          }
          .ql-editor li {
            margin-bottom: 0.35em;
          }
          .ql-editor strong {
            font-weight: 600;
          }
          .dark .ql-editor.ql-blank::before {
            color: #6b7280;
            opacity: 0.8;
          }
          .rich-text-editor--readonly {
            opacity: 0.65;
            cursor: not-allowed;
          }
          .rich-text-editor--readonly .ql-toolbar {
            pointer-events: none;
            opacity: 0.6;
          }
          .rich-text-editor--readonly .ql-container {
            background-color: #f8fafc;
          }
          .dark .rich-text-editor--readonly .ql-container {
            background-color: #0f172a !important;
          }
        `}</style>
        {error && (
          <p className="mt-1 animate-in fade-in-5 slide-in-from-top-1 text-sm text-red-600 duration-200 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);

RichTextEditor.displayName = 'RichTextEditor';

export default RichTextEditor;
