import React from 'react';
import Editor from '@monaco-editor/react';

interface CodeEditorProps {
  value: string;
  onChange: (val: string) => void;
  theme: 'light' | 'dark';
  height?: string;
}

export function CodeEditor({ value, onChange, theme, height = '100%' }: CodeEditorProps) {
  return (
    <Editor
      height={height}
      defaultLanguage="python"
      value={value}
      onChange={(val) => onChange(val ?? '')}
      theme={theme === 'dark' ? 'vs-dark' : 'light'}
      options={{
        minimap: { enabled: false },
        fontSize: 13.5,
        fontFamily: 'JetBrains Mono, monospace',
        lineNumbers: 'on',
        scrollBeyondLastLine: false,
        padding: { top: 14 },
        automaticLayout: true,
        tabSize: 4,
        insertSpaces: true,
      }}
    />
  );
}
