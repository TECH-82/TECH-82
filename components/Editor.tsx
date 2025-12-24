import React, { useState } from 'react';
import { ExtractedBlock, ContentType } from '../types';
import { Trash2, GripVertical, Plus } from 'lucide-react';

interface EditorProps {
  blocks: ExtractedBlock[];
  onUpdate: (blocks: ExtractedBlock[]) => void;
}

const Editor: React.FC<EditorProps> = ({ blocks, onUpdate }) => {

  const handleTextChange = (id: string, newText: string) => {
    const newBlocks = blocks.map(b => b.id === id ? { ...b, text: newText } : b);
    onUpdate(newBlocks);
  };

  const handleTableCellChange = (blockId: string, rowIndex: number, cellIndex: number, newVal: string) => {
    const newBlocks = blocks.map(b => {
      if (b.id === blockId && b.table?.rows) {
        const newRows = [...b.table.rows];
        newRows[rowIndex] = [...newRows[rowIndex]];
        newRows[rowIndex][cellIndex] = newVal;
        return { ...b, table: { ...b.table, rows: newRows } };
      }
      return b;
    });
    onUpdate(newBlocks);
  };

  const deleteBlock = (id: string) => {
    onUpdate(blocks.filter(b => b.id !== id));
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === blocks.length - 1)) return;
    const newBlocks = [...blocks];
    const temp = newBlocks[index];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    newBlocks[index] = newBlocks[targetIndex];
    newBlocks[targetIndex] = temp;
    onUpdate(newBlocks);
  };

  const addRow = (blockId: string) => {
    const newBlocks = blocks.map(b => {
      if (b.id === blockId && b.table?.rows) {
        const colCount = b.table.rows[0]?.length || 1;
        const newRow = Array(colCount).fill('');
        return { ...b, table: { ...b.table, rows: [...b.table.rows, newRow] } };
      }
      return b;
    });
    onUpdate(newBlocks);
  };
  
  const removeRow = (blockId: string, rowIndex: number) => {
     const newBlocks = blocks.map(b => {
      if (b.id === blockId && b.table?.rows) {
        const newRows = b.table.rows.filter((_, idx) => idx !== rowIndex);
        return { ...b, table: { ...b.table, rows: newRows } };
      }
      return b;
    });
    onUpdate(newBlocks);
  };

  return (
    <div className="space-y-6">
      {blocks.map((block, index) => (
        <div key={block.id} className="relative group bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-all">
          
          {/* Block Controls */}
          <div className="absolute top-2 right-2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white p-1 rounded border shadow-sm z-10">
             <button onClick={() => moveBlock(index, 'up')} disabled={index === 0} className="p-1 hover:bg-slate-100 rounded text-slate-500 disabled:opacity-30">↑</button>
             <button onClick={() => moveBlock(index, 'down')} disabled={index === blocks.length - 1} className="p-1 hover:bg-slate-100 rounded text-slate-500 disabled:opacity-30">↓</button>
             <button onClick={() => deleteBlock(block.id)} className="p-1 hover:bg-red-50 rounded text-red-500"><Trash2 size={16}/></button>
          </div>

          <div className="flex gap-3">
             <div className="pt-2 text-slate-300 cursor-grab active:cursor-grabbing">
                <GripVertical size={20} />
             </div>

             <div className="flex-1 overflow-x-auto">
                {block.type === ContentType.TEXT && (
                  <textarea
                    className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-y min-h-[100px] text-lg font-sans leading-relaxed"
                    value={block.text || ''}
                    onChange={(e) => handleTextChange(block.id, e.target.value)}
                    placeholder="Enter text here..."
                  />
                )}

                {block.type === ContentType.TABLE && block.table && (
                  <div className="space-y-2">
                    <table className="w-full border-collapse border border-slate-300">
                      <tbody>
                        {block.table.rows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex} className="border border-slate-300 p-0 min-w-[100px]">
                                <input
                                  type="text"
                                  className="w-full h-full p-2 outline-none focus:bg-blue-50"
                                  value={cell}
                                  onChange={(e) => handleTableCellChange(block.id, rowIndex, cellIndex, e.target.value)}
                                />
                              </td>
                            ))}
                            <td className="w-8 border-none p-1">
                                <button onClick={() => removeRow(block.id, rowIndex)} className="text-red-300 hover:text-red-500"><Trash2 size={14}/></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <button 
                      onClick={() => addRow(block.id)}
                      className="text-sm flex items-center gap-1 text-blue-600 hover:text-blue-700 font-medium px-2 py-1 rounded hover:bg-blue-50"
                    >
                      <Plus size={14} /> Add Row
                    </button>
                  </div>
                )}
             </div>
          </div>
        </div>
      ))}
      
      {blocks.length === 0 && (
        <div className="text-center py-10 text-slate-400 border-2 border-dashed border-slate-200 rounded-lg">
           No content extracted yet. Upload images to begin.
        </div>
      )}
    </div>
  );
};

export default Editor;