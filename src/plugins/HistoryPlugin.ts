import type { EditorPlugin } from '../types/plugins';
import type { EditorStore } from '../store/EditorStore';
import type { EditorDocument } from '../types/editor';

interface HistoryState {
    undoStack: EditorDocument[];
    redoStack: EditorDocument[];
    maxDepth: number;
}

export const HistoryPlugin: EditorPlugin = {
    name: 'HistoryPlugin',

    init: (store: EditorStore) => {
        const history: HistoryState = {
            undoStack: [],
            redoStack: [],
            maxDepth: 100
        };

        let lastState = store.getState();
        let isInternalUpdate = false;

        // Subscribe to store changes to record history
        store.subscribe((newState) => {
            if (isInternalUpdate) {
                isInternalUpdate = false;
                // Update lastState to current so we don't save the undo step itself as a new step
                lastState = newState;
                return;
            }

            if (newState === lastState) return;

            // Push OLD state to undoStack
            if (history.undoStack.length >= history.maxDepth) {
                history.undoStack.shift(); // Remove oldest
            }
            history.undoStack.push(lastState);

            // Clear redoStack on new change
            history.redoStack = [];

            lastState = newState;
        });

        // Register Commands directly (since we need closure over `history`)
        // Hack: We can't use the declarative `commands` property easily if we need state.
        // Actually, we can if we attach history to the store or module scope.
        // Module scope is fine for a singleton plugin like this.

        // Define commands
        // Local logic moved to onKeyDown to handle stack correctly


        // We technically need to inject these commands into the store.
        // Since `init` runs after registration, we might be too late for `commands` property?
        // No, `registerPlugin` processes `commands` THEN calls `init`.
        // So we can't define commands that use `history` closure in `commands` prop easily unless `history` is outside.
        // Let's attach them to the store manually or define them in outer scope if we make `history` module-level 
        // (but that breaks multiple editor instances).

        // Better: We can manually register commands in `init`.
        // The Store doesn't have a public `registerCommand`? It does not.
        // We can expose `commands` on the store instance or cheat.
        // Or we can modify `EditorStore` to allow dynamic command registration?
        // ALTERNATIVE: `commands` prop functions receive `state`. They don't have access to plugin state.
        // BUT, `init` receives `store`.
        // If we want scoped state, we have a pattern problem.

        // Solution for MVP: Use a WeakMap for store -> history state mapping.
        // Then the command (which is stateless) can lookup the state.

        setHistoryState(store, history);
    },

    commands: {
        'undo': (_state: EditorDocument) => {
            // We need access to the store instance to dispatch!
            // The command signature `(state, ...args)` is pure. It returns new state.
            // Dispatching 'SET_DOCUMENT' from within a reducer is impossible/anti-pattern.
            // Commands in our system are currently reducers?
            // Let's check `EditorStore.ts`:
            // `case 'EXECUTE_COMMAND': const setup = commands[name]; return setup(state, ...)`
            // YES. Commands are reducers.

            // So `undo` should return the new state directly!
            // It doesn't need to dispatch actions.
            // BUT it needs access to the `undoStack`.
            // Where is `undoStack`?

            // We need a way to pass context to commands. 
            // Current system: `commands` are just `(EditorDocument) => EditorDocument`.
            // They are pure functions.
            // History IS stateful.

            // We have two options:
            // 1. Store history IN the EditorDocument (e.g. `doc.history`).
            // 2. Use a side-channel (Scope/Module state) - OK if single instance.
            // 3. Pass `store` or `context` to commands? No, signature is fixed.

            // Let's use Module Scope for MVP (assuming 1 editor on screen).
            // OR use the WeakMap approach where `undo` looks up history based on... wait, `undo` receives `state`.
            // We don't have the `store` instance in the command. We can't key off it.

            // Ok, let's look at `EditorStore.executeCommand`.
            // It dispatches `EXECUTE_COMMAND`.
            // The reducer calls the command function.

            // If we want History, we probably should modify `EditorDocument` to include it, 
            // OR we rely on `init` to monkey-patch or handle events.

            // Actually, `EditorPlugin` has `onKeyDown`.
            // `onKeyDown` receives `(e, store)`.
            // We can intercept Mod-z in `onKeyDown` and handle it completely outside the "Command Reducer" flow.
            // We can call `store.dispatch({ type: 'SET_DOCUMENT', ... })` directly there!

            // This bypasses the `commands` registry for "undo", but that's fine for a meta-feature.
            // But we typically want `executeCommand('undo')` to work.

            // Compromise: 
            // 1. We use the WeakMap(EditorDocument -> History) ? No, Document changes.
            // 2. We use a Global Singleton for history if we assume one editor.
            // 3. We use `onKeyDown` for hotkeys.
            // 4. For toolbar buttons, we might need a custom `undo()` function exported from the hook/component level 
            //    Or we accept that `undo` is a "Meta-Command" handled differently.

            // Let's implement `undo` logic in `onKeyDown` for now.
            // And if we need a command, we can add a special case in `EditorStore`... no.

            // Wait, Redux listeners can dispatch actions?
            // Yes.

            // Let's make `HistoryPlugin` manage the stack via `subscribe`.
            // And `undo` via `onKeyDown`.

            // What if we export `undo` and `redo` functions that take the store?
            // `export const undo = (store) => ...`
            // UI buttons can call that.

            return _state; // explicit command stub
        },
        'redo': (_state: EditorDocument) => {
            // ...
            return _state;
        }
    },

    onKeyDown: (e: KeyboardEvent, store: EditorStore) => {
        const history = getHistoryState(store);
        if (!history) return false;

        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z') {
            e.preventDefault();

            // UNDO
            const previous = history.undoStack.pop();
            if (previous) {
                const current = store.getState();
                history.redoStack.push(current);

                setInternalFlag(store, true);
                store.dispatch({
                    type: 'SET_DOCUMENT',
                    payload: { document: previous }
                });
            }
            return true;
        }

        if ((e.metaKey || e.ctrlKey) && (e.shiftKey || e.key === 'y') && (e.key === 'z' || e.key === 'y')) {
            e.preventDefault();

            // REDO
            const next = history.redoStack.pop();
            if (next) {
                const current = store.getState();
                history.undoStack.push(current);

                setInternalFlag(store, true);
                store.dispatch({
                    type: 'SET_DOCUMENT',
                    payload: { document: next }
                });
            }
            return true;
        }

        return false;
    }
};

// Helpers to manage state per store instance
const historyMap = new WeakMap<EditorStore, HistoryState>();
const internalFlagMap = new WeakMap<EditorStore, boolean>();

const getHistoryState = (store: EditorStore) => historyMap.get(store);
const setHistoryState = (store: EditorStore, state: HistoryState) => historyMap.set(store, state);

const isInternal = (store: EditorStore) => internalFlagMap.get(store) || false;
const setInternalFlag = (store: EditorStore, val: boolean) => internalFlagMap.set(store, val);

// type InitParams = EditorStore;

HistoryPlugin.init = (store: EditorStore) => {
    const history: HistoryState = {
        undoStack: [],
        redoStack: [],
        maxDepth: 100
    };
    setHistoryState(store, history);
    setInternalFlag(store, false);

    let lastState = store.getState();

    store.subscribe((newState) => {
        if (isInternal(store)) {
            setInternalFlag(store, false);
            lastState = newState;
            return;
        }

        if (newState === lastState) return;

        const hist = getHistoryState(store);
        if (hist) {
            if (hist.undoStack.length >= hist.maxDepth) {
                hist.undoStack.shift();
            }
            hist.undoStack.push(lastState);
            hist.redoStack = [];
        }

        lastState = newState;
    });
};
