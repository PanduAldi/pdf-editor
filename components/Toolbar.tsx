import React, { useRef } from 'react';
import { Type, Image as ImageIcon, Download, ZoomIn, ZoomOut, Trash2, Upload } from 'lucide-react';

interface ToolbarProps {
  onAddText: () => void;
  onAddImage: (file: File) => void;
  onDownload: () => void;
  scale: number;
  setScale: (s: number) => void;
  onDelete: () => void;
  canDelete: boolean;
  isProcessing: boolean;
  onUploadNew: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  onAddText,
  onAddImage,
  onDownload,
  scale,
  setScale,
  onDelete,
  canDelete,
  isProcessing,
  onUploadNew
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handlePdfClick = () => {
    pdfInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onAddImage(e.target.files[0]);
      e.target.value = ''; // Reset
    }
  };

  return (
    <div className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 z-20">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
           <button 
             onClick={onAddText}
             className="flex items-center gap-2 px-3 py-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-sm font-medium text-gray-700"
           >
             <Type size={18} />
             <span>Add Text</span>
           </button>
           <button 
             onClick={handleImageClick}
             className="flex items-center gap-2 px-3 py-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-sm font-medium text-gray-700"
           >
             <ImageIcon size={18} />
             <span>Add Image</span>
           </button>
           <input 
             type="file" 
             ref={fileInputRef} 
             onChange={handleFileChange}
             className="hidden" 
             accept="image/png, image/jpeg, image/jpg"
           />
        </div>
        
        <div className="w-px h-8 bg-gray-300 mx-2"></div>

        <button 
            onClick={onDelete}
            disabled={!canDelete}
            className={`p-2 rounded-md transition-colors ${canDelete ? 'text-red-500 hover:bg-red-50' : 'text-gray-300 cursor-not-allowed'}`}
            title="Delete Selected"
        >
            <Trash2 size={20} />
        </button>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center bg-gray-100 rounded-lg p-1">
          <button 
            onClick={() => setScale(Math.max(0.5, scale - 0.1))}
            className="p-2 hover:bg-white rounded-md transition-all text-gray-600"
          >
            <ZoomOut size={18} />
          </button>
          <span className="w-12 text-center text-sm font-medium text-gray-600">{Math.round(scale * 100)}%</span>
          <button 
            onClick={() => setScale(Math.min(2.0, scale + 0.1))}
            className="p-2 hover:bg-white rounded-md transition-all text-gray-600"
          >
            <ZoomIn size={18} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Upload New Button */}
          <input 
            type="file" 
            ref={pdfInputRef} 
            onChange={onUploadNew}
            className="hidden" 
            accept="application/pdf"
          />
          <button 
            onClick={handlePdfClick}
            className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors shadow-sm"
          >
            <Upload size={18} />
            <span>Upload New</span>
          </button>

          {/* Export Button */}
          <button 
            onClick={onDownload}
            disabled={isProcessing}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-wait"
          >
            {isProcessing ? (
               <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <Download size={18} />
            )}
            <span>Export PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};