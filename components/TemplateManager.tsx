import React, { useState } from 'react';
import { PlaylistTemplate } from '../types';
import { BookmarkIcon } from './icons/BookmarkIcon';
import { TrashIcon } from './icons/TrashIcon';

interface TemplateManagerProps {
    templates: PlaylistTemplate[];
    onLoadTemplate: (template: PlaylistTemplate, replace: boolean) => void;
    onDeleteTemplate: (id: string) => void;
}

export const TemplateManager: React.FC<TemplateManagerProps> = ({ templates, onLoadTemplate, onDeleteTemplate }) => {
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
        <div className="bg-slate-800 rounded-lg shadow-lg p-6 border border-slate-700">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-sky-400 flex items-center gap-2">
                    <BookmarkIcon />
                    Biblioteca de Ejemplos
                </h2>
                <div className="group relative">
                    <span className="cursor-help bg-slate-700 text-slate-400 w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold border border-slate-600">?</span>
                    <div className="absolute bottom-full right-0 mb-2 w-48 p-2 bg-slate-900 text-[10px] text-slate-300 rounded border border-slate-700 hidden group-hover:block z-20 shadow-xl pointer-events-none">
                        Haz clic en un ejemplo para cargarlo. "Reemplazar" borrará tu lista actual.
                    </div>
                </div>
            </div>
            
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {templates.length === 0 ? (
                    <div className="py-8 text-center border-2 border-dashed border-slate-700 rounded-xl">
                        <p className="text-xs text-slate-500 uppercase font-black">No tienes ejemplos guardados</p>
                        <p className="text-[10px] text-slate-600 mt-1">Usa "Guardar como Ejemplo" para crear uno</p>
                    </div>
                ) : (
                    templates.map((template) => (
                        <div 
                            key={template.id} 
                            className={`group flex flex-col bg-slate-900/50 border rounded-xl transition-all overflow-hidden ${
                                selectedId === template.id 
                                    ? 'border-sky-500 ring-1 ring-sky-500/50 shadow-[0_0_20px_rgba(14,165,233,0.1)]' 
                                    : 'border-slate-700 hover:border-slate-500'
                            }`}
                        >
                            <div 
                                className="flex items-center justify-between p-3 cursor-pointer" 
                                onClick={() => setSelectedId(selectedId === template.id ? null : template.id)}
                            >
                                <div className="flex-grow">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-bold text-slate-200">{template.name}</h3>
                                        {template.id.startsWith('system-') && (
                                            <span className="text-[8px] bg-sky-500/10 text-sky-400 px-1.5 py-0.5 rounded border border-sky-500/20 font-black uppercase">Sistema</span>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 uppercase font-black">
                                        {template.items.length} canales • {new Date(template.createdAt).toLocaleDateString()}
                                    </p>
                                </div>
                                {!template.id.startsWith('system-') && (
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); onDeleteTemplate(template.id); }}
                                        className="p-2 text-slate-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                                        title="Eliminar plantilla"
                                    >
                                        <TrashIcon />
                                    </button>
                                )}
                            </div>

                            {selectedId === template.id && (
                                <div className="bg-slate-800/80 p-3 border-t border-slate-700 flex gap-2 animate-in slide-in-from-top-2 duration-200">
                                    <button 
                                        onClick={() => onLoadTemplate(template, false)}
                                        className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-black uppercase rounded-lg transition-colors"
                                    >
                                        Añadir
                                    </button>
                                    <button 
                                        onClick={() => onLoadTemplate(template, true)}
                                        className="flex-1 py-2 bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black uppercase rounded-lg transition-colors shadow-lg shadow-sky-900/20"
                                    >
                                        Reemplazar
                                    </button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};
