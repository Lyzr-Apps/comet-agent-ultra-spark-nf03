'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  RiRocketLine,
  RiDashboardLine,
  RiBookmarkLine,
  RiHistoryLine,
  RiSettings3Line,
  RiPlayFill,
  RiPencilLine,
  RiDownloadLine,
  RiSendPlane2Fill,
  RiCheckLine,
  RiCloseLine,
  RiSearchLine,
  RiAddLine,
  RiDeleteBinLine,
  RiTimeLine,
  RiGlobalLine,
  RiShieldLine,
  RiEyeLine,
  RiArrowRightSLine,
  RiArrowDownSLine,
  RiMenuLine,
  RiSaveLine,
  RiLoader4Line,
  RiInformationLine,
  RiFileListLine,
  RiRefreshLine,
  RiStopCircleLine,
  RiAlertLine,
  RiCheckboxCircleLine,
  RiComputerLine,
} from 'react-icons/ri'

// ─── Agent IDs ──────────────────────────────────────────
const ORCHESTRATOR_AGENT_ID = '6999fb17d3d55ea1a1fd70e0'
const PERCEPTION_AGENT_ID = '6999fada8878280b4925c08f'
const REASONING_AGENT_ID = '6999fafc793564beb34c2491'
const ACTION_AGENT_ID = '6999fadacc3835ec2882f386'
const TEMPLATE_AGENT_ID = '6999fb2f793564beb34c2499'

// ─── Types ──────────────────────────────────────────────
interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
  status?: 'navigating' | 'extracting' | 'confirming' | 'complete' | 'failed'
  taskStatus?: string
  currentStep?: string
  totalSteps?: string
  currentAction?: string
  resultSummary?: string
  requiresUserInput?: string
  confirmationMessage?: string
  extractedData?: string
}

interface TaskTemplate {
  id: string
  name: string
  description: string
  parameters: { name: string; type: string; default?: string }[]
  lastRun?: string
  runCount: number
}

interface SessionRecord {
  id: string
  taskDescription: string
  status: 'running' | 'paused' | 'complete' | 'failed'
  steps: number
  duration: number
  date: string
  actions: { step: number; action: string; result: string; safety: string; timestamp: string }[]
}

interface Settings {
  permissionTier: 'read-only' | 'standard' | 'elevated' | 'full-trust'
  allowedDomains: string[]
  deniedDomains: string[]
  stepLimit: number
  idleTimeout: number
  screenshotFrequency: boolean
}

type NavScreen = 'dashboard' | 'templates' | 'history' | 'settings'

// ─── Sample Data ────────────────────────────────────────
const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 's1',
    role: 'user',
    content: 'Navigate to amazon.com and search for "wireless headphones under $50", then extract the top 5 results with prices.',
    timestamp: new Date(Date.now() - 120000).toISOString(),
  },
  {
    id: 's2',
    role: 'agent',
    content: 'Starting browser session. Navigating to amazon.com...',
    timestamp: new Date(Date.now() - 115000).toISOString(),
    status: 'navigating',
    taskStatus: 'in_progress',
    currentStep: '1',
    totalSteps: '8',
    currentAction: 'Navigating to amazon.com',
  },
  {
    id: 's3',
    role: 'agent',
    content: 'Page loaded. Locating search bar and entering query...',
    timestamp: new Date(Date.now() - 100000).toISOString(),
    status: 'navigating',
    taskStatus: 'in_progress',
    currentStep: '3',
    totalSteps: '8',
    currentAction: 'Typing "wireless headphones under $50" into search bar',
  },
  {
    id: 's4',
    role: 'agent',
    content: 'Search results loaded. Extracting product data from the first 5 listings...',
    timestamp: new Date(Date.now() - 80000).toISOString(),
    status: 'extracting',
    taskStatus: 'in_progress',
    currentStep: '5',
    totalSteps: '8',
    currentAction: 'Extracting product names, prices, and ratings',
  },
  {
    id: 's5',
    role: 'agent',
    content: 'I found a product that requires adding to cart to see the final price. Should I proceed?',
    timestamp: new Date(Date.now() - 60000).toISOString(),
    status: 'confirming',
    taskStatus: 'waiting_for_input',
    currentStep: '6',
    totalSteps: '8',
    currentAction: 'Awaiting user confirmation to add item to cart',
    requiresUserInput: 'true',
    confirmationMessage: 'Product #3 (JBL Tune 510BT) shows "See price in cart". Adding to cart will reveal the actual price but may affect your cart. Proceed?',
  },
  {
    id: 's6',
    role: 'user',
    content: 'User approved action',
    timestamp: new Date(Date.now() - 50000).toISOString(),
  },
  {
    id: 's7',
    role: 'agent',
    content: 'Task completed successfully. Here are the top 5 wireless headphones under $50.',
    timestamp: new Date(Date.now() - 30000).toISOString(),
    status: 'complete',
    taskStatus: 'completed',
    currentStep: '8',
    totalSteps: '8',
    currentAction: 'Task complete',
    resultSummary: 'Successfully extracted 5 wireless headphones under $50 from Amazon search results.',
    extractedData: JSON.stringify([
      { rank: 1, name: 'Sony WH-CH520', price: '$39.99', rating: '4.5/5', reviews: '12,847' },
      { rank: 2, name: 'JBL Tune 510BT', price: '$24.95', rating: '4.6/5', reviews: '45,231' },
      { rank: 3, name: 'Anker Soundcore Life Q20', price: '$49.99', rating: '4.4/5', reviews: '78,532' },
      { rank: 4, name: 'Mpow 059 Lite', price: '$19.99', rating: '4.3/5', reviews: '8,291' },
      { rank: 5, name: 'iJoy Matte Finish', price: '$14.95', rating: '4.1/5', reviews: '3,102' },
    ]),
  },
]

const SAMPLE_TEMPLATES: TaskTemplate[] = [
  {
    id: 't1',
    name: 'Amazon Price Scraper',
    description: 'Search Amazon for a product and extract top results with prices, ratings, and review counts.',
    parameters: [
      { name: 'search_query', type: 'text', default: '' },
      { name: 'max_results', type: 'number', default: '5' },
    ],
    lastRun: new Date(Date.now() - 3600000).toISOString(),
    runCount: 12,
  },
  {
    id: 't2',
    name: 'LinkedIn Job Search',
    description: 'Browse LinkedIn job listings for a given role and location, extract job titles, companies, and application links.',
    parameters: [
      { name: 'job_title', type: 'text', default: '' },
      { name: 'location', type: 'text', default: '' },
    ],
    lastRun: new Date(Date.now() - 86400000).toISOString(),
    runCount: 5,
  },
  {
    id: 't3',
    name: 'News Headline Collector',
    description: 'Visit major news sites and collect the top headlines with summaries and source links.',
    parameters: [
      { name: 'topic', type: 'text', default: '' },
      { name: 'sources', type: 'text', default: 'CNN, BBC, Reuters' },
    ],
    lastRun: new Date(Date.now() - 7200000).toISOString(),
    runCount: 28,
  },
]

