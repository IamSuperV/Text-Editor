import { Editor } from './components/Editor'
import { createInitialDoc } from './fixtures/initialDoc'
import './App.css'

function App() {
  const initialDoc = createInitialDoc();

  return (
    <div className="container mx-auto p-4 max-w-4xl h-screen">
      <h1 className="text-3xl font-bold mb-6">Custom Rich Text Editor</h1>
      <Editor initialContent={initialDoc} />

      <div className="mt-8 p-4 bg-gray-100 rounded text-sm font-mono whitespace-pre-wrap">
        <p className="font-bold text-gray-700 mb-2">Debug Info:</p>
        Currently using read-only rendering. State mutations not yet wired.
      </div>
    </div>
  )
}

export default App

