import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react';

const native = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

/**
 * A plain textarea that grows with its text, with no length limit. Dictation tools such as Wispr Flow
 * type into it like a keyboard, so every update arrives through the normal input event.
 */
export const GrowField = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function GrowField({ className = '', ...props }, outer) {
    const ref = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(outer, () => ref.current!);
    useLayoutEffect(() => {
      const el = ref.current;
      if (native || !el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, [props.value]);
    return <textarea ref={ref} className={`grow-field ${className}`} {...props} />;
  },
);
