type Handler = (...args: any[]) => void;

class EventBus {
  private listeners: Map<string, Set<Handler>> = new Map();

  on(event: string, handler: Handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);
  }

  off(event: string, handler: Handler) {
    this.listeners.get(event)?.delete(handler);
  }

  emit(event: string, ...args: any[]) {
    const set = this.listeners.get(event);
    if (!set) return;
    // shallow copy to avoid issues if handlers mutate
    [...set].forEach((h) => {
      try { h(...args); } catch (e) { console.warn(`EventBus handler for ${event} threw:`, e); }
    });
  }
}

export const eventBus = new EventBus();

export default eventBus;
