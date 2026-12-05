import { citiesForState, findCity } from "../lib/cities";
import { STATES, type StateCode } from "../lib/states";

/** The "other-xx" entries stand for anywhere in the state that is not listed; they use statewide figures. */
export const isElsewhere = (cityId: string) => cityId.startsWith("other-");

/** "Austin, TX", or "elsewhere in Texas"; empty when nothing is chosen. */
export function placeLabel(cityId: string): string {
  const city = findCity(cityId);
  if (!city) return "";
  return isElsewhere(city.id) ? `elsewhere in ${STATES.find((s) => s.code === city.state)?.name ?? city.state.toUpperCase()}` : `${city.name}, ${city.state.toUpperCase()}`;
}

const firstCity = (state: string) => (state ? citiesForState(state as StateCode)[0]?.id ?? `other-${state}` : "");

/**
 * Separate State and City selects for one place. Only the city id is stored: the state comes from it, and choosing a state selects
 * that state's first listed city. With `optional`, the place may be left unchosen.
 */
export default function StateCityFields({ stateText = "State", cityText = "City", cityId, onChange, optional = false, labelCls, selectCls }: {
  stateText?: string;
  cityText?: string;
  cityId: string;
  onChange: (cityId: string) => void;
  optional?: boolean;
  labelCls: string;
  selectCls: string;
}) {
  const state = findCity(cityId)?.state ?? "";
  return (
    <>
      <label className="text-sm">
        <div className={labelCls}>{stateText}</div>
        <select className={selectCls} value={state} onChange={(e) => onChange(firstCity(e.target.value))}>
          {optional && <option value="">Choose a state (optional)</option>}
          {STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
      </label>
      <label className="text-sm">
        <div className={labelCls}>{cityText}</div>
        <select className={`${selectCls} disabled:opacity-60`} value={cityId} disabled={!state} onChange={(e) => onChange(e.target.value)}>
          {!state && <option value="">Choose a state first</option>}
          {state !== "" && citiesForState(state as StateCode).map((c) => <option key={c.id} value={c.id}>{isElsewhere(c.id) ? "Elsewhere in the state" : c.name}</option>)}
        </select>
      </label>
    </>
  );
}
