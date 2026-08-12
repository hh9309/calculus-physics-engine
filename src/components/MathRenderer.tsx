import React, { useEffect, useRef } from 'react';
import katex from 'katex';
import renderMathInElement from 'katex/dist/contrib/auto-render.js';

interface MathRendererProps {
  tex: string;
  block?: boolean;
  className?: string;
}

export function MathRenderer({ tex, block = false, className = '' }: MathRendererProps) {
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      try {
        katex.render(tex, containerRef.current, {
          displayMode: block,
          throwOnError: false,
        });
      } catch (err) {
        console.error('KaTeX rendering error:', err);
        containerRef.current.textContent = tex;
      }
    }
  }, [tex, block]);

  return <span ref={containerRef} className={`inline-block ${className}`} />;
}

interface AutoMathContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function AutoMathContainer({ children, className = '' }: AutoMathContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      try {
        renderMathInElement(containerRef.current, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true },
          ],
          throwOnError: false,
        });
      } catch (err) {
        console.error('KaTeX Auto-render error:', err);
      }
    }
  }, [children]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}

interface LatexTextProps {
  text: string;
  className?: string;
}

export function LatexText({ text, className = '' }: LatexTextProps) {
  // Split on $$ ... $$ or $ ... $
  const parts = text.split(/(\$\$[\s\S]*?\$\$|\$[\s\S]*?\$)/g);

  return (
    <p className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith('$$') && part.endsWith('$$')) {
          const tex = part.slice(2, -2);
          return <MathRenderer key={idx} tex={tex} block={true} className="my-2 block text-center" />;
        } else if (part.startsWith('$') && part.endsWith('$')) {
          const tex = part.slice(1, -1);
          return <MathRenderer key={idx} tex={tex} block={false} className="mx-0.5" />;
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}

