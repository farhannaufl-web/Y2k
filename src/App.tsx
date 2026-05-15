/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Upload, 
  Terminal, 
  Sparkles, 
  Download, 
  Play, 
  Pause, 
  RefreshCw,
  Image as ImageIcon,
  Video as VideoIcon,
  Settings2,
  Layers,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { AppState, TabType, INITIAL_SETTINGS, FilterSettings } from './types';

// ASCII character mapping ranges from dark to light
const ASCII_LEVELS = "@%#*+=-:. ";

export default function App() {
  const [state, setState] = useState<AppState>({
    file: null,
    mediaType: null,
    previewUrl: null,
    activeTab: 'ascii',
    settings: INITIAL_SETTINGS
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);

    const url = URL.createObjectURL(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';

    setState(prev => ({
      ...prev,
      file,
      mediaType: type,
      previewUrl: url
    }));
    
    // Reset video state if new file is video
    if (type === 'video') {
      setIsPlaying(false);
    }
  };

  const updateSetting = (key: keyof FilterSettings, value: number | string) => {
    setState(prev => ({
      ...prev,
      settings: { ...prev.settings, [key]: value }
    }));
  };

  const applyEffects = useCallback(() => {
    const sourceCanvas = sourceCanvasRef.current;
    const outputCanvas = outputCanvasRef.current;
    if (!sourceCanvas || !outputCanvas) return;

    const ctx = outputCanvas.getContext('2d', { willReadFrequently: true });
    const sCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !sCtx) return;

    const width = outputCanvas.width;
    const height = outputCanvas.height;
    
    // 1. Initial Source Draw with Pixalation (if > 1)
    const { 
      brightness, contrast, saturation, blur, noise, 
      pixelation, glitch, aberration, scanlines,
      asciiScale
    } = state.settings;

    ctx.clearRect(0, 0, width, height);

    if (pixelation > 1) {
      const pWidth = Math.max(1, Math.floor(width / pixelation));
      const pHeight = Math.max(1, Math.floor(height / pixelation));
      sCtx.drawImage(sourceCanvas, 0, 0, pWidth, pHeight);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCanvas, 0, 0, pWidth, pHeight, 0, 0, width, height);
    } else {
      ctx.drawImage(sourceCanvas, 0, 0, width, height);
    }

    // 2. Glitch Effect (Random horizontal shifts)
    if (glitch > 0 && Math.random() > (1 - glitch / 100)) {
      for (let i = 0; i < 5; i++) {
        const y = Math.random() * height;
        const h = Math.random() * 50;
        const xOffset = (Math.random() - 0.5) * glitch * 2;
        ctx.drawImage(outputCanvas, 0, y, width, h, xOffset, y, width, h);
      }
    }

    // 3. Chromatic Aberration
    if (aberration > 0) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tCtx = tempCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(outputCanvas, 0, 0);
        
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(tempCanvas, aberration, 0, width, height, 0, 0, width, height); // Red shift
        ctx.drawImage(tempCanvas, -aberration, 0, width, height, 0, 0, width, height); // Cyan shift
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // 4. Global Filters (Brightness, Contrast, etc.)
    // Note: We apply these last or via temporary data for better control
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${blur}px)`;
    ctx.drawImage(outputCanvas, 0, 0);
    ctx.filter = 'none';

    // 5. Noise
    if (noise > 0) {
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * noise * 2.55;
        data[i] = Math.min(255, Math.max(0, data[i] + n));
        data[i+1] = Math.min(255, Math.max(0, data[i+1] + n));
        data[i+2] = Math.min(255, Math.max(0, data[i+2] + n));
      }
      ctx.putImageData(imageData, 0, 0);
    }

    if (state.activeTab === 'ascii') {
      // ASCII logic
      const scale = asciiScale;
      const smallWidth = Math.floor(width / scale);
      const smallHeight = Math.floor(height / scale);
      
      // We need a pristine sample of the filtered imagery
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = smallWidth;
      sampleCanvas.height = smallHeight;
      const smCtx = sampleCanvas.getContext('2d');
      if (smCtx) {
        smCtx.drawImage(outputCanvas, 0, 0, smallWidth, smallHeight);
        const imageData = smCtx.getImageData(0, 0, smallWidth, smallHeight);
        const data = imageData.data;

        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#00ff41'; // Matrix/ASCII green
        ctx.font = `bold ${scale}px monospace`;

        for (let y = 0; y < smallHeight; y++) {
          for (let x = 0; x < smallWidth; x++) {
            const idx = (y * smallWidth + x) * 4;
            const r = data[idx];
            const g = data[idx+1];
            const b = data[idx+2];
            const brightness = (r + g + b) / 3;
            
            const charIdx = Math.floor((brightness / 255) * (ASCII_LEVELS.length - 1));
            const char = ASCII_LEVELS[ASCII_LEVELS.length - 1 - charIdx];
            
            ctx.fillText(char, x * scale, y * scale);
          }
        }
      }
    } else if (state.activeTab === 'retro') {
      // Scanlines for Retro Tab
      if (scanlines > 0) {
        ctx.strokeStyle = `rgba(0, 0, 0, ${scanlines / 100})`;
        ctx.lineWidth = 1;
        const step = 4;
        for (let i = 0; i < height; i += step) {
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(width, i);
          ctx.stroke();
        }
      }
    }
  }, [state.activeTab, state.settings]);

  const processFrame = useCallback(() => {
    if (state.mediaType === 'video' && videoRef.current && !videoRef.current.paused) {
      const sourceCanvas = sourceCanvasRef.current;
      if (sourceCanvas && outputCanvasRef.current) {
        const sCtx = sourceCanvas.getContext('2d');
        if (sCtx) {
          sourceCanvas.width = videoRef.current.videoWidth;
          sourceCanvas.height = videoRef.current.videoHeight;
          outputCanvasRef.current.width = videoRef.current.videoWidth;
          outputCanvasRef.current.height = videoRef.current.videoHeight;
          sCtx.drawImage(videoRef.current, 0, 0);
          applyEffects();
        }
      }
    }
    requestRef.current = requestAnimationFrame(processFrame);
  }, [state.mediaType, applyEffects]);

  useEffect(() => {
    if (state.mediaType === 'image' && state.previewUrl) {
      const img = new Image();
      img.onload = () => {
        const sourceCanvas = sourceCanvasRef.current;
        const outputCanvas = outputCanvasRef.current;
        if (sourceCanvas && outputCanvas) {
          sourceCanvas.width = img.width;
          sourceCanvas.height = img.height;
          outputCanvas.width = img.width;
          outputCanvas.height = img.height;
          const sCtx = sourceCanvas.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(img, 0, 0);
            applyEffects();
          }
        }
      };
      img.src = state.previewUrl;
    } else if (state.mediaType === 'video') {
       requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [state.mediaType, state.previewUrl, processFrame, applyEffects]);

  const handleExport = async (format: 'jpg' | 'svg' | 'mp4') => {
    const canvas = outputCanvasRef.current;
    if (!canvas) return;

    if (format === 'jpg') {
      const link = document.createElement('a');
      link.download = `retro-fx-studio-${Date.now()}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.9);
      link.click();
    } else if (format === 'svg' && state.activeTab === 'ascii') {
      // Pure client-side SVG generation for ASCII
      const width = canvas.width;
      const height = canvas.height;
      const scale = state.settings.asciiScale;
      
      // We sample again to build the SVG
      const sCtx = sourceCanvasRef.current?.getContext('2d');
      if (!sCtx) return;
      
      const smallWidth = Math.floor(width / scale);
      const smallHeight = Math.floor(height / scale);
      const imageData = sCtx.getImageData(0, 0, smallWidth, smallHeight);
      const data = imageData.data;

      let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
      svgContent += `<rect width="100%" height="100%" fill="#0a0a0a" />`;
      svgContent += `<text x="0" y="0" font-family="monospace" font-size="${scale}" fill="#00ff41">`;

      for (let y = 0; y < smallHeight; y++) {
        svgContent += `<tspan x="0" dy="${scale}">`;
        for (let x = 0; x < smallWidth; x++) {
          const idx = (y * smallWidth + x) * 4;
          const r = data[idx];
          const g = data[idx+1];
          const b = data[idx+2];
          const bright = (r + g + b) / 3;
          const charIdx = Math.floor((bright / 255) * (ASCII_LEVELS.length - 1));
          const char = ASCII_LEVELS[ASCII_LEVELS.length - 1 - charIdx];
          // Escape generic XML chars
          const escapedChar = char === '<' ? '&lt;' : char === '>' ? '&gt;' : char === '&' ? '&amp;' : char;
          svgContent += escapedChar;
        }
        svgContent += `</tspan>`;
      }
      svgContent += `</text></svg>`;
      
      const blob = new Blob([svgContent], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `ascii-art-${Date.now()}.svg`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } else if (format === 'mp4' && state.mediaType === 'video') {
      // MediaRecorder for simple video export
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' }); // WebM is widely supported in browser
      const chunks: Blob[] = [];
      
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `retro-vid-${Date.now()}.webm`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        setIsProcessing(false);
      };

      setIsProcessing(true);
      recorder.start();
      // Record for the duration of the current video
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play();
        setIsPlaying(true);
        
        videoRef.current.onended = () => {
          recorder.stop();
          setIsPlaying(false);
        };
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-[#e0e0e0] font-sans selection:bg-[#00ff41] selection:text-[#0a0a0a]">
      {/* Background Decor */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-20">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_-20%,#1a1a1a,transparent_70%)]" />
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10" />
      </div>

      <div className="relative flex h-screen overflow-hidden border-t border-white/5">
        {/* Sidebar Navigation */}
        <aside className="w-20 lg:w-64 border-r border-white/10 bg-[#0a0a0a]/80 backdrop-blur-xl flex flex-col items-center lg:items-start py-8">
          <div className="px-6 mb-12 flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#00ff41] flex items-center justify-center shadow-[0_0_15px_rgba(0,255,65,0.3)]">
              <Zap className="w-5 h-5 text-black" fill="currentColor" />
            </div>
            <span className="hidden lg:block font-bold tracking-tighter text-xl uppercase italic">FX Studio</span>
          </div>

          <nav className="flex-1 w-full space-y-2 px-3">
            <TabButton 
              active={state.activeTab === 'ascii'} 
              onClick={() => setState(p => ({...p, activeTab: 'ascii'}))}
              icon={<Terminal className="w-5 h-5" />}
              label="ASCII Art"
            />
            <TabButton 
              active={state.activeTab === 'retro'} 
              onClick={() => setState(p => ({...p, activeTab: 'retro'}))}
              icon={<Sparkles className="w-5 h-5" />}
              label="Y2K Retro"
            />
          </nav>

          <div className="px-6 py-8 w-full border-t border-white/5 space-y-6 overflow-y-auto">
             <div className="hidden lg:block pb-12">
                <p className="text-[10px] uppercase tracking-widest text-white/40 mb-3">General</p>
                <div className="space-y-4">
                  <Slider 
                    label="Brightness" 
                    value={state.settings.brightness} 
                    min={0} max={200}
                    onChange={(v) => updateSetting('brightness', v)} 
                  />
                  <Slider 
                    label="Contrast" 
                    value={state.settings.contrast} 
                    min={0} max={200}
                    onChange={(v) => updateSetting('contrast', v)} 
                  />
                  <Slider 
                    label="Saturation" 
                    value={state.settings.saturation} 
                    min={0} max={200}
                    onChange={(v) => updateSetting('saturation', v)} 
                  />
                </div>

                <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">FX Filters</p>
                <div className="space-y-4">
                  <Slider 
                    label="Blur" 
                    value={state.settings.blur} 
                    min={0} max={20}
                    onChange={(v) => updateSetting('blur', v)} 
                  />
                   <Slider 
                    label="Noise" 
                    value={state.settings.noise} 
                    min={0} max={100}
                    onChange={(v) => updateSetting('noise', v)} 
                  />
                  <Slider 
                    label="Pixelation" 
                    value={state.settings.pixelation} 
                    min={1} max={20}
                    onChange={(v) => updateSetting('pixelation', v)} 
                  />
                </div>

                <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">
                  {state.activeTab === 'ascii' ? 'ASCII Config' : 'Retro Config'}
                </p>
                <div className="space-y-4">
                  {state.activeTab === 'ascii' ? (
                    <Slider 
                      label="ASCII Scale" 
                      value={state.settings.asciiScale} 
                      min={2} max={16} step={1}
                      onChange={(v) => updateSetting('asciiScale', v)} 
                    />
                  ) : (
                    <>
                      <Slider 
                        label="Glitch Level" 
                        value={state.settings.glitch} 
                        min={0} max={100}
                        onChange={(v) => updateSetting('glitch', v)} 
                      />
                      <Slider 
                        label="Aberration" 
                        value={state.settings.aberration} 
                        min={0} max={20}
                        onChange={(v) => updateSetting('aberration', v)} 
                      />
                      <Slider 
                        label="Scanlines" 
                        value={state.settings.scanlines} 
                        min={0} max={100}
                        onChange={(v) => updateSetting('scanlines', v)} 
                      />
                    </>
                  )}
                </div>
             </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col relative bg-[#111111]">
          {/* Header Area */}
          <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#0a0a0a]/50">
            <div className="flex items-center gap-4">
              <span className="text-xs font-mono text-white/40 uppercase tracking-widest bg-white/5 px-2 py-1 rounded">
                Mode: {state.activeTab === 'ascii' ? 'Vector ASCII' : 'Aesthetic Y2K'}
              </span>
              {state.mediaType && (
                <span className="text-xs font-mono text-[#00ff41] bg-[#00ff41]/10 px-2 py-1 rounded">
                  {state.mediaType.toUpperCase()} LOADED
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="cursor-pointer bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded text-sm font-medium transition-colors flex items-center gap-2">
                <Upload className="w-4 h-4" />
                Upload
                <input type="file" className="hidden" accept="image/*,video/*" onChange={handleFileUpload} />
              </label>
              
              <div className="flex items-center bg-white/5 rounded p-1">
                <button 
                  onClick={() => handleExport('jpg')}
                  className="px-3 py-1.5 hover:bg-white/10 rounded text-xs transition-colors flex items-center gap-1.5"
                  title="Export Image"
                >
                  <Download className="w-3.5 h-3.5" />
                  JPG
                </button>
                {state.activeTab === 'ascii' && (
                   <button 
                    onClick={() => handleExport('svg')}
                    className="px-3 py-1.5 hover:bg-white/10 rounded text-xs transition-colors"
                  >
                    SVG
                  </button>
                )}
                {state.mediaType === 'video' && (
                   <button 
                    onClick={() => handleExport('mp4')}
                    disabled={isProcessing}
                    className="px-3 py-1.5 hover:bg-white/10 rounded text-xs transition-colors disabled:opacity-50"
                  >
                    {isProcessing ? 'REC...' : 'REC'}
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Preview Viewport */}
          <div className="flex-1 overflow-hidden p-8 flex items-center justify-center relative">
            {!state.previewUrl ? (
              <motion.label 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-xl aspect-video border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-4 bg-white/[0.02] hover:bg-white/[0.04] transition-colors cursor-pointer group"
              >
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="w-8 h-8 text-white/40" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-medium text-white/80">Drop your file here or click to upload</p>
                  <p className="text-sm text-white/40 mt-1">Supports Image and Video (MP4/WebM)</p>
                </div>
                <input type="file" className="hidden" accept="image/*,video/*" onChange={handleFileUpload} />
              </motion.label>
            ) : (
              <div className="relative max-w-full max-h-full group">
                {/* Hidden Source elements for processing */}
                <video 
                  ref={videoRef} 
                  src={state.mediaType === 'video' ? state.previewUrl : undefined} 
                  className="hidden"
                  loop
                  muted
                  playsInline
                />
                <canvas ref={sourceCanvasRef} className="hidden" />

                {/* Render Result */}
                <div className="relative shadow-2xl shadow-black/50 border border-white/10 rounded overflow-hidden">
                  <canvas 
                    ref={outputCanvasRef} 
                    className="max-w-[80vw] max-h-[70vh] block object-contain"
                  />
                  
                  {/* Overlay Controls for Video */}
                  {state.mediaType === 'video' && (
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                       <button 
                        onClick={() => {
                          if (videoRef.current?.paused) {
                            videoRef.current.play();
                            setIsPlaying(true);
                          } else {
                            videoRef.current?.pause();
                            setIsPlaying(false);
                          }
                        }}
                        className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center hover:scale-110 transition-transform"
                       >
                         {isPlaying ? <Pause className="w-10 h-10" /> : <Play className="w-10 h-10 ml-1" />}
                       </button>
                    </div>
                  )}
                </div>

                {/* Info Overlay */}
                <div className="absolute -bottom-12 left-0 right-0 flex items-center justify-between px-2">
                  <div className="flex gap-4 text-[10px] font-mono text-white/40 uppercase tracking-widest">
                    <span>Resolution: {outputCanvasRef.current?.width}x{outputCanvasRef.current?.height}</span>
                    <span>Format: {state.mediaType?.toUpperCase()}</span>
                  </div>
                  <button 
                    onClick={() => setState(p => ({...p, file: null, previewUrl: null, mediaType: null}))}
                    className="text-[10px] font-mono text-red-500/60 hover:text-red-500 uppercase flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Mobile controls peek (Optional) */}
        <div className="lg:hidden fixed bottom-6 right-6 z-50">
           <button className="w-14 h-14 rounded-full bg-[#00ff41] text-black flex items-center justify-center shadow-lg shadow-[#00ff41]/20">
             <Settings2 className="w-6 h-6" />
           </button>
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, icon, label, onClick }: { active: boolean, icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 group",
        active 
          ? "bg-[#00ff41]/10 text-[#00ff41] shadow-[inset_0_0_10px_rgba(0,255,65,0.05)]" 
          : "text-white/40 hover:text-white/80 hover:bg-white/[0.02]"
      )}
    >
      <div className={cn(
        "transition-transform",
        active ? "scale-110" : "group-hover:scale-105"
      )}>
        {icon}
      </div>
      <span className="hidden lg:block font-medium text-sm tracking-tight">{label}</span>
      {active && (
        <motion.div 
          layoutId="tab-active"
          className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full bg-[#00ff41]"
        />
      )}
    </button>
  );
}

function Slider({ label, value, min, max, step = 1, onChange }: { label: string, value: number, min: number, max: number, step?: number, onChange: (v: number) => void }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center px-1">
        <label className="text-[11px] font-mono font-medium text-white/50 uppercase tracking-tight">{label}</label>
        <span className="text-[10px] font-mono text-white/30">{value}</span>
      </div>
      <input 
        type="range" 
        min={min} 
        max={max} 
        step={step}
        value={value} 
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 bg-white/5 rounded-lg appearance-none cursor-pointer accent-[#00ff41] hover:bg-white/10 transition-colors"
      />
    </div>
  );
}
