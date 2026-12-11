content = """import React from 'react'
import Canvas from './components/Canvas'
import Toolbar from './components/Toolbar'
import ZoomControls from './components/ZoomControls'
import './index.css'
export default function App() {
  return (
    <div className="w-full h-full flex flex-col">
      <Toolbar />
      <ZoomControls />
      <div className="flex-1 relative">
        <Canvas />
      </div>
    </div>
  )
}
"""
with open('C:\\Users\\phani\\OneDrive\\Desktop\\ex\\src\\App.tsx', 'w') as f:
    f.write(content)
