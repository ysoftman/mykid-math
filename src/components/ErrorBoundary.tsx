import React from 'react';
import { GameIcon } from './GameIcon';

// What a child sees in place of a screen that could not be drawn
export const ErrorCard: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <div
    role="alert"
    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"
  >
    <p className="text-lg font-bold text-slate-800">화면을 불러오다 문제가 생겼어요</p>
    <p className="text-balance text-sm text-slate-500">
      아래 단추를 누르면 다시 불러와요. 그래도 안 되면 다른 메뉴를 눌렀다가 다시 와 봐요.
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-6 py-3 text-base font-bold text-white shadow-sm transition-all hover:bg-indigo-700 active:scale-95"
    >
      <GameIcon name="uiRedo" className="h-6 w-6" />
      다시 시도
    </button>
  </div>
);

type Props = { resetKey?: string; children: React.ReactNode };
type State = { failed: boolean; resetKey?: string };

// Without a boundary, an exception while drawing empties #root and leaves a white screen
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  // Moving to another tab or unit leaves the broken screen behind
  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('A screen failed to render', error, info.componentStack);
  }

  retry = () => this.setState({ failed: false });

  render() {
    return this.state.failed ? <ErrorCard onRetry={this.retry} /> : this.props.children;
  }
}
