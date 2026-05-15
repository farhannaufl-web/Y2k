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
import { AppState, TabType, INITIAL_SETTINGS, FilterSettings, RETRO_PRESETS } from './types';

// ASCII character mapping ranges from dark to light (7 levels as requested)
const ASCII_LEVELS_7 = " .:-=+#";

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
  const lastRotationUpdateRef = useRef<number>(0);

  // Auto-rotation logic
  useEffect(() => {
    if (state.settings.asciiAutoRotate && state.activeTab === 'ascii') {
      const interval = setInterval(() => {
        setState(prev => ({
          ...prev,
          settings: {
            ...prev.settings,
            asciiRotation: (prev.settings.asciiRotation + 90) % 360
          }
        }));
      }, state.settings.asciiRotationInterval);
      return () => clearInterval(interval);
    }
  }, [state.settings.asciiAutoRotate, state.settings.asciiRotationInterval, state.activeTab]);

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

  const updateSetting = (key: keyof FilterSettings, value: number | string | boolean) => {
    setState(prev => ({
      ...prev,
      settings: { ...prev.settings, [key]: value }
    }));
  };

  const applyPreset = (preset: 'none' | 'cyber' | 'vivid' | 'dreamy' | 'halftone') => {
    if (preset === 'none') {
      setState(prev => ({
        ...prev,
        settings: { ...prev.settings, ...INITIAL_SETTINGS, retroPreset: 'none' }
      }));
    } else {
      setState(prev => ({
        ...prev,
        settings: { 
          ...prev.settings, 
          ...RETRO_PRESETS[preset],
          retroPreset: preset 
        }
      }));
    }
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
      asciiScale, retroPreset,
      bloomIntensity, gridOverlay, sharpness, shadowTint,
      grainSize, vignetteBlur, warmth,
      dotScale, patternAngle, cmykOffset
    } = state.settings;

    ctx.clearRect(0, 0, width, height);

    // Initial Source Capture (for effects that need the original)
    sCtx.imageSmoothingEnabled = false;
    sCtx.drawImage(sourceCanvas, 0, 0, width, height);

    // 1. Pixelation
    if (pixelation > 1) {
      const pWidth = Math.max(1, Math.floor(width / pixelation));
      const pHeight = Math.max(1, Math.floor(height / pixelation));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCanvas, 0, 0, pWidth, pHeight, 0, 0, width, height);
    } else {
      ctx.drawImage(sourceCanvas, 0, 0, width, height);
    }

    // 2. Glitch (Data Glitch)
    if (glitch > 0 && Math.random() > (1 - glitch / 100)) {
      for (let i = 0; i < 5; i++) {
        const y = Math.random() * height;
        const h = Math.random() * 50;
        const xOffset = (Math.random() - 0.5) * glitch * 2;
        ctx.drawImage(outputCanvas, 0, y, width, h, xOffset, y, width, h);
      }
    }

    // 3. Sharpness (Simulated via high contrast + subtle sharpen filter if available)
    // Canvas doesn't have a native 'sharpen', we use contrast/brightness punch
    let effectiveBrightness = brightness;
    let effectiveContrast = contrast;
    if (sharpness > 0) {
      effectiveContrast += (sharpness * 0.5);
    }

    // 4. Global Filters
    ctx.filter = `brightness(${effectiveBrightness}%) contrast(${effectiveContrast}%) saturate(${saturation}%) blur(${blur}px)`;
    ctx.drawImage(outputCanvas, 0, 0);
    ctx.filter = 'none';

    // 5. Chromatic Aberration & CMYK Offset
    const finalAberration = (retroPreset === 'halftone') ? cmykOffset : aberration;
    if (finalAberration > 0) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tCtx = tempCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(outputCanvas, 0, 0);
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(tempCanvas, finalAberration, 0, width, height, 0, 0, width, height); // Red/Cyan shift
        ctx.drawImage(tempCanvas, -finalAberration, 2, width, height, 0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // 6. Preset Specific Advanced Logic
    if (retroPreset === 'cyber') {
      // Bloom Intensity
      if (bloomIntensity > 0) {
        ctx.globalAlpha = bloomIntensity / 300;
        ctx.globalCompositeOperation = 'screen';
        ctx.filter = 'blur(15px) brightness(150%)';
        ctx.drawImage(outputCanvas, 0, 0);
        ctx.filter = 'none';
        ctx.globalAlpha = 1.0;
        ctx.globalCompositeOperation = 'source-over';
      }
      // Grid Overlay
      if (gridOverlay > 0) {
        ctx.strokeStyle = `rgba(0, 255, 65, ${gridOverlay / 200})`;
        ctx.lineWidth = 1;
        const gStep = 40;
        for (let i = 0; i < width; i += gStep) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, height); ctx.stroke();
        }
        for (let j = 0; j < height; j += gStep) {
          ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(width, j); ctx.stroke();
        }
      }
    } else if (retroPreset === 'vivid') {
      // Shadow Tint
      if (shadowTint !== '#000000') {
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = shadowTint + '33'; // 20% opacity
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (retroPreset === 'dreamy') {
      // Diffusion / Mist
      ctx.globalAlpha = 0.2;
      ctx.filter = 'blur(8px)';
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(outputCanvas, 0, 0);
      ctx.filter = 'none';
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';

      // Warmth
      if (warmth !== 0) {
        ctx.globalCompositeOperation = warmth > 0 ? 'overlay' : 'soft-light';
        ctx.fillStyle = warmth > 0 ? `rgba(255, 165, 0, ${Math.abs(warmth)/200})` : `rgba(0, 0, 255, ${Math.abs(warmth)/200})`;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Vignette Blur
      if (vignetteBlur > 0) {
        const vGrad = ctx.createRadialGradient(width/2, height/2, width/4, width/2, height/2, width/1.2);
        vGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(1, `rgba(0,0,0,${vignetteBlur/150})`);
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (retroPreset === 'halftone') {
      // High-end Halftone logic
      const scale = dotScale;
      const angle = (patternAngle * Math.PI) / 180;
      
      const dotCanvas = document.createElement('canvas');
      dotCanvas.width = width;
      dotCanvas.height = height;
      const dCtx = dotCanvas.getContext('2d');

      if (dCtx) {
        // Draw source to dCtx with contrast boost for "Ink Contrast"
        dCtx.filter = `contrast(${effectiveContrast}%)`;
        dCtx.drawImage(outputCanvas, 0, 0);
        const imgData = dCtx.getImageData(0, 0, width, height);
        const data = imgData.data;

        // Reset output canvas to paper white
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#0a0a0a';
        
        ctx.save();
        // Shift grid pattern based on angle
        for (let y = -height; y < height * 2; y += scale) {
          for (let x = -width; x < width * 2; x += scale) {
            // Rotate coordinates back to sample image
            const cos = Math.cos(-angle);
            const sin = Math.sin(-angle);
            const rx = (x - width/2) * cos - (y - height/2) * sin + width/2;
            const ry = (x - width/2) * sin + (y - height/2) * cos + height/2;

            if (rx >= 0 && rx < width && ry >= 0 && ry < height) {
              const idx = (Math.floor(ry) * width + Math.floor(rx)) * 4;
              const b = (data[idx] + data[idx+1] + data[idx+2]) / 3;
              // Dot size based on brightness (darker = bigger dot)
              const radius = (scale / 2) * (1 - (b / 255));
              if (radius > 1) {
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
        ctx.restore();
      }
    }

    // 7. Grain / Noise (Adjustable Grain Size)
    if (noise > 0) {
      const step = Math.max(1, Math.floor(grainSize));
      for (let i = 0; i < width; i += step) {
        for (let j = 0; j < height; j += step) {
          if (Math.random() > 0.5) {
            const n = (Math.random() - 0.5) * noise * 2;
            ctx.fillStyle = `rgba(255,255,255,${Math.abs(n)/200})`;
            ctx.fillRect(i, j, step, step);
          }
        }
      }
    }

    // 8. Scanlines
    if (scanlines > 0 && state.activeTab === 'retro') {
      ctx.strokeStyle = `rgba(0, 0, 0, ${scanlines / 100})`;
      ctx.lineWidth = 1;
      const lineStep = 4;
      for (let i = 0; i < height; i += lineStep) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(width, i); ctx.stroke();
      }
    }

    // 9. ASCII Art Final Overlay
    if (state.activeTab === 'ascii') {
       // ASCII logic
       const { 
        asciiScale, asciiBgColor, asciiColor, asciiInvert, 
        asciiMode, asciiRotation 
      } = state.settings;

      const scale = asciiScale;
      const smallWidth = Math.floor(width / scale);
      const smallHeight = Math.floor(height / scale);
      
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = smallWidth;
      sampleCanvas.height = smallHeight;
      const smCtx = sampleCanvas.getContext('2d');
      
      if (smCtx) {
        smCtx.drawImage(outputCanvas, 0, 0, smallWidth, smallHeight);
        const imageData = smCtx.getImageData(0, 0, smallWidth, smallHeight);
        const data = imageData.data;

        ctx.save();
        ctx.fillStyle = asciiBgColor;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = asciiColor;
        ctx.font = `bold ${scale}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (asciiRotation !== 0) {
          ctx.translate(width / 2, height / 2);
          ctx.rotate((asciiRotation * Math.PI) / 180);
          ctx.translate(-width / 2, -height / 2);
        }

        for (let y = 0; y < smallHeight; y++) {
          for (let x = 0; x < smallWidth; x++) {
            const idx = (y * smallWidth + x) * 4;
            const r = data[idx];
            const g = data[idx+1];
            const b = data[idx+2];
            
            let brightnessValue = (r + g + b) / 3;
            if (asciiInvert) brightnessValue = 255 - brightnessValue;
            
            const normalized = brightnessValue / 255;

            if (asciiMode === 'charset') {
              const charIdx = Math.floor(normalized * (ASCII_LEVELS_7.length - 1));
              const char = ASCII_LEVELS_7[charIdx];
              ctx.fillText(char, x * scale + scale / 2, y * scale + scale / 2);
            } else {
              const shapeSize = (normalized * scale) * 0.8;
              if (shapeSize > 0.5) {
                ctx.beginPath();
                if (normalized > 0.5) {
                  ctx.rect(
                    x * scale + (scale - shapeSize) / 2, 
                    y * scale + (scale - shapeSize) / 2, 
                    shapeSize, 
                    shapeSize
                  );
                } else {
                   ctx.arc(x * scale + scale / 2, y * scale + scale / 2, shapeSize / 2, 0, Math.PI * 2);
                }
                ctx.fill();
              }
            }
          }
        }
        ctx.restore();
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
      svgContent += `<rect width="100%" height="100%" fill="${state.settings.asciiBgColor}" />`;
      svgContent += `<text x="0" y="0" font-family="monospace" font-size="${scale}" fill="${state.settings.asciiColor}">`;

      for (let y = 0; y < smallHeight; y++) {
        svgContent += `<tspan x="0" dy="${scale}">`;
        for (let x = 0; x < smallWidth; x++) {
          const idx = (y * smallWidth + x) * 4;
          const r = data[idx];
          const g = data[idx+1];
          const b = data[idx+2];
          let bright = (r + g + b) / 3;
          if (state.settings.asciiInvert) bright = 255 - bright;
          
          const charIdx = Math.floor((bright / 255) * (ASCII_LEVELS_7.length - 1));
          const char = ASCII_LEVELS_7[charIdx];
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
               {state.activeTab === 'retro' ? (
                 <>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 mb-3">Presets</p>
                  <div className="grid grid-cols-2 gap-2 mb-8">
                    {(['none', 'cyber', 'vivid', 'dreamy', 'halftone'] as const).map(p => (
                      <button 
                        key={p}
                        onClick={() => applyPreset(p)}
                        className={cn(
                          "px-2 py-1.5 text-[10px] rounded border transition-all capitalize",
                          state.settings.retroPreset === p 
                            ? "bg-[#00ff41] text-black border-[#00ff41] shadow-[0_0_10px_rgba(0,255,65,0.3)]" 
                            : "border-white/10 text-white/60 hover:border-white/30"
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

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

                  {/* Preset Specific Sliders */}
                  {state.settings.retroPreset === 'cyber' && (
                    <>
                     <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Cyber Config</p>
                     <div className="space-y-4">
                       <Slider 
                         label="Chromatic Aberration" 
                         value={state.settings.aberration} 
                         min={0} max={50}
                         onChange={(v) => updateSetting('aberration', v)} 
                       />
                       <Slider 
                         label="Bloom Intensity" 
                         value={state.settings.bloomIntensity} 
                         min={0} max={100}
                         onChange={(v) => updateSetting('bloomIntensity', v)} 
                       />
                       <Slider 
                         label="Grid Overlay" 
                         value={state.settings.gridOverlay} 
                         min={0} max={100}
                         onChange={(v) => updateSetting('gridOverlay', v)} 
                       />
                       <Slider 
                         label="Data Glitch" 
                         value={state.settings.glitch} 
                         min={0} max={100}
                         onChange={(v) => updateSetting('glitch', v)} 
                       />
                     </div>
                    </>
                  )}

                  {state.settings.retroPreset === 'vivid' && (
                    <>
                     <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Vivid Config</p>
                     <div className="space-y-4">
                       <Slider 
                         label="Sharpness" 
                         value={state.settings.sharpness} 
                         min={0} max={100}
                         onChange={(v) => updateSetting('sharpness', v)} 
                       />
                       <ColorPicker 
                         label="Shadow Tint"
                         value={state.settings.shadowTint}
                         onChange={(v) => updateSetting('shadowTint', v)}
                       />
                     </div>
                    </>
                  )}

                  {state.settings.retroPreset === 'dreamy' && (
                    <>
                     <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Dreamy Config</p>
                     <div className="space-y-4">
                       <Slider 
                         label="Grain Size" 
                         value={state.settings.grainSize} 
                         min={1} max={10}
                         onChange={(v) => updateSetting('grainSize', v)} 
                       />
                       <Slider 
                         label="Vignette Blur" 
                         value={state.settings.vignetteBlur} 
                         min={0} max={100}
                         onChange={(v) => updateSetting('vignetteBlur', v)} 
                       />
                       <Slider 
                         label="Warmth" 
                         value={state.settings.warmth} 
                         min={-100} max={100}
                         onChange={(v) => updateSetting('warmth', v)} 
                       />
                     </div>
                    </>
                  )}

                  {state.settings.retroPreset === 'halftone' && (
                    <>
                     <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Halftone Config</p>
                     <div className="space-y-4">
                       <Slider 
                         label="Dot Scale" 
                         value={state.settings.dotScale} 
                         min={2} max={20}
                         onChange={(v) => updateSetting('dotScale', v)} 
                       />
                       <Slider 
                         label="Pattern Angle" 
                         value={state.settings.patternAngle} 
                         min={0} max={360}
                         onChange={(v) => updateSetting('patternAngle', v)} 
                       />
                       <Slider 
                         label="CMYK Offset" 
                         value={state.settings.cmykOffset} 
                         min={0} max={20}
                         onChange={(v) => updateSetting('cmykOffset', v)} 
                       />
                     </div>
                    </>
                  )}
                </>
               ) : (
                 <>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 mb-3">ASCII Grid</p>
                  <div className="space-y-4">
                    <Slider 
                      label="Grid Resolution" 
                      value={state.settings.asciiScale} 
                      min={2} max={24} step={1}
                      onChange={(v) => updateSetting('asciiScale', v)} 
                    />
                  </div>

                  <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Appearance</p>
                  <div className="space-y-4">
                    <ColorPicker 
                      label="Background"
                      value={state.settings.asciiBgColor}
                      onChange={(v) => updateSetting('asciiBgColor', v)}
                    />
                    <ColorPicker 
                      label="ASCII Color"
                      value={state.settings.asciiColor}
                      onChange={(v) => updateSetting('asciiColor', v)}
                    />
                    <Toggle 
                      label="Invert Brightness"
                      active={state.settings.asciiInvert}
                      onClick={() => updateSetting('asciiInvert', !state.settings.asciiInvert)} 
                    />
                    <div className="space-y-2">
                       <label className="text-[11px] font-mono font-medium text-white/50 uppercase tracking-tight">Rendering Mode</label>
                       <div className="grid grid-cols-2 gap-2">
                         <button 
                          onClick={() => updateSetting('asciiMode', 'charset')}
                          className={cn("px-2 py-1 text-[10px] rounded border transition-colors", state.settings.asciiMode === 'charset' ? "bg-[#00ff41] text-black border-[#00ff41]" : "border-white/10 text-white/60")}
                         >
                           Characters
                         </button>
                         <button 
                          onClick={() => updateSetting('asciiMode', 'shape')}
                          className={cn("px-2 py-1 text-[10px] rounded border transition-colors", state.settings.asciiMode === 'shape' ? "bg-[#00ff41] text-black border-[#00ff41]" : "border-white/10 text-white/60")}
                         >
                           Shapes
                         </button>
                       </div>
                    </div>
                  </div>

                  <p className="text-[10px] uppercase tracking-widest text-white/40 mt-8 mb-3">Motion</p>
                  <div className="space-y-4">
                    <Slider 
                      label="Rotation" 
                      value={state.settings.asciiRotation} 
                      min={0} max={270} step={90}
                      onChange={(v) => updateSetting('asciiRotation', v)} 
                    />
                    <Toggle 
                      label="Auto-Animation"
                      active={state.settings.asciiAutoRotate}
                      onClick={() => updateSetting('asciiAutoRotate', !state.settings.asciiAutoRotate)}
                    />
                    {state.settings.asciiAutoRotate && (
                      <Slider 
                        label="Interval (ms)" 
                        value={state.settings.asciiRotationInterval} 
                        min={50} max={2000} step={50}
                        onChange={(v) => updateSetting('asciiRotationInterval', v)} 
                      />
                    )}
                  </div>
                 </>
               )}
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

function Toggle({ label, active, onClick }: { label: string, active: boolean, onClick: () => void }) {
  return (
    <div className="flex items-center justify-between px-1">
      <label className="text-[11px] font-mono font-medium text-white/50 uppercase tracking-tight">{label}</label>
      <button 
        onClick={onClick}
        className={cn(
          "w-8 h-4 rounded-full relative transition-colors",
          active ? "bg-[#00ff41]" : "bg-white/10"
        )}
      >
        <motion.div 
          animate={{ x: active ? 16 : 0 }}
          className="absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm"
        />
      </button>
    </div>
  );
}

function ColorPicker({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between px-1">
      <label className="text-[11px] font-mono font-medium text-white/50 uppercase tracking-tight">{label}</label>
      <input 
        type="color" 
        value={value} 
        onChange={(e) => onChange(e.target.value)}
        className="w-8 h-8 rounded border-0 p-0 bg-transparent cursor-pointer"
      />
    </div>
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
