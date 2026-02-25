import React, { useState, useEffect, useCallback } from 'react';
import { Upload, FileText, AlertCircle, Plus } from 'lucide-react';
import { PDFPage } from './components/PDFPage';
import { Toolbar } from './components/Toolbar';
import { renderPDFPages, saveModifiedPDF } from './services/pdfService';
import { EditorElement, ElementType, ImageElement, PDFPageInfo, PDFState, TextElement } from './types';

const App: React.FC = () => {
  const [state, setState] = useState<PDFState>({
    file: null,
    pages: [],
    elements: [],
    selectedElementId: null,
    scale: 1,
    isProcessing: false,
  });

  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf') return;

    setState(prev => ({ ...prev, isProcessing: true, file }));
    setError(null);

    try {
      const pages = await renderPDFPages(file);
      setState(prev => ({ 
        ...prev, 
        pages, 
        isProcessing: false,
        elements: [] // Reset elements on new file
      }));
    } catch (err) {
      console.error(err);
      setError("Failed to parse PDF. Please try another file.");
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  // Helper to find which page is currently centered in viewport
  const getVisiblePageCenter = (): { pageIndex: number, y: number } => {
    const viewportMiddle = window.innerHeight / 2;
    let bestPageIndex = 0;
    let bestY = 50; // Default fallback

    for (let i = 0; i < state.pages.length; i++) {
      const pageEl = document.getElementById(`page-${i}`);
      if (!pageEl) continue;

      const rect = pageEl.getBoundingClientRect();
      
      // Check if this page overlaps with the middle of the screen
      // Or if we are scrolling past it, we pick the most relevant one
      if (rect.top < viewportMiddle && rect.bottom > viewportMiddle) {
        bestPageIndex = i;
        // Calculate Y relative to the top of the page element
        // We divide by scale because internal coords are unscaled
        bestY = (viewportMiddle - rect.top) / state.scale;
        
        // Clamp Y to be inside the page
        bestY = Math.max(10, Math.min(bestY, (state.pages[i].height - 50)));
        return { pageIndex: bestPageIndex, y: bestY };
      }
    }

    // Fallback: If no page is exactly in middle (e.g. gaps), find first visible
    for (let i = 0; i < state.pages.length; i++) {
        const pageEl = document.getElementById(`page-${i}`);
        if (!pageEl) continue;
        const rect = pageEl.getBoundingClientRect();
        if (rect.bottom > 150 && rect.top < window.innerHeight) {
            bestPageIndex = i;
            // Place it near the top of the visible part of this page
            const visibleTop = Math.max(rect.top, 150); // 150 is approx header height
            bestY = (visibleTop - rect.top + 100) / state.scale;
            return { pageIndex: bestPageIndex, y: bestY };
        }
    }

    return { pageIndex: 0, y: 50 };
  };

  const addText = () => {
    if (state.pages.length === 0) return;

    const { pageIndex, y } = getVisiblePageCenter();

    const newText: TextElement = {
      id: crypto.randomUUID(),
      type: ElementType.TEXT,
      x: 50, // Keep fixed horizontal starting point
      y: y,
      pageIndex: pageIndex,
      content: 'Double click to edit',
      fontSize: 16,
      color: '#000000',
      fontFamily: 'Helvetica',
    };

    setState(prev => ({
      ...prev,
      elements: [...prev.elements, newText],
      selectedElementId: newText.id,
    }));
  };

  const addImage = (file: File) => {
    if (state.pages.length === 0) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const { pageIndex, y } = getVisiblePageCenter();
      
      const newImage: ImageElement = {
        id: crypto.randomUUID(),
        type: ElementType.IMAGE,
        x: 50,
        y: y,
        pageIndex: pageIndex,
        src: e.target?.result as string,
        file: file,
        width: 150,
        height: 150,
      };

      setState(prev => ({
        ...prev,
        elements: [...prev.elements, newImage],
        selectedElementId: newImage.id,
      }));
    };
    reader.readAsDataURL(file);
  };

  // Memoized to prevent frequent re-renders/effect re-runs in children during drag
  const updateElement = useCallback((id: string, updates: Partial<EditorElement>) => {
    setState(prev => ({
      ...prev,
      elements: prev.elements.map(el => el.id === id ? { ...el, ...updates } as EditorElement : el),
    }));
  }, []);

  const deleteSelected = () => {
    if (!state.selectedElementId) return;
    setState(prev => ({
      ...prev,
      elements: prev.elements.filter(el => el.id !== prev.selectedElementId),
      selectedElementId: null,
    }));
  };

  const deleteElement = (id: string) => {
    setState(prev => ({
      ...prev,
      elements: prev.elements.filter(el => el.id !== id),
      selectedElementId: prev.selectedElementId === id ? null : prev.selectedElementId,
    }));
  };

  const handleDownload = async () => {
    if (!state.file) return;
    setState(prev => ({ ...prev, isProcessing: true }));

    try {
      const modifiedPdfBytes = await saveModifiedPDF(state.file, state.elements, state.pages);
      const blob = new Blob([modifiedPdfBytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `edited_${state.file.name}`;
      link.click();
    } catch (err) {
      console.error(err);
      setError("Failed to save PDF.");
    } finally {
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  // Keyboard shortcut for delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        // Only delete if not editing text
        if (document.activeElement?.tagName !== 'TEXTAREA') {
          deleteSelected();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.selectedElementId]);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      
      {/* Fixed Header Section (Nav + Toolbar) */}
      <div className="sticky top-0 z-50 bg-white shadow-sm">
        <nav className="border-b border-gray-200 px-6 py-3 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <FileText className="text-white" size={20} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-gray-800">Free PDF Editor</h1>
          </div>
          <div className="text-sm text-gray-500">
            Professional Editor
          </div>
        </nav>

        {state.file && (
          <Toolbar 
            onAddText={addText}
            onAddImage={addImage}
            onDownload={handleDownload}
            scale={state.scale}
            setScale={(s) => setState(prev => ({ ...prev, scale: s }))}
            onDelete={deleteSelected}
            canDelete={!!state.selectedElementId}
            isProcessing={state.isProcessing}
            onUploadNew={handleFileUpload}
          />
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative">
        
        {state.file ? (
          <div className="bg-gray-100 p-8 flex justify-center min-h-[calc(100vh-130px)]">
            <div className="flex flex-col items-center pb-20">
              {state.pages.map((page, index) => (
                <PDFPage
                  key={index}
                  pageIndex={index}
                  imageSrc={page.imageSrc}
                  width={page.width}
                  height={page.height}
                  scale={state.scale}
                  elements={state.elements.filter(el => el.pageIndex === index)}
                  selectedId={state.selectedElementId}
                  onSelect={(id) => setState(prev => ({ ...prev, selectedElementId: id }))}
                  onUpdateElement={updateElement}
                  onDelete={deleteElement}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 min-h-[calc(100vh-64px)]">
             <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-10 text-center border border-gray-100">
                <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Upload size={40} />
                </div>
                <h2 className="text-2xl font-bold text-gray-800 mb-2">Upload your PDF</h2>
                <p className="text-gray-500 mb-8">Drag and drop or browse to start editing.</p>
                
                <label className="relative inline-flex items-center justify-center cursor-pointer overflow-hidden group">
                  <input 
                    type="file" 
                    onChange={handleFileUpload} 
                    accept="application/pdf"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <span className="relative px-8 py-3 bg-blue-600 text-white font-medium rounded-lg group-hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200">
                    Select PDF File
                  </span>
                </label>
                
                {state.isProcessing && (
                  <div className="mt-6 flex items-center justify-center gap-2 text-blue-600">
                    <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></span>
                    <span className="text-sm font-medium">Processing document...</span>
                  </div>
                )}
                
                {error && (
                   <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-lg flex items-center gap-2 text-sm text-left">
                      <AlertCircle size={20} className="shrink-0" />
                      {error}
                   </div>
                )}
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;