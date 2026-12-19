import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { FieldResonanceMode, VsfFieldPreset } from '../types/scenario';
import {
  FIELD_RESONANCE_OPTIONS,
  fieldResonanceToSelectValue,
  resolveFieldResonance,
  selectValueToFieldResonance,
} from '../engine/fieldResonance';
import { importVsfFile } from '../engine/fieldCodec';
import { FieldCanvas } from './FieldCanvas';

interface FieldResonancePickerProps {
  value: FieldResonanceMode | undefined;
  allowScenarioDefault?: boolean;
  fieldPresets?: Record<string, VsfFieldPreset>;
  onChange: (next: FieldResonanceMode | undefined) => void;
  onSaveFieldPreset?: (preset: VsfFieldPreset) => void;
}

export const FieldResonancePicker: React.FC<FieldResonancePickerProps> = ({
  value,
  allowScenarioDefault = false,
  fieldPresets = {},
  onChange,
  onSaveFieldPreset,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const customList = Object.values(fieldPresets);
  const selectValue = value ? fieldResonanceToSelectValue(value) : allowScenarioDefault ? '' : 'legacy';
  const resolved = resolveFieldResonance(value ?? (allowScenarioDefault ? undefined : 'legacy'), 'normal');

  const handleImport = async (file: File) => {
    setImportErr(null);
    const res = await importVsfFile(file);
    if (!res.ok) {
      setImportErr(res.error);
      return;
    }
    onSaveFieldPreset?.(res.preset);
    onChange({ presetId: res.preset.fieldId });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <select
          style={{ flex: 1, minWidth: 165 }}
          value={selectValue}
          onChange={(e) => {
            const raw = e.target.value;
            if (allowScenarioDefault && raw === '') {
              onChange(undefined);
            } else {
              const next = selectValueToFieldResonance(raw) ?? 'legacy';
              if (typeof next === 'object' && 'presetId' in next && fieldPresets[next.presetId]) {
                onSaveFieldPreset?.(fieldPresets[next.presetId]);
              }
              onChange(next);
            }
          }}
        >
          {allowScenarioDefault && <option value="">Scenario Default</option>}
          {FIELD_RESONANCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          {customList.length > 0 && (
            <optgroup label="Custom .vsf Presets">
              {customList.map((p) => (
                <option key={p.fieldId} value={`preset:${p.fieldId}`}>
                  {p.name} (.vsf)
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {onSaveFieldPreset && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".vsf,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => inputRef.current?.click()}
              title="Import .vsf Field Resonance preset"
            >
              <Upload size={12} /> Import .vsf
            </button>
          </>
        )}
      </div>

      {importErr && (
        <div style={{ fontSize: '0.72rem', color: '#fca5a5' }}>{importErr}</div>
      )}

      {/* Compact pointer-events-none live mini-preview */}
      <div
        style={{
          position: 'relative',
          height: 54,
          borderRadius: 6,
          overflow: 'hidden',
          border: '1px solid var(--border)',
          background: 'radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 65%, #090d12 100%)',
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {resolved === 'legacy' ? (
          <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
            Classic (Legacy) — Static Backdrop
          </span>
        ) : (
          <FieldCanvas
            preset={resolved}
            fieldPresets={fieldPresets}
            seed="mini_preview"
          />
        )}
      </div>
    </div>
  );
};