const SAMPLE_SESSIONS: SessionRecord[] = [
  {
    id: 'ss1',
    taskDescription: 'Search Amazon for wireless headphones under $50 and extract top 5 results',
    status: 'complete',
    steps: 8,
    duration: 92,
    date: new Date(Date.now() - 3600000).toISOString(),
    actions: [
      { step: 1, action: 'Navigate to amazon.com', result: 'Page loaded successfully', safety: 'safe', timestamp: new Date(Date.now() - 3600000).toISOString() },
      { step: 2, action: 'Locate search bar', result: 'Element found', safety: 'safe', timestamp: new Date(Date.now() - 3595000).toISOString() },
      { step: 3, action: 'Enter search query', result: 'Text entered', safety: 'safe', timestamp: new Date(Date.now() - 3590000).toISOString() },
      { step: 4, action: 'Click search button', result: 'Results page loaded', safety: 'safe', timestamp: new Date(Date.now() - 3580000).toISOString() },
      { step: 5, action: 'Extract product data', result: '5 products extracted', safety: 'safe', timestamp: new Date(Date.now() - 3560000).toISOString() },
    ],
  },
  {
    id: 'ss2',
    taskDescription: 'Check LinkedIn for Senior React Developer positions in San Francisco',
    status: 'complete',
    steps: 12,
    duration: 145,
    date: new Date(Date.now() - 86400000).toISOString(),
    actions: [
      { step: 1, action: 'Navigate to linkedin.com/jobs', result: 'Page loaded', safety: 'safe', timestamp: new Date(Date.now() - 86400000).toISOString() },
      { step: 2, action: 'Enter job title', result: 'Text entered', safety: 'safe', timestamp: new Date(Date.now() - 86395000).toISOString() },
    ],
  },
  {
    id: 'ss3',
    taskDescription: 'Scrape weather forecast for New York from weather.gov',
    status: 'failed',
    steps: 4,
    duration: 35,
    date: new Date(Date.now() - 172800000).toISOString(),
    actions: [
      { step: 1, action: 'Navigate to weather.gov', result: 'Page loaded', safety: 'safe', timestamp: new Date(Date.now() - 172800000).toISOString() },
      { step: 2, action: 'Enter location', result: 'Element not found - page layout changed', safety: 'warning', timestamp: new Date(Date.now() - 172795000).toISOString() },
    ],
  },
]

