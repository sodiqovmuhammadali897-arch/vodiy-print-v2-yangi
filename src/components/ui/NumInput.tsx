import { useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { caretAfter, cleanNumber, countDigits, showNumber } from "../../lib/numInput";
import { sumHint } from "../../lib/format";

// A number field that groups digits while typing: «1 360 000» (2026-12-10,
// the owner: «ichidagi raqamlar 130 000, 13 000 000 shunaqa stilda ajrab
// tursin, nol ko'payib aniqlashtira olmay qolyapman»). The page still gets
// a plain number; nothing saved changes. `hint` adds «1,36 mln so'm» under
// sums of a million and more.
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: number | string | null | undefined;
  onValue: (n: number, plain: string) => void;
  decimals?: boolean; // allow «2,5»
  zeroEmpty?: boolean; // show 0 as an empty field (the old `value || ""`)
  hint?: boolean;
};

const plainOf = (v: Props["value"], zeroEmpty: boolean, decimals: boolean): string => {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(String(v).replace(",", "."));
  if (!Number.isFinite(n)) return "";
  if (n === 0 && zeroEmpty) return "";
  return cleanNumber(String(n), decimals);
};

export default function NumInput({ value, onValue, decimals = false, zeroEmpty = true, hint = false, className = "input", ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => showNumber(plainOf(value, zeroEmpty, decimals)));
  const caret = useRef<number | null>(null);

  // Follow changes made from outside (a «Qoldiq» button, a price tier, a reset).
  useEffect(() => {
    const mine = cleanNumber(text, decimals);
    const theirs = plainOf(value, zeroEmpty, decimals);
    if (Number(mine || 0) !== Number(theirs || 0) || (theirs === "" && mine !== "" && Number(mine) !== 0)) setText(showNumber(theirs));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (caret.current !== null && ref.current && document.activeElement === ref.current) {
      ref.current.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  }, [text]);

  const n = Number(cleanNumber(text, decimals) || 0);
  const h = hint ? sumHint(n) : "";
  const input = (
    <input
      {...rest}
      ref={ref}
      type="text"
      inputMode={decimals ? "decimal" : "numeric"}
      autoComplete="off"
      className={`${className} tabular-nums`}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        const before = countDigits(raw.slice(0, e.target.selectionStart ?? raw.length));
        const plain = cleanNumber(raw, decimals);
        const shown = showNumber(plain);
        caret.current = caretAfter(shown, before);
        setText(shown);
        onValue(Number(plain || 0), plain);
      }}
    />
  );
  if (!hint) return input;
  return (
    <div>
      {input}
      {h && <div className="mt-1 text-xs font-semibold text-emerald-700">{h}</div>}
    </div>
  );
}
