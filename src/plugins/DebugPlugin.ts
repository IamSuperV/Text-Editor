import type { EditorPlugin } from '../types/plugins';
import type { EditorDocument } from '../types/editor';

export const DebugPlugin: EditorPlugin = {
    name: 'DebugPlugin',
    init: () => { // store unused
        console.log('Debug Plugin Initialized');
    },
    commands: {
        'debugLog': (state: EditorDocument) => {
            console.log('Debug Command Executed', state.root.children.length);
            // No state change
            return state;
        },
        'insertHello': (state: EditorDocument) => {
            // Mock insertion
            // Real implementation would reuse insertText from mutations or similar
            // But here we just return state to verify dispatch works
            return state;
        }
    },
    keymap: {
        'Mod-d': 'debugLog',
        'Mod-h': 'insertHello'
    }
};
