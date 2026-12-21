import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

// Finger / mouse signature. ref.current.toBlob() returns a PNG, isEmpty() tells if nothing was drawn.
const SignaturePad = forwardRef(function SignaturePad(_, ref) {
  const c = useRef(); const drawing = useRef(false); const last = useRef(null);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    const cv = c.current; const r = cv.getBoundingClientRect();
    cv.width = r.width * 2; cv.height = r.height * 2;
    const ctx = cv.getContext('2d'); ctx.scale(2, 2); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111';
  }, []);
  const pos = (e) => { const r = c.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const down = (e) => { e.preventDefault(); c.current.setPointerCapture?.(e.pointerId); drawing.current = true; last.current = pos(e); };
  const move = (e) => {
    if (!drawing.current) return;
    const ctx = c.current.getContext('2d'); const p = pos(e);
    ctx.beginPath(); ctx.moveTo(...last.current); ctx.lineTo(...p); ctx.stroke(); last.current = p; setEmpty(false);
  };
  const up = () => { drawing.current = false; };
  const clear = () => { const cv = c.current; cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); setEmpty(true); };
  useImperativeHandle(ref, () => ({ isEmpty: () => empty, clear, toBlob: () => new Promise((r) => c.current.toBlob(r, 'image/png')) }), [empty]);
  return (
    <div>
      <canvas ref={c} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
        style={{ width: '100%', height: 150, background: '#fff', borderRadius: 12, touchAction: 'none', display: 'block' }} aria-label="Sign here" />
      <div className="row between tiny muted" style={{ marginTop: 4 }}><span>Sign with your finger or mouse</span><a onClick={clear} style={{ cursor: 'pointer' }}>Clear</a></div>
    </div>
  );
});
export default SignaturePad;
