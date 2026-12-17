// Adapted from Space UI Blur Reveal Text, MIT. See SPACEUI-LICENSE.md.
// Keep Arabic glyphs joined. Use a stable element and skip animation for reduced motion.
import { motion, useReducedMotion } from "motion/react";
export function BlurRevealText({ text }: { text: string }) {
  const reduced = useReducedMotion();
  if (reduced || text.length > 65) return <bdi>{text}</bdi>;
  return (
    <motion.bdi
      initial="hidden"
      animate="visible"
      aria-label={text}
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: { staggerChildren: 0.05, delayChildren: 0.04 },
        },
      }}
    >
      {text.split(" ").map((word, i) => (
        <motion.span
          key={i}
          className="inline-block"
          variants={{
            hidden: { opacity: 0, filter: "blur(6px)", y: 8 },
            visible: {
              opacity: 1,
              filter: "none",
              y: 0,
              transition: { duration: 0.35, ease: [0.25, 0.1, 0.25, 1] },
            },
          }}
        >
          {i > 0 ? "\u00a0" : ""}
          {word}
        </motion.span>
      ))}
    </motion.bdi>
  );
}
