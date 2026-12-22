import { Code2, Compass, Lightbulb, Sparkles, Zap } from 'lucide-react';

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
}

const SUGGESTIONS = [
  {
    icon: Lightbulb,
    title: 'Explain a concept',
    prompt: 'Explain how async/await works in Python with a short example.',
  },
  {
    icon: Code2,
    title: 'Write clean code',
    prompt: 'Write a TypeScript debounce hook with proper cleanup.',
  },
  {
    icon: Compass,
    title: 'Plan a project',
    prompt: 'Outline a simple 5-step roadmap to deploy a FastAPI + React app.',
  },
  {
    icon: Zap,
    title: 'Brainstorm ideas',
    prompt: 'Give me 4 practical side-project ideas that use AI APIs.',
  },
];

export function WelcomeScreen({ onSelectPrompt }: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-12 text-center animate-fade-in-up">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 shadow-xl shadow-accent-600/25 ring-1 ring-accent-400/30 animate-gentle-float">
        <Sparkles className="h-7 w-7 text-white" />
      </div>

      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        How can I help you today?
      </h2>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Ask questions, write code, brainstorm ideas, or explore complex topics with Markdown-formatted answers.
      </p>

      <div className="mt-9 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-2">
        {SUGGESTIONS.map(({ icon: Icon, title, prompt }, idx) => (
          <button
            key={title}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            style={{ animationDelay: `${80 + idx * 75}ms` }}
            className="group rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-accent-400/60 hover:bg-white hover:shadow-md active:scale-[0.99] dark:border-navy-700/70 dark:bg-navy-900/60 dark:hover:border-accent-500/40 dark:hover:bg-navy-850/90 dark:hover:shadow-lg dark:hover:shadow-accent-950/50 animate-card-in"
          >
            <div className="mb-2 flex items-center gap-2">
              <Icon className="h-4 w-4 text-accent-600 transition-transform group-hover:scale-110 dark:text-accent-400" />
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</span>
            </div>
            <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{prompt}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
