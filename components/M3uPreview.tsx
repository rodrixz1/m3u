
import React, { useState, useEffect } from 'react';
import { CodeIcon } from './icons/CodeIcon';

interface M3uPreviewProps {
    content: string;
    onApplyChanges: (newContent: string) => void;
    onClearBroken?: () => void;
    brokenCount?: number;
}

export const M3uPreview: React.FC<M3uPreviewProps> = ({ 
    content, 
    onApplyChanges, 
    onClearBroken, 
    brokenCount = 0 
}) => {
    const [localContent, setLocalContent] = useState(content);
    const [isEdited, setIsEdited] = useState(false);
    const [copied, setCopied] = useState(false);

    // Sync localContent with prop content when the parent state updates, 
    // but only if the user hasn't actively edited the text to avoid losing their changes.
    useEffect(() => {
        if (!isEdited) {
            setLocalContent(content);
        }
    }, [content, isEdited]);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const value = e.target.value;
        setLocalContent(value);
        setIsEdited(value !== content);
    };

    const handleApply = () => {
        if (window.confirm('¿Aplicar estos cambios? Esto reemplazará tu lista actual de canales con los datos parseados de este texto M3U.')) {
            onApplyChanges(localContent);
            setIsEdited(false);
        }
    };

    const handleDiscard = () => {
        if (window.confirm('¿Descartar los cambios manuales y volver al M3U generado automáticamente?')) {
            setLocalContent(content);
            setIsEdited(false);
        }
    };

    const handleClearBroken = () => {
        if (onClearBroken) {
            onClearBroken();
            setIsEdited(false);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(localContent);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Error al copiar: ', err);
        }
    };

    return (
        <div className="bg-slate-800 rounded-lg shadow-lg p-6 border border-slate-700 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-sky-500/10 rounded-lg text-sky-400">
                        <CodeIcon />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white leading-tight">
                            Contenido del Archivo .m3u
                        </h2>
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-0.5">
                            Editor Interactivo M3U
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                    {isEdited ? (
                        <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg text-[9px] font-black uppercase tracking-wider animate-pulse">
                            📝 Editado (Sin Guardar)
                        </span>
                    ) : (
                        <span className="px-2.5 py-1 bg-green-500/10 border border-green-500/20 text-green-400 rounded-lg text-[9px] font-black uppercase tracking-wider">
                            ✨ Sincronizado
                        </span>
                    )}
                </div>
            </div>

            {/* Warning banner about broken channels */}
            {brokenCount > 0 && onClearBroken && (
                <div className="bg-red-950/20 border border-red-500/20 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1">
                    <div className="flex items-center gap-3">
                        <span className="text-xl">💀</span>
                        <div>
                            <p className="text-xs font-bold text-red-200">Se detectaron {brokenCount} canales caídos/offline</p>
                            <p className="text-[10px] text-slate-400">Puedes eliminarlos de tu lista M3U automáticamente.</p>
                        </div>
                    </div>
                    <button 
                        onClick={handleClearBroken} 
                        className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-red-900/40 shrink-0"
                    >
                        🗑️ Eliminar Caídos
                    </button>
                </div>
            )}

            {isEdited && (
                <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-400 leading-relaxed max-w-md">
                        💡 Has editado el código M3U. Haz clic en <strong>Aplicar Cambios</strong> para sincronizar estas modificaciones con el gestor visual de canales.
                    </p>
                    <div className="flex gap-2 w-full sm:w-auto">
                        <button 
                            onClick={handleDiscard}
                            className="flex-1 sm:flex-none px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-600 transition-all"
                        >
                            Descartar
                        </button>
                        <button 
                            onClick={handleApply}
                            className="flex-1 sm:flex-none px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-green-900/20 transition-all"
                        >
                            Aplicar Cambios
                        </button>
                    </div>
                </div>
            )}

            <div className="relative group">
                <textarea
                    value={localContent}
                    onChange={handleChange}
                    className="w-full h-80 bg-slate-900 border border-slate-700 text-slate-300 rounded-xl p-4 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all shadow-inner resize-y custom-scrollbar"
                    placeholder="#EXTM3U&#10;El contenido de su archivo .m3u aparecerá aquí..."
                />
                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button 
                        onClick={handleCopy}
                        className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                            copied 
                                ? 'bg-green-600 border-green-500 text-white' 
                                : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300'
                        }`}
                    >
                        {copied ? '¡Copiado!' : '📋 Copiar'}
                    </button>
                </div>
            </div>

            <div className="text-[10px] text-slate-500 flex items-center justify-between px-1">
                <span>Líneas de código: {localContent.split('\n').length}</span>
                <span>Soporta directivas #EXTINF y URLs directas</span>
            </div>
        </div>
    );
};

