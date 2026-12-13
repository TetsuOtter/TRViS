type Handoff = { socket: WebSocket; messages: string[] };
let pending: Handoff | null = null;
export function holdWebSocket(socket: WebSocket, messages: string[]): void {
  pending?.socket.close(); pending = { socket, messages };
}
export function takeWebSocket(endpoint: string): Handoff | null {
  if (!pending || pending.socket.url !== endpoint || pending.socket.readyState !== WebSocket.OPEN) return null;
  const result = pending; pending = null; return result;
}
export function closePendingWebSocket(): void { pending?.socket.close(); pending = null; }
