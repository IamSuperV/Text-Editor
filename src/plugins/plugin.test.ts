// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { EditorStore } from '../store/EditorStore';
import { DebugPlugin } from './DebugPlugin';
import type { EditorDocument } from '../types/editor';

const createEmptyDoc = (): EditorDocument => ({
    root: { id: 'root', type: 'doc', children: [] },
    selection: null
});

describe('Plugin System', () => {
    it('registers a plugin and initializes it', () => {
        const doc = createEmptyDoc();
        const store = new EditorStore(doc);

        const consoleSpy = vi.spyOn(console, 'log');
        store.registerPlugin(DebugPlugin);

        expect(consoleSpy).toHaveBeenCalledWith('DebugPlugin initialized');
        consoleSpy.mockRestore();
    });

    it('executes a command registered by the plugin', () => {
        const doc = createEmptyDoc();
        const store = new EditorStore(doc);
        store.registerPlugin(DebugPlugin);

        const consoleSpy = vi.spyOn(console, 'log');
        store.executeCommand('debugLog');

        expect(consoleSpy).toHaveBeenCalledWith('Debug Command Executed', 0);
        consoleSpy.mockRestore();
    });

    it('handles keymap events', () => {
        const doc = createEmptyDoc();
        const store = new EditorStore(doc);
        store.registerPlugin(DebugPlugin);

        const consoleSpy = vi.spyOn(console, 'log');

        // Mock KeyboardEvent
        const event = new KeyboardEvent('keydown', {
            key: 'd',
            ctrlKey: true, // Mod-d
            metaKey: true
        });

        // We need to pass metaKey or ctrlKey depending on OS? 
        // Our simple implementation checks both.

        // We need to spy on executeCommand to ensure it's called
        const executeSpy = vi.spyOn(store, 'executeCommand');

        const handled = store.handleKeyDown(event);

        expect(handled).toBe(true);
        expect(executeSpy).toHaveBeenCalledWith('debugLog');
        consoleSpy.mockRestore();
    });
});
