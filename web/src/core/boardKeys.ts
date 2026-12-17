/**
 * Keyboard rules of the board's tools (T-099).
 *
 * With the connect tool on, the digits belong to the connect picker (they pick the connection's type). With no picker
 * open a digit does nothing: it must not switch to another tool, or the next clicks would select cards instead of
 * connecting them (T-074). Letters (V, H, R, T, E) and Esc still change the tool.
 */
export function toolKeyBlocked(code: string, tool: string): boolean {
  return tool === 'connect' && /^(Digit|Numpad)[0-9]$/.test(code)
}
