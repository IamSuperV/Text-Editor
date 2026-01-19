import type { EditorDocument } from '../types/editor';
import type { EditorAction } from '../types/actions';
import { insertText, deleteBackward, splitBlock } from '../model/mutations';
import { normalizeDocument } from '../model/normalization';
import type { EditorPlugin, Command } from '../types/plugins';

export type Listener = (state: EditorDocument) => void;

export class EditorStore {
    private state: EditorDocument;
    private listeners: Set<Listener> = new Set();
    private plugins: EditorPlugin[] = [];
    private commands: Record<string, Command> = {};
    private keymap: Record<string, string> = {};

    constructor(initialState: EditorDocument) {
        this.state = initialState;
    }

    getState(): EditorDocument {
        return this.state;
    }

    subscribe(listener: Listener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    handleKeyDown(e: KeyboardEvent): boolean {
        // 1. Check plugins for onKeyDown handlers
        for (const plugin of this.plugins) {
            if (plugin.onKeyDown && plugin.onKeyDown(e, this)) {
                return true;
            }
        }

        // 2. Check keymap
        // Simple key matching (needs robust modifier handling normally)
        // Format: 'Mod-b', 'Enter', 'Backspace'
        // Construct key string
        const modifiers = [];
        if (e.metaKey || e.ctrlKey) modifiers.push('Mod');
        if (e.shiftKey) modifiers.push('Shift');
        if (e.altKey) modifiers.push('Alt');

        let key = e.key;
        if (key === ' ') key = 'Space';

        const keyString = [...modifiers, key].join('-');

        const commandName = this.keymap[keyString];
        if (commandName) {
            e.preventDefault();
            this.executeCommand(commandName);
            return true;
        }

        return false;
    }

    registerPlugin(plugin: EditorPlugin) {
        this.plugins.push(plugin);

        // Register commands
        if (plugin.commands) {
            this.commands = { ...this.commands, ...plugin.commands };
        }

        // Register keymap
        if (plugin.keymap) {
            this.keymap = { ...this.keymap, ...plugin.keymap };
        }

        // Run init
        if (plugin.init) {
            plugin.init(this);
        }
    }

    executeCommand(commandName: string, ...args: any[]) {
        if (!this.commands[commandName]) {
            console.warn(`Command ${commandName} not found`);
            return;
        }
        this.dispatch({
            type: 'EXECUTE_COMMAND',
            payload: { command: commandName, args }
        });
    }

    dispatch(action: EditorAction) {
        const dirtyState = this.reducer(this.state, action);
        // Normalize the state to ensure invariants (e.g. merge text nodes)
        const normalizedState = normalizeDocument(dirtyState);

        if (normalizedState !== this.state) {
            this.state = normalizedState;
            this.notify();
        }
    }

    // TODO: Move reducer to separate file or allow injection
    private reducer(state: EditorDocument, action: EditorAction): EditorDocument {
        switch (action.type) {
            case 'SET_SELECTION':
                return {
                    ...state,
                    selection: action.payload.selection,
                };
            case 'INSERT_TEXT':
                return insertText(state, action.payload.text);
            case 'DELETE_BACKWARD':
                return deleteBackward(state);
            case 'SPLIT_BLOCK':
                return splitBlock(state);
            case 'SET_DOCUMENT':
                return action.payload.document;
            case 'EXECUTE_COMMAND':
                const setup = this.commands[action.payload.command];
                if (setup) {
                    return setup(state, ...action.payload.args);
                }
                return state;
            default:
                return state;
        }
    }

    private notify() {
        this.listeners.forEach((listener) => listener(this.state));
    }
}
