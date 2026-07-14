import React, { useState, useRef } from 'react';
import { PlaylistItem, RemoteSource, ItemType } from '../types';
import { FolderIcon } from './icons/FolderIcon';
import { UploadIcon } from './icons/UploadIcon';
import { VideoPlayer } from './VideoPlayer';
import { PlayIcon } from './icons/PlayIcon';
import { LinkIcon } from './icons/LinkIcon';
import { RefreshIcon } from './icons/RefreshIcon';
import { TrashIcon } from './icons/TrashIcon';
import { parseM3uContent } from '../utils/m3u';

interface EntryFormProps {
    remoteSources: RemoteSource[];
    onUpdateRemoteSources: (sources: RemoteSource[]) => void;
    onAddItem: (item: Omit<PlaylistItem, 'id'>) => void;
    onAddItems: (items: Omit<PlaylistItem, 'id'>[], sourceId?: string) => void;
    onSyncSource: (items: Omit<PlaylistItem, 'id'>[], sourceId: string) => void;
    onRemoveSourceItems: (sourceId: string) => void;
    onClearAllRemoteSources: () => void; // Nuevo prop
}

export const EntryForm: React.FC<EntryFormProps> = ({ 
    remoteSources,
    onUpdateRemoteSources,
    onAddItem, 
    onAddItems, 
    onSyncSource, 
    onRemoveSourceItems,
    onClearAllRemoteSources // Nuevo prop
}) => {
    const [name, setName] = useState('');
    const [group, setGroup] = useState('');
    const [logo, setLogo] = useState('');
    const [url, setUrl] = useState('');
    const [chno, setChno] = useState('');
    const [itemType, setItemType] = useState<ItemType>('tv');
    
    const [m3uUrl, setM3uUrl] = useState('');
    const [remoteImportType, setRemoteImportType] = useState<'auto' | 'tv' | 'radio'>('auto');
    const [isLoadingUrl, setIsLoadingUrl] = useState(false);
    
    const [showPreview, setShowPreview] = useState(false);
    const [localServerPort, setLocalServerPort] = useState('8000');
    
    const m3uInputRef = useRef<HTMLInputElement>(null);
    const directoryInputRef = useRef<HTMLInputElement>(null);

    const cleanFileName = (fileName: string): string => {
        const nameWithoutExt = fileName.lastIndexOf('.') > 0 ? fileName.substring(0, fileName.lastIndexOf('.')) : fileName;
        return nameWithoutExt.replace(/[._-]/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const fetchM3uFromUrl = async (targetUrl: string, forcedType?: ItemType): Promise<Omit<PlaylistItem, 'id'>[]> => {
        const response = await fetch(targetUrl);
        if (!response.ok) throw new Error(`Error ${response.status}`);
        const content = await response.text();
        return parseM3uContent(content, forcedType);
    };

    const handleAddRemoteSource = async () => {
        if (!m3uUrl.trim()) return;
        setIsLoadingUrl(true);
        try {
            const sourceId = crypto.randomUUID();
            const forcedType = remoteImportType === 'auto' ? undefined : remoteImportType as ItemType;
            const newItems = await fetchM3uFromUrl(m3uUrl, forcedType);
            if (newItems.length > 0) {
                onAddItems(newItems, sourceId);
                const urlObj = new URL(m3uUrl);
                const pathParts = urlObj.pathname.split('/');
                const fileName = pathParts[pathParts.length - 1] || 'Lista Remota';
                onUpdateRemoteSources([...remoteSources, {
                    id: sourceId,
                    url: m3uUrl,
                    name: fileName,
                    itemCount: newItems.length,
                    lastSync: Date.now()
                }]);
                setM3uUrl('');
            }
        } catch (error: any) { alert(`Error: ${error.message}`); }
        finally { setIsLoadingUrl(false); }
    };

    const syncRemoteSource = async (source: RemoteSource) => {
        try {
            const newItems = await fetchM3uFromUrl(source.url);
            if (newItems.length > 0) {
                onSyncSource(newItems, source.id);
                onUpdateRemoteSources(remoteSources.map(s => s.id === source.id ? { ...s, itemCount: newItems.length, lastSync: Date.now() } : s));
            }
        } catch (error: any) { alert(`Error al sincronizar: ${error.message}`); }
    };

    const removeRemoteSource = (id: string) => {
        const source = remoteSources.find(s => s.id === id);
        if (source && window.confirm(`¿Desvincular "${source.name}"? Esto eliminará todos los canales asociados a esta fuente.`)) {
            onRemoveSourceItems(id);
            onUpdateRemoteSources(remoteSources.filter(s => s.id !== id));
        }
    };

    const handleM3uUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            const newItems = parseM3uContent(content);
            if (newItems.length > 0) onAddItems(newItems);
            if (m3uInputRef.current) m3uInputRef.current.value = '';
        };
        reader.readAsText(file);
    };

    const handleDirectoryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const mediaItems: Omit<PlaylistItem, 'id'>[] = [];
        Array.from(files).forEach((file: File) => {
            if (file.name.startsWith('.')) return;
            const isMedia = /\.(mp4|mkv|avi|mp3|m4a|ts)$/i.test(file.name);
            const isAudio = /\.(mp3|m4a|ogg|wav)$/i.test(file.name);
            if (isMedia) {
                mediaItems.push({
                    name: cleanFileName(file.name),
                    url: `http://localhost:${localServerPort}/${file.name}`,
                    group: 'Local',
                    logo: '',
                    type: isAudio ? 'radio' : 'tv'
                });
            }
        });
        if (mediaItems.length > 0) onAddItems(mediaItems);
        if (directoryInputRef.current) directoryInputRef.current.value = '';
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !url.trim()) return;
        onAddItem({ name, group, logo, url, type: itemType, chno });
        setName(''); setGroup(''); setLogo(''); setUrl(''); setChno(''); setShowPreview(false);
    };

    return (
        <div className="bg-slate-800 rounded-lg shadow-lg p-6 border border-slate-700">
            <h2 className="text-xl font-bold text-sky-400 mb-6">Añadir Contenido</h2>
            <div className="flex flex-wrap gap-3 mb-8">
                <button type="button" onClick={() => m3uInputRef.current?.click()} className="flex-1 flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white py-2.5 px-4 rounded-xl transition-all text-sm font-bold border border-slate-600">
                    <UploadIcon /> M3U Local
                </button>
                <button type="button" onClick={() => directoryInputRef.current?.click()} className="flex-1 flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white py-2.5 px-4 rounded-xl transition-all text-sm font-bold border border-slate-600">
                    <FolderIcon /> Carpeta
                </button>
            </div>

            <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-700/50 mb-8">
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-3 tracking-widest">URL Remota (.m3u)</label>
                <div className="flex bg-slate-900 p-1 rounded-lg mb-3 border border-slate-800">
                    <button onClick={() => setRemoteImportType('auto')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${remoteImportType === 'auto' ? 'bg-sky-600 text-white' : 'text-slate-500'}`}>Auto-Detectar</button>
                    <button onClick={() => setRemoteImportType('tv')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${remoteImportType === 'tv' ? 'bg-sky-600 text-white' : 'text-slate-500'}`}>Forzar TV</button>
                    <button onClick={() => setRemoteImportType('radio')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${remoteImportType === 'radio' ? 'bg-sky-600 text-white' : 'text-slate-500'}`}>Forzar Radio</button>
                </div>
                <div className="flex gap-2">
                    <div className="relative flex-grow">
                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none"><LinkIcon /></div>
                        <input type="url" value={m3uUrl} onChange={(e) => setM3uUrl(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 pl-10 pr-3 text-white focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all text-sm" placeholder="https://mi-lista.m3u" />
                    </div>
                    <button type="button" onClick={handleAddRemoteSource} disabled={!m3uUrl.trim() || isLoadingUrl} className="bg-sky-600 hover:bg-sky-500 text-white px-5 rounded-xl transition-all text-xs font-black uppercase disabled:opacity-30 min-w-[80px]">
                        {isLoadingUrl ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : 'Añadir'}
                    </button>
                </div>
                {remoteSources.length > 0 && (
                    <div className="mt-4 space-y-2 max-h-32 overflow-y-auto custom-scrollbar">
                        {remoteSources.map((source) => (
                            <div key={source.id} className="flex items-center justify-between bg-slate-900/60 p-2 rounded-xl border border-slate-700/40">
                                <span className="text-[10px] font-bold truncate max-w-[150px]">{source.name}</span>
                                <div className="flex gap-1">
                                    <button onClick={() => syncRemoteSource(source)} className="p-1.5 text-sky-400 hover:bg-sky-400/10 rounded-lg" title="Sincronizar fuente"><RefreshIcon /></button>
                                    <button onClick={() => removeRemoteSource(source.id)} className="p-1.5 text-red-400 hover:bg-red-400/10 rounded-lg" title="Desvincular fuente"><TrashIcon /></button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {remoteSources.length > 0 && (
                    <button 
                        onClick={onClearAllRemoteSources} 
                        className="w-full bg-red-900/20 hover:bg-red-900/40 text-red-400 py-2.5 rounded-xl border border-red-900/30 text-[10px] font-black uppercase tracking-widest transition-all mt-4"
                    >
                        🗑️ Desvincular Todas las Fuentes Remotas
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Añadir Canal Manual</span>
                    <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-700/50">
                        <button type="button" onClick={() => setItemType('tv')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${itemType === 'tv' ? 'bg-sky-600 text-white shadow-lg shadow-sky-900/40' : 'text-slate-500 hover:text-slate-300'}`}><span className="text-xs">📺</span> TV</button>
                        <button type="button" onClick={() => setItemType('radio')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${itemType === 'radio' ? 'bg-sky-600 text-white shadow-lg shadow-sky-900/40' : 'text-slate-500 hover:text-slate-300'}`}><span className="text-xs">📻</span> Radio</button>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-4">
                    <input className="col-span-3 bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-4 text-white text-sm focus:ring-2 focus:ring-sky-500 outline-none" value={chno} onChange={(e) => setChno(e.target.value)} placeholder="Nº" title="Número de canal" />
                    <input className="col-span-9 bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-4 text-white text-sm focus:ring-2 focus:ring-sky-500 outline-none" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del Canal" required />
                </div>
                <input className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-4 text-white text-sm focus:ring-2 focus:ring-sky-500 outline-none" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="Categoría (Grupo)" />
                <input className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-4 text-white text-sm focus:ring-2 focus:ring-sky-500 outline-none" value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="URL del Logo (Opcional)" />
                <div className="flex gap-2">
                    <input className="flex-grow bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-4 text-white text-sm font-mono focus:ring-2 focus:ring-sky-500 outline-none" value={url} onChange={(e) => { setUrl(e.target.value); setShowPreview(false); }} placeholder="URL del Stream (.m3u8, .mp4, etc)" required />
                    <button type="button" onClick={() => setShowPreview(true)} disabled={!url.trim()} className="bg-slate-700 hover:bg-slate-600 text-sky-400 p-2.5 rounded-xl border border-slate-600 disabled:opacity-30 transition-colors"><PlayIcon /></button>
                </div>
                {showPreview && url && (
                    <div className="animate-in fade-in zoom-in-95 duration-300 rounded-2xl overflow-hidden border border-slate-700 bg-black shadow-2xl">
                        <div className="bg-slate-900/80 px-4 py-2 flex justify-between items-center border-b border-slate-800">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Previsualización de Señal</span>
                            <button type="button" onClick={() => setShowPreview(false)} className="text-[10px] text-red-400 hover:text-red-300 font-black uppercase">Cerrar</button>
                        </div>
                        <VideoPlayer url={url} />
                    </div>
                )}
                <button type="submit" className="w-full bg-sky-600 hover:bg-sky-500 text-white font-black py-3 rounded-xl transition-all shadow-lg uppercase text-xs tracking-widest flex items-center justify-center gap-2 mt-2">
                    <PlayIcon /> Añadir a mi Lista
                </button>
            </form>
            <input type="file" ref={m3uInputRef} onChange={handleM3uUpload} accept=".m3u,.m3u8" className="hidden" />
            <input type="file" ref={directoryInputRef} onChange={handleDirectoryChange} webkitdirectory="" directory="" className="hidden" />
        </div>
    );
};