// ─── Helpers ────────────────────────────────────────────
function generateId() {
  return Math.random().toString(36).substring(2, 15)
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${s}s`
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return dateStr
  }
}

function getStatusColor(status?: string): string {
  switch (status) {
    case 'navigating': return 'bg-[hsl(193,43%,67%)] text-white'
    case 'extracting': return 'bg-[hsl(92,28%,65%)] text-white'
    case 'confirming': return 'bg-[hsl(311,20%,63%)] text-white'
    case 'complete': return 'bg-[hsl(92,28%,65%)] text-white'
    case 'failed': return 'bg-destructive text-destructive-foreground'
    default: return 'bg-secondary text-secondary-foreground'
  }
}

function getStatusLabel(status?: string): string {
  switch (status) {
    case 'navigating': return 'Navigating'
    case 'extracting': return 'Extracting'
    case 'confirming': return 'Waiting for Confirmation'
    case 'complete': return 'Complete'
    case 'failed': return 'Failed'
    default: return 'Processing'
  }
}

function getSessionStatusColor(status: string): string {
  switch (status) {
    case 'running': return 'bg-[hsl(193,43%,67%)] text-white'
    case 'complete': return 'bg-[hsl(92,28%,65%)] text-white'
    case 'failed': return 'bg-destructive text-destructive-foreground'
    case 'paused': return 'bg-[hsl(311,20%,63%)] text-white'
    default: return 'bg-secondary text-secondary-foreground'
  }
}

function tryParseJSON(str: string): any {
  if (!str) return null
  try {
    return JSON.parse(str)
  } catch {
    return null
  }
}

function mapTaskStatus(status?: string): ChatMessage['status'] {
  if (!status) return undefined
  const s = status.toLowerCase()
  if (s.includes('complet') || s.includes('success') || s.includes('done')) return 'complete'
  if (s.includes('fail') || s.includes('error')) return 'failed'
  if (s.includes('wait') || s.includes('confirm') || s.includes('input')) return 'confirming'
  if (s.includes('extract') || s.includes('pars') || s.includes('read')) return 'extracting'
  if (s.includes('navig') || s.includes('click') || s.includes('scroll') || s.includes('progress') || s.includes('running')) return 'navigating'
  return 'navigating'
}

// ─── Markdown Renderer ─────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── ErrorBoundary ──────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Inline Components ──────────────────────────────────

function PulsingDot({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[hsl(92,28%,65%)] opacity-75" />
      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[hsl(92,28%,65%)]" />
    </span>
  )
}

function LoadingBubble() {
  return (
    <div className="flex items-start gap-3 max-w-[80%]">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
        <RiRocketLine className="w-4 h-4 text-primary" />
      </div>
      <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5 animate-pulse">
      <div className="h-4 bg-muted rounded w-3/4 mb-3" />
      <div className="h-3 bg-muted rounded w-full mb-2" />
      <div className="h-3 bg-muted rounded w-2/3" />
    </div>
  )
}

function EmptyState({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-xs">{description}</p>
    </div>
  )
}

function ExtractedDataTable({ data }: { data: any }) {
  if (!data) return null
  const parsed = typeof data === 'string' ? tryParseJSON(data) : data
  if (!parsed) {
    return <div className="text-sm text-muted-foreground whitespace-pre-wrap">{String(data)}</div>
  }
  if (Array.isArray(parsed) && parsed.length > 0) {
    const keys = Object.keys(parsed[0] || {})
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border">
              {keys.map((k) => (
                <th key={k} className="text-left py-2 px-2 font-medium text-muted-foreground capitalize">{k.replace(/_/g, ' ')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {parsed.map((row: any, idx: number) => (
              <tr key={idx} className="border-b border-border/50">
                {keys.map((k) => (
                  <td key={k} className="py-1.5 px-2 text-foreground">{String(row?.[k] ?? '')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if (typeof parsed === 'object' && parsed !== null) {
    return (
      <div className="space-y-1">
        {Object.entries(parsed).map(([k, v]) => (
          <div key={k} className="flex gap-2 text-xs">
            <span className="text-muted-foreground font-medium capitalize min-w-[100px]">{k.replace(/_/g, ' ')}:</span>
            <span className="text-foreground">{String(v)}</span>
          </div>
        ))}
      </div>
    )
  }
  return <div className="text-sm">{String(parsed)}</div>
}

// ─── Agent Info Panel ───────────────────────────────────
function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: ORCHESTRATOR_AGENT_ID, name: 'Task Orchestrator', purpose: 'Coordinates browser task pipeline' },
    { id: PERCEPTION_AGENT_ID, name: 'Perception Agent', purpose: 'Reads and interprets page state' },
    { id: REASONING_AGENT_ID, name: 'Reasoning Agent', purpose: 'Plans the next action' },
    { id: ACTION_AGENT_ID, name: 'Action Agent', purpose: 'Executes browser actions' },
    { id: TEMPLATE_AGENT_ID, name: 'Template Agent', purpose: 'Manages saved task templates' },
  ]
  return (
    <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-4">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Agent Pipeline</h4>
      <div className="space-y-2">
        {agents.map((a) => (
          <div key={a.id} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === a.id ? 'bg-[hsl(92,28%,65%)] animate-pulse' : 'bg-border'}`} />
            <span className="text-xs font-medium text-foreground flex-1 truncate">{a.name}</span>
            <span className="text-[10px] text-muted-foreground truncate max-w-[140px]">{a.purpose}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<NavScreen>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Dashboard - Chat
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [taskRunning, setTaskRunning] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [taskStartTime, setTaskStartTime] = useState<number | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Templates
  const [templates, setTemplates] = useState<TaskTemplate[]>([])
  const [templateSearch, setTemplateSearch] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState<TaskTemplate | null>(null)
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false)
  const [templateParams, setTemplateParams] = useState<Record<string, string>>({})
  const [templateLoading, setTemplateLoading] = useState(false)
  const [templateResult, setTemplateResult] = useState<string | null>(null)

  // Save Template Dialog
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false)
  const [newTemplateName, setNewTemplateName] = useState('')
  const [newTemplateDesc, setNewTemplateDesc] = useState('')
  const [savingExtractedData, setSavingExtractedData] = useState('')

  // Sessions
  const [sessions, setSessions] = useState<SessionRecord[]>([])
  const [expandedSession, setExpandedSession] = useState<string | null>(null)
  const [sessionSort, setSessionSort] = useState<'date' | 'status' | 'steps'>('date')

  // Settings
  const [settings, setSettings] = useState<Settings>({
    permissionTier: 'standard',
    allowedDomains: [],
    deniedDomains: [],
    stepLimit: 30,
    idleTimeout: 60,
    screenshotFrequency: true,
  })
  const [newAllowedDomain, setNewAllowedDomain] = useState('')
  const [newDeniedDomain, setNewDeniedDomain] = useState('')

  // Error state
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // ─── Effects ──────────────────────────────────────────
  // Load from localStorage
  useEffect(() => {
    try {
      const savedTemplates = localStorage.getItem('comet_templates')
      if (savedTemplates) setTemplates(JSON.parse(savedTemplates))
      const savedSessions = localStorage.getItem('comet_sessions')
      if (savedSessions) setSessions(JSON.parse(savedSessions))
      const savedSettings = localStorage.getItem('comet_settings')
      if (savedSettings) setSettings(JSON.parse(savedSettings))
    } catch {
      // ignore parse errors
    }
  }, [])

  // Save templates to localStorage
  useEffect(() => {
    if (templates.length > 0) {
      localStorage.setItem('comet_templates', JSON.stringify(templates))
    }
  }, [templates])

  // Save sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('comet_sessions', JSON.stringify(sessions))
    }
  }, [sessions])

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('comet_settings', JSON.stringify(settings))
  }, [settings])

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  // Elapsed timer
  useEffect(() => {
    if (!taskRunning || !taskStartTime) return
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - taskStartTime) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [taskRunning, taskStartTime])

  // ─── Handlers ─────────────────────────────────────────
  const displayMessages = showSampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages
  const displayTemplates = showSampleData && templates.length === 0 ? SAMPLE_TEMPLATES : templates
  const displaySessions = showSampleData && sessions.length === 0 ? SAMPLE_SESSIONS : sessions

  const handleSendMessage = useCallback(async (msg?: string) => {
    const text = msg || inputValue.trim()
    if (!text || isLoading) return

    setInputValue('')
    setErrorMessage(null)

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)
    setTaskRunning(true)
    setTaskStartTime(Date.now())
    setActiveAgentId(ORCHESTRATOR_AGENT_ID)

    try {
      const result = await callAIAgent(text, ORCHESTRATOR_AGENT_ID)

      if (result.success) {
        const data = result?.response?.result
        const status = mapTaskStatus(data?.task_status)
        const agentMessage: ChatMessage = {
          id: generateId(),
          role: 'agent',
          content: data?.result_summary ?? data?.current_action ?? 'Task processed.',
          timestamp: new Date().toISOString(),
          status,
          taskStatus: data?.task_status ?? '',
          currentStep: data?.current_step ?? '',
          totalSteps: data?.total_steps ?? '',
          currentAction: data?.current_action ?? '',
          resultSummary: data?.result_summary ?? '',
          requiresUserInput: data?.requires_user_input ?? '',
          confirmationMessage: data?.confirmation_message ?? '',
          extractedData: data?.extracted_data ?? '',
        }
        setMessages((prev) => [...prev, agentMessage])

        // Record session
        const session: SessionRecord = {
          id: generateId(),
          taskDescription: text,
          status: status === 'complete' ? 'complete' : status === 'failed' ? 'failed' : 'complete',
          steps: parseInt(data?.total_steps ?? '1', 10) || 1,
          duration: Math.floor((Date.now() - (taskStartTime || Date.now())) / 1000),
          date: new Date().toISOString(),
          actions: [
            {
              step: parseInt(data?.current_step ?? '1', 10) || 1,
              action: data?.current_action ?? 'Processing',
              result: data?.result_summary ?? 'Completed',
              safety: 'safe',
              timestamp: new Date().toISOString(),
            },
          ],
        }
        setSessions((prev) => [session, ...prev])

        if (status === 'complete' || status === 'failed') {
          setTaskRunning(false)
        }
      } else {
        const errMsg = result?.error ?? 'An error occurred while processing your task.'
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: 'agent',
            content: errMsg,
            timestamp: new Date().toISOString(),
            status: 'failed',
            taskStatus: 'failed',
          },
        ])
        setTaskRunning(false)
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: 'agent',
          content: 'Network error. Please try again.',
          timestamp: new Date().toISOString(),
          status: 'failed',
          taskStatus: 'failed',
        },
      ])
      setTaskRunning(false)
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [inputValue, isLoading, taskStartTime])

  const handleApproveAction = useCallback(async () => {
    await handleSendMessage('User approved action')
  }, [handleSendMessage])

  const handleRejectAction = useCallback(async () => {
    await handleSendMessage('User rejected action')
  }, [handleSendMessage])

  const handleSaveTemplate = useCallback(() => {
    if (!newTemplateName.trim()) return
    const template: TaskTemplate = {
      id: generateId(),
      name: newTemplateName.trim(),
      description: newTemplateDesc.trim() || 'Custom saved template',
      parameters: [],
      lastRun: new Date().toISOString(),
      runCount: 0,
    }
    setTemplates((prev) => [...prev, template])
    setSaveTemplateOpen(false)
    setNewTemplateName('')
    setNewTemplateDesc('')
    setSavingExtractedData('')
  }, [newTemplateName, newTemplateDesc])

  const handleRunTemplate = useCallback(async (template: TaskTemplate) => {
    setTemplateLoading(true)
    setTemplateResult(null)
    setActiveAgentId(TEMPLATE_AGENT_ID)

    const paramStr = Object.entries(templateParams)
      .filter(([_, v]) => v.trim())
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ')

    const message = `Run template "${template.name}". ${template.description}${paramStr ? '. Parameters: ' + paramStr : ''}`

    try {
      const result = await callAIAgent(message, TEMPLATE_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result
        setTemplateResult(data?.result_summary ?? data?.execution_status ?? 'Template executed successfully.')
        // Update run count
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === template.id ? { ...t, runCount: t.runCount + 1, lastRun: new Date().toISOString() } : t
          )
        )
      } else {
        setTemplateResult('Error: ' + (result?.error ?? 'Template execution failed.'))
      }
    } catch {
      setTemplateResult('Error: Network error during template execution.')
    } finally {
      setTemplateLoading(false)
      setActiveAgentId(null)
    }
  }, [templateParams])

  const handleExportSessions = useCallback(() => {
    const blob = new Blob([JSON.stringify(displaySessions, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'comet-sessions.json'
    a.click()
    URL.revokeObjectURL(url)
  }, [displaySessions])

  const sortedSessions = [...displaySessions].sort((a, b) => {
    if (sessionSort === 'date') return new Date(b.date).getTime() - new Date(a.date).getTime()
    if (sessionSort === 'status') return a.status.localeCompare(b.status)
    if (sessionSort === 'steps') return b.steps - a.steps
    return 0
  })

  const filteredTemplates = displayTemplates.filter((t) =>
    t.name.toLowerCase().includes(templateSearch.toLowerCase()) ||
    t.description.toLowerCase().includes(templateSearch.toLowerCase())
  )

  // Current session state for viewer
  const lastAgentMessage = [...displayMessages].reverse().find((m) => m.role === 'agent')

  // ─── Nav Items ────────────────────────────────────────
  const navItems: { id: NavScreen; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
    { id: 'templates', label: 'Task Library', icon: <RiBookmarkLine className="w-5 h-5" /> },
    { id: 'history', label: 'Session History', icon: <RiHistoryLine className="w-5 h-5" /> },
    { id: 'settings', label: 'Settings', icon: <RiSettings3Line className="w-5 h-5" /> },
  ]

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen flex font-sans"
        style={{ background: 'linear-gradient(135deg, hsl(220,30%,97%) 0%, hsl(210,25%,95%) 35%, hsl(200,20%,96%) 70%, hsl(230,25%,97%) 100%)' }}
      >
        {/* ── Mobile Menu Button ── */}
        <button
          className="fixed top-4 left-4 z-50 md:hidden backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-2"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <RiMenuLine className="w-5 h-5 text-foreground" />
        </button>

        {/* ── Sidebar ── */}
        <aside
          className={`fixed md:static z-40 h-screen w-60 flex flex-col border-r border-border/50 backdrop-blur-md bg-white/60 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
        >
          {/* Logo */}
          <div className="p-5 flex items-center gap-2.5 border-b border-border/30">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-md shadow-primary/20">
              <RiRocketLine className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground tracking-tight">Comet</h1>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Browser Agent</p>
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 py-4 px-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => { setActiveScreen(item.id); setSidebarOpen(false) }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${activeScreen === item.id ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20' : 'text-muted-foreground hover:bg-white/50 hover:text-foreground'}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.id === 'dashboard' && taskRunning && (
                  <span className="ml-auto"><PulsingDot active /></span>
                )}
              </button>
            ))}
          </nav>

          {/* Sample Data Toggle */}
          <div className="px-4 py-3 border-t border-border/30">
            <div className="flex items-center justify-between">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
          </div>

          {/* User */}
          <div className="p-4 border-t border-border/30 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
              U
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">User</p>
              <p className="text-[10px] text-muted-foreground capitalize">{settings.permissionTier}</p>
            </div>
          </div>
        </aside>

        {/* ── Overlay for mobile sidebar ── */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-30 bg-black/20 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* ── Main Content ── */}
        <main className="flex-1 min-w-0 h-screen overflow-hidden">
          {/* ─── Dashboard ─── */}
          {activeScreen === 'dashboard' && (
            <div className="h-full flex flex-col md:flex-row">
              {/* Chat Panel */}
              <div className="flex-1 md:w-[45%] md:max-w-[45%] flex flex-col h-full border-r border-border/30">
                {/* Chat Header */}
                <div className="flex items-center justify-between p-4 border-b border-border/30 backdrop-blur-md bg-white/40">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-foreground">Task Chat</h2>
                    <PulsingDot active={taskRunning} />
                  </div>
                  {taskRunning && (
                    <Badge className="bg-[hsl(193,43%,67%)] text-white border-0 text-xs">
                      <RiTimeLine className="w-3 h-3 mr-1" />
                      {formatDuration(elapsedTime)}
                    </Badge>
                  )}
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1">
                  <div className="p-4 space-y-4">
                    {displayMessages.length === 0 && !isLoading ? (
                      <EmptyState
                        icon={<RiSendPlane2Fill className="w-7 h-7 text-primary/40" />}
                        title="Start a browser task"
                        description="Describe what you want to automate in the browser. Comet will navigate, interact, and extract data for you."
                      />
                    ) : (
                      displayMessages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          {msg.role === 'agent' && (
                            <div className="flex items-start gap-3 max-w-[85%]">
                              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mt-0.5">
                                <RiRocketLine className="w-4 h-4 text-primary" />
                              </div>
                              <div className="space-y-2 flex-1 min-w-0">
                                {/* Status Badge */}
                                {msg.status && (
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusColor(msg.status)}`}>
                                      {getStatusLabel(msg.status)}
                                    </span>
                                    {msg.currentStep && msg.totalSteps && (
                                      <span className="text-[10px] text-muted-foreground">
                                        Step {msg.currentStep}/{msg.totalSteps}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {/* Message Content */}
                                <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md px-4 py-3">
                                  {renderMarkdown(msg.content)}
                                </div>

                                {/* Confirmation Card */}
                                {msg.requiresUserInput === 'true' && msg.confirmationMessage && (
                                  <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md overflow-hidden border-l-4 border-l-[hsl(311,20%,63%)]">
                                    <div className="p-4 space-y-3">
                                      <div className="flex items-center gap-2">
                                        <RiAlertLine className="w-4 h-4 text-[hsl(311,20%,63%)]" />
                                        <span className="text-xs font-semibold text-[hsl(311,20%,63%)]">Confirmation Required</span>
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[hsl(14,51%,63%)]/15 text-[hsl(14,51%,63%)]">Medium Risk</span>
                                      </div>
                                      <p className="text-sm text-foreground">{msg.confirmationMessage}</p>
                                      <div className="flex gap-2">
                                        <Button size="sm" onClick={handleApproveAction} disabled={isLoading} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                                          <RiCheckLine className="w-3.5 h-3.5 mr-1" />
                                          Approve
                                        </Button>
                                        <Button size="sm" variant="destructive" onClick={handleRejectAction} disabled={isLoading}>
                                          <RiCloseLine className="w-3.5 h-3.5 mr-1" />
                                          Reject
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Result Card */}
                                {msg.status === 'complete' && msg.resultSummary && (
                                  <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md overflow-hidden border-l-4 border-l-[hsl(92,28%,65%)]">
                                    <div className="p-4 space-y-3">
                                      <div className="flex items-center gap-2">
                                        <RiCheckboxCircleLine className="w-4 h-4 text-[hsl(92,28%,65%)]" />
                                        <span className="text-xs font-semibold text-[hsl(92,28%,65%)]">Task Complete</span>
                                      </div>
                                      <p className="text-sm text-foreground">{msg.resultSummary}</p>
                                      {msg.extractedData && msg.extractedData !== '' && (
                                        <div className="mt-2 pt-2 border-t border-border/50">
                                          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Extracted Data</p>
                                          <ExtractedDataTable data={msg.extractedData} />
                                        </div>
                                      )}
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => {
                                          setSavingExtractedData(msg.extractedData ?? '')
                                          setSaveTemplateOpen(true)
                                        }}
                                      >
                                        <RiSaveLine className="w-3.5 h-3.5 mr-1" />
                                        Save as Template
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {/* Failed message with retry */}
                                {msg.status === 'failed' && (
                                  <div className="flex items-center gap-2 px-3 py-2 bg-destructive/5 rounded-lg border border-destructive/10">
                                    <RiAlertLine className="w-4 h-4 text-destructive flex-shrink-0" />
                                    <span className="text-xs text-destructive">Task failed. Check the error above.</span>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="ml-auto text-xs h-7"
                                      onClick={() => {
                                        const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')
                                        if (lastUserMsg) handleSendMessage(lastUserMsg.content)
                                      }}
                                    >
                                      <RiRefreshLine className="w-3 h-3 mr-1" />
                                      Retry
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                          {msg.role === 'user' && (
                            <div className="max-w-[75%]">
                              <div className="bg-primary text-primary-foreground rounded-xl px-4 py-3 shadow-md shadow-primary/10">
                                <p className="text-sm">{msg.content}</p>
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-1 text-right">{formatDate(msg.timestamp)}</p>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    {isLoading && <LoadingBubble />}
                    <div ref={chatEndRef} />
                  </div>
                </ScrollArea>

                {/* Error Banner */}
                {errorMessage && (
                  <div className="mx-4 mb-2 p-3 bg-destructive/5 border border-destructive/10 rounded-xl flex items-center gap-2">
                    <RiAlertLine className="w-4 h-4 text-destructive flex-shrink-0" />
                    <span className="text-xs text-destructive flex-1">{errorMessage}</span>
                    <button onClick={() => setErrorMessage(null)} className="text-destructive hover:text-destructive/80">
                      <RiCloseLine className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Chat Input */}
                <div className="p-4 border-t border-border/30 backdrop-blur-md bg-white/40">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Describe your task..."
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage() } }}
                      disabled={isLoading}
                      className="flex-1 bg-white/60 border-white/30 focus-visible:ring-primary/30"
                    />
                    <Button
                      onClick={() => handleSendMessage()}
                      disabled={isLoading || !inputValue.trim()}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20"
                    >
                      {isLoading ? (
                        <RiLoader4Line className="w-4 h-4 animate-spin" />
                      ) : (
                        <RiPlayFill className="w-4 h-4" />
                      )}
                      <span className="ml-1.5 hidden sm:inline">Run Task</span>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Session Viewer */}
              <div className="flex-1 md:w-[55%] flex flex-col h-full">
                {/* Browser Frame Header */}
                <div className="flex items-center gap-3 p-3 border-b border-border/30 backdrop-blur-md bg-white/40">
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-destructive/40" />
                    <span className="w-3 h-3 rounded-full bg-[hsl(14,51%,63%)]/40" />
                    <span className="w-3 h-3 rounded-full bg-[hsl(92,28%,65%)]/40" />
                  </div>
                  <div className="flex-1 h-8 flex items-center px-3 bg-white/60 rounded-lg border border-border/40 text-xs text-muted-foreground">
                    <RiGlobalLine className="w-3.5 h-3.5 mr-2 text-muted-foreground/60" />
                    <span className="truncate">Browser Session</span>
                  </div>
                  {lastAgentMessage?.currentStep && lastAgentMessage?.totalSteps && (
                    <Badge className="bg-primary/10 text-primary border-0 text-xs">
                      Step {lastAgentMessage.currentStep}/{lastAgentMessage.totalSteps}
                    </Badge>
                  )}
                  {taskRunning && (
                    <Badge className="bg-[hsl(193,43%,67%)]/10 text-[hsl(193,43%,67%)] border-0 text-xs">
                      <RiTimeLine className="w-3 h-3 mr-1" />
                      {formatDuration(elapsedTime)}
                    </Badge>
                  )}
                </div>

                {/* Session Content */}
                <ScrollArea className="flex-1">
                  <div className="p-6 flex flex-col h-full">
                    {!taskRunning && !lastAgentMessage ? (
                      <div className="flex-1 flex flex-col items-center justify-center py-20">
                        <div className="w-20 h-20 rounded-2xl bg-primary/5 flex items-center justify-center mb-5">
                          <RiComputerLine className="w-10 h-10 text-primary/20" />
                        </div>
                        <h3 className="text-base font-semibold text-foreground mb-2">No active session</h3>
                        <p className="text-sm text-muted-foreground text-center max-w-xs">Submit a task in the chat panel to begin a browser automation session.</p>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {/* Current Action */}
                        {lastAgentMessage?.currentAction && (
                          <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5">
                            <div className="flex items-center gap-3 mb-3">
                              {taskRunning ? (
                                <RiLoader4Line className="w-5 h-5 text-primary animate-spin" />
                              ) : lastAgentMessage?.status === 'complete' ? (
                                <RiCheckboxCircleLine className="w-5 h-5 text-[hsl(92,28%,65%)]" />
                              ) : lastAgentMessage?.status === 'failed' ? (
                                <RiAlertLine className="w-5 h-5 text-destructive" />
                              ) : (
                                <RiLoader4Line className="w-5 h-5 text-primary animate-spin" />
                              )}
                              <h3 className="text-sm font-semibold text-foreground">Current Action</h3>
                              {lastAgentMessage?.status && (
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusColor(lastAgentMessage.status)}`}>
                                  {getStatusLabel(lastAgentMessage.status)}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-foreground">{lastAgentMessage.currentAction}</p>
                          </div>
                        )}

                        {/* Task Status */}
                        {lastAgentMessage?.taskStatus && (
                          <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5">
                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Task Status</h4>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-[10px] text-muted-foreground mb-0.5">Status</p>
                                <p className="text-sm font-medium text-foreground capitalize">{lastAgentMessage.taskStatus}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground mb-0.5">Progress</p>
                                <p className="text-sm font-medium text-foreground">{lastAgentMessage.currentStep ?? '-'} / {lastAgentMessage.totalSteps ?? '-'}</p>
                              </div>
                              {lastAgentMessage.resultSummary && (
                                <div className="col-span-2">
                                  <p className="text-[10px] text-muted-foreground mb-0.5">Summary</p>
                                  <p className="text-sm text-foreground">{lastAgentMessage.resultSummary}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Permission Tier Badge */}
                        <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-4">
                          <div className="flex items-center gap-2">
                            <RiShieldLine className="w-4 h-4 text-primary" />
                            <span className="text-xs font-semibold text-muted-foreground">Permission Tier</span>
                            <Badge variant="secondary" className="ml-auto capitalize text-xs">{settings.permissionTier}</Badge>
                          </div>
                        </div>

                        {/* Agent Info */}
                        <AgentInfoPanel activeAgentId={activeAgentId} />
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}

          {/* ─── Task Library ─── */}
          {activeScreen === 'templates' && (
            <div className="h-full flex flex-col">
              <div className="p-5 border-b border-border/30 backdrop-blur-md bg-white/40">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-foreground">Task Library</h2>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setNewTemplateName('')
                      setNewTemplateDesc('')
                      setSavingExtractedData('')
                      setSaveTemplateOpen(true)
                    }}
                  >
                    <RiAddLine className="w-4 h-4 mr-1" />
                    New Template
                  </Button>
                </div>
                <div className="relative">
                  <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search templates..."
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    className="pl-9 bg-white/60 border-white/30"
                  />
                </div>
              </div>

              <ScrollArea className="flex-1">
                <div className="p-5">
                  {filteredTemplates.length === 0 ? (
                    <EmptyState
                      icon={<RiBookmarkLine className="w-7 h-7 text-primary/40" />}
                      title="No templates yet"
                      description="Complete a task and save it as a template, or create a new one to get started."
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTemplates.map((template) => (
                        <div
                          key={template.id}
                          className="group backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5 cursor-pointer hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5"
                          onClick={() => {
                            setSelectedTemplate(template)
                            setTemplateParams({})
                            setTemplateResult(null)
                            setTemplateDialogOpen(true)
                          }}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <h3 className="text-sm font-semibold text-foreground pr-2">{template.name}</h3>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedTemplate(template)
                                  setTemplateParams({})
                                  setTemplateResult(null)
                                  setTemplateDialogOpen(true)
                                }}
                              >
                                <RiPlayFill className="w-3.5 h-3.5 text-primary" />
                              </button>
                              <button
                                className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedTemplate(template)
                                  setTemplateParams({})
                                  setTemplateResult(null)
                                  setTemplateDialogOpen(true)
                                }}
                              >
                                <RiPencilLine className="w-3.5 h-3.5 text-primary" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{template.description}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            {Array.isArray(template.parameters) && template.parameters.length > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary">
                                {template.parameters.length} param{template.parameters.length !== 1 ? 's' : ''}
                              </span>
                            )}
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary text-secondary-foreground">
                              {template.runCount} run{template.runCount !== 1 ? 's' : ''}
                            </span>
                            {template.lastRun && (
                              <span className="text-[10px] text-muted-foreground ml-auto">
                                {formatDate(template.lastRun)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          )}

          {/* ─── Session History ─── */}
          {activeScreen === 'history' && (
            <div className="h-full flex flex-col">
              <div className="p-5 border-b border-border/30 backdrop-blur-md bg-white/40">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-foreground">Session History</h2>
                  <Button size="sm" variant="secondary" onClick={handleExportSessions} disabled={displaySessions.length === 0}>
                    <RiDownloadLine className="w-4 h-4 mr-1" />
                    Export JSON
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant={sessionSort === 'date' ? 'default' : 'outline'} onClick={() => setSessionSort('date')} className="text-xs h-7">Date</Button>
                  <Button size="sm" variant={sessionSort === 'status' ? 'default' : 'outline'} onClick={() => setSessionSort('status')} className="text-xs h-7">Status</Button>
                  <Button size="sm" variant={sessionSort === 'steps' ? 'default' : 'outline'} onClick={() => setSessionSort('steps')} className="text-xs h-7">Steps</Button>
                </div>
              </div>

              <ScrollArea className="flex-1">
                <div className="p-5 space-y-2">
                  {sortedSessions.length === 0 ? (
                    <EmptyState
                      icon={<RiHistoryLine className="w-7 h-7 text-primary/40" />}
                      title="No sessions yet"
                      description="Start your first task from the Dashboard to see your session history here."
                    />
                  ) : (
                    sortedSessions.map((session) => (
                      <div key={session.id} className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md overflow-hidden">
                        <button
                          className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/40 transition-colors"
                          onClick={() => setExpandedSession(expandedSession === session.id ? null : session.id)}
                        >
                          {expandedSession === session.id ? (
                            <RiArrowDownSLine className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          ) : (
                            <RiArrowRightSLine className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          )}
                          <p className="flex-1 text-sm text-foreground truncate">{session.taskDescription}</p>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${getSessionStatusColor(session.status)}`}>
                            {session.status}
                          </span>
                          <span className="text-xs text-muted-foreground hidden sm:inline">{session.steps} steps</span>
                          <span className="text-xs text-muted-foreground hidden sm:inline">{formatDuration(session.duration)}</span>
                          <span className="text-xs text-muted-foreground hidden md:inline">{formatDate(session.date)}</span>
                        </button>
                        {expandedSession === session.id && (
                          <div className="px-4 pb-4 pt-0 border-t border-border/30">
                            <div className="mt-3 space-y-2">
                              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Action Timeline</h4>
                              {Array.isArray(session.actions) && session.actions.map((action, idx) => (
                                <div key={idx} className="flex items-start gap-3 py-2 border-b border-border/20 last:border-0">
                                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-[10px] font-semibold text-primary">
                                    {action.step}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium text-foreground">{action.action}</p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">{action.result}</p>
                                  </div>
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${action.safety === 'safe' ? 'bg-[hsl(92,28%,65%)]/10 text-[hsl(92,28%,65%)]' : action.safety === 'warning' ? 'bg-[hsl(14,51%,63%)]/10 text-[hsl(14,51%,63%)]' : 'bg-destructive/10 text-destructive'}`}>
                                    {action.safety}
                                  </span>
                                </div>
                              ))}
                            </div>
                            {session.status === 'failed' && (
                              <div className="mt-3 p-3 bg-destructive/5 rounded-lg border border-destructive/10">
                                <div className="flex items-center gap-2">
                                  <RiAlertLine className="w-4 h-4 text-destructive" />
                                  <span className="text-xs font-medium text-destructive">Session failed</span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {Array.isArray(session.actions) && session.actions.length > 0
                                    ? session.actions[session.actions.length - 1]?.result ?? 'Unknown error'
                                    : 'Unknown error'}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          )}

          {/* ─── Settings ─── */}
          {activeScreen === 'settings' && (
            <ScrollArea className="h-full">
              <div className="p-5 max-w-2xl mx-auto space-y-5">
                <h2 className="text-lg font-semibold text-foreground mb-4">Settings</h2>

                {/* Permission Tier */}
                <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5">
                  <h3 className="text-sm font-semibold text-foreground mb-1">Permission Tier</h3>
                  <p className="text-xs text-muted-foreground mb-4">Controls what actions the browser agent can perform.</p>
                  <RadioGroup
                    value={settings.permissionTier}
                    onValueChange={(v) => setSettings((prev) => ({ ...prev, permissionTier: v as Settings['permissionTier'] }))}
                    className="space-y-3"
                  >
                    {[
                      { value: 'read-only', label: 'Read-Only', desc: 'Agent can only observe and extract data. No interactions allowed.' },
                      { value: 'standard', label: 'Standard', desc: 'Agent can navigate, click, and fill forms. Requires confirmation for sensitive actions.' },
                      { value: 'elevated', label: 'Elevated', desc: 'Agent can perform most actions with fewer confirmations. Use with trusted sites.' },
                      { value: 'full-trust', label: 'Full-Trust', desc: 'Agent can perform all actions without confirmation. Use with extreme caution.' },
                    ].map((tier) => (
                      <div key={tier.value} className="flex items-start gap-3 p-3 rounded-lg border border-border/40 hover:bg-white/40 transition-colors">
                        <RadioGroupItem value={tier.value} id={tier.value} className="mt-0.5" />
                        <div>
                          <Label htmlFor={tier.value} className="text-sm font-medium text-foreground cursor-pointer">{tier.label}</Label>
                          <p className="text-xs text-muted-foreground mt-0.5">{tier.desc}</p>
                        </div>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Domain Lists */}
                <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5">
                  <Tabs defaultValue="allowlist">
                    <TabsList className="mb-4">
                      <TabsTrigger value="allowlist">Allowed Domains</TabsTrigger>
                      <TabsTrigger value="denylist">Denied Domains</TabsTrigger>
                    </TabsList>
                    <TabsContent value="allowlist">
                      <p className="text-xs text-muted-foreground mb-3">Only allow the agent to visit these domains. Leave empty to allow all.</p>
                      <div className="flex gap-2 mb-3">
                        <Input
                          placeholder="e.g., amazon.com"
                          value={newAllowedDomain}
                          onChange={(e) => setNewAllowedDomain(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newAllowedDomain.trim()) {
                              setSettings((prev) => ({ ...prev, allowedDomains: [...prev.allowedDomains, newAllowedDomain.trim()] }))
                              setNewAllowedDomain('')
                            }
                          }}
                          className="flex-1 bg-white/60"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!newAllowedDomain.trim()}
                          onClick={() => {
                            if (newAllowedDomain.trim()) {
                              setSettings((prev) => ({ ...prev, allowedDomains: [...prev.allowedDomains, newAllowedDomain.trim()] }))
                              setNewAllowedDomain('')
                            }
                          }}
                        >
                          <RiAddLine className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="space-y-1.5">
                        {settings.allowedDomains.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">No domains added. All domains are allowed.</p>
                        ) : (
                          settings.allowedDomains.map((domain, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1.5 px-3 bg-white/40 rounded-lg">
                              <span className="text-xs text-foreground">{domain}</span>
                              <button
                                onClick={() => setSettings((prev) => ({ ...prev, allowedDomains: prev.allowedDomains.filter((_, i) => i !== idx) }))}
                                className="text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <RiDeleteBinLine className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </TabsContent>
                    <TabsContent value="denylist">
                      <p className="text-xs text-muted-foreground mb-3">Block the agent from visiting these domains.</p>
                      <div className="flex gap-2 mb-3">
                        <Input
                          placeholder="e.g., malicious-site.com"
                          value={newDeniedDomain}
                          onChange={(e) => setNewDeniedDomain(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newDeniedDomain.trim()) {
                              setSettings((prev) => ({ ...prev, deniedDomains: [...prev.deniedDomains, newDeniedDomain.trim()] }))
                              setNewDeniedDomain('')
                            }
                          }}
                          className="flex-1 bg-white/60"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!newDeniedDomain.trim()}
                          onClick={() => {
                            if (newDeniedDomain.trim()) {
                              setSettings((prev) => ({ ...prev, deniedDomains: [...prev.deniedDomains, newDeniedDomain.trim()] }))
                              setNewDeniedDomain('')
                            }
                          }}
                        >
                          <RiAddLine className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="space-y-1.5">
                        {settings.deniedDomains.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">No domains blocked.</p>
                        ) : (
                          settings.deniedDomains.map((domain, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1.5 px-3 bg-white/40 rounded-lg">
                              <span className="text-xs text-foreground">{domain}</span>
                              <button
                                onClick={() => setSettings((prev) => ({ ...prev, deniedDomains: prev.deniedDomains.filter((_, i) => i !== idx) }))}
                                className="text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <RiDeleteBinLine className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>

                {/* Session Preferences */}
                <div className="backdrop-blur-md bg-white/75 border border-white/20 rounded-xl shadow-md p-5 space-y-5">
                  <h3 className="text-sm font-semibold text-foreground">Session Preferences</h3>

                  {/* Step Limit */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-xs text-muted-foreground">Step Limit</Label>
                      <span className="text-xs font-medium text-foreground">{settings.stepLimit} steps</span>
                    </div>
                    <Slider
                      value={[settings.stepLimit]}
                      onValueChange={([v]) => setSettings((prev) => ({ ...prev, stepLimit: v }))}
                      min={10}
                      max={50}
                      step={1}
                    />
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-muted-foreground">10</span>
                      <span className="text-[10px] text-muted-foreground">50</span>
                    </div>
                  </div>

                  <Separator />

                  {/* Idle Timeout */}
                  <div>
                    <Label className="text-xs text-muted-foreground mb-2 block">Idle Timeout</Label>
                    <Select
                      value={String(settings.idleTimeout)}
                      onValueChange={(v) => setSettings((prev) => ({ ...prev, idleTimeout: parseInt(v, 10) }))}
                    >
                      <SelectTrigger className="w-full bg-white/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="30">30 seconds</SelectItem>
                        <SelectItem value="60">60 seconds</SelectItem>
                        <SelectItem value="120">2 minutes</SelectItem>
                        <SelectItem value="300">5 minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Separator />

                  {/* Screenshot Frequency */}
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium text-foreground">Screenshot Capture</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">Capture screenshots at each step for review.</p>
                    </div>
                    <Switch
                      checked={settings.screenshotFrequency}
                      onCheckedChange={(v) => setSettings((prev) => ({ ...prev, screenshotFrequency: v }))}
                    />
                  </div>
                </div>

                {/* Agent Info at bottom */}
                <AgentInfoPanel activeAgentId={activeAgentId} />
              </div>
            </ScrollArea>
          )}
        </main>

        {/* ─── Dialogs ─── */}

        {/* Template Detail Dialog */}
        <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
          <DialogContent className="backdrop-blur-md bg-white/95 border border-white/20 sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{selectedTemplate?.name ?? 'Template'}</DialogTitle>
              <DialogDescription>{selectedTemplate?.description ?? ''}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {selectedTemplate && Array.isArray(selectedTemplate.parameters) && selectedTemplate.parameters.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Parameters</h4>
                  {selectedTemplate.parameters.map((param) => (
                    <div key={param.name}>
                      <Label className="text-xs text-foreground capitalize mb-1 block">{param.name.replace(/_/g, ' ')}</Label>
                      <Input
                        type={param.type === 'number' ? 'number' : 'text'}
                        placeholder={param.default || `Enter ${param.name.replace(/_/g, ' ')}...`}
                        value={templateParams[param.name] ?? param.default ?? ''}
                        onChange={(e) => setTemplateParams((prev) => ({ ...prev, [param.name]: e.target.value }))}
                        className="bg-white/60"
                      />
                    </div>
                  ))}
                </div>
              )}
              {templateResult && (
                <div className="p-3 bg-white/50 rounded-lg border border-border/40">
                  <h4 className="text-xs font-semibold text-muted-foreground mb-1">Result</h4>
                  {renderMarkdown(templateResult)}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTemplateDialogOpen(false)}>Close</Button>
              <Button
                onClick={() => { if (selectedTemplate) handleRunTemplate(selectedTemplate) }}
                disabled={templateLoading}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {templateLoading ? (
                  <><RiLoader4Line className="w-4 h-4 mr-1.5 animate-spin" />Running...</>
                ) : (
                  <><RiPlayFill className="w-4 h-4 mr-1.5" />Run Template</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Save Template Dialog */}
        <Dialog open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen}>
          <DialogContent className="backdrop-blur-md bg-white/95 border border-white/20 sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Save as Template</DialogTitle>
              <DialogDescription>Save this task configuration for quick re-use later.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label className="text-xs text-foreground mb-1 block">Template Name *</Label>
                <Input
                  placeholder="e.g., Amazon Price Scraper"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="bg-white/60"
                />
              </div>
              <div>
                <Label className="text-xs text-foreground mb-1 block">Description</Label>
                <Input
                  placeholder="Brief description of what this template does..."
                  value={newTemplateDesc}
                  onChange={(e) => setNewTemplateDesc(e.target.value)}
                  className="bg-white/60"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveTemplateOpen(false)}>Cancel</Button>
              <Button
                onClick={handleSaveTemplate}
                disabled={!newTemplateName.trim()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <RiSaveLine className="w-4 h-4 mr-1.5" />
                Save Template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
