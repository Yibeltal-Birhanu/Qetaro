"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/ui";

const CONTROL =
  "block w-full rounded-control border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-ink-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-faint aria-[invalid=true]:border-danger aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/15";

export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="block text-ui font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  leftIcon,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { leftIcon?: React.ReactNode }) {
  return (
    <div className="relative min-w-0">
      {leftIcon ? (
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint size-4 shrink-0">
          {leftIcon}
        </div>
      ) : null}
      <input
        className={cn(CONTROL, "h-10", leftIcon && "pl-9", className)}
        {...rest}
      />
    </div>
  );
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, "min-h-24 py-2.5", className)} {...rest} />;
}

export function Checkbox({
  id,
  label,
  description,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  description?: string;
}) {
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 rounded-sm border-line-strong accent-[var(--color-brand)]"
        {...rest}
      />
      <label htmlFor={id} className="text-sm leading-snug text-ink">
        {label}
        {description ? (
          <span className="mt-0.5 block text-xs text-ink-faint">{description}</span>
        ) : null}
      </label>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Select: a styled single-select listbox. Replaces the native <select>, which
// cannot be styled to match the system and fails the house style rule. Keeps
// the same props surface as the native element (id, name, value, defaultValue,
// onChange, disabled, required) and <option> children, so existing call sites
// keep working. A hidden input mirrors the chosen value into form submission.
// ---------------------------------------------------------------------------

interface OptionItem {
  value: string;
  label: string;
  disabled: boolean;
}

function optionChildren(children: ReactNode): OptionItem[] {
  const items: OptionItem[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement<{ value?: string; disabled?: boolean; children?: ReactNode }>(child)) {
      continue;
    }
    if (child.type !== "option") continue;
    const text = Children.toArray(child.props.children)
      .filter((part) => typeof part === "string" || typeof part === "number")
      .join("");
    const value = child.props.value ?? text;
    if (value === undefined) continue;
    items.push({ value: String(value), label: text, disabled: Boolean(child.props.disabled) });
  }
  return items;
}

function optionListId(id: string, index: number) {
  return `${id}-option-${index}`;
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  children,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string | number;
  onChange?: (event: { target: { value: string; name?: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  const reactId = useId();
  const selectId = id ?? reactId;
  const options = useMemo(() => optionChildren(children), [children]);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const controlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(() => {
    const initial = defaultValue !== undefined ? String(defaultValue) : undefined;
    return initial ?? options[0]?.value ?? "";
  });
  const selectedValue = controlled ? String(value ?? "") : uncontrolledValue;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => {
    const index = options.findIndex((item) => item.value === selectedValue);
    return index >= 0 ? index : 0;
  });
  const typeahead = useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((item) => item.value === selectedValue);
  const selectedLabel = selectedIndex >= 0 ? (options[selectedIndex]?.label ?? "") : "";

  const commit = useCallback(
    (nextValue: string) => {
      if (!controlled) setUncontrolledValue(nextValue);
      onChange?.({ target: { value: nextValue, name } });
    },
    [controlled, name, onChange],
  );

  const closeAndFocusTrigger = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  const choose = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option || option.disabled) return;
      commit(option.value);
      closeAndFocusTrigger();
    },
    [options, commit, closeAndFocusTrigger],
  );

  const moveActive = useCallback(
    (from: number, direction: 1 | -1) => {
      if (options.length === 0) return from;
      let next = from;
      for (let step = 0; step < options.length; step += 1) {
        next = (next + direction + options.length) % options.length;
        if (!options[next]?.disabled) return next;
      }
      return from;
    },
    [options],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        !listRef.current?.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[id="${optionListId(selectId, activeIndex)}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, selectId]);

  function handleTypeahead(key: string) {
    const now = Date.now();
    if (now - typeahead.current.at > 500) typeahead.current.text = "";
    typeahead.current = { text: typeahead.current.text + key, at: now };
    const text = typeahead.current.text.toLowerCase();
    const match = options.findIndex(
      (item, index) => !item.disabled && item.label.toLowerCase().startsWith(text) && index !== activeIndex,
    );
    if (match >= 0) setActiveIndex(match);
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        const start = selectedIndex >= 0 ? selectedIndex : 0;
        setActiveIndex(start);
        setOpen(true);
        return;
      }
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => moveActive(current, direction));
      return;
    }
    if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeAndFocusTrigger();
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key.length === 1 && /\S/.test(event.key)) {
      if (!open) return;
      handleTypeahead(event.key);
    }
  }

  return (
    <div className={cn("relative", className)}>
      {name ? (
        <input type="hidden" name={name} value={selectedValue} disabled={disabled} />
      ) : null}
      <button
        ref={triggerRef}
        type="button"
        id={selectId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${selectId}-listbox` : undefined}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (open) {
            closeAndFocusTrigger();
            return;
          }
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
          setOpen(true);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          CONTROL,
          "flex h-10 items-center justify-between gap-2 text-left",
          open && "border-brand ring-2 ring-brand/25",
        )}
      >
        <span className={cn("truncate", !selectedLabel && "text-ink-faint")}>
          {selectedLabel || "Select"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-ink-faint transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open && options.length > 0 ? (
        <ul
          ref={listRef}
          id={`${selectId}-listbox`}
          role="listbox"
          aria-labelledby={selectId}
          aria-activedescendant={optionListId(selectId, activeIndex)}
          tabIndex={-1}
          className="animate-rise-in absolute inset-x-0 top-[calc(100%+0.25rem)] z-30 max-h-72 overflow-y-auto rounded-control border border-line bg-surface py-1 shadow-3"
        >
          {options.map((option, index) => {
            const selected = option.value === selectedValue;
            const active = index === activeIndex;
            return (
              <li
                key={`${option.value}-${index}`}
                id={optionListId(selectId, index)}
                role="option"
                aria-selected={selected}
                aria-disabled={option.disabled || undefined}
                onMouseEnter={() => !option.disabled && setActiveIndex(index)}
                onClick={() => choose(index)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm",
                  active && "bg-sunken",
                  option.disabled && "cursor-not-allowed text-ink-faint",
                  !active && !option.disabled && "text-ink",
                  selected && "font-medium",
                )}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {selected ? (
                  <Check aria-hidden="true" className="size-4 shrink-0 text-brand" />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
