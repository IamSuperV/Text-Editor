import type { EditorSelection, EditorDocument } from './editor';

export type InsertTextAction = {
    type: 'INSERT_TEXT';
    payload: {
        text: string;
    };
};

export type DeleteBackwardAction = {
    type: 'DELETE_BACKWARD';
};

export type SetSelectionAction = {
    type: 'SET_SELECTION';
    payload: { selection: EditorSelection | null };
};

export type SplitBlockAction = {
    type: 'SPLIT_BLOCK';
};

export type ExecuteCommandAction = {
    type: 'EXECUTE_COMMAND';
    payload: { command: string; args: any[] };
};

export type SetDocumentAction = {
    type: 'SET_DOCUMENT';
    payload: {
        document: EditorDocument;
    };
};

export type EditorAction =
    | InsertTextAction
    | DeleteBackwardAction
    | SetSelectionAction
    | SplitBlockAction
    | ExecuteCommandAction
    | SetDocumentAction;
