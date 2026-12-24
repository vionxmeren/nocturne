import { useEffect, useState } from 'react';
import { ShaderBackground } from '@/components/ui/shader-background';

/**
 * Mounts the beUI shader background only on desktop devices with a hardware
 * accelerated WebGL renderer. Software renderers (headless browsers, remote
 * sessions, VMs) keep the static Dusk gradient that already sits behind it.
 */
export function HeroShader() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    try {
      const canvas = document.createElement('canvas');
      const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
      if (!gl) return;
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
      const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (!software && !cancelled) setEnabled(true);
    } catch {
      // Without WebGL the gradient fallback stays visible.
    }
    return () => {
      cancelled = true;
    };
  }, []);

  if (!enabled) return null;

  return (
    <ShaderBackground
      variant="mesh-gradient"
      colors={['#0B0B12', '#1B1B2D', '#262644', '#474A7C', '#8085C9']}
      speed={0.28}
      distortion={0.85}
      swirl={0.35}
      grainMixer={0.22}
      grainOverlay={0.12}
      minPixelRatio={1}
      maxPixelCount={900000}
      className="absolute inset-0 h-full w-full"
    />
  );
}
