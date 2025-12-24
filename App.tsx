import React, { useState, useCallback } from 'react';
import { Upload, FileText, Download, Loader2, Image as ImageIcon, Wand2 } from 'lucide-react';
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType } from 'docx';
import FileSaver from 'file-saver';
import { extractContentFromImage } from './services/gemini';
import { convertToBamini } from './services/bamini';
import Editor from './components/Editor';
import { ProcessedImage, ExtractedBlock, ContentType } from './types';

export default function App() {
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [useBamini, setUseBamini] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'editor'>('upload');

  // Handle File Upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      // Fix: Explicitly type 'file' as File to avoid 'unknown' inference error
      const newFiles = Array.from(e.target.files).map((file: File) => ({
        id: crypto.randomUUID(),
        originalFile: file,
        previewUrl: URL.createObjectURL(file),
        status: 'pending' as const,
        blocks: []
      }));
      setImages(prev => [...prev, ...newFiles]);
    }
  };

  // Process Images with Gemini
  const processImages = async () => {
    setIsProcessing(true);
    setActiveTab('editor'); // Switch to editor view to show progress
    
    const newImages = [...images];
    
    for (let i = 0; i < newImages.length; i++) {
      const img = newImages[i];
      if (img.status === 'completed') continue;

      try {
        newImages[i] = { ...img, status: 'processing' };
        setImages([...newImages]);

        const base64 = await fileToBase64(img.originalFile);
        const base64Data = base64.split(',')[1];
        const extractedBlocks = await extractContentFromImage(base64Data, img.originalFile.type);
        
        newImages[i] = { 
          ...img, 
          status: 'completed', 
          blocks: extractedBlocks 
        };
        setImages([...newImages]);

      } catch (error) {
        console.error(error);
        newImages[i] = { 
          ...img, 
          status: 'error', 
          errorMessage: 'Failed to extract content.' 
        };
        setImages([...newImages]);
      }
    }
    
    setIsProcessing(false);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  // Combine all blocks from all images into a single linear flow for the editor
  const getAllBlocks = useCallback(() => {
    return images.flatMap(img => img.blocks);
  }, [images]);

  // Update blocks across the image data structure
  const handleEditorUpdate = (updatedBlocks: ExtractedBlock[]) => {
    // This is tricky because blocks come from different images.
    // For simplicity in this demo, we'll maintain a "virtual" extracted document.
    // However, to keep it sync'd with images, we should map back.
    // BETTER APPROACH: Just store a global "documentBlocks" state that is populated after processing.
    // Let's refactor slightly to separate "Sources" from "Document Content".
  };
  
  // Refactored State for Document Content
  const [documentBlocks, setDocumentBlocks] = useState<ExtractedBlock[]>([]);

  // Update document blocks when processing finishes
  React.useEffect(() => {
    const freshBlocks = images
      .filter(img => img.status === 'completed')
      .flatMap(img => img.blocks);
    
    // Only append new blocks if we have more than before (simple check)
    // In a real app, we'd manage this more carefully to avoid overwriting edits.
    // For now, we allow the user to click "Import to Editor" explicitly or auto-append unique IDs.
    
    // We will just use a separate effect that appends ONLY newly processed blocks
  }, [images]); // This logic is flawed if we edit. 
  
  // Better: When an image finishes processing, we append its blocks to the main list.
  const handleProcessFinish = (processedImg: ProcessedImage) => {
     setDocumentBlocks(prev => [...prev, ...processedImg.blocks]);
  };
  
  // Custom processor wrapper to handle the state update correctly
  const processImagesWrapper = async () => {
    setIsProcessing(true);
    
    // Switch tab immediately
    setActiveTab('editor');

    const newImages = [...images];
    for (let i = 0; i < newImages.length; i++) {
      if (newImages[i].status === 'completed') continue;

      try {
        newImages[i].status = 'processing';
        setImages([...newImages]);

        const base64 = await fileToBase64(newImages[i].originalFile);
        const extracted = await extractContentFromImage(base64.split(',')[1], newImages[i].originalFile.type);
        
        newImages[i].status = 'completed';
        newImages[i].blocks = extracted;
        setImages([...newImages]);
        
        // Append to main editor
        setDocumentBlocks(prev => [...prev, ...extracted]);

      } catch (err) {
        newImages[i].status = 'error';
        setImages([...newImages]);
      }
    }
    setIsProcessing(false);
  };

  const handleDownload = async () => {
    const docChildren: (Paragraph | Table)[] = [];

    for (const block of documentBlocks) {
      if (block.type === ContentType.TEXT && block.text) {
        const textContent = useBamini ? convertToBamini(block.text) : block.text;
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: textContent,
                font: useBamini ? "Bamini" : undefined, // Set font family
                size: 24, // 12pt
              }),
            ],
            spacing: { after: 200 },
          })
        );
      } else if (block.type === ContentType.TABLE && block.table) {
        const rows = block.table.rows.map(row => 
          new TableRow({
            children: row.map(cellText => 
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: useBamini ? convertToBamini(cellText) : cellText,
                        font: useBamini ? "Bamini" : undefined,
                        size: 24,
                      })
                    ]
                  })
                ],
                width: {
                  size: 100 / row.length,
                  type: WidthType.PERCENTAGE,
                },
              })
            )
          })
        );
        docChildren.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
        docChildren.push(new Paragraph({ text: "" })); // Spacer
      }
    }

    const doc = new Document({
      sections: [{
        properties: {},
        children: docChildren,
      }],
    });

    const blob = await Packer.toBlob(doc);
    FileSaver.saveAs(blob, "converted_document.docx");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
             <div className="bg-blue-600 p-2 rounded-lg">
                <FileText className="text-white" size={24} />
             </div>
             <div>
               <h1 className="text-lg font-bold text-slate-900 leading-tight">Bamini OCR</h1>
               <p className="text-xs text-slate-500">Image to Word with Tamil Support</p>
             </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              className={`text-sm font-medium px-3 py-2 rounded transition-colors ${activeTab === 'upload' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
              onClick={() => setActiveTab('upload')}
            >
              Upload ({images.length})
            </button>
             <button 
              className={`text-sm font-medium px-3 py-2 rounded transition-colors ${activeTab === 'editor' ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
              onClick={() => setActiveTab('editor')}
            >
              Edit & Download
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-6">
        
        {activeTab === 'upload' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
             <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center mb-8">
                <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Upload className="text-blue-600" size={32} />
                </div>
                <h2 className="text-xl font-semibold mb-2">Upload Images</h2>
                <p className="text-slate-500 mb-6 max-w-md mx-auto">Select images containing text or tables (English or Tamil). We'll extract the content for you to edit.</p>
                
                <label className="inline-flex items-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-lg font-medium hover:bg-slate-800 transition-colors cursor-pointer">
                  <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileUpload} />
                  <ImageIcon size={20} />
                  Select Files
                </label>
             </div>

             {images.length > 0 && (
               <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                 {images.map((img) => (
                   <div key={img.id} className="group relative aspect-[3/4] bg-slate-200 rounded-lg overflow-hidden border border-slate-300">
                     <img src={img.previewUrl} alt="preview" className="w-full h-full object-cover" />
                     <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                     {img.status === 'completed' && (
                       <div className="absolute top-2 right-2 bg-green-500 text-white p-1 rounded-full shadow-sm">
                         <FileText size={14} />
                       </div>
                     )}
                     <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur text-xs p-2 truncate font-medium">
                       {img.originalFile.name}
                     </div>
                   </div>
                 ))}
                 
                 <button 
                    onClick={processImagesWrapper}
                    disabled={isProcessing || images.every(i => i.status === 'completed')}
                    className="aspect-[3/4] flex flex-col items-center justify-center gap-3 border-2 border-dashed border-blue-200 rounded-lg bg-blue-50/50 hover:bg-blue-50 transition-colors text-blue-600 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                    {isProcessing ? (
                      <>
                        <Loader2 className="animate-spin" size={24} />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 size={24} />
                        <span>Extract Text</span>
                      </>
                    )}
                 </button>
               </div>
             )}
          </div>
        )}

        {activeTab === 'editor' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col md:flex-row gap-6">
            {/* Sidebar Controls */}
            <div className="w-full md:w-64 flex-shrink-0 space-y-4">
               <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm sticky top-24">
                  <h3 className="font-semibold text-slate-800 mb-4">Export Options</h3>
                  
                  <div className="flex items-center gap-3 mb-6 p-2 bg-slate-50 rounded border border-slate-100">
                    <div className={`w-10 h-6 rounded-full p-1 cursor-pointer transition-colors ${useBamini ? 'bg-blue-600' : 'bg-slate-300'}`} onClick={() => setUseBamini(!useBamini)}>
                      <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform ${useBamini ? 'translate-x-4' : ''}`} />
                    </div>
                    <span className="text-sm font-medium text-slate-700">Use Bamini Font</span>
                  </div>

                  <button 
                    onClick={handleDownload}
                    disabled={documentBlocks.length === 0}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow"
                  >
                    <Download size={18} />
                    Download .docx
                  </button>
                  
                  <div className="mt-4 text-xs text-slate-400 leading-relaxed">
                    <p>Make sure you have the <strong>Bamini</strong> font installed on your system to view the extracted Tamil text correctly in Word if you enable the Bamini option.</p>
                  </div>
               </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1">
               <div className="bg-white min-h-[500px] p-8 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-slate-800">Document Content</h2>
                    <span className="text-sm text-slate-400">{documentBlocks.length} blocks</span>
                  </div>
                  
                  <Editor blocks={documentBlocks} onUpdate={setDocumentBlocks} />
               </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}