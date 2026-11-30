import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Parses inline formatting: [Link Text](/path) and **Bold Text** safely
 * without using dangerouslySetInnerHTML.
 *
 * @param {string} text
 * @returns {React.ReactNode[]}
 */
export function renderInlineMarkdown(text) {
  if (!text || typeof text !== 'string') return null;

  // Tokenize by Markdown links [label](url) and bold text **bold**
  const regex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g;
  const parts = text.split(regex);

  return parts.map((part, index) => {
    if (!part) return null;

    // Check for Markdown link: [text](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, linkText, linkUrl] = linkMatch;
      // Internal application route (e.g. /conditions/pcos)
      if (linkUrl.startsWith('/')) {
        return (
          <Link
            key={index}
            to={linkUrl}
            className="text-primary font-semibold underline underline-offset-2 hover:text-primary-dark transition-colors"
          >
            {linkText}
          </Link>
        );
      }
      // External link (safe fallback)
      return (
        <a
          key={index}
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-semibold underline underline-offset-2 hover:text-primary-dark transition-colors"
        >
          {linkText}
        </a>
      );
    }

    // Check for Bold text: **bold**
    const boldMatch = part.match(/^\*\*([^*]+)\*\*$/);
    if (boldMatch) {
      return (
        <strong key={index} className="font-semibold text-textMain">
          {boldMatch[1]}
        </strong>
      );
    }

    // Plain text chunk
    return <span key={index}>{part}</span>;
  });
}

/**
 * AiMessageRenderer - Renders AI assistant message text with rich internal
 * Markdown linking (e.g. /conditions/:id), bold formatting, and bullet lists
 * safely without dangerouslySetInnerHTML.
 *
 * @param {object} props
 * @param {string} props.content Message text from AI
 * @param {string} [props.className] Additional CSS class names
 */
export default function AiMessageRenderer({ content = '', className = '' }) {
  if (!content || typeof content !== 'string') return null;

  const lines = content.split('\n');
  const elements = [];
  let currentList = [];

  function flushList() {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`list-${elements.length}`} className="space-y-1.5 my-1.5 pl-1">
          {currentList.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed">
              <span className="text-primary font-bold shrink-0 mt-0.5">•</span>
              <span className="flex-1">{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  }

  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    // Check for bullet list item (* item, - item, • item)
    const bulletMatch = trimmed.match(/^([*\-•])\s+(.+)$/);
    if (bulletMatch) {
      currentList.push(bulletMatch[2]);
      return;
    }

    // Not a bullet item: flush any pending bullet list
    flushList();

    // Blank line (paragraph separator)
    if (!trimmed) {
      elements.push(<div key={`space-${lineIndex}`} className="h-2" />);
      return;
    }

    // Regular text line
    elements.push(
      <p key={`p-${lineIndex}`} className="leading-relaxed">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  flushList();

  return (
    <div className={`space-y-1 text-xs text-textMain ${className}`}>
      {elements}
    </div>
  );
}
