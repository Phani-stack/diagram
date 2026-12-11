import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: unknown): void {
    console.error('Unhandled UI error', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#f5f5f4] p-6">
          <div className="max-w-md text-center">
            <h1 className="text-lg font-semibold text-[#1b1b1f] mb-2">Something went wrong</h1>
            <p className="text-sm text-gray-500 mb-4">
              The app hit an unexpected error. Reload to continue.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="h-9 px-4 rounded-lg bg-[#6965db] text-white text-sm hover:bg-[#5a56c7]"
            >
              Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
