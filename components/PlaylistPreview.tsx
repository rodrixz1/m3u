import React, { useState, useCallback, useMemo } from 'react';
import { PlaylistItem, ItemType } from '../types';
import { TrashIcon } from './icons/TrashIcon';
import { EditIcon } from './icons/EditIcon';
import { PlayIcon } from './icons/PlayIcon';
import { ListIcon } from './icons/ListIcon';
import { VideoPlayer } from './VideoPlayer';

interface PlaylistPreviewProps {
    items: PlaylistItem[];
    allItemsCount: number;
    activeFilter: 'all' | 'tv' | 'radio' | 'favorites';
    onFilterChange: (filter: 'all' | 'tv' | 'radio' | 'favorites') => void;
    verificationStatus: Record<string, 'loading' | 'online' | 'error' | 'protected'>;
    setVerificationStatus: React.Dispatch<React.SetStateAction<Record<string, 'loading' | 'online' | 'error' | 'protected'>>>;
    onRemoveItem: (id: string) => void;
    onRemoveItems: (ids: string[]) => void;
    onUpdateItem: (item: PlaylistItem) => void;
    onDeduplicate: () => void;
    onClearBroken: () => void;
    onToggleFavorite: (id: string) => void;
    onMoveItem: (id: string, direction: 'up' | 'down' | 'top') => void;
}

