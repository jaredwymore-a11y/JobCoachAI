import { useMemo, useState, type CSSProperties } from 'react'
import {
  Bot,
  ChevronDown,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Layers3,
  Monitor,
  MousePointer2,
  PanelRight,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Settings2,
  Sparkles,
  WandSparkles,
  Zap,
} from 'lucide-react'

type Layer = 'hero' | 'button' | 'stats'

const starterPrompt = 'Make this a focused analytics dashboard for a small creative studio.'

function App() {
  const [selected, setSelected] = useState<Layer>('hero')
  const [prompt, setPrompt] = useState(starterPrompt)
  const [isGenerating, setIsGenerating] = useState(false)
  const [status, setStatus] = useState('Ready')
  const [accent, setAccent] = useState('#c6f36b')
  const [buttonLabel, setButtonLabel] = useState('Start a project')
  const [showCode, setShowCode] = useState(false)

  const generatedCode = useMemo(() => `import './studio-dashboard.css'\n\nexport function StudioDashboard() {\n  return (\n    <main className="studio-dashboard">\n      <nav className="topbar">\n        <strong>FORGE / STUDIO</strong>\n        <span>Workspace overview</span>\n        <button>${buttonLabel}</button>\n      </nav>\n      <section className="hero">\n        <p className="eyebrow">CREATIVE OPERATIONS / 2026</p>\n        <h1>Build with more<br />signal, less noise.</h1>\n        <p>One calm command center for your team, your work, and the ideas worth shipping.</p>\n        <button>${buttonLabel} <span>↗</span></button>\n      </section>\n      <section className="stats">\n        <article><span>Active projects</span><strong>12</strong><small>+18.4%</small></article>\n        <article><span>Hours reclaimed</span><strong>284</strong><small>this quarter</small></article>\n        <article><span>Team pulse</span><strong>94%</strong><small>feeling good</small></article>\n      </section>\n    </main>\n  )\n}`,[buttonLabel])

  async function generateDesign() {
    setIsGenerating(true)
    setStatus('Thinking with local model...')
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, code: generatedCode }),
      })
      if (!response.ok) throw new Error('Local bridge unavailable')
      const result = await response.json()
      setStatus(result.saved ? `Wrote ${result.path}` : 'Generated locally')
    } catch {
      setStatus('Preview updated · connect Ollama to write files')
    } finally {
      setIsGenerating(false)
    }
  }

  function downloadCode() {
    const blob = new Blob([generatedCode], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'StudioDashboard.tsx'
    link.click()
    URL.revokeObjectURL(url)
    setStatus('Downloaded StudioDashboard.tsx')
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand"><div className="brand-mark"><Sparkles size={15} /></div><span>FORGE</span><i>UI</i></div>
        <div className="project-pill"><span className="live-dot" /> Untitled workspace <ChevronDown size={14} /></div>
        <div className="header-actions"><button className="icon-button" title="Preview"><Eye size={17} /></button><button className="icon-button" title="Settings"><Settings2 size={17} /></button><button className="avatar">JS</button></div>
      </header>

      <div className="workspace">
        <aside className="sidebar left-sidebar">
          <div className="side-heading"><span>Pages</span><button className="mini-button"><Plus size={15} /></button></div>
          <button className="page-item active"><FileCode2 size={15} /> Studio dashboard <span className="page-status">●</span></button>
          <button className="page-item"><FileCode2 size={15} /> Onboarding <span className="lock">⌁</span></button>
          <div className="side-heading layers-heading"><span>Layers</span><Layers3 size={15} /></div>
          <button className={`layer-item ${selected === 'hero' ? 'selected' : ''}`} onClick={() => setSelected('hero')}><span className="layer-icon section-icon" /> Hero section</button>
          <button className={`layer-item ${selected === 'button' ? 'selected' : ''}`} onClick={() => setSelected('button')}><MousePointer2 size={14} /> Primary CTA</button>
          <button className={`layer-item ${selected === 'stats' ? 'selected' : ''}`} onClick={() => setSelected('stats')}><span className="layer-icon grid-icon" /> Stats row</button>
          <div className="sidebar-bottom"><div className="local-card"><div className="local-card-title"><span className="status-ring" /> Local AI <span className="connected">CONNECTED</span></div><p>Ollama · qwen2.5-coder</p><button onClick={() => setStatus('Model check complete')}>Check connection <Zap size={13} /></button></div><div className="workspace-meta"><span>Workspace</span><strong>Local / forge-ui</strong><span>Last saved just now</span></div></div>
        </aside>

        <main className="canvas-area">
          <div className="canvas-toolbar"><div className="breadcrumbs"><span>Studio dashboard</span><span>/</span><strong>{selected === 'hero' ? 'Hero section' : selected === 'button' ? 'Primary CTA' : 'Stats row'}</strong></div><div className="canvas-tools"><button className="tool-button active"><MousePointer2 size={14} /> Select</button><button className="tool-button"><Monitor size={14} /> Desktop</button><span className="zoom">100%</span></div></div>
          <div className="canvas-scene">
            <div className="device-frame">
              <div className="device-bar"><span className="traffic red" /><span className="traffic yellow" /><span className="traffic green" /><span className="url-bar">forge.local / studio</span><span className="device-action">•••</span></div>
              <div className="site-preview" style={{ '--accent': accent } as CSSProperties}>
                <div className="site-nav"><span className="site-logo">FORGE <i>/ STUDIO</i></span><div className="site-links"><span>Work</span><span>Approach</span><span>About</span></div><button className="nav-cta">{buttonLabel} <span>↗</span></button></div>
                <div className={`preview-hero ${selected === 'hero' ? 'is-selected' : ''}`} onClick={() => setSelected('hero')}><span className="selection-tag">Hero section</span><p className="eyebrow">CREATIVE OPERATIONS / 2026</p><h1>Build with more<br /><em>signal,</em> less noise.</h1><p className="hero-copy">One calm command center for your team, your work,<br />and the ideas worth shipping.</p><button className={`hero-cta ${selected === 'button' ? 'is-selected' : ''}`} onClick={(event) => { event.stopPropagation(); setSelected('button') }}>{buttonLabel} <span>↗</span></button><div className="hero-note"><span className="note-line" /> Designed for the details that matter.</div></div>
                <div className={`preview-stats ${selected === 'stats' ? 'is-selected' : ''}`} onClick={() => setSelected('stats')}><span className="selection-tag">Stats row</span><div><span>Active projects</span><strong>12</strong><small>+18.4% this month</small></div><div><span>Hours reclaimed</span><strong>284</strong><small>since last quarter</small></div><div><span>Team pulse</span><strong>94%</strong><small>feeling good</small></div></div>
              </div>
            </div>
            <div className="canvas-caption"><span><span className="caption-dot" /> Live preview</span><span>Changes are saved locally</span></div>
          </div>
        </main>

        <aside className="sidebar right-sidebar">
          <div className="inspector-tabs"><button className={!showCode ? 'active' : ''} onClick={() => setShowCode(false)}><PanelRight size={14} /> Inspector</button><button className={showCode ? 'active' : ''} onClick={() => setShowCode(true)}><Code2 size={14} /> Code</button></div>
          {showCode ? <div className="code-panel"><div className="code-header"><span>StudioDashboard.tsx</span><button className="mini-button" onClick={() => navigator.clipboard?.writeText(generatedCode)}><Copy size={14} /></button></div><pre>{generatedCode}</pre><button className="write-button" onClick={downloadCode}><Download size={15} /> Export component</button></div> : <>
            <div className="inspector-section ai-section"><div className="section-label"><span><Bot size={14} /> LOCAL AI</span><span className="model-badge">OLLAMA</span></div><h2>What should we<br /><em>make next?</em></h2><div className="prompt-box"><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} /><button onClick={generateDesign} disabled={isGenerating}>{isGenerating ? <RefreshCw className="spin" size={16} /> : <Send size={16} />}</button></div><div className="suggestions"><button onClick={() => setPrompt('Make the layout feel more editorial and premium.')}>Make it more editorial</button><button onClick={() => setPrompt('Add a dark mode with warm orange accents.')}>Try a dark mode</button></div><button className="generate-button" onClick={generateDesign} disabled={isGenerating}>{isGenerating ? 'Generating...' : 'Generate & write to VS Code'} <WandSparkles size={16} /></button><div className="status-line"><span className="status-pip" /> {status}</div></div>
            <div className="inspector-section properties"><div className="section-label"><span>PROPERTIES</span><span className="selected-name">{selected === 'hero' ? 'Hero section' : selected === 'button' ? 'Primary CTA' : 'Stats row'}</span></div>{selected === 'button' ? <label className="field-label">Button label<input value={buttonLabel} onChange={(event) => setButtonLabel(event.target.value)} /></label> : <><label className="field-label">Accent color<div className="color-input"><input type="color" value={accent} onChange={(event) => setAccent(event.target.value)} /><span>{accent.toUpperCase()}</span></div></label><div className="property-row"><span>Spacing</span><strong>Loose</strong><ChevronDown size={14} /></div><div className="property-row"><span>Corner radius</span><strong>12 px</strong></div></>}</div>
            <div className="inspector-section code-preview"><div className="section-label"><span>OUTPUT</span><span className="file-type">TSX</span></div><div className="file-row"><FileCode2 size={15} /><span>StudioDashboard.tsx</span><span className="file-check">✓</span></div><button className="view-code" onClick={() => setShowCode(true)}>View generated code <Code2 size={14} /></button></div>
          </>}
        </aside>
      </div>
      <footer className="app-footer"><span><span className="footer-icon"><Rocket size={12} /></span> Local-first design studio</span><span>⌘ K <span className="footer-command">Command palette</span></span><span><Play size={12} /> Preview</span></footer>
    </div>
  )
}

export default App
