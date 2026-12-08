import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="err-box">
        <h2>Nešto je pošlo po zlu</h2>
        <p>Stranica je naišla na grešku. Snimak ekrana ove poruke pomaže da nađemo uzrok.</p>
        <pre>{String(this.state.error?.message || this.state.error)}</pre>
        <button onClick={() => location.reload()}>Učitaj ponovo</button>
      </div>
    );
  }
}
