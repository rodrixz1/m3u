import React, { useEffect, useRef, useState } from 'react';
import Hls from 'https://esm.sh/hls.js';

interface VideoPlayerProps {
    url: string;
    onStatusChange?: (status: 'loading' | 'online' | 'error') => void;
    onNext?: () => void;
    onPrev?: () => void;
}

type ErrorType = 'cors' | 'network' | 'mixed' | 'media' | 'other' | 'timeout';

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, onStatusChange, onNext, onPrev }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const hlsRef = useRef<Hls | null>(null);
    const [error, setError] = useState<{message: string, type: ErrorType, details?: string} | null>(null);
    const [retryCount, setRetryCount] = useState(0);
    const [isWaitingRetry, setIsWaitingRetry] = useState(false);
    const [isSlowLoading, setIsSlowLoading] = useState(false);
    const retryTimeoutRef = useRef<number | null>(null);
    const slowLoadingTimeoutRef = useRef<number | null>(null);

    const MAX_RETRIES = 3; // Reducido para mayor agilidad

    const isHls = (url: string) => {
        return url.toLowerCase().includes('.m3u8') || url.toLowerCase().includes('m3u8');
    };

    const checkChannelStatus = async (targetUrl: string): Promise<boolean | 'mixed'> => {
        try {
            const controller = new AbortController();
            const id = setTimeout(() => controller.abort(), 3000); // Timeout de 3s para check
            await fetch(targetUrl, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
            clearTimeout(id);
            return true; 
        } catch (e) {
            if (window.location.protocol === 'https:' && targetUrl.startsWith('http:')) {
                return 'mixed'; 
            }
            return false; 
        }
    };

    const handleRetry = () => {
        if (retryCount < MAX_RETRIES) {
            const nextRetry = retryCount + 1;
            const delay = 1500; // Fijo y rápido: 1.5s entre intentos
            
            setRetryCount(nextRetry);
            setIsWaitingRetry(true);
            
            if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
            retryTimeoutRef.current = window.setTimeout(() => {
                setIsWaitingRetry(false);
                loadStream();
            }, delay);
        } else {
            setIsWaitingRetry(false);
            setError({
                message: 'No se pudo conectar rápidamente. El canal podría estar saturado o bloqueado por el navegador.',
                type: 'timeout'
            });
            onStatusChange?.('error');
        }
    };

    const loadStream = async () => {
        const video = videoRef.current;
        if (!video || !url) return;

        if (hlsRef.current) {
            hlsRef.current.destroy();
            hlsRef.current = null;
        }
        video.src = '';
        setError(null);
        setIsSlowLoading(false);
        onStatusChange?.('loading');

        // Iniciar temporizador de 3 segundos para aviso externo
        if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
        slowLoadingTimeoutRef.current = window.setTimeout(() => {
            setIsSlowLoading(true);
        }, 3000);

        if (window.location.protocol === 'https:' && url.startsWith('http:') && !url.includes('localhost')) {
            setError({
                message: 'Incompatibilidad HTTP: Este canal requiere una conexión no segura que el navegador bloquea en esta web. Usa el acceso externo.',
                type: 'mixed'
            });
            onStatusChange?.('error');
            return;
        }

        const hlsSupported = Hls.isSupported();
        const nativeSupported = video.canPlayType('application/vnd.apple.mpegurl');

        if (isHls(url) && hlsSupported) {
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                manifestLoadingMaxRetry: 0,
                levelLoadingMaxRetry: 0,
                fragLoadingMaxRetry: 0,
                xhrSetup: (xhr) => { xhr.withCredentials = false; }
            });
            
            hlsRef.current = hls;
            hls.loadSource(url);
            hls.attachMedia(video);
            
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
                video.play().catch(() => {});
                onStatusChange?.('online');
                setRetryCount(0);
                setIsWaitingRetry(false);
                setIsSlowLoading(false);
            });

            hls.on(Hls.Events.ERROR, async (event, data) => {
                if (data.fatal) {
                    if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
                    const status = await checkChannelStatus(url);
                    if (data.details === 'manifestLoadError' && status === true) {
                        setError({
                            message: 'Bloqueo CORS: El canal está activo pero restringe la reproducción en sitios web. Haz clic en "Abrir Externo".',
                            type: 'cors',
                            details: data.details
                        });
                        onStatusChange?.('error');
                    } else {
                        handleRetry();
                    }
                }
            });
        } else if (nativeSupported || !isHls(url)) {
            video.src = url;
            video.addEventListener('loadedmetadata', () => {
                if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
                video.play().catch(() => {});
                onStatusChange?.('online');
                setRetryCount(0);
                setIsWaitingRetry(false);
                setIsSlowLoading(false);
            }, { once: true });

            video.addEventListener('error', async () => {
                if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
                handleRetry();
                onStatusChange?.('error');
            }, { once: true });
        }
    };

    useEffect(() => {
        setRetryCount(0);
        setIsWaitingRetry(false);
        setIsSlowLoading(false);
        loadStream();
        return () => {
            if (hlsRef.current) hlsRef.current.destroy();
            if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
            if (slowLoadingTimeoutRef.current) clearTimeout(slowLoadingTimeoutRef.current);
        };
    }, [url]);

    return (
        <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden group shadow-2xl">
            <video ref={videoRef} className="w-full h-full object-contain" controls playsInline />
            
            {/* Aviso de Carga Lenta (3 segundos superados) */}
            {isSlowLoading && !error && !isWaitingRetry && (
                <div className="absolute inset-x-0 top-0 p-3 bg-sky-950/90 backdrop-blur-md z-30 flex items-center justify-between border-b border-sky-500/30 animate-in slide-in-from-top duration-300">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                        <p className="text-[9px] font-black text-white uppercase tracking-widest">¿Carga Lenta? Prueba acceso externo</p>
                    </div>
                    <a href={url} target="_blank" rel="noopener noreferrer" className="bg-sky-500 hover:bg-sky-400 text-white text-[8px] font-black uppercase px-3 py-1.5 rounded-lg shadow-lg shadow-sky-900/40 transition-all">
                        🚀 Abrir Ahora
                    </a>
                </div>
            )}

            {isWaitingRetry && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 z-20 backdrop-blur-sm">
                    <div className="w-8 h-8 border-3 border-sky-500/30 border-t-sky-500 rounded-full animate-spin mb-3"></div>
                    <p className="text-[10px] font-black text-white uppercase tracking-widest">Reconectando...</p>
                    <a href={url} target="_blank" rel="noopener noreferrer" className="mt-4 text-[9px] text-sky-400 hover:text-sky-300 font-bold underline">O abrir en navegador externo</a>
                </div>
            )}

            {error && !isWaitingRetry && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-slate-950/95 z-30 text-center animate-in fade-in zoom-in-95 duration-300">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center mb-4 text-sky-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    </div>
                    <h4 className="text-white font-bold text-xs mb-2 uppercase tracking-tight">Acceso Recomendado Externo</h4>
                    <p className="text-[10px] text-slate-400 max-w-xs mb-6 leading-relaxed">{error.message}</p>
                    <div className="flex gap-3">
                        <button onClick={() => { setRetryCount(0); loadStream(); }} className="px-4 py-2 bg-slate-800 text-white text-[9px] font-black uppercase rounded-xl border border-slate-700 transition-all">Reintentar</button>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black uppercase rounded-xl shadow-lg transition-all flex items-center gap-2">🚀 Abrir Externo</a>
                    </div>
                </div>
            )}

            {/* Controles Navegación Lateral */}
            {!error && !isWaitingRetry && (
                <>
                    {onPrev && (
                        <button onClick={(e) => { e.stopPropagation(); onPrev(); }} className="absolute left-3 top-1/2 -translate-y-1/2 p-3 bg-black/20 hover:bg-sky-600/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all border border-white/5 backdrop-blur-sm z-10 active:scale-90">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                        </button>
                    )}
                    {onNext && (
                        <button onClick={(e) => { e.stopPropagation(); onNext(); }} className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-black/20 hover:bg-sky-600/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all border border-white/5 backdrop-blur-sm z-10 active:scale-90">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" /></svg>
                        </button>
                    )}
                </>
            )}
        </div>
    );
};