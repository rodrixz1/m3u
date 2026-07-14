import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { PlaylistItem, PlaylistTemplate, RemoteSource, ItemType } from './types';
import { EntryForm } from './components/EntryForm';
import { PlaylistPreview } from './components/PlaylistPreview';
import { M3uPreview } from './components/M3uPreview';
import { Header } from './components/Header';
import { ServerStatus } from './components/ServerStatus';
import { TemplateManager } from './components/TemplateManager';
import { DownloadIcon } from './components/icons/DownloadIcon';
import { parseM3uContent } from './utils/m3u';

const SYSTEM_TEMPLATES: PlaylistTemplate[] = [
    {
        id: 'system-cl',
        name: 'Ejemplo: Chile TV (Básico)',
        createdAt: Date.now(),
        items: [
            { id: '1', name: 'TVN Chile', group: 'Chile', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/TVN_Logo_2020.svg/1200px-TVN_Logo_2020.svg.png', url: 'https://mdstrm.com/live-stream-playlist/53230ec2b25390703c000109.m3u8', type: 'tv', isFavorite: true, chno: '1' },
            { id: '2', name: 'Mega', group: 'Chile', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/22/Logo_Mega.png', url: 'https://unlimited1-cl-isp.dps.live/mega/mega.smil/playlist.m3u8', type: 'tv', chno: '2' },
            { id: '3', name: 'Canal 13', group: 'Chile', logo: 'https://upload.wikimedia.org/wikipedia/commons/5/53/Canal_13_Chile_logo.png', url: 'https://d2j9v3f8p8n5n3.cloudfront.net/out/v1/4b9f36f9a0e44b92b6a7a7d77f884a44/index.m3u8', type: 'tv', chno: '3' }
        ]
    }
];

const App: React.FC = () => {
    const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
    const [remoteSources, setRemoteSources] = useState<RemoteSource[]>([]);
    const [verificationStatus, setVerificationStatus] = useState<Record<string, 'loading' | 'online' | 'error' | 'protected'>>({});
    const [serverActive, setServerActive] = useState(false);
    const [userTemplates, setUserTemplates] = useState<PlaylistTemplate[]>([]);
    const [activeFilter, setActiveFilter] = useState<'all' | 'tv' | 'radio' | 'favorites'>('all');

    useEffect(() => {
        try {
            const savedTemplates = localStorage.getItem('m3u_creator_templates');
            if (savedTemplates) setUserTemplates(JSON.parse(savedTemplates));
            
            const savedSources = localStorage.getItem('m3u_remote_sources');
            if (savedSources) setRemoteSources(JSON.parse(savedSources));

            const savedItems = localStorage.getItem('m3u_current_playlist');
            if (savedItems) setPlaylistItems(JSON.parse(savedItems));
        } catch (e) { console.error(e); }
    }, []);

    useEffect(() => { localStorage.setItem('m3u_creator_templates', JSON.stringify(userTemplates)); }, [userTemplates]);
    useEffect(() => { localStorage.setItem('m3u_remote_sources', JSON.stringify(remoteSources)); }, [remoteSources]);
    useEffect(() => { localStorage.setItem('m3u_current_playlist', JSON.stringify(playlistItems)); }, [playlistItems]);

    const allTemplates = useMemo(() => [...SYSTEM_TEMPLATES, ...userTemplates], [userTemplates]);

    const handleApplyM3uChanges = useCallback((newM3uText: string) => {
        const parsedItems = parseM3uContent(newM3uText);
        const itemsWithNewIds = parsedItems.map(item => ({ ...item, id: crypto.randomUUID() }));
        setPlaylistItems(itemsWithNewIds);
        setVerificationStatus({});
    }, []);

    const generateM3u = useCallback((items: PlaylistItem[]) => {
        const header = '#EXTM3U';
        if (items.length === 0) return header;
        const body = items.map(item => {
            const group = item.group ? ` group-title="${item.group}"` : '';
            const logo = item.logo ? ` tvg-logo="${item.logo}"` : '';
            const chno = item.chno ? ` tvg-chno="${item.chno}"` : '';
            const radio = item.type === 'radio' ? ' radio="true"' : '';
            return `#EXTINF:-1${chno}${group}${logo}${radio},${item.name}\n${item.url}`;
        }).join('\n');
        return `${header}\n${body}`;
    }, []);

    const addPlaylistItem = useCallback((item: Omit<PlaylistItem, 'id'>) => {
        setPlaylistItems(prev => [...prev, { ...item, id: crypto.randomUUID() }]);
    }, []);

    const addPlaylistItems = useCallback((items: Omit<PlaylistItem, 'id'>[], sourceId?: string) => {
        const newItems: PlaylistItem[] = items.map(item => ({ ...item, id: crypto.randomUUID(), sourceId }));
        setPlaylistItems(prev => [...prev, ...newItems]);
    }, []);

    const toggleFavorite = useCallback((id: string) => {
        setPlaylistItems(prev => prev.map(item => 
            item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
        ));
    }, []);

    const moveItem = useCallback((id: string, direction: 'up' | 'down' | 'top') => {
        setPlaylistItems(prev => {
            const index = prev.findIndex(item => item.id === id);
            if (index === -1) return prev;
            const newItems = [...prev];
            const [item] = newItems.splice(index, 1);
            if (direction === 'top') newItems.unshift(item);
            else if (direction === 'up') newItems.splice(Math.max(0, index - 1), 0, item);
            else if (direction === 'down') newItems.splice(Math.min(newItems.length, index + 1), 0, item);
            return newItems;
        });
    }, []);

    const syncPlaylistItemsFromSource = useCallback((items: Omit<PlaylistItem, 'id'>[], sourceId: string) => {
        const newItems: PlaylistItem[] = items.map(item => ({ ...item, id: crypto.randomUUID(), sourceId }));
        setPlaylistItems(prev => [...prev.filter(i => i.sourceId !== sourceId), ...newItems]);
        setVerificationStatus(prev => {
            const next = { ...prev };
            Object.keys(next).forEach(key => {
                if (playlistItems.find(i => i.id === key)?.sourceId === sourceId) delete next[key];
            });
            return next;
        });
    }, [playlistItems]);

    const removeItemsBySource = useCallback((sourceId: string) => {
        setPlaylistItems(prev => prev.filter(item => item.sourceId !== sourceId));
    }, []);

    const updatePlaylistItem = useCallback((updatedItem: PlaylistItem) => {
        setPlaylistItems(prev => prev.map(item => item.id === updatedItem.id ? updatedItem : item));
    }, []);

    const removePlaylistItem = useCallback((id: string) => {
        setPlaylistItems(prev => prev.filter(item => item.id !== id));
        setVerificationStatus(prev => {
            const next = { ...prev };
            delete next[id];
            return next;
        });
    }, []);

    const removePlaylistItems = useCallback((ids: string[]) => {
        const idSet = new Set(ids);
        setPlaylistItems(prev => prev.filter(item => !idSet.has(item.id)));
        setVerificationStatus(prev => {
            const next = { ...prev };
            ids.forEach(id => delete next[id]);
            return next;
        });
    }, []);

    const clearBrokenItems = useCallback(() => {
        const brokenIds = Object.keys(verificationStatus).filter(id => verificationStatus[id] === 'error');
        if (brokenIds.length === 0) {
            alert("No se detectaron canales caídos.");
            return;
        }
        if (window.confirm(`¿Eliminar ${brokenIds.length} canales offline? Esta acción no se puede deshacer.`)) removePlaylistItems(brokenIds);
    }, [verificationStatus, removePlaylistItems]);

    const deduplicatePlaylist = useCallback(() => {
        setPlaylistItems(prev => {
            const seen = new Set();
            const unique = prev.filter(item => !seen.has(item.url) && seen.add(item.url));
            if (prev.length - unique.length > 0) alert(`Eliminados ${prev.length - unique.length} duplicados.`);
            return unique;
        });
    }, []);

    const clearAll = useCallback(() => {
        if (window.confirm('¿Vaciar TODA la lista y desvincular fuentes? Esta acción no se puede deshacer.')) {
            setPlaylistItems([]);
            setRemoteSources([]);
            setVerificationStatus({});
            setActiveFilter('all');
        }
    }, []);

    const handleClearAllRemoteSources = useCallback(() => {
        if (window.confirm('¿Desvincular TODAS las fuentes remotas y eliminar sus canales asociados? Esta acción no se puede deshacer.')) {
            const remoteSourceIds = new Set(remoteSources.map(s => s.id));
            const removedCount = playlistItems.filter(item => item.sourceId && remoteSourceIds.has(item.sourceId)).length;
            
            setPlaylistItems(prev => prev.filter(item => !item.sourceId || !remoteSourceIds.has(item.sourceId)));
            setRemoteSources([]);
            setVerificationStatus(prev => {
                const next = { ...prev };
                playlistItems.forEach(item => {
                    if (item.sourceId && remoteSourceIds.has(item.sourceId)) {
                        delete next[item.id];
                    }
                });
                return next;
            });
            alert(`Desvinculadas todas las fuentes remotas y eliminados ${removedCount} canales asociados.`);
        }
    }, [remoteSources, playlistItems]);


    const loadTemplate = (template: PlaylistTemplate, replace: boolean) => {
        const itemsWithNewIds = template.items.map(item => ({ ...item, id: crypto.randomUUID() }));
        if (replace) {
            setPlaylistItems(itemsWithNewIds);
            setVerificationStatus({});
            setActiveFilter('all');
        } else {
            setPlaylistItems(prev => [...prev, ...itemsWithNewIds]);
        }
    };

    const deleteTemplate = (id: string) => setUserTemplates(prev => prev.filter(t => t.id !== id));

    const filteredItems = useMemo(() => {
        if (activeFilter === 'all') return playlistItems;
        if (activeFilter === 'favorites') return playlistItems.filter(item => item.isFavorite);
        return playlistItems.filter(item => item.type === activeFilter);
    }, [playlistItems, activeFilter]);

    const m3uContent = useMemo(() => generateM3u(playlistItems), [playlistItems, generateM3u]);

    useEffect(() => {
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: 'SET_M3U_CONTENT', content: m3uContent });
            setServerActive(true);
        }
    }, [m3uContent]);

    const handleSaveFile = (type: 'all' | 'tv' | 'radio' | 'favorites' = 'all') => {
        const itemsToSave = type === 'all' ? playlistItems : (type === 'favorites' ? playlistItems.filter(i => i.isFavorite) : playlistItems.filter(i => i.type === type));
        if (itemsToSave.length === 0 && type !== 'all') {
            alert("No hay canales en esta categoría.");
            return;
        }
        const blob = new Blob([generateM3u(itemsToSave)], { type: 'application/mpegurl' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lista_${type}.m3u`;
        a.click();
    };

    return (
        <div className="min-h-screen bg-slate-900 text-slate-200 pb-12">
            <Header />
            <main className="container mx-auto p-4 md:p-8">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                    <div className="xl:col-span-4 flex flex-col gap-6">
                        <EntryForm 
                            remoteSources={remoteSources}
                            onUpdateRemoteSources={setRemoteSources}
                            onAddItem={addPlaylistItem} 
                            onAddItems={addPlaylistItems} 
                            onSyncSource={syncPlaylistItemsFromSource}
                            onRemoveSourceItems={removeItemsBySource}
                            onClearAllRemoteSources={handleClearAllRemoteSources}
                        />
                        <TemplateManager templates={allTemplates} onLoadTemplate={loadTemplate} onDeleteTemplate={deleteTemplate} />
                        <ServerStatus isActive={serverActive && playlistItems.length > 0} />
                        <div className="bg-slate-800 rounded-lg shadow-lg p-6 border border-slate-700 flex flex-col gap-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-1">Acciones Globales</h3>
                            <button onClick={() => handleSaveFile('all')} disabled={playlistItems.length === 0}
                                className="bg-sky-600 text-white font-bold py-3 px-4 rounded-xl hover:bg-sky-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-sky-900/20">
                                <DownloadIcon /> Descargar Todo (.m3u)
                            </button>
                            <div className="grid grid-cols-3 gap-2">
                                <button onClick={() => handleSaveFile('tv')} disabled={!playlistItems.some(i => i.type === 'tv')} className="bg-slate-700 text-slate-200 text-[9px] font-black uppercase py-2.5 rounded-lg hover:bg-slate-600 border border-slate-600">Sólo TV</button>
                                <button onClick={() => handleSaveFile('radio')} disabled={!playlistItems.some(i => i.type === 'radio')} className="bg-slate-700 text-slate-200 text-[9px] font-black uppercase py-2.5 rounded-lg hover:bg-slate-600 border border-slate-600">Sólo Radio</button>
                                <button onClick={() => handleSaveFile('favorites')} disabled={!playlistItems.some(i => i.isFavorite)} className="bg-slate-700 text-amber-400 text-[9px] font-black uppercase py-2.5 rounded-lg hover:bg-slate-600 border border-slate-600">Favoritos</button>
                            </div>
                            <div className="h-px bg-slate-700 my-2"></div>
                            <button onClick={clearAll} className="w-full bg-red-900/20 hover:bg-red-900/40 text-red-400 py-3 rounded-xl border border-red-900/30 text-[10px] font-black uppercase tracking-widest transition-all">
                                🗑️ Vaciar Lista Completa
                            </button>
                        </div>
                    </div>
                    <div className="xl:col-span-8 flex flex-col gap-6">
                        <PlaylistPreview 
                            items={filteredItems} 
                            allItemsCount={playlistItems.length}
                            activeFilter={activeFilter}
                            onFilterChange={setActiveFilter}
                            verificationStatus={verificationStatus}
                            setVerificationStatus={setVerificationStatus}
                            onRemoveItem={removePlaylistItem}
                            onRemoveItems={removePlaylistItems}
                            onUpdateItem={updatePlaylistItem}
                            onDeduplicate={deduplicatePlaylist}
                            onClearBroken={clearBrokenItems}
                            onToggleFavorite={toggleFavorite}
                            onMoveItem={moveItem}
                        />
                        <M3uPreview 
                            content={m3uContent} 
                            onApplyChanges={handleApplyM3uChanges}
                            onClearBroken={clearBrokenItems}
                            brokenCount={Object.keys(verificationStatus).filter(id => verificationStatus[id] === 'error').length}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;