import React from 'react';
import { GitBranch } from 'lucide-react';
import type { ASTNodeSummary } from '../types';

function NodeRow({ node, depth = 0 }: { node: ASTNodeSummary; depth?: number }) {
  return (
    <div style={{ marginLeft: depth * 14 }} className="border-l border-slate-200 dark:border-slate-700 pl-3 py-1">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-mono font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-1.5 py-0.5 rounded">
          {node.type}
        </span>
        {node.line !== null && node.line !== undefined && (
          <span className="text-[11px] font-mono text-slate-400">L{node.line}</span>
        )}
        {node.detail && (
          <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[260px]">
            {node.detail}
          </span>
        )}
      </div>
      {node.children?.map((child, idx) => (
        <NodeRow key={`${child.type}-${idx}`} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export function ASTTreeViewer({ astTree }: { astTree: ASTNodeSummary | null | undefined }) {
  if (!astTree) {
    return <p className="text-xs text-slate-500">No AST tree available.</p>;
  }
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1628] p-3 max-h-64 overflow-y-auto">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900 dark:text-slate-200 mb-2">
        <GitBranch className="h-3.5 w-3.5 text-teal-600" />
        Parsed Abstract Syntax Tree
      </div>
      <NodeRow node={astTree} />
    </div>
  );
}
