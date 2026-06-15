import React, { useEffect, useState } from "react";
import "./binaryWelcome.css";

// Binary codes spelling out "WELCOME" — each byte decodes to one letter.
const WELCOME_BYTES = [
  "01010111", // W
  "01000101", // E
  "01001100", // L
  "01000011", // C
  "01001111", // O
  "01001101", // M
  "01000101", // E
];

const BIT_INTERVAL = 70; // ms between each typed bit
const LETTER_PAUSE = 250; // ms pause after a letter is revealed
const END_PAUSE = 700; // ms hold before handing off to the loader

// Decode an 8-bit string to its ASCII character.
const decode = (byte) => String.fromCharCode(parseInt(byte, 2));

const BinaryWelcome = ({ onFinish }) => {
  // Binary digits typed so far for the byte currently being decoded.
  const [bits, setBits] = useState("");
  // Letters that have finished decoding, shown in the center.
  const [letters, setLetters] = useState([]);

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Accessibility: skip the typing, just reveal the word and advance.
    if (reduceMotion) {
      setLetters(WELCOME_BYTES.map(decode));
      const timer = setTimeout(() => onFinish?.(), 1000);
      return () => clearTimeout(timer);
    }

    const timers = [];
    let byteIndex = 0;
    let bitIndex = 0;

    function step() {
      if (byteIndex >= WELCOME_BYTES.length) {
        timers.push(setTimeout(() => onFinish?.(), END_PAUSE));
        return;
      }

      const byte = WELCOME_BYTES[byteIndex];

      // Type the next bit of the current byte.
      bitIndex += 1;
      setBits(byte.slice(0, bitIndex));

      if (bitIndex < byte.length) {
        timers.push(setTimeout(step, BIT_INTERVAL));
        return;
      }

      // Byte complete — reveal its letter in the center, then start the next.
      setLetters((prev) => [...prev, decode(byte)]);
      byteIndex += 1;
      bitIndex = 0;
      timers.push(
        setTimeout(() => {
          setBits("");
          step();
        }, LETTER_PAUSE)
      );
    }

    timers.push(setTimeout(step, BIT_INTERVAL));

    return () => timers.forEach(clearTimeout);
  }, [onFinish]);

  return (
    <div className="binary-screen">
      <div className="binary-top">
        <span className="binary-digits">{bits}</span>
        <span className="binary-cursor" />
      </div>

      <div className="binary-center">
        <div className="binary-word">
          {letters.map((ch, i) => (
            <span key={i} className="binary-letter">
              {ch}
            </span>
          ))}
        </div>
        <div className="binary-spinner" aria-label="loading" />
      </div>
    </div>
  );
};

export default BinaryWelcome;
