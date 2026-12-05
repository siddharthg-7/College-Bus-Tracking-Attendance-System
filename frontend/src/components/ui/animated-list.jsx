import { AnimatePresence, motion } from 'framer-motion';

/**
 * Magic UI-style AnimatedList: smoothly slides new items in at the top.
 */
export function AnimatedList({ items = [], getKey, renderItem, className = '' }) {
  return (
    <div className={className}>
      <AnimatePresence initial={false}>
        {items.map((item, idx) => (
          <motion.div
            key={getKey ? getKey(item, idx) : idx}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {renderItem(item, idx)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
