import React from 'react';

interface RichMessageTextProps {
  content: string;
}

export function RichMessageText({ content }: RichMessageTextProps) {
  // Split code blocks ```...```
  const blockParts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="text-[14.5px] leading-relaxed text-[#E6E8EC] break-words whitespace-pre-wrap">
      {blockParts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```') && part.length >= 6) {
          const code = part.slice(3, -3).replace(/^\n/, '');
          return (
            <pre
              key={idx}
              className="my-1.5 p-3 rounded-lg bg-[#090B0E] border border-white/[0.08] font-mono text-xs text-[#E5E7EB] overflow-x-auto"
            >
              <code>{code}</code>
            </pre>
          );
        }

        // Inline tokens: `code`, **bold**, *italic*, https://...
        const inlineRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|https?:\/\/[^\s<]+)/g;
        const segments = part.split(inlineRegex);

        return (
          <React.Fragment key={idx}>
            {segments.map((seg, sIdx) => {
              if (!seg) return null;
              if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
                return (
                  <code
                    key={sIdx}
                    className="px-1.5 py-0.5 mx-0.5 rounded bg-white/[0.08] font-mono text-[12.5px] text-[#FDBA74]"
                  >
                    {seg.slice(1, -1)}
                  </code>
                );
              }
              if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
                return (
                  <strong key={sIdx} className="font-semibold text-white">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
                return (
                  <em key={sIdx} className="italic text-[#D1D5DB]">
                    {seg.slice(1, -1)}
                  </em>
                );
              }
              if (/^https?:\/\//.test(seg)) {
                return (
                  <a
                    key={sIdx}
                    href={seg}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FB923C] hover:underline break-all"
                  >
                    {seg}
                  </a>
                );
              }
              return <React.Fragment key={sIdx}>{seg}</React.Fragment>;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}
