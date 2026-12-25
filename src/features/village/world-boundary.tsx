import { Component, type ReactNode } from 'react';

/** 3D sahne açılamazsa bütün ekran yerine yalnızca köy listeye döner. */
export class WorldBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
