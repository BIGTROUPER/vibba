import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  STUDIO_KEYBIND_DEFINITIONS,
  StudioActionId,
  StudioKeyCombo,
  StudioKeybindCategory,
  StudioKeybindMap,
  comboFromKeyboardEvent,
  combosEqual,
  formatKeyCombo,
  formatKeyComboTokens,
} from './studioKeybinds';

interface StudioKeybindsModalProps {
  open: boolean;
  keybinds: StudioKeybindMap;
  onAssign: (actionId: StudioActionId, combo: StudioKeyCombo | null) => void;
  onResetAll: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<'All' | StudioKeybindCategory> = [
  'All',
  'Transport',
  'Editing',
  'Tracks',
  'Panels & View',
];

export const StudioKeybindsModal: React.FC<StudioKeybindsModalProps> = ({
  open,
  keybinds,
  onAssign,
  onResetAll,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownOutsideRef = useRef(false);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | StudioKeybindCategory>('All');
  const [listeningActionId, setListeningActionId] = useState<StudioActionId | null>(null);
  const [notice, setNotice] = useState<string>('');

  // Open/close native modal <dialog>
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          // ignore if already open
        }
      }
    } else if (dlg.open) {
      dlg.close();
      setListeningActionId(null);
      setNotice('');
    }
  }, [open]);

  // Capture the next physical key or shortcut combo while listening
  useEffect(() => {
    if (!open || !listeningActionId) return;

    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setListeningActionId(null);
        setNotice('Assignment cancelled');
        return;
      }

      const combo = comboFromKeyboardEvent(e);
      if (!combo) {
        // Bare modifier held (Cmd / Shift / Alt / Ctrl) — keep waiting for main key
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const targetDef = STUDIO_KEYBIND_DEFINITIONS.find((d) => d.id === listeningActionId);
      const conflictDef = STUDIO_KEYBIND_DEFINITIONS.find(
        (d) => d.id !== listeningActionId && combosEqual(keybinds[d.id], combo)
      );

      onAssign(listeningActionId, combo);
      setListeningActionId(null);

      const labelStr = formatKeyCombo(combo);
      if (conflictDef) {
        setNotice(`Assigned [${labelStr}] to "${targetDef?.label}" (cleared from "${conflictDef.label}")`);
      } else {
        setNotice(`Assigned [${labelStr}] to "${targetDef?.label}"`);
      }
    };

    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', handleCaptureKeyDown, true);
  }, [open, listeningActionId, keybinds, onAssign]);

  const filteredDefs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STUDIO_KEYBIND_DEFINITIONS.filter((def) => {
      if (activeCategory !== 'All' && def.category !== activeCategory) return false;
      if (!q) return true;
      const keyLabel = formatKeyCombo(keybinds[def.id]).toLowerCase();
      return (
        def.label.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q) ||
        def.category.toLowerCase().includes(q) ||
        keyLabel.includes(q)
      );
    });
  }, [search, activeCategory, keybinds]);

  const groupedSections = useMemo(() => {
    const cats: StudioKeybindCategory[] = ['Transport', 'Editing', 'Tracks', 'Panels & View'];
    return cats
      .map((cat) => ({
        category: cat,
        items: filteredDefs.filter((d) => d.category === cat),
      }))
      .filter((s) => s.items.length > 0);
  }, [filteredDefs]);

  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as any)}
      aria-labelledby="studio-keybinds-title"
      className="vibba-modal vibba-squircle"
      onCancel={(e) => {
        if (listeningActionId) {
          e.preventDefault();
          setListeningActionId(null);
          setNotice('Assignment cancelled');
        }
      }}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        setListeningActionId(null);
        onClose();
      }}
      onPointerDown={(e) => {
        if (dialogRef.current) {
          pointerDownOutsideRef.current = isPointerOutside(e, dialogRef.current);
        }
      }}
      onPointerUp={(e) => {
        if (pointerDownOutsideRef.current && dialogRef.current && isPointerOutside(e, dialogRef.current)) {
          onClose();
        }
        pointerDownOutsideRef.current = false;
      }}
      style={{
        margin: 'auto',
        width: 'min(700px, calc(100vw - 32px))',
        maxHeight: 'min(82vh, 760px)',
        padding: 0,
        background: '#111111',
        color: '#ffffff',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '20px',
        boxShadow: '0 28px 80px rgba(0,0,0,0.88)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '18px 20px 14px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          flexShrink: 0,
        }}
      >
        <div>
          <h1
            id="studio-keybinds-title"
            style={{ fontSize: '17px', fontWeight: '700', color: '#ffffff', margin: 0, lineHeight: 1.2 }}
          >
            Keyboard Shortcuts
          </h1>
          <p style={{ fontSize: '12px', color: '#8e8e93', marginTop: '4px' }}>
            Click any shortcut slot, then press any key or combo (e.g. R, V, F9, ⌘ R) to assign it.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              onResetAll();
              setListeningActionId(null);
              setNotice('Restored all default keyboard shortcuts');
            }}
            style={{
              height: '30px',
              padding: '0 12px',
              background: '#1c1c1e',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '9px',
              color: '#d4d4d8',
              fontSize: '11.5px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Reset Defaults
          </button>
          <button
            type="button"
            aria-label="Close Keyboard Shortcuts"
            onClick={onClose}
            style={{
              width: '30px',
              height: '30px',
              background: '#1c1c1e',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '9px',
              color: '#a1a1aa',
              fontSize: '16px',
              lineHeight: 1,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ×
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div
        style={{
          padding: '12px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: '#0c0c0c',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label htmlFor="studio-keybind-search" className="visually-hidden">
            Search Studio functions or assigned keys
          </label>
          <input
            id="studio-keybind-search"
            type="search"
            value={search}
            autoFocus
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search functions or keys (e.g. Record, Play, Split, Space)..."
            style={{
              flex: 1,
              height: '34px',
              padding: '0 12px',
              background: '#161618',
              border: '1px solid rgba(255,255,255,0.09)',
              borderRadius: '10px',
              color: '#ffffff',
              fontSize: '12.5px',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  style={{
                    height: '26px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: active ? 'rgba(36,207,95,0.18)' : '#1a1a1c',
                    color: active ? '#24CF5F' : '#a1a1aa',
                    fontSize: '11px',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {notice && (
            <div
              role="status"
              aria-live="polite"
              style={{
                fontSize: '11px',
                fontWeight: '600',
                color: '#24CF5F',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '300px',
              }}
            >
              {notice}
            </div>
          )}
        </div>
      </div>

      {/* Keybind List */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '12px 20px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {groupedSections.length === 0 ? (
          <div style={{ padding: '32px 12px', textAlign: 'center', color: '#71717a', fontSize: '13px' }}>
            No functions match "{search}".
          </div>
        ) : (
          groupedSections.map((section) => (
            <div key={section.category} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: '700',
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: '#71717a',
                  padding: '2px 4px',
                }}
              >
                {section.category}
              </div>

              <div
                className="vibba-squircle"
                style={{
                  background: '#0a0a0a',
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: '14px',
                  overflow: 'hidden',
                }}
              >
                {section.items.map((def, idx) => {
                  const combo = keybinds[def.id];
                  const isListening = listeningActionId === def.id;
                  const isCustomized = !combosEqual(combo, def.defaultCombo) && !(combo === null && def.defaultCombo === null);
                  const tokens = formatKeyComboTokens(combo);

                  return (
                    <div
                      key={def.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 14px',
                        borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                        background: isListening
                          ? 'rgba(36, 207, 95, 0.08)'
                          : def.id === 'transport.record'
                          ? 'rgba(239, 68, 68, 0.04)'
                          : 'transparent',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#f4f4f5' }}>
                            {def.label}
                          </span>
                          {def.id === 'transport.record' && (
                            <span
                              style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: '#ef4444',
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            />
                          )}
                          {isCustomized && (
                            <span
                              style={{
                                fontSize: '9px',
                                fontWeight: '700',
                                padding: '1px 6px',
                                borderRadius: '6px',
                                background: 'rgba(36,207,95,0.14)',
                                color: '#24CF5F',
                              }}
                            >
                              Custom
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: '#71717a', marginTop: '2px' }}>
                          {def.description}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        {isCustomized && !isListening && (
                          <button
                            type="button"
                            onClick={() => {
                              onAssign(def.id, def.defaultCombo ? { ...def.defaultCombo } : null);
                              setNotice(`Reset "${def.label}" to default`);
                            }}
                            title={`Reset to default (${def.defaultCombo ? formatKeyCombo(def.defaultCombo) : 'Unassigned'})`}
                            aria-label={`Reset ${def.label} shortcut to default`}
                            style={{
                              height: '28px',
                              padding: '0 8px',
                              background: '#18181b',
                              border: '1px solid rgba(255,255,255,0.08)',
                              borderRadius: '8px',
                              color: '#a1a1aa',
                              fontSize: '11px',
                              cursor: 'pointer',
                            }}
                          >
                            ↺
                          </button>
                        )}

                        {combo && !isListening && (
                          <button
                            type="button"
                            onClick={() => {
                              onAssign(def.id, null);
                              setNotice(`Unassigned shortcut for "${def.label}"`);
                            }}
                            title="Clear shortcut"
                            aria-label={`Clear ${def.label} shortcut`}
                            style={{
                              width: '28px',
                              height: '28px',
                              background: '#18181b',
                              border: '1px solid rgba(255,255,255,0.08)',
                              borderRadius: '8px',
                              color: '#71717a',
                              fontSize: '13px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            ×
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (isListening) {
                              setListeningActionId(null);
                            } else {
                              setListeningActionId(def.id);
                              setNotice(`Press any key to bind "${def.label}"...`);
                            }
                          }}
                          aria-pressed={isListening}
                          style={{
                            minWidth: '118px',
                            height: '30px',
                            padding: '0 10px',
                            background: isListening ? 'rgba(36,207,95,0.16)' : '#171719',
                            border: isListening
                              ? '1.5px solid #24CF5F'
                              : '1px solid rgba(255,255,255,0.1)',
                            borderRadius: '9px',
                            color: isListening ? '#24CF5F' : combo ? '#ffffff' : '#636366',
                            fontSize: '11.5px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            boxShadow: isListening ? '0 0 0 3px rgba(36,207,95,0.16)' : 'none',
                          }}
                        >
                          {isListening ? (
                            <span>Press any key…</span>
                          ) : tokens.length > 0 ? (
                            tokens.map((tok, tIdx) => (
                              <kbd
                                key={tIdx}
                                style={{
                                  fontFamily: 'inherit',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  padding: '1px 6px',
                                  borderRadius: '5px',
                                  background: '#27272a',
                                  border: '1px solid rgba(255,255,255,0.12)',
                                  color: '#f4f4f5',
                                  lineHeight: 1.3,
                                }}
                              >
                                {tok}
                              </kbd>
                            ))
                          ) : (
                            <span>Click to assign</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </dialog>
  );
};
