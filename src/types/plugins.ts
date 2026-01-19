import type { EditorDocument } from './editor';
import { EditorStore } from '../store/EditorStore';

export type Command = (state: EditorDocument, ...args: any[]) => EditorDocument;

export interface EditorPlugin {
    name: string;
    // Initialize plugin (register commands, etc.)
    init?: (store: EditorStore) => void;
    // Commands provided by this plugin
    commands?: Record<string, Command>;
    // Keyboard shortcuts: 'Mod-b': 'toggleBold'
    keymap?: Record<string, string>;
    // Handle native events (return true if handled)
    onKeyDown?: (e: KeyboardEvent, store: EditorStore) => boolean;
}
