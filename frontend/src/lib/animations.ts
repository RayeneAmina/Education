import { Variants } from "framer-motion";

// Premium soft shake vibration physics for validation errors
export const shakeVariants: Variants = {
  shake: (customCount: number) => ({
    x: [0, -8, 8, -8, 8, -4, 4, 0],
    transition: {
      duration: 0.4,
      ease: "easeInOut",
      // Incremented shakeTriggerCount forces react to trigger the keyframe array on error repetition
      key: customCount,
    },
  }),
  idle: { x: 0 },
};

// Smooth fade-in, height-slide variants for inline validation feedback
export const fadeErrorVariants: Variants = {
  hidden: { opacity: 0, height: 0, y: -4, transition: { duration: 0.2, ease: "easeOut" } },
  visible: { opacity: 1, height: "auto", y: 0, transition: { duration: 0.3, ease: "easeOut" } },
};

// Scale & fade-in variants for modals using Stripe/Linear style spring physics
export const modalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 15 },
  visible: { 
    opacity: 1, 
    scale: 1, 
    y: 0,
    transition: { 
      type: "spring",
      stiffness: 300,
      damping: 25,
    } 
  },
  exit: { 
    opacity: 0, 
    scale: 0.95, 
    y: 10,
    transition: { duration: 0.2, ease: "easeIn" } 
  }
};

// Sliding & fading transitions for stackable notification toasts
export const toastVariants: Variants = {
  hidden: { opacity: 0, x: 50, y: 0, scale: 0.9 },
  visible: { 
    opacity: 1, 
    x: 0, 
    scale: 1,
    transition: { 
      type: "spring",
      stiffness: 350,
      damping: 25,
    } 
  },
  exit: { 
    opacity: 0, 
    scale: 0.85, 
    x: -30,
    transition: { duration: 0.2, ease: "easeIn" } 
  }
};

// Bounce success check path drawing transitions
export const checkmarkVariants: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: { 
    pathLength: 1, 
    opacity: 1,
    transition: { duration: 0.5, ease: "easeInOut" }
  }
};

// Soft interactive pulsing animation for loading skeleton loaders
export const pulseVariants: Variants = {
  pulse: {
    opacity: [0.6, 1, 0.6],
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut",
    }
  }
};
