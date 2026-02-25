import React, { useRef, useState, useEffect } from 'react';
import { EditorElement, ElementType, TextElement, ImageElement } from '../types';
import { X, Trash2 } from 'lucide-react';

interface PDFPageProps {
  pageIndex: number;
  imageSrc: string;
  width: number;
  height: number;
  elements: EditorElement[];
  scale: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<EditorElement>) => void;
  onDelete: (id: string) => void;
}

export const PDFPage: React.FC<PDFPageProps> = ({
  pageIndex,
  imageSrc,
  width,
  height,
  elements,
  scale,
  selectedId,
  onSelect,
  onUpdateElement,
  onDelete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Interaction state (Dragging or Resizing)
  const [interactionState, setInteractionState] = useState<{
    type: 'MOVE' | 'RESIZE';
    id: string;
    startX: number;
    startY: number;
    initialX: number;     // For MOVE
    initialY: number;     // For MOVE
    initialWidth: number; // For RESIZE
    initialHeight: number;// For RESIZE
  } | null>(null);

  // Handle Start Moving (Drag)
  const handleMouseDown = (e: React.MouseEvent, id: string, eleX: number, eleY: number) => {
    e.stopPropagation(); // Stop mousedown propagation
    if (e.button !== 0) return; // Only left click

    onSelect(id);
    setInteractionState({
      type: 'MOVE',
      id,
      startX: e.clientX,
      startY: e.clientY,
      initialX: eleX,
      initialY: eleY,
      initialWidth: 0,
      initialHeight: 0,
    });
  };

  // Handle Start Resizing
  const handleResizeStart = (e: React.MouseEvent, id: string, currentWidth: number, currentHeight: number) => {
    e.stopPropagation(); // Stop bubbling to prevent Move/Drag
    e.preventDefault();  // Prevent default selection
    
    setInteractionState({
      type: 'RESIZE',
      id,
      startX: e.clientX,
      startY: e.clientY,
      initialX: 0,
      initialY: 0,
      initialWidth: currentWidth,
      initialHeight: currentHeight,
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!interactionState) return;
      e.preventDefault();

      const deltaX = (e.clientX - interactionState.startX) / scale;
      const deltaY = (e.clientY - interactionState.startY) / scale;

      if (interactionState.type === 'MOVE') {
        onUpdateElement(interactionState.id, {
          x: interactionState.initialX + deltaX,
          y: interactionState.initialY + deltaY,
        });
      } else if (interactionState.type === 'RESIZE') {
        // Enforce minimum size of 20px
        const newWidth = Math.max(20, interactionState.initialWidth + deltaX);
        const newHeight = Math.max(20, interactionState.initialHeight + deltaY);
        
        onUpdateElement(interactionState.id, {
          width: newWidth,
          height: newHeight,
        });
      }
    };

    const handleMouseUp = () => {
      setInteractionState(null);
    };

    if (interactionState) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [interactionState, scale, onUpdateElement]);

  const hasSelectedElement = elements.some(el => el.id === selectedId);

  return (
    <div 
      id={`page-${pageIndex}`}
      // Apply higher z-index if this page has the selected element to render it above subsequent pages
      className={`relative bg-white shadow-lg mb-8 mx-auto transition-transform duration-200 ease-out origin-top ${hasSelectedElement ? 'z-20' : 'z-0'}`}
      style={{ 
        width: width, 
        height: height,
        transform: `scale(${scale})`,
        marginBottom: `${height * (scale - 1) + 32}px`, // Adjust margin for scale
        marginRight: `${width * (scale - 1)}px` // Adjust margin to avoid overlap if needed, usually centered by parent flex
      }}
      ref={containerRef}
      onClick={() => onSelect(null)} // Deselect when clicking background
    >
      {/* PDF Background Image */}
      <img 
        src={imageSrc} 
        alt={`Page ${pageIndex + 1}`} 
        className="absolute top-0 left-0 w-full h-full pointer-events-none select-none z-0"
      />

      {/* Editor Elements */}
      {elements.map((el) => {
        const isSelected = selectedId === el.id;

        if (el.type === ElementType.TEXT) {
          const textEl = el as TextElement;
          return (
            <div
              key={el.id}
              // Selected text gets z-30, unselected z-10
              className={`absolute cursor-move group hover:outline hover:outline-1 hover:outline-blue-300 ${isSelected ? 'z-30 outline outline-2 outline-blue-500' : 'z-10'}`}
              style={{
                left: `${textEl.x}px`,
                top: `${textEl.y}px`,
              }}
              onMouseDown={(e) => handleMouseDown(e, el.id, el.x, el.y)}
              onClick={(e) => e.stopPropagation()} // Prevent deselect on click/release
            >
              <textarea
                value={textEl.content}
                onChange={(e) => onUpdateElement(el.id, { content: e.target.value })}
                className="bg-transparent border-none outline-none resize-none overflow-hidden leading-none p-1"
                style={{
                  fontSize: `${textEl.fontSize}px`,
                  color: textEl.color,
                  fontFamily: 'Helvetica, Arial, sans-serif',
                  minWidth: '50px',
                  height: 'auto',
                }}
                rows={Math.max(1, textEl.content.split('\n').length)}
              />
              {isSelected && (
                <div className="absolute -top-10 -right-2 flex items-center gap-1 bg-white shadow-md rounded p-1 z-50 border border-gray-200">
                   <input 
                     type="color" 
                     value={textEl.color}
                     onChange={(e) => onUpdateElement(el.id, { color: e.target.value })}
                     className="w-5 h-5 cursor-pointer rounded overflow-hidden border border-gray-300"
                   />
                   <input 
                     type="number"
                     value={textEl.fontSize}
                     onChange={(e) => onUpdateElement(el.id, { fontSize: Number(e.target.value) })}
                     className="w-10 h-6 text-xs border rounded px-1"
                   />
                   <div className="w-px h-4 bg-gray-200 mx-1"></div>
                   <button 
                     onMouseDown={(e) => { e.stopPropagation(); onDelete(el.id); }}
                     className="p-1 hover:bg-red-50 text-red-500 rounded transition-colors"
                     title="Delete Element"
                   >
                     <Trash2 size={14} />
                   </button>
                </div>
              )}
            </div>
          );
        }

        if (el.type === ElementType.IMAGE) {
          const imgEl = el as ImageElement;
          const currentWidth = imgEl.width || 100;
          const currentHeight = imgEl.height || 100;

          return (
            <div
              key={el.id}
              // Selected image gets z-30 to sit above others, unselected z-10
              className={`absolute cursor-move ${isSelected ? 'z-30 ring-2 ring-blue-500' : 'z-10'}`}
              style={{
                left: `${imgEl.x}px`,
                top: `${imgEl.y}px`,
                width: currentWidth,
                height: currentHeight,
              }}
              onMouseDown={(e) => handleMouseDown(e, el.id, el.x, el.y)}
              onClick={(e) => e.stopPropagation()} // Prevent deselect on click/release
            >
              <img 
                src={imgEl.src} 
                className="w-full h-full object-contain pointer-events-none" 
                alt="Uploaded"
              />
               {isSelected && (
                 <>
                  {/* Delete Button */}
                  <div className="absolute -top-8 right-0 flex items-center bg-white shadow-md rounded p-1 z-50 border border-gray-200">
                     <button 
                       onMouseDown={(e) => { e.stopPropagation(); onDelete(el.id); }}
                       className="p-1 hover:bg-red-50 text-red-500 rounded transition-colors"
                       title="Delete Image"
                     >
                       <Trash2 size={14} />
                     </button>
                  </div>
                  
                  {/* Resize Handle - Large hit area for better usability */}
                  <div 
                    className="absolute -bottom-3 -right-3 w-10 h-10 flex items-center justify-center cursor-se-resize z-50 group/handle"
                    onMouseDown={(e) => handleResizeStart(e, el.id, currentWidth, currentHeight)}
                  >
                     <div className="w-5 h-5 bg-blue-500 rounded-full border-2 border-white shadow-sm group-hover/handle:scale-110 transition-transform"></div>
                  </div>
                 </>
               )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};