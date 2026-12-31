'use client';

import { Component } from 'react';

// Catches a 3D scene that fails to load or draw, so its caller can show the flat version
export default class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
