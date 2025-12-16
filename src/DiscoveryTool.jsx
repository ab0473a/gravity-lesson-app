import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, Pause, ChevronRight, ChevronLeft, Info, MousePointer2 } from 'lucide-react';

const DiscoveryTool = () => {
  // --- State ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [step, setStep] = useState(0); // 0: Intro, 1: Horizontal, 2: Vertical, 3: Combined, 4: The Math
  
  // Physics Parameters
  const [gravity, setGravity] = useState(9.8); // m/s^2 (scaled visually)
  const [launchVel, setLaunchVel] = useState(40); // m/s
  
  // Simulation State
  const [time, setTime] = useState(0);
  const [trajectory, setTrajectory] = useState([]);
  
  // Canvas Refs
  const canvasRef = useRef(null);
  const requestRef = useRef(null);
  const containerRef = useRef(null);

  // Constants
  const PIXELS_PER_METER = 8;
  const DT = 0.016; // 60fps approx
  const ORIGIN = { x: 50, y: 50 }; // From top-left, but we'll flip Y in rendering

  // --- Physics Engine ---
  const resetSimulation = useCallback(() => {
    setIsPlaying(false);
    setTime(0);
    setTrajectory([]);
  }, []);

  const updatePhysics = useCallback(() => {
    setTime(prevTime => {
      const newTime = prevTime + DT;
      
      // Calculate position based on kinematic equations
      // x = vx * t
      // y = 0.5 * g * t^2
      
      const x = launchVel * newTime;
      const y = 0.5 * gravity * (newTime * newTime);

      // Stop if off screen (rough estimate based on typical screen size)
      if (y * PIXELS_PER_METER > 800 || x * PIXELS_PER_METER > 1200) {
        setIsPlaying(false);
        return prevTime;
      }

      setTrajectory(prev => [...prev, { x, y, t: newTime }]);
      return newTime;
    });
  }, [gravity, launchVel]);

  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(requestRef.current);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [isPlaying, updatePhysics]);

  const animate = () => {
    updatePhysics();
    requestRef.current = requestAnimationFrame(animate);
  };

  // --- Rendering ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Drawing Helpers
    const toCanvasX = (xMeter) => ORIGIN.x + xMeter * PIXELS_PER_METER;
    const toCanvasY = (yMeter) => ORIGIN.y + yMeter * PIXELS_PER_METER; // Positive y goes DOWN in physics for this demo (falling)

    // Draw Grid
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ORIGIN.x; x < width; x += PIXELS_PER_METER * 5) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = ORIGIN.y; y < height; y += PIXELS_PER_METER * 5) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Draw Axes
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // X Axis
    ctx.moveTo(0, ORIGIN.y);
    ctx.lineTo(width, ORIGIN.y);
    // Y Axis
    ctx.moveTo(ORIGIN.x, 0);
    ctx.lineTo(ORIGIN.x, height);
    ctx.stroke();

    // Labels
    ctx.fillStyle = '#6b7280';
    ctx.font = '12px sans-serif';
    ctx.fillText("Horizontal Distance (x)", width - 150, ORIGIN.y + 20);
    ctx.fillText("Vertical Drop (y)", ORIGIN.x + 10, height - 20);

    // Current Ball Position
    const currentX = launchVel * time;
    const currentY = 0.5 * gravity * time * time;
    const cx = toCanvasX(currentX);
    const cy = toCanvasY(currentY);

    // --- Visualization Based on Step ---

    // 1. Draw Trajectory (Visible in all steps except purely horizontal breakdown)
    if (step !== 1) {
      ctx.beginPath();
      ctx.strokeStyle = '#3b82f6'; // Blue
      ctx.lineWidth = 3;
      if (trajectory.length > 0) {
        ctx.moveTo(toCanvasX(trajectory[0].x), toCanvasY(trajectory[0].y));
        for (let p of trajectory) {
          ctx.lineTo(toCanvasX(p.x), toCanvasY(p.y));
        }
      }
      ctx.stroke();
    }

    // 2. Draw Horizontal Ghost (Step 1 & 3)
    // Shows ball moving at constant speed along X axis
    if (step === 1 || step === 3 || step === 4) {
      ctx.beginPath();
      ctx.fillStyle = '#ef4444'; // Red
      ctx.arc(cx, ORIGIN.y, 6, 0, Math.PI * 2);
      ctx.fill();
      
      // Dashed line connecting ghost to real ball
      if (step >= 3) {
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#ef444440';
        ctx.moveTo(cx, ORIGIN.y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 3. Draw Vertical Ghost (Step 2 & 3)
    // Shows ball accelerating down Y axis
    if (step === 2 || step === 3 || step === 4) {
      ctx.beginPath();
      ctx.fillStyle = '#10b981'; // Green
      ctx.arc(ORIGIN.x, cy, 6, 0, Math.PI * 2);
      ctx.fill();

       // Dashed line connecting ghost to real ball
       if (step >= 3) {
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#10b98140';
        ctx.moveTo(ORIGIN.x, cy);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 4. Draw Main Ball
    ctx.beginPath();
    ctx.fillStyle = '#2563eb'; // Blue
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // 5. Draw Mathematical Perfect Parabola Overlay (Step 4)
    if (step === 4 && trajectory.length > 0) {
      ctx.beginPath();
      ctx.strokeStyle = '#8b5cf6'; // Purple
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;
      
      // y = (g / 2vx^2) * x^2
      // We draw this purely from math, not physics history, to prove they match
      const coeff = (0.5 * gravity) / (launchVel * launchVel);
      
      ctx.moveTo(toCanvasX(0), toCanvasY(0));
      for (let x = 0; x < width / PIXELS_PER_METER; x+=0.5) {
        const y = coeff * x * x;
        ctx.lineTo(toCanvasX(x), toCanvasY(y));
      }
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }

  }, [time, trajectory, step, gravity, launchVel]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        canvasRef.current.width = containerRef.current.clientWidth;
        canvasRef.current.height = containerRef.current.clientHeight;
        // Trigger re-render
        setTime(t => t); 
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);


  // --- Step Content ---
  const steps = [
    {
      title: "The Experiment",
      content: "Imagine rolling a ball off a table. It moves sideways because you pushed it, and it falls down because of gravity. Let's see the path it traces.",
      highlight: "Click Play to launch the ball."
    },
    {
      title: "Horizontal Motion",
      content: "Let's ignore gravity for a second. If we only look at the horizontal (sideways) movement, the ball moves at a constant speed. It covers the same distance every second.",
      highlight: "Notice the Red Dot moving evenly along the top axis."
    },
    {
      title: "Vertical Motion",
      content: "Now let's ignore the sideways push. Gravity pulls the ball down. It doesn't fall at a constant speed; it accelerates. It gets faster and faster.",
      highlight: "Notice the Green Dot accelerating down the vertical axis."
    },
    {
      title: "Combining Them",
      content: "The curve happens because these two motions are happening at the same time. We go sideways steadily (linear), but we fall down faster and faster (squared).",
      highlight: "The Blue Ball is just the intersection of the Red and Green dots."
    },
    {
      title: "The Math (y = ax²)",
      content: (
        <div className="space-y-2 text-sm">
          <p>Let's prove it's a parabola.</p>
          <div className="bg-slate-100 p-2 rounded font-mono text-xs sm:text-sm">
            <p>1. Horizontal: x = v·t &nbsp;&nbsp;→&nbsp;&nbsp; t = x/v</p>
            <p>2. Vertical: &nbsp;&nbsp;y = ½·g·t²</p>
            <p className="mt-2 text-purple-700 font-bold">3. Substitute t:</p>
            <p className="pl-4">y = ½·g·(x/v)²</p>
            <p className="pl-4">y = (½·g/v²) · x²</p>
          </div>
          <p>Since gravity (g) and velocity (v) are constant, the term in parentheses is just a number. Let's call it <strong>a</strong>.</p>
          <p className="text-center font-bold text-lg text-blue-600">y = ax²</p>
        </div>
      ),
      highlight: "Change the sliders to see 'a' change, but the shape remains a parabola!"
    }
  ];

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-800 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
            <MousePointer2 size={20} />
          </div>
          <h1 className="text-xl font-bold text-slate-800">Gravity & Parabolas</h1>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-slate-500">
           <span>Step {step + 1} of {steps.length}</span>
           <div className="flex gap-1">
             <button 
                onClick={() => { setStep(Math.max(0, step - 1)); resetSimulation(); }}
                disabled={step === 0}
                className="p-1 hover:bg-slate-100 rounded disabled:opacity-30"
             >
               <ChevronLeft />
             </button>
             <button 
                onClick={() => { setStep(Math.min(steps.length - 1, step + 1)); resetSimulation(); }}
                disabled={step === steps.length - 1}
                className="p-1 hover:bg-slate-100 rounded disabled:opacity-30"
             >
               <ChevronRight />
             </button>
           </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* Sidebar Controls */}
        <aside className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col z-10 shadow-lg md:shadow-none">
          
          {/* Narrative Section */}
          <div className="p-6 border-b border-slate-100 bg-blue-50/50 flex-1 overflow-y-auto">
            <h2 className="text-lg font-bold text-blue-900 mb-2">{steps[step].title}</h2>
            <div className="text-slate-700 leading-relaxed mb-4">
              {steps[step].content}
            </div>
            <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-md flex gap-3 text-sm text-yellow-800 items-start">
              <Info size={16} className="mt-0.5 shrink-0" />
              <p>{steps[step].highlight}</p>
            </div>
          </div>

          {/* Controls Section */}
          <div className="p-6 bg-white space-y-6 border-t border-slate-200">
             
            {/* Playback */}
            <div className="flex gap-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors ${
                  isPlaying 
                    ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' 
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {isPlaying ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Launch</>}
              </button>
              <button
                onClick={resetSimulation}
                className="px-4 py-3 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
                title="Reset"
              >
                <RotateCcw size={18} />
              </button>
            </div>

            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Horizontal Velocity (v)</label>
                  <span className="text-xs font-mono bg-slate-100 px-1 rounded">{launchVel} m/s</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={launchVel}
                  onChange={(e) => { setLaunchVel(Number(e.target.value)); resetSimulation(); }}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Gravity (g)</label>
                  <span className="text-xs font-mono bg-slate-100 px-1 rounded">{gravity} m/s²</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="20"
                  step="0.1"
                  value={gravity}
                  onChange={(e) => { setGravity(Number(e.target.value)); resetSimulation(); }}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>

            {/* Live Stats */}
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 font-mono pt-2 border-t border-slate-100">
               <div>t: {time.toFixed(2)}s</div>
               <div>x: {(launchVel * time).toFixed(1)}m</div>
               <div>y: {(0.5 * gravity * time * time).toFixed(1)}m</div>
               {step === 4 && (
                 <div className="col-span-2 text-purple-600 font-bold mt-1">
                   a ≈ {((0.5 * gravity) / (launchVel * launchVel)).toFixed(4)}
                 </div>
               )}
            </div>

          </div>
        </aside>

        {/* Visualization Area */}
        <main className="flex-1 bg-white relative p-4 cursor-crosshair overflow-hidden" ref={containerRef}>
          <canvas 
            ref={canvasRef}
            className="w-full h-full rounded-xl border border-slate-200 shadow-inner bg-white"
          />
          
          {/* Overlay Floating Label */}
          <div className="absolute top-8 right-8 bg-white/90 backdrop-blur border border-slate-200 p-3 rounded shadow-sm text-xs pointer-events-none">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-3 h-3 rounded-full bg-blue-600"></span>
              <span>Projectile</span>
            </div>
            {(step === 1 || step >= 3) && (
              <div className="flex items-center gap-2 mb-1">
                <span className="w-3 h-3 rounded-full bg-red-500"></span>
                <span>Horizontal (Constant)</span>
              </div>
            )}
            {(step === 2 || step >= 3) && (
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span>Vertical (Accelerating)</span>
              </div>
            )}
          </div>
        </main>

      </div>
    </div>
  );
};

export default DiscoveryTool;