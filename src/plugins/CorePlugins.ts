import type { EditorPlugin } from '../types/plugins';
import type { EditorDocument } from '../types/editor';
import { toggleMark, splitBlock, deleteBackward } from '../model/mutations';

export const FormattingPlugin: EditorPlugin = {
    name: 'FormattingPlugin',
    commands: {
        'toggleBold': (state: EditorDocument) => toggleMark(state, 'bold'),
        'toggleItalic': (state: EditorDocument) => toggleMark(state, 'italic'),
    },
    keymap: {
        'Mod-b': 'toggleBold',
        'Mod-i': 'toggleItalic',
    }
};

export const BlockPlugin: EditorPlugin = {
    name: 'BlockPlugin',
    commands: {
        'splitBlock': (state: EditorDocument) => splitBlock(state),
        'deleteBackward': (state: EditorDocument) => deleteBackward(state),
    },
    keymap: {
        'Enter': 'splitBlock',
        'Backspace': 'deleteBackward',
    }
};

import { HistoryPlugin } from './HistoryPlugin';

export const CorePlugins = [FormattingPlugin, BlockPlugin, HistoryPlugin];