export const PlaylistPreview: React.FC<PlaylistPreviewProps> = ({ 
    items, 
    allItemsCount,
    activeFilter,
    onFilterChange,
    verificationStatus, 
    setVerificationStatus,
    onRemoveItem, 
    onRemoveItems,
    onUpdateItem, 
    onDeduplicate,
    onClearBroken,
    onToggleFavorite,
    onMoveItem
}) => {
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<PlaylistItem>>({});
    const [isEditMode, setIsEditMode] = useState(false);

    const handleVerifySignal = async () => {
        if (items.length === 0) return;
        
        const batchSize = 35; // Verificar hasta 35 canales en paralelo
        const list = [...items];
        
        const verifyItem = async (item: PlaylistItem) => {
            setVerificationStatus(prev => ({ ...prev, [item.id]: 'loading' }));
            
            try {
                const isMixedContent = window.location.protocol === 'https:' && item.url.startsWith('http:');
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout for speed
                
                try {
                    const res = await fetch(item.url, { 
                        method: 'HEAD', 
                        signal: controller.signal,
                        cache: 'no-store'
                    });
                    clearTimeout(timeoutId);
                    if (res.ok) {
                        setVerificationStatus(prev => ({ ...prev, [item.id]: 'online' }));
                        return;
                    }
                } catch (e) {}

                const controller2 = new AbortController();
                const timeoutId2 = setTimeout(() => controller2.abort(), 4000);
                
                try {
                    await fetch(item.url, { 
                        mode: 'no-cors', 
                        signal: controller2.signal,
                        cache: 'no-store'
                    });
                    clearTimeout(timeoutId2);
                    setVerificationStatus(prev => ({ ...prev, [item.id]: 'protected' }));
                } catch (err: any) {
                    if (isMixedContent) {
                        setVerificationStatus(prev => ({ ...prev, [item.id]: 'protected' }));
                    } else {
                        setVerificationStatus(prev => ({ ...prev, [item.id]: 'error' }));
                    }
                }
            } catch (globalError) {
                setVerificationStatus(prev => ({ ...prev, [item.id]: 'error' }));
            }
        };

        // Process in batches of batchSize
        for (let i = 0; i < list.length; i += batchSize) {
            const batch = list.slice(i, i + batchSize);
            await Promise.all(batch.map(item => verifyItem(item)));
        }
    };

    const handleEdit = (item: PlaylistItem) => {
        setEditingId(item.id);
        setEditForm(item);
    };

    const handleSaveEdit = () => {
        if (editingId && editForm) {
            onUpdateItem(editForm as PlaylistItem);
            setEditingId(null);
        }
    };

    const handleNext = useCallback(() => {
        if (!previewUrl) return;
        const currentIndex = items.findIndex(i => i.url === previewUrl);
        if (currentIndex !== -1 && currentIndex < items.length - 1) {
            setPreviewUrl(items[currentIndex + 1].url);
        }
    }, [previewUrl, items]);

    const handlePrev = useCallback(() => {
        if (!previewUrl) return;
        const currentIndex = items.findIndex(i => i.url === previewUrl);
        if (currentIndex > 0) {
            setPreviewUrl(items[currentIndex - 1].url);
        }
    }, [previewUrl, items]);

    const offlineCount = useMemo(() => 
        items.filter(i => verificationStatus[i.id] === 'error').length
    , [items, verificationStatus]);

    return (
        <div className="bg-slate-800 rounded-lg shadow-lg border border-slate-700 flex flex-col h-full overflow-hidden">
            <div className="p-6 border-b border-slate-700 bg-slate-800/50 backdrop-blur-sm sticky top-0 z-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-sky-500/10 rounded-lg"><ListIcon /></div>
                        <div>
                            <h2 className="text-xl font-bold text-white leading-tight">Gestión de Canales</h2>
                            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{allItemsCount} Canales en total</p>
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex bg-slate-900/60 p-1 rounded-xl border border-slate-700/50">
                            {(['all', 'favorites', 'tv', 'radio'] as const).map(f => (
                                <button key={f} onClick={() => onFilterChange(f)} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all ${activeFilter === f ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>
                                    {f === 'all' ? 'Todos' : f === 'favorites' ? '⭐ Favs' : f === 'tv' ? '📺 TV' : '📻 Radio'}
                                </button>
                            ))}
                        </div>
                        <button 
                            onClick={() => setIsEditMode(!isEditMode)} 
                            className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl border transition-all ${isEditMode ? 'bg-amber-600 border-amber-500 text-white shadow-lg shadow-amber-900/20' : 'bg-slate-700 border-slate-600 text-slate-300 hover:bg-slate-600'}`}
                        >
                            {isEditMode ? '✅ Guardar Orden' : '🔃 Organizar / Favs'}
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button onClick={handleVerifySignal} className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-sky-400 text-[9px] font-black uppercase tracking-widest rounded-lg border border-slate-600 transition-all shadow-sm">
                        📡 Verificar Señales
                    </button>
                    <button onClick={onDeduplicate} className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 text-[9px] font-black uppercase tracking-widest rounded-lg border border-slate-600 transition-all">
                        👯 Limpiar Duplicados
                    </button>
                    {offlineCount > 0 && (
                        <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2">
                            <div className="h-4 w-px bg-slate-700"></div>
                            <button onClick={onClearBroken} className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-500 text-white text-[9px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg shadow-red-900/40">
                                💀 Eliminar {offlineCount} Caídos
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-grow overflow-y-auto max-h-[700px] custom-scrollbar p-4 bg-slate-900/20">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((item, index) => (
                        <div key={item.id} className={`group relative bg-slate-800/40 border rounded-2xl p-4 transition-all hover:shadow-xl ${item.isFavorite ? 'border-amber-500/40 bg-amber-500/[0.04]' : 'border-slate-700/60 hover:border-sky-500/50'} ${verificationStatus[item.id] === 'error' ? 'border-red-900/50 bg-red-950/5 grayscale-[0.5]' : ''}`}>
                            <div className="flex gap-4">
                                <div className="flex flex-col items-center justify-center min-w-[32px] h-14 bg-slate-900/80 rounded-lg border border-slate-700/50 shadow-inner">
                                    <span className={`text-[12px] font-black ${item.chno ? 'text-sky-400' : 'text-slate-600'}`}>
                                        {item.chno || (index + 1)}
                                    </span>
                                    <span className="text-[6px] font-black uppercase text-slate-500 tracking-tighter">CH</span>
                                </div>

                                <div className="relative w-14 h-14 bg-slate-900 rounded-xl overflow-hidden border border-slate-700 shrink-0 flex items-center justify-center shadow-inner">
                                    {item.logo ? <img src={item.logo} alt="" className="w-full h-full object-contain" /> : <div className="text-slate-600 uppercase font-black text-xl">{item.name[0]}</div>}
                                    <div className={`absolute top-0 right-0 w-3.5 h-3.5 border-2 border-slate-900 rounded-full ${
                                        verificationStatus[item.id] === 'online' ? 'bg-green-500' : 
                                        verificationStatus[item.id] === 'protected' ? 'bg-amber-500' :
                                        verificationStatus[item.id] === 'error' ? 'bg-red-500' : 
                                        verificationStatus[item.id] === 'loading' ? 'bg-sky-500 animate-pulse' : 'bg-slate-700'
                                    }`}></div>
                                </div>
                                <div className="flex-grow min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <h3 className="text-sm font-bold text-white truncate group-hover:text-sky-400 transition-colors">{item.name}</h3>
                                        {item.isFavorite && <span className="text-amber-400 text-xs drop-shadow-sm">⭐</span>}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`px-1.5 py-0.5 rounded text-[7px] font-black uppercase border ${item.type === 'tv' ? 'bg-sky-500/10 text-sky-400 border-sky-500/20' : 'bg-purple-500/10 text-purple-400 border-purple-500/20'}`}>{item.type === 'tv' ? '📺 TV' : '📻 Radio'}</span>
                                        <p className="text-[10px] text-slate-500 uppercase font-black truncate tracking-tight">{item.group || 'Sin Grupo'}</p>
                                    </div>
                                </div>
                            </div>

                            {isEditMode ? (
                                <div className="flex items-center justify-between gap-1.5 mt-3 pt-3 border-t border-slate-700/50 animate-in fade-in slide-in-from-bottom-1">
                                    <div className="flex gap-1">
                                        <button onClick={() => onMoveItem(item.id, 'top')} className="p-2 bg-slate-900 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg border border-slate-700 transition-colors" title="Al principio">⏫</button>
                                        <button onClick={() => onMoveItem(item.id, 'up')} className="p-2 bg-slate-900 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg border border-slate-700 transition-colors" title="Subir">🔼</button>
                                        <button onClick={() => onMoveItem(item.id, 'down')} className="p-2 bg-slate-900 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg border border-slate-700 transition-colors" title="Bajar">🔽</button>
                                    </div>
                                    <div className="flex gap-1">
                                        <button onClick={() => onToggleFavorite(item.id)} className={`p-2 rounded-lg border transition-all ${item.isFavorite ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-inner' : 'bg-slate-900 text-slate-500 border-slate-700 hover:text-amber-400'}`} title="Favorito">
                                            {item.isFavorite ? '⭐' : '☆'}
                                        </button>
                                        <button onClick={() => onRemoveItem(item.id)} className="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 border border-red-500/20 transition-all"><TrashIcon /></button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-end gap-1.5 mt-3 pt-3 border-t border-slate-700/50 opacity-0 group-hover:opacity-100 transition-all">
                                    <button onClick={() => setPreviewUrl(item.url)} className="p-2 bg-sky-500/10 text-sky-400 rounded-lg hover:bg-sky-500/20 border border-sky-500/20 transition-colors" title="Ver en Web"><PlayIcon /></button>
                                    <button onClick={() => handleEdit(item)} className="p-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 border border-slate-600 transition-colors" title="Editar"><EditIcon /></button>
                                    <button onClick={() => onRemoveItem(item.id)} className="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 border border-red-500/20 transition-colors" title="Eliminar"><TrashIcon /></button>
                                </div>
                            )}
                        </div>
                    ))}
                    {items.length === 0 && (
                        <div className="col-span-full py-24 text-center">
                            <div className="inline-block p-5 bg-slate-800 rounded-full mb-4 text-slate-600 shadow-inner"><ListIcon /></div>
                            <h3 className="text-slate-400 font-bold uppercase tracking-widest text-sm">Lista vacía</h3>
                        </div>
                    )}
                </div>
            </div>

            {previewUrl && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-300">
                    <div className="w-full max-w-4xl bg-slate-900 rounded-3xl overflow-hidden border border-slate-700 shadow-2xl">
                        <div className="p-4 bg-slate-800 flex justify-between items-center border-b border-slate-700">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                <span className="text-xs font-black text-white uppercase tracking-widest">Reproductor Integrado</span>
                            </div>
                            <button onClick={() => setPreviewUrl(null)} className="px-4 py-1.5 bg-red-500/10 text-red-400 rounded-xl hover:bg-red-500/20 text-[10px] font-black uppercase tracking-widest border border-red-500/20 transition-all">Cerrar</button>
                        </div>
                        <div className="aspect-video bg-black">
                            <VideoPlayer 
                                url={previewUrl} 
                                onNext={handleNext}
                                onPrev={handlePrev}
                            />
                        </div>
                    </div>
                </div>
            )}

            {editingId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <div className="w-full max-w-md bg-slate-800 rounded-2xl p-6 border border-slate-700 shadow-2xl animate-in zoom-in-95">
                        <h3 className="text-lg font-bold text-white mb-4">Editar Canal</h3>
                        <div className="space-y-4">
                            <div className="grid grid-cols-4 gap-4">
                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-widest">Nº</label>
                                    <input className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm focus:ring-2 focus:ring-sky-500 outline-none text-white" value={editForm.chno || ''} onChange={e => setEditForm({...editForm, chno: e.target.value})} placeholder="0" />
                                </div>
                                <div className="col-span-3">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-widest">Nombre</label>
                                    <input className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm focus:ring-2 focus:ring-sky-500 outline-none text-white" value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} placeholder="Nombre" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-widest">Grupo</label>
                                <input className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm focus:ring-2 focus:ring-sky-500 outline-none text-white" value={editForm.group} onChange={e => setEditForm({...editForm, group: e.target.value})} placeholder="Grupo" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-widest">URL</label>
                                <input className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm font-mono focus:ring-2 focus:ring-sky-500 outline-none text-white" value={editForm.url} onChange={e => setEditForm({...editForm, url: e.target.value})} placeholder="URL" />
                            </div>
                            <div className="flex gap-2 pt-4">
                                <button onClick={() => setEditingId(null)} className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Cancelar</button>
                                <button onClick={handleSaveEdit} className="flex-1 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Guardar</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};