import { PlaylistItem, ItemType } from '../types';

/**
 * Parses raw M3U string content into a list of PlaylistItem (without IDs).
 */
export const parseM3uContent = (content: string, forcedType?: ItemType): Omit<PlaylistItem, 'id'>[] => {
    const lines = content.split('\n');
    const items: Omit<PlaylistItem, 'id'>[] = [];
    let currentItem: Partial<Omit<PlaylistItem, 'id'>> = {};

    lines.forEach((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('#EXTINF:')) {
            // Extract channel name (everything after the last comma on the EXTINF line)
            const nameMatch = trimmed.match(/,(.*)$/);
            if (nameMatch) {
                currentItem.name = nameMatch[1].trim();
            } else {
                currentItem.name = 'Canal sin nombre';
            }

            // Extract group-title
            const groupMatch = trimmed.match(/group-title="([^"]+)"/);
            if (groupMatch) currentItem.group = groupMatch[1];

            // Extract tvg-logo
            const logoMatch = trimmed.match(/tvg-logo="([^"]+)"/);
            if (logoMatch) currentItem.logo = logoMatch[1];

            // Extract tvg-chno (channel number)
            const chnoMatch = trimmed.match(/tvg-chno="([^"]+)"/);
            if (chnoMatch) currentItem.chno = chnoMatch[1];

            // Detect radio channel
            const radioTags = trimmed.match(/radio="true"/i);
            const isRadioByName = currentItem.name?.toLowerCase().includes('radio') || 
                                 currentItem.name?.toLowerCase().includes(' fm') ||
                                 currentItem.name?.toLowerCase().includes(' am');
            const isRadioByGroup = currentItem.group?.toLowerCase().includes('radio');

            if (forcedType) {
                currentItem.type = forcedType;
            } else {
                currentItem.type = (radioTags || isRadioByName || isRadioByGroup) ? 'radio' : 'tv';
            }
        } else if (trimmed && !trimmed.startsWith('#')) {
            currentItem.url = trimmed;
            // Only add if we have a URL. If name is missing but we have a URL, provide a fallback name
            if (currentItem.url) {
                const finalName = currentItem.name || `Canal ${items.length + 1}`;
                items.push({
                    name: finalName,
                    url: currentItem.url,
                    group: currentItem.group || '',
                    logo: currentItem.logo || '',
                    chno: currentItem.chno || '',
                    type: currentItem.type || 'tv'
                });
            }
            currentItem = {};
        }
    });
    return items;
};
