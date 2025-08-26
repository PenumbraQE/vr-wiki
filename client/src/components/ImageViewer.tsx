import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Download, 
  Palette,
  Eye,
  EyeOff,
  RotateCw,
  Move,
  Maximize2,
  X
} from 'lucide-react';

interface ImageViewerProps {
  isOpen: boolean;
  onClose: () => void;
  image: {
    src: string;
    alt: string;
    label: string;
    category: string;
    filename: string;
  };
  sectionTitle: string;
  scrapCode?: string;
}

interface FilterState {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  gamma: number;
  sharpness: number;
}

const defaultFilters: FilterState = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  gamma: 100,
  sharpness: 100
};

export function ImageViewer({ isOpen, onClose, image, sectionTitle, scrapCode }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setFilters(defaultFilters);
    }
  }, [isOpen]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.25, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.25));
  const handleRotateLeft = () => setRotation(prev => prev - 90);
  const handleRotateRight = () => setRotation(prev => prev + 90);
  const handleResetView = () => {
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  };

  const handleResetFilters = () => setFilters(defaultFilters);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) { // Left click only
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom(prev => Math.max(0.25, Math.min(5, prev + delta)));
  };

  const handleDownload = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;
    
    if (!img || !ctx) return;

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    // Apply filters to canvas
    ctx.filter = getFilterString();
    ctx.drawImage(img, 0, 0);

    // Download the filtered image
    const link = document.createElement('a');
    link.download = `${image.filename}_filtered.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  const getFilterString = () => {
    const { brightness, contrast, saturation, hue, gamma, sharpness } = filters;
    return [
      `brightness(${brightness}%)`,
      `contrast(${contrast}%)`,
      `saturate(${saturation}%)`,
      `hue-rotate(${hue}deg)`,
      `opacity(${gamma / 100})`,
      sharpness !== 100 ? `blur(${(100 - sharpness) / 20}px)` : ''
    ].filter(Boolean).join(' ');
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const getCategoryColor = (category: string) => {
    const colors = {
      'ACCEPT': 'bg-green-100 text-green-800 border-green-300',
      'REJECT': 'bg-red-100 text-red-800 border-red-300',
      'STANDARD': 'bg-blue-100 text-blue-800 border-blue-300',
      'EXAMPLE': 'bg-purple-100 text-purple-800 border-purple-300'
    };
    return colors[category?.toUpperCase() as keyof typeof colors] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-7xl h-[95vh] p-0 overflow-hidden">
        <div ref={containerRef} className="h-full flex flex-col bg-gray-50 dark:bg-gray-900">
          {/* Header */}
          <DialogHeader className="p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <DialogTitle className="text-lg font-semibold">
                  {sectionTitle}
                </DialogTitle>
                {scrapCode && (
                  <Badge variant="outline" className="font-mono">
                    {scrapCode}
                  </Badge>
                )}
                <Badge className={getCategoryColor(image.category)}>
                  {image.category}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={toggleFullscreen}
                  title="Toggle fullscreen"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={onClose}
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 flex">
            {/* Image Display Area */}
            <div 
              className="flex-1 relative overflow-hidden cursor-move bg-white dark:bg-gray-900"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <img
                  ref={imageRef}
                  src={image.src}
                  alt={image.alt}
                  className="max-w-none transition-transform duration-75"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg) translate(${position.x / zoom}px, ${position.y / zoom}px)`,
                    filter: getFilterString(),
                    cursor: isDragging ? 'grabbing' : 'grab'
                  }}
                  draggable={false}
                />
              </div>

              {/* Zoom indicator */}
              <div className="absolute top-4 left-4 bg-black/70 text-white px-3 py-1 rounded-lg text-sm font-mono">
                {Math.round(zoom * 100)}%
              </div>

              {/* Image info */}
              <div className="absolute bottom-4 left-4 bg-black/70 text-white px-3 py-2 rounded-lg text-sm">
                <div className="font-semibold">{image.label}</div>
                <div className="text-xs opacity-75">{image.filename}</div>
              </div>
            </div>

            {/* Control Panel */}
            <div className="w-80 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col">
              {/* View Controls */}
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  View Controls
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleZoomOut}>
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <div className="flex-1 text-center text-sm font-mono">
                      {Math.round(zoom * 100)}%
                    </div>
                    <Button variant="outline" size="sm" onClick={handleZoomIn}>
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleRotateLeft}>
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                    <div className="flex-1 text-center text-sm">
                      {rotation}°
                    </div>
                    <Button variant="outline" size="sm" onClick={handleRotateRight}>
                      <RotateCw className="h-4 w-4" />
                    </Button>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleResetView} className="w-full">
                    <Move className="h-4 w-4 mr-2" />
                    Reset View
                  </Button>
                </div>
              </div>

              {/* Color Filters */}
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    Color Filters
                  </h3>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setShowFilters(!showFilters)}
                  >
                    {showFilters ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                
                {showFilters && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Brightness</span>
                        <span>{filters.brightness}%</span>
                      </div>
                      <Slider
                        value={[filters.brightness]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, brightness: value }))}
                        min={0}
                        max={200}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Contrast</span>
                        <span>{filters.contrast}%</span>
                      </div>
                      <Slider
                        value={[filters.contrast]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, contrast: value }))}
                        min={0}
                        max={200}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Saturation</span>
                        <span>{filters.saturation}%</span>
                      </div>
                      <Slider
                        value={[filters.saturation]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, saturation: value }))}
                        min={0}
                        max={200}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Hue</span>
                        <span>{filters.hue}°</span>
                      </div>
                      <Slider
                        value={[filters.hue]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, hue: value }))}
                        min={-180}
                        max={180}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Gamma</span>
                        <span>{filters.gamma}%</span>
                      </div>
                      <Slider
                        value={[filters.gamma]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, gamma: value }))}
                        min={10}
                        max={200}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>Sharpness</span>
                        <span>{filters.sharpness}%</span>
                      </div>
                      <Slider
                        value={[filters.sharpness]}
                        onValueChange={([value]) => setFilters(prev => ({ ...prev, sharpness: value }))}
                        min={0}
                        max={200}
                        step={5}
                        className="w-full"
                      />
                    </div>
                    
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={handleResetFilters}
                      className="w-full"
                    >
                      Reset Filters
                    </Button>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="p-4">
                <h3 className="font-semibold text-sm mb-3">Actions</h3>
                <div className="space-y-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleDownload}
                    className="w-full"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Filtered
                  </Button>
                </div>
              </div>

              {/* Image Details */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-700 mt-auto">
                <h3 className="font-semibold text-sm mb-3">Details</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Category:</span>
                    <Badge className={`ml-2 ${getCategoryColor(image.category)}`}>
                      {image.category}
                    </Badge>
                  </div>
                  <div>
                    <span className="font-medium">Filename:</span>
                    <span className="ml-2 font-mono text-xs">{image.filename}</span>
                  </div>
                  <div>
                    <span className="font-medium">Alt Text:</span>
                    <span className="ml-2 text-xs">{image.alt}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}