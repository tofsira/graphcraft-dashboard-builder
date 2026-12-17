// A chart that throws should not take the page down with it.
import { Component, type ReactNode } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { clearSaved } from "./persist"

type Props = { children: ReactNode; label?: string; resetKey?: unknown }
type State = { failed: boolean }

/** Wraps one widget: the card shows a short message and the rest of the dashboard keeps working. */
export class WidgetBoundary extends Component<Props, State> {
  state: State = { failed: false }
  static getDerivedStateFromError(): State { return { failed: true } }
  componentDidCatch(e: unknown) { console.error("Widget failed:", e) }
  componentDidUpdate(prev: Props) { if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false }) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="grid h-full place-items-center p-4 text-center text-sm text-muted-foreground">
        <div className="grid justify-items-center gap-1.5">
          <AlertTriangle className="size-4" aria-hidden />
          <p>This chart could not be drawn{this.props.label ? ` (${this.props.label})` : ""}.</p>
          <p className="text-xs">Try another style or number, or remove it.</p>
        </div>
      </div>
    )
  }
}

/** Last line of defence: if the whole app fails, say so and offer a clean start instead of a blank page. */
export class AppBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }
  static getDerivedStateFromError(): State { return { failed: true } }
  componentDidCatch(e: unknown) { console.error("App failed:", e) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="grid min-h-svh place-items-center bg-background p-6 text-foreground">
        <div className="grid max-w-sm justify-items-center gap-3 text-center">
          <AlertTriangle className="size-6 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">The dashboard could not open. Your saved dashboard may be damaged. Starting fresh clears it from this browser.</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => location.reload()}>Try again</Button>
            <Button onClick={() => { clearSaved(); location.reload() }}>Start fresh</Button>
          </div>
        </div>
      </div>
    )
  }
}
