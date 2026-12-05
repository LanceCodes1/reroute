// Which stop marker's tooltip is open. Hover, focus and click all mean "open", so a phone tap
// (hover → focus → click) can never close what it just opened. Outside tap, Esc and mouse leave mean "close".
export interface ActiveStop {
  pathIndex: number;
  month: number;
}

export type TooltipEvent = { type: "open"; target: ActiveStop } | { type: "close" };

export function tooltipReducer(_state: ActiveStop | null, event: TooltipEvent): ActiveStop | null {
  return event.type === "open" ? event.target : null;
}
