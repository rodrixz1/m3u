import 'react';

declare global {
    namespace React {
        interface InputHTMLAttributes<T> {
            webkitdirectory?: string;
            directory?: string;
        }
    }
}

export interface RemoteSource {
    id: string;
    url: string;
    name: string;
    itemCount: number;
    lastSync: number;
}

export type ItemType = 'tv' | 'radio';

export interface PlaylistItem {
  id: string;
  name: string;
  group: string;
  logo: string;
  url: string;
  type: ItemType;
  chno?: string;
  isFavorite?: boolean;
  sourceId?: string;
}

export interface PlaylistTemplate {
  id: string;
  name: string;
  items: PlaylistItem[];
  createdAt: number;
}