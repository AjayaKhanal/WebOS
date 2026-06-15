import React, { useEffect, useRef, useState } from "react";
import "./calculator.css";

// A standard desktop calculator: chained arithmetic, percent, sign
// toggle, backspace and full keyboard support.
const OPERATORS = { "+": (a, b) => a + b, "-": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => a / b };

const Calculator = () => {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState(null); // left-hand operand
  const [operator, setOperator] = useState(null);
  const [overwrite, setOverwrite] = useState(true); // next digit replaces display
  const rootRef = useRef(null);

  // Trim floating-point noise (0.1 + 0.2) and keep the display compact.
  const format = (n) => {
    if (!isFinite(n)) return "Error";
    return String(Math.round(n * 1e12) / 1e12);
  };

  const inputDigit = (d) =>
    setDisplay((cur) => {
      if (overwrite) {
        setOverwrite(false);
        return d;
      }
      return cur === "0" ? d : cur + d;
    });

  const inputDot = () =>
    setDisplay((cur) => {
      if (overwrite) {
        setOverwrite(false);
        return "0.";
      }
      return cur.includes(".") ? cur : cur + ".";
    });

  const applyOperator = (next) => {
    const value = parseFloat(display);
    if (operator && !overwrite) {
      const result = OPERATORS[operator](stored, value);
      setStored(result);
      setDisplay(format(result));
    } else {
      setStored(value);
    }
    setOperator(next);
    setOverwrite(true);
  };

  const equals = () => {
    if (operator === null || stored === null) return;
    const result = OPERATORS[operator](stored, parseFloat(display));
    setDisplay(format(result));
    setStored(null);
    setOperator(null);
    setOverwrite(true);
  };

  const clear = () => {
    setDisplay("0");
    setStored(null);
    setOperator(null);
    setOverwrite(true);
  };

  const backspace = () =>
    setDisplay((cur) => {
      if (overwrite) return cur;
      const next = cur.slice(0, -1);
      return next === "" || next === "-" ? "0" : next;
    });

  const percent = () => {
    setDisplay((cur) => format(parseFloat(cur) / 100));
    setOverwrite(true);
  };

  const negate = () => setDisplay((cur) => format(parseFloat(cur) * -1));

  // Map physical keys onto the on-screen buttons.
  const onKeyDown = (e) => {
    const { key } = e;
    if (key >= "0" && key <= "9") inputDigit(key);
    else if (key === ".") inputDot();
    else if (key === "+" || key === "-") applyOperator(key);
    else if (key === "*") applyOperator("×");
    else if (key === "/") { e.preventDefault(); applyOperator("÷"); }
    else if (key === "Enter" || key === "=") { e.preventDefault(); equals(); }
    else if (key === "Backspace") backspace();
    else if (key === "%") percent();
    else if (key === "Escape") clear();
    else return;
  };

  // Keep the calculator focused so keyboard input is captured immediately.
  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  const keys = [
    { label: "AC", action: clear, kind: "fn" },
    { label: "±", action: negate, kind: "fn" },
    { label: "%", action: percent, kind: "fn" },
    { label: "÷", action: () => applyOperator("÷"), kind: "op" },
    { label: "7", action: () => inputDigit("7") },
    { label: "8", action: () => inputDigit("8") },
    { label: "9", action: () => inputDigit("9") },
    { label: "×", action: () => applyOperator("×"), kind: "op" },
    { label: "4", action: () => inputDigit("4") },
    { label: "5", action: () => inputDigit("5") },
    { label: "6", action: () => inputDigit("6") },
    { label: "-", action: () => applyOperator("-"), kind: "op" },
    { label: "1", action: () => inputDigit("1") },
    { label: "2", action: () => inputDigit("2") },
    { label: "3", action: () => inputDigit("3") },
    { label: "+", action: () => applyOperator("+"), kind: "op" },
    { label: "⌫", action: backspace, kind: "fn" },
    { label: "0", action: () => inputDigit("0") },
    { label: ".", action: inputDot },
    { label: "=", action: equals, kind: "eq" },
  ];

  return (
    <div
      className="calculator"
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div className="calc-display">
        <div className="calc-expr">
          {stored !== null && operator ? `${format(stored)} ${operator}` : " "}
        </div>
        <div className="calc-value">{display}</div>
      </div>
      <div className="calc-keys">
        {keys.map((k) => (
          <button
            key={k.label}
            className={`calc-key ${k.kind || ""} ${k.label === operator && overwrite ? "active" : ""}`}
            onClick={k.action}
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default Calculator;